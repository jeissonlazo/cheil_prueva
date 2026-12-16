import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';
import {
  RoomTypeStatus,
  RoomUnitStatus,
} from './../src/generated/prisma/enums.js';

const unique = Date.now();
let sequence = 0;

function hotelPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  sequence += 1;
  return {
    name: `QA Hotel ${unique}-${sequence}`,
    description: 'Hotel de prueba e2e',
    address: 'Calle Prueba 123',
    city: 'Bogotá',
    country: 'Colombia',
    status: 'ACTIVE',
    ...overrides,
  };
}

describe('Hotels (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;
  const createdIds: string[] = [];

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

    const userLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_USER_EMAIL ?? 'user@nts.local',
        password: process.env.SEED_USER_PASSWORD ?? 'ChangeMe123!',
      })
      .expect(200);
    userToken = userLogin.body.accessToken as string;
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.hotel.deleteMany({ where: { id: { in: createdIds } } });
    }
    await app.close();
  });

  async function createHotel(overrides: Record<string, unknown> = {}) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(hotelPayload(overrides));

    if (typeof response.body?.id === 'string') {
      createdIds.push(response.body.id);
    }
    return response;
  }

  it('GET /api/v1/hotels público devuelve solo hoteles ACTIVE paginados', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/hotels?limit=50')
      .expect(200);

    expect(Array.isArray(response.body.items)).toBe(true);
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 50 });
    expect(typeof response.body.pagination.totalItems).toBe('number');
    expect(typeof response.body.pagination.totalPages).toBe('number');
    for (const hotel of response.body.items as Array<{ status: string }>) {
      expect(hotel.status).toBe('ACTIVE');
    }
  });

  it('público no puede filtrar hoteles inactivos', async () => {
    await request(app.getHttpServer()).get('/api/v1/hotels?status=INACTIVE').expect(400);
  });

  it('crear hotel requiere ADMIN', async () => {
    const payload = hotelPayload();
    await request(app.getHttpServer()).post('/api/v1/hotels').send(payload).expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload)
      .expect(403);
  });

  it('valida el DTO de creación', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Solo nombre' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(hotelPayload({ rating: 5 }))
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(hotelPayload({ amenities: 'Wi-Fi' }))
      .expect(400);

    // Los agregados de reseñas nunca se aceptan por los endpoints de hoteles.
    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(hotelPayload({ ratingAvg: 5 }))
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(hotelPayload({ reviewCount: 10 }))
      .expect(400);
  });

  it('ADMIN crea, consulta, actualiza, cambia estado y elimina un hotel', async () => {
    const created = await createHotel({ status: 'INACTIVE' });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    expect(created.body.status).toBe('INACTIVE');
    expect(created.body).toMatchObject({
      rating: null,
      reviewCount: 0,
      primaryPhotoUrl: null,
      amenities: [],
      priceFrom: null,
      currency: null,
    });

    // Detalle: oculto al público, visible para ADMIN.
    await request(app.getHttpServer()).get(`/api/v1/hotels/${id}`).expect(404);
    const adminDetail = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminDetail.body.id).toBe(id);

    // Listado admin con filtro de estado y búsqueda.
    const adminList = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ status: 'INACTIVE', search: created.body.name, limit: 50 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminList.body.items.some((hotel: { id: string }) => hotel.id === id)).toBe(true);

    // Actualización parcial normalizada.
    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `  ${created.body.name} editado  `, city: '  Cali ' })
      .expect(200);
    expect(updated.body.name).toBe(`${created.body.name} editado`);
    expect(updated.body.city).toBe('Cali');

    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ratingAvg: 5 })
      .expect(400);

    // Activar y verificar visibilidad pública.
    const activated = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' })
      .expect(200);
    expect(activated.body.status).toBe('ACTIVE');
    await request(app.getHttpServer()).get(`/api/v1/hotels/${id}`).expect(200);

    // Eliminar y confirmar 404.
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer()).get(`/api/v1/hotels/${id}`).expect(404);

    const index = createdIds.indexOf(id);
    if (index >= 0) {
      createdIds.splice(index, 1);
    }
  });

  it('búsqueda parcial por nombre', async () => {
    const created = await createHotel();
    const response = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ search: (created.body.name as string).slice(0, 15), limit: 50 })
      .expect(200);
    expect(
      response.body.items.some((hotel: { id: string }) => hotel.id === created.body.id),
    ).toBe(true);
  });

  it('filtra por ciudad, ordena resultados y expone ciudades activas', async () => {
    const activeB = await createHotel({
      name: `QA Ciudad B ${unique}`,
      city: `Zona QA ${unique}`,
    });
    expect(activeB.status).toBe(201);
    const activeA = await createHotel({
      name: `QA Ciudad A ${unique}`,
      city: `Alamo QA ${unique}`,
    });
    expect(activeA.status).toBe(201);
    const inactive = await createHotel({
      name: `QA Ciudad C ${unique}`,
      city: `Oculta QA ${unique}`,
      status: 'INACTIVE',
    });
    expect(inactive.status).toBe(201);

    const byCity = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ city: `  zona qa ${unique}  `, limit: 50 })
      .expect(200);
    expect(byCity.body.items.some((hotel: { id: string }) => hotel.id === activeB.body.id)).toBe(
      true,
    );
    expect(byCity.body.items.some((hotel: { id: string }) => hotel.id === inactive.body.id)).toBe(
      false,
    );

    const sortedDesc = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({
        search: 'QA Ciudad',
        sortBy: 'name',
        sortOrder: 'desc',
        limit: 50,
      })
      .expect(200);
    const sortedIds = sortedDesc.body.items.map((hotel: { id: string }) => hotel.id);
    expect(sortedIds).toEqual([activeB.body.id, activeA.body.id]);

    const sortedByCity = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({
        search: 'QA Ciudad',
        sortBy: 'city',
        sortOrder: 'asc',
        limit: 50,
      })
      .expect(200);
    expect(sortedByCity.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      activeA.body.id,
      activeB.body.id,
    ]);

    const cities = await request(app.getHttpServer())
      .get('/api/v1/hotels/cities')
      .expect(200);
    expect(cities.body).toContain(`Zona QA ${unique}`);
    expect(cities.body).toContain(`Alamo QA ${unique}`);
    expect(cities.body).not.toContain(`Oculta QA ${unique}`);
  });

  it('expone portada, calificación y número de reseñas en listado y detalle', async () => {
    const created = await createHotel({
      name: `QA Portada ${unique}`,
      city: `Portada QA ${unique}`,
    });
    expect(created.status).toBe(201);
    const hotelId = created.body.id as string;

    const primaryUrl = `https://res.cloudinary.com/demo/image/upload/portada-${unique}.jpg`;
    await prisma.hotelPhoto.create({
      data: {
        hotelId,
        publicId: `qa-cover-${unique}-no-principal`,
        url: `https://res.cloudinary.com/demo/image/upload/portada-${unique}-secundaria.jpg`,
        isPrimary: false,
        sortOrder: 0,
      },
    });
    await prisma.hotelPhoto.create({
      data: {
        hotelId,
        publicId: `qa-cover-${unique}-principal`,
        url: primaryUrl,
        isPrimary: true,
        sortOrder: 5,
      },
    });

    const list = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ search: `QA Portada ${unique}`, limit: 50 })
      .expect(200);
    expect(list.body.items[0]).toMatchObject({
      id: hotelId,
      primaryPhotoUrl: primaryUrl,
      rating: null,
      reviewCount: 0,
    });

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}`)
      .expect(200);
    expect(detail.body).toMatchObject({
      primaryPhotoUrl: primaryUrl,
      rating: null,
      reviewCount: 0,
    });
  });

  it('filtra por tipo de alojamiento y por destino (nombre o ciudad)', async () => {
    const apartment = await createHotel({
      name: `QA Apartamento ${unique}`,
      city: `QA Destino ${unique}`,
      propertyType: 'APARTMENT',
    });
    expect(apartment.status).toBe(201);
    expect(apartment.body.propertyType).toBe('APARTMENT');

    const resort = await createHotel({
      name: `QA Resort ${unique}`,
      city: `QA Playa ${unique}`,
      propertyType: 'RESORT',
    });
    expect(resort.status).toBe(201);

    const defaultType = await createHotel({
      name: `QA Default ${unique}`,
      city: `QA Default Ciudad ${unique}`,
    });
    expect(defaultType.status).toBe(201);
    expect(defaultType.body.propertyType).toBe('HOTEL');

    const byType = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ propertyType: 'APARTMENT', limit: 50 })
      .expect(200);
    expect(byType.body.items.some((hotel: { id: string }) => hotel.id === apartment.body.id)).toBe(
      true,
    );
    expect(byType.body.items.some((hotel: { id: string }) => hotel.id === resort.body.id)).toBe(
      false,
    );

    const byCity = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: `QA Destino ${unique}`, limit: 50 })
      .expect(200);
    expect(byCity.body.items.some((hotel: { id: string }) => hotel.id === apartment.body.id)).toBe(
      true,
    );

    const byName = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: `QA Resort ${unique}`, limit: 50 })
      .expect(200);
    expect(byName.body.items.some((hotel: { id: string }) => hotel.id === resort.body.id)).toBe(
      true,
    );
  });

  it('filtra el catálogo por disponibilidad y habitaciones antes de paginar', async () => {
    const available = await createHotel({
      name: `QA Cat Disponible ${unique}`,
      city: `QA Disp ${unique}`,
    });
    const insufficient = await createHotel({
      name: `QA Cat Insuficiente ${unique}`,
      city: `QA Disp ${unique}`,
    });
    expect(available.status).toBe(201);
    expect(insufficient.status).toBe(201);

    const availableType = await prisma.roomType.create({
      data: {
        hotelId: available.body.id,
        name: 'Doble',
        capacity: 2,
        basePrice: 100000,
        status: RoomTypeStatus.ACTIVE,
      },
    });
    await prisma.roomUnit.createMany({
      data: [
        {
          hotelId: available.body.id,
          roomTypeId: availableType.id,
          roomNumber: '901',
          status: RoomUnitStatus.AVAILABLE,
        },
        {
          hotelId: available.body.id,
          roomTypeId: availableType.id,
          roomNumber: '902',
          status: RoomUnitStatus.AVAILABLE,
        },
      ],
    });

    const insufficientType = await prisma.roomType.create({
      data: {
        hotelId: insufficient.body.id,
        name: 'Familiar',
        capacity: 4,
        basePrice: 100000,
        status: RoomTypeStatus.ACTIVE,
      },
    });
    await prisma.roomUnit.create({
      data: {
        hotelId: insufficient.body.id,
        roomTypeId: insufficientType.id,
        roomNumber: '903',
        status: RoomUnitStatus.AVAILABLE,
      },
    });

    const availabilityQuery = {
      destination: `QA Disp ${unique}`,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 4,
      children: 0,
      rooms: 2,
      limit: 50,
    };

    const filtered = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query(availabilityQuery)
      .expect(200);
    expect(filtered.body.pagination.totalItems).toBe(1);
    expect(filtered.body.items.map((hotel: { id: string }) => hotel.id)).toEqual([
      available.body.id,
    ]);

    const withoutDates = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ destination: `QA Disp ${unique}`, limit: 50 })
      .expect(200);
    expect(withoutDates.body.pagination.totalItems).toBe(2);

    const detailAvailable = await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${available.body.id}/availability?checkIn=2099-01-10&checkOut=2099-01-12&guests=4&rooms=2`,
      )
      .expect(200);
    expect(detailAvailable.body).toMatchObject({ guests: 4, rooms: 2 });
    expect(detailAvailable.body.roomTypes).toEqual([
      expect.objectContaining({
        name: 'Doble',
        capacity: 2,
        availableUnits: 2,
      }),
    ]);

    const detailInsufficient = await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${insufficient.body.id}/availability?checkIn=2099-01-10&checkOut=2099-01-12&guests=4&rooms=2`,
      )
      .expect(200);
    expect(detailInsufficient.body.roomTypes).toEqual([]);
  });

  it('expone amenidades normalizadas y el precio mínimo de tipos activos', async () => {
    const created = await createHotel({
      name: `QA Card ${unique}`,
      city: `QA Card Ciudad ${unique}`,
      amenities: ['  Piscina ', 'piscina', '', 'Wi-Fi'],
    });
    expect(created.status).toBe(201);
    expect(created.body.amenities).toEqual(['Piscina', 'Wi-Fi']);
    expect(created.body.priceFrom).toBeNull();
    expect(created.body.currency).toBeNull();

    await prisma.roomType.createMany({
      data: [
        {
          hotelId: created.body.id,
          name: 'Económica',
          capacity: 2,
          basePrice: 120000,
          currency: 'COP',
          status: RoomTypeStatus.ACTIVE,
        },
        {
          hotelId: created.body.id,
          name: 'Promoción',
          capacity: 2,
          basePrice: 90000,
          currency: 'COP',
          status: RoomTypeStatus.INACTIVE,
        },
        {
          hotelId: created.body.id,
          name: 'Superior',
          capacity: 2,
          basePrice: 150000,
          currency: 'COP',
          status: RoomTypeStatus.ACTIVE,
        },
      ],
    });

    const list = await request(app.getHttpServer())
      .get('/api/v1/hotels')
      .query({ search: created.body.name, limit: 50 })
      .expect(200);
    const listed = list.body.items.find(
      (hotel: { id: string }) => hotel.id === created.body.id,
    ) as { amenities: string[]; priceFrom: number; currency: string };

    expect(listed.amenities).toEqual(['Piscina', 'Wi-Fi']);
    // La promoción inactiva no debe ser el precio "desde".
    expect(listed.priceFrom).toBe(120000);
    expect(listed.currency).toBe('COP');

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${created.body.id}`)
      .expect(200);
    expect(detail.body.priceFrom).toBe(120000);
  });

  it('rechaza parámetros inválidos e ids inválidos', async () => {
    await request(app.getHttpServer()).get('/api/v1/hotels?limit=1000').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?page=0').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?status=OTRO').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?sortBy=otro').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?minRating=0').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?maxRating=6').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?minRating=abc').expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/hotels?minRating=4&maxRating=3')
      .expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?sortOrder=up').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?propertyType=CASA').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?checkIn=2099-01-10').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?adults=0').expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels?rooms=0').expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/hotels?checkIn=2099-01-12&checkOut=2099-01-10')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/hotels?checkIn=2099-02-30&checkOut=2099-03-02')
      .expect(400);
    await request(app.getHttpServer()).get('/api/v1/hotels/no-es-uuid').expect(400);
  });

  it('eliminar requiere ADMIN y un hotel inexistente devuelve 404', async () => {
    const created = await createHotel();
    await request(app.getHttpServer()).delete(`/api/v1/hotels/${created.body.id}`).expect(401);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${created.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .patch('/api/v1/hotels/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'No existe' })
      .expect(404);
  });
});
