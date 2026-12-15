import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';
import { CloudinaryService } from './../src/modules/hotel-photos/cloudinary.service.js';

const cloudinaryFake = {
  hotelFolder: (hotelId: string): string => `nts-hotels/${hotelId}`,
  getUploadSignature: vi.fn((hotelId: string) => ({
    cloudName: 'test-cloud',
    apiKey: 'test-key',
    folder: `nts-hotels/${hotelId}`,
    timestamp: 1700000000,
    signature: 'test-signature',
  })),
  getImageInfo: vi.fn(async (publicId: string) => ({
    publicId,
    format: 'png',
    bytes: 1024,
    secureUrl: `https://res.cloudinary.com/test-cloud/image/upload/${publicId}.png`,
  })),
  deleteImage: vi.fn(async () => undefined),
  deleteImages: vi.fn(async () => undefined),
  maxSizeMb: 5,
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

describe('HotelPhotos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;
  let hotelId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CloudinaryService)
      .useValue(cloudinaryFake)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    await app.init();
    prisma = app.get(PrismaService);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_ADMIN_EMAIL ?? 'admin@nts.local',
        password: process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!',
      })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;

    const userLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_USER_EMAIL ?? 'user@nts.local',
        password: process.env.SEED_USER_PASSWORD ?? 'ChangeMe123!',
      })
      .expect(200);
    userToken = userLogin.body.accessToken as string;

    const created = await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `QA Hotel Photos ${Date.now()}`,
        description: 'Hotel para pruebas de fotografías',
        address: 'Calle Fotos 1',
        city: 'Bogotá',
        country: 'Colombia',
        status: 'ACTIVE',
      })
      .expect(201);
    hotelId = created.body.id as string;
  });

  afterAll(async () => {
    if (hotelId) {
      await prisma.hotel.deleteMany({ where: { id: hotelId } });
    }
    await app.close();
  });

  function photoPayload(
    suffix: string,
    extra: Record<string, unknown> = {},
  ): Record<string, unknown> {
    const publicId = `nts-hotels/${hotelId}/${suffix}`;
    return {
      publicId,
      url: `https://res.cloudinary.com/test-cloud/image/upload/${publicId}.png`,
      ...extra,
    };
  }

  function registerPhoto(suffix: string, extra: Record<string, unknown> = {}) {
    return request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(photoPayload(suffix, extra));
  }

  it('permite la consulta pública y exige ADMIN para la firma', async () => {
    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
    expect(list.body).toEqual([]);

    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos/upload-signature`)
      .expect(401);
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos/upload-signature`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    const signature = await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos/upload-signature`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(signature.body).toMatchObject({
      cloudName: 'test-cloud',
      apiKey: 'test-key',
      folder: `nts-hotels/${hotelId}`,
      uploadUrl: 'https://api.cloudinary.com/v1_1/test-cloud/image/upload',
      maxFileSizeMb: 5,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    });
    expect(typeof signature.body.signature).toBe('string');
    expect(signature.body).not.toHaveProperty('apiSecret');
  });

  it('registra, lista, actualiza, marca principal y elimina fotos', async () => {
    const first = await registerPhoto('foto-1', { altText: '  Fachada  ' }).expect(201);
    const second = await registerPhoto('foto-2', { isPrimary: true }).expect(201);

    expect(first.body).toMatchObject({
      url: `https://res.cloudinary.com/test-cloud/image/upload/nts-hotels/${hotelId}/foto-1.png`,
      altText: 'Fachada',
      isPrimary: false,
      sortOrder: 0,
    });
    expect(second.body.isPrimary).toBe(true);
    expect(second.body.sortOrder).toBe(1);

    const firstId = first.body.id as string;
    const secondId = second.body.id as string;

    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
    expect(list.body.map((photo: { id: string }) => photo.id)).toEqual([firstId, secondId]);
    expect(
      list.body.filter((photo: { isPrimary: boolean }) => photo.isPrimary),
    ).toHaveLength(1);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ altText: 'Fachada principal', sortOrder: 5 })
      .expect(200);
    expect(updated.body).toMatchObject({
      altText: 'Fachada principal',
      sortOrder: 5,
    });

    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ url: 'https://example.com/x.png' })
      .expect(400);

    const primary = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/${firstId}/primary`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(primary.body.isPrimary).toBe(true);

    const reordered = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
    expect(reordered.body.map((photo: { id: string }) => photo.id)).toEqual([
      secondId,
      firstId,
    ]);
    expect(
      reordered.body.filter((photo: { isPrimary: boolean }) => photo.isPrimary),
    ).toHaveLength(1);
    expect(
      reordered.body.find((photo: { id: string }) => photo.id === secondId).isPrimary,
    ).toBe(false);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/photos/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    expect(cloudinaryFake.deleteImage).toHaveBeenCalledWith(`nts-hotels/${hotelId}/foto-1`);

    const remaining = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
    expect(remaining.body.map((photo: { id: string }) => photo.id)).toEqual([secondId]);
  });

  it('valida carpeta, URL, formato, tamaño y duplicados', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        publicId: `otra-carpeta/${hotelId}/foto`,
        url: 'https://res.cloudinary.com/test-cloud/image/upload/otra.png',
      })
      .expect(400);

    const foreignUrl = photoPayload('foto-url-ajena');
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...foreignUrl, url: 'https://example.com/foto.png' })
      .expect(400);

    const gifPayload = photoPayload('foto-gif');
    cloudinaryFake.getImageInfo.mockResolvedValueOnce({
      publicId: gifPayload.publicId as string,
      format: 'gif',
      bytes: 1024,
      secureUrl: gifPayload.url as string,
    });
    await registerPhoto('foto-gif').expect(400);
    expect(cloudinaryFake.deleteImage).toHaveBeenCalledWith(
      `nts-hotels/${hotelId}/foto-gif`,
    );

    const largePayload = photoPayload('foto-grande');
    cloudinaryFake.getImageInfo.mockResolvedValueOnce({
      publicId: largePayload.publicId as string,
      format: 'png',
      bytes: 6 * 1024 * 1024,
      secureUrl: largePayload.url as string,
    });
    await registerPhoto('foto-grande').expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(photoPayload('foto-2'))
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/photos/00000000-0000-4000-8000-000000000000`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('limita a 10 fotografías y exige ADMIN para operar', async () => {
    // Ya existe foto-2; se registran 9 más hasta llegar a 10.
    for (let index = 3; index <= 11; index += 1) {
      await registerPhoto(`foto-${index}`).expect(201);
    }

    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos/upload-signature`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
    await registerPhoto('foto-12').expect(409);

    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
    expect(list.body).toHaveLength(10);
    const photoId = list.body[0].id as string;

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/photos/${photoId}`)
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/photos/${photoId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/${photoId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ altText: 'x' })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/${photoId}/primary`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${userToken}`)
      .send(photoPayload('user-foto'))
      .expect(403);
  }, 30000);

  it('oculta las fotos de hoteles inactivos al público y las muestra al ADMIN', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(404);

    const adminList = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminList.body).toHaveLength(10);

    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' })
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/photos`)
      .expect(200);
  });

  it('rechaza ids inválidos', async () => {
    await request(app.getHttpServer()).get('/api/v1/hotels/no-es-uuid/photos').expect(400);
    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/photos/no-es-uuid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ altText: 'x' })
      .expect(400);
  });
});
