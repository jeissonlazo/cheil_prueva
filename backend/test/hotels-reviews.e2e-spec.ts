import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';

const unique = Date.now();

function uniqueSuffix(prefix: string): string {
  return `${prefix} ${unique}`;
}

describe('Hotel reviews (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  const reviewerTokens: string[] = [];
  const reviewerIds: string[] = [];
  const hotelIds: string[] = [];
  let sequence = 0;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

    for (let index = 0; index < 3; index += 1) {
      const registered = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `qa-review-${unique}-${index}@example.com`,
          password: 'ReviewPass123!',
          firstName: `Reviewer${index}`,
          lastName: 'QA',
        })
        .expect(201);

      reviewerTokens.push(registered.body.accessToken as string);
      reviewerIds.push(registered.body.user.id as string);
    }
  });

  afterAll(async () => {
    if (hotelIds.length > 0) {
      await prisma.hotel.deleteMany({ where: { id: { in: hotelIds } } });
    }
    if (reviewerIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: reviewerIds } } });
    }
    await app.close();
  });

  async function createHotel(overrides: Record<string, unknown> = {}) {
    sequence += 1;
    const response = await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `QA Review Hotel ${unique}-${sequence}`,
        description: 'Hotel para pruebas de reseñas',
        address: 'Calle de Prueba 123',
        city: `QA Review Ciudad ${unique}`,
        country: 'Colombia',
        status: 'ACTIVE',
        ...overrides,
      });

    if (typeof response.body?.id === 'string') {
      hotelIds.push(response.body.id);
    }
    return response;
  }

  function postReview(hotelId: string, reviewerIndex: number, body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .set('Authorization', `Bearer ${reviewerTokens[reviewerIndex]}`)
      .send(body);
  }

  async function hotelRating(hotelId: string): Promise<{
    rating: number | null;
    reviewCount: number;
  }> {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}`)
      .expect(200);
    return {
      rating: response.body.rating as number | null,
      reviewCount: response.body.reviewCount as number,
    };
  }

  it('valida autenticación, DTOs y permite crear/actualizar la reseña propia', async () => {
    const created = await createHotel();
    expect(created.status).toBe(201);
    const hotelId = created.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .send({ rating: 5 })
      .expect(401);

    for (const invalidRating of [0, 6, 4.5, '5']) {
      await postReview(hotelId, 0, { rating: invalidRating }).expect(400);
    }

    await postReview(hotelId, 0, { rating: 5, userId: reviewerIds[1] }).expect(400);
    await postReview(hotelId, 0, { rating: 5, extra: true }).expect(400);

    const first = await postReview(hotelId, 0, {
      rating: 5,
      comment: '  Excelente hotel  ',
    }).expect(201);
    const reviewId = first.body.id as string;
    expect(first.body).toMatchObject({
      hotelId,
      rating: 5,
      comment: 'Excelente hotel',
      hotelRating: { ratingAvg: 5, reviewCount: 1 },
    });
    expect(typeof first.body.createdAt).toBe('string');
    expect(await hotelRating(hotelId)).toEqual({ rating: 5, reviewCount: 1 });

    // Volver a calificar actualiza la misma fila, no crea otra.
    const updated = await postReview(hotelId, 0, { rating: 4, comment: '   ' }).expect(201);
    expect(updated.body.id).toBe(reviewId);
    expect(updated.body).toMatchObject({
      rating: 4,
      comment: null,
      hotelRating: { ratingAvg: 4, reviewCount: 1 },
    });
    expect(
      await prisma.hotelReview.count({ where: { hotelId, userId: reviewerIds[0] } }),
    ).toBe(1);

    const second = await postReview(hotelId, 1, {
      rating: 5,
      comment: 'Muy buena atención',
    }).expect(201);
    expect(second.body.hotelRating).toEqual({ ratingAvg: 4.5, reviewCount: 2 });

    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews?sortBy=rating&sortOrder=asc&limit=1&page=1`)
      .expect(200);
    expect(list.body.pagination).toEqual({
      page: 1,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
    });
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      rating: 4,
      comment: null,
      user: { firstName: 'Reviewer0', lastName: 'QA' },
    });
    expect(list.body.items[0]).not.toHaveProperty('userId');
    expect(list.body.items[0]).not.toHaveProperty('email');
    expect(list.body.items[0].user).toEqual({ firstName: 'Reviewer0', lastName: 'QA' });

    const mine = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .expect(200);
    expect(mine.body).toMatchObject({
      hotelId,
      rating: 4,
      comment: null,
    });

    const noReview = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[2]}`)
      .expect(200);
    expect(noReview.body?.rating ?? null).toBeNull();
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews/me`)
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .expect(204);
    expect(await hotelRating(hotelId)).toEqual({ rating: 5, reviewCount: 1 });
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[1]}`)
      .expect(204);
    expect(await hotelRating(hotelId)).toEqual({ rating: null, reviewCount: 0 });
  });

  it('oculta y bloquea las reseñas de hoteles inactivos al público', async () => {
    const created = await createHotel({ status: 'INACTIVE' });
    const hotelId = created.body.id as string;

    await postReview(hotelId, 0, { rating: 5 }).expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/reviews/me`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .expect(404);
  });

  it('serializa calificaciones concurrentes y mantiene exactos los agregados', async () => {
    const created = await createHotel();
    const hotelId = created.body.id as string;

    const [a, b, c] = await Promise.all([
      postReview(hotelId, 0, { rating: 5 }),
      postReview(hotelId, 1, { rating: 4 }),
      postReview(hotelId, 2, { rating: 3 }),
    ]);

    expect([a.status, b.status, c.status]).toEqual([201, 201, 201]);
    expect(await hotelRating(hotelId)).toEqual({ rating: 4, reviewCount: 3 });

    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews`)
      .expect(200);
    expect(list.body.items).toHaveLength(3);
  });

  it('filtra por minRating/maxRating y ordena por rating con los hoteles sin reseñas al final', async () => {
    const city = uniqueSuffix('QA Ratings Ciudad');
    const hotelA = await createHotel({ name: `QA Ratings A ${unique}`, city });
    const hotelB = await createHotel({ name: `QA Ratings B ${unique}`, city });
    const hotelC = await createHotel({ name: `QA Ratings C ${unique}`, city });
    const hotelD = await createHotel({ name: `QA Ratings D ${unique}`, city });

    const ratings: Record<string, number> = {
      [hotelA.body.id]: 5,
      [hotelB.body.id]: 4,
      [hotelC.body.id]: 3,
    };
    for (const hotelId of [hotelA.body.id, hotelB.body.id, hotelC.body.id]) {
      for (let reviewer = 0; reviewer < 3; reviewer += 1) {
        await postReview(hotelId, reviewer, { rating: ratings[hotelId] }).expect(201);
      }
    }

    const byDesc = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, sortBy: 'rating', sortOrder: 'desc', limit: 50 })
      .expect(200);
    expect(byDesc.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      hotelA.body.id,
      hotelB.body.id,
      hotelC.body.id,
      hotelD.body.id,
    ]);
    expect(byDesc.body.items[3].rating).toBeNull();

    const byAsc = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, sortBy: 'rating', sortOrder: 'asc', limit: 50 })
      .expect(200);
    expect(byAsc.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      hotelC.body.id,
      hotelB.body.id,
      hotelA.body.id,
      hotelD.body.id,
    ]);

    const betweenFourAndFive = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, minRating: 4, maxRating: 5, limit: 50 })
      .expect(200);
    expect(
      betweenFourAndFive.body.items
        .map((hotel: { id: string }) => hotel.id)
        .sort((left: string, right: string) => left.localeCompare(right)),
    ).toEqual(
      [hotelA.body.id, hotelB.body.id].sort((left: string, right: string) =>
        left.localeCompare(right),
      ),
    );

    const betweenThreeAndFour = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, minRating: 3, maxRating: 4, limit: 50 })
      .expect(200);
    expect(
      betweenThreeAndFour.body.items
        .map((hotel: { id: string }) => hotel.id)
        .sort((left: string, right: string) => left.localeCompare(right)),
    ).toEqual(
      [hotelB.body.id, hotelC.body.id].sort((left: string, right: string) =>
        left.localeCompare(right),
      ),
    );

    const decimalLimit = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, minRating: 4.5, maxRating: 5, limit: 50 })
      .expect(200);
    expect(decimalLimit.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      hotelA.body.id,
    ]);

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: city, sortBy: 'rating', sortOrder: 'desc', page: 1, limit: 2 })
      .expect(200);
    expect(firstPage.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      hotelA.body.id,
      hotelB.body.id,
    ]);
    expect(firstPage.body.pagination).toMatchObject({ totalItems: 4, totalPages: 2 });
  });

  it('elimina las reseñas en cascada al eliminar un hotel', async () => {
    const created = await createHotel();
    const hotelId = created.body.id as string;
    await postReview(hotelId, 0, { rating: 5 }).expect(201);
    expect(await prisma.hotelReview.count({ where: { hotelId } })).toBe(1);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    expect(await prisma.hotelReview.count({ where: { hotelId } })).toBe(0);
  });

  it('rechaza ids de hotel inválidos y no permite que ADMIN escriba en nombre de otro', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/hotels/no-es-uuid/reviews')
      .expect(400);

    const created = await createHotel();
    const hotelId = created.body.id as string;
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5, userId: reviewerIds[0] })
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5 })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews?page=0`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews?limit=1000`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews?sortBy=comment`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/reviews?sortOrder=up`)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .set('Authorization', `Bearer ${reviewerTokens[0]}`)
      .send({ rating: 5, comment: 'x'.repeat(2001) })
      .expect(400);
  });
});
