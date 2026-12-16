import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';
import {
  HotelAccommodationType,
  RoomTypeStatus,
  RoomUnitStatus,
} from './../src/generated/prisma/enums.js';

const unique = Date.now();

interface QaHotels {
  a: { id: string };
  b: { id: string };
  c: { id: string };
  d: { id: string };
}

describe('Advanced hotel filters (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;
  let hotels: QaHotels;
  const createdHotelIds: string[] = [];
  const city = `QA Avanzado Ciudad ${unique}`;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    await app.init();
    prisma = app.get(PrismaService);

    const adminLogin = await request(server())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_ADMIN_EMAIL ?? 'admin@nts.local',
        password: process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!',
      })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;

    const userLogin = await request(server())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_USER_EMAIL ?? 'user@nts.local',
        password: process.env.SEED_USER_PASSWORD ?? 'ChangeMe123!',
      })
      .expect(200);
    userToken = userLogin.body.accessToken as string;

    const a = await createHotel('A', 'HOTEL', 5, ['WIFI', 'POOL', 'BREAKFAST']);
    const b = await createHotel('B', 'APARTMENT', 4, ['WIFI', 'BREAKFAST']);
    const c = await createHotel('C', 'HOSTEL', 3, ['POOL', 'BREAKFAST']);
    const d = await createHotel('D', 'RESORT', null, ['WIFI', 'POOL']);
    hotels = { a, b, c, d };

    // Precios activos e inactivos controlados. El tipo inactivo barato no
    // debe participar ni en filtros ni en el rango de precios.
    const aPremium = await addRoomType(a.id, 'Premium', 500_000, RoomTypeStatus.ACTIVE);
    await addRoomType(a.id, 'Económica', 100_000, RoomTypeStatus.ACTIVE);
    await addRoomType(a.id, 'Lujo', 7_777_000, RoomTypeStatus.ACTIVE);
    await addRoomType(a.id, 'Inactiva', 50_000, RoomTypeStatus.INACTIVE);
    await addRoomType(b.id, 'Económica', 200_000, RoomTypeStatus.ACTIVE);
    await addRoomType(b.id, 'Premium', 400_000, RoomTypeStatus.ACTIVE);
    await addRoomType(c.id, 'Económica', 150_000, RoomTypeStatus.ACTIVE);
    const dRoom = await addRoomType(d.id, 'Económica', 300_000, RoomTypeStatus.ACTIVE);

    for (const [roomTypeId, hotelId, roomNumber] of [
      [aPremium.id, a.id, 'A-101'],
      [aPremium.id, a.id, 'A-102'],
      [dRoom.id, d.id, 'D-101'],
      [dRoom.id, d.id, 'D-102'],
    ] as const) {
      await prisma.roomUnit.create({
        data: {
          hotelId,
          roomTypeId,
          roomNumber,
          status: RoomUnitStatus.AVAILABLE,
        },
      });
    }

    // Los agregados se producen con reseñas reales, no con valores manuales.
    await postReview(a.id, adminToken, 5);
    await postReview(a.id, userToken, 4);
    await postReview(b.id, adminToken, 4);
    await postReview(b.id, userToken, 3);
    await postReview(c.id, adminToken, 4);
  });

  afterAll(async () => {
    if (createdHotelIds.length > 0) {
      await prisma.hotel.deleteMany({ where: { id: { in: createdHotelIds } } });
    }
    await app.close();
  });

  async function createHotel(
    label: string,
    accommodationType: string,
    starCategory: number | null,
    amenityCodes: string[],
  ): Promise<{ id: string }> {
    const response = await request(server())
      .post('/api/v1/hotels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `QA Avanzado ${label} ${unique}`,
        description: 'Hotel para filtros avanzados',
        address: 'Calle QA 123',
        city,
        country: 'Colombia',
        accommodationType,
        starCategory,
        amenityCodes,
        status: 'ACTIVE',
      })
      .expect(201);

    createdHotelIds.push(response.body.id as string);
    return { id: response.body.id as string };
  }

  async function addRoomType(
    hotelId: string,
    name: string,
    basePrice: number,
    status: RoomTypeStatus,
  ): Promise<{ id: string }> {
    return prisma.roomType.create({
      data: {
        hotelId,
        name,
        capacity: 2,
        basePrice,
        currency: 'COP',
        status,
      },
      select: { id: true },
    });
  }

  async function postReview(hotelId: string, token: string, rating: number) {
    await request(server())
      .post(`/api/v1/hotels/${hotelId}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating })
      .expect(201);
  }

  function list(extra: Record<string, unknown> = {}) {
    return request(server())
      .get('/api/v1/hotels')
      .query({ destination: city, limit: 50, ...extra });
  }

  function ids(response: request.Response): string[] {
    return (response.body.items as Array<{ id: string }>).map((hotel) => hotel.id);
  }

  it('aplica rangos de precio solo con tipos de habitación activos', async () => {
    const middle = await list({ minPrice: 120_000, maxPrice: 200_000 }).expect(200);
    expect(ids(middle)).toEqual([hotels.b.id, hotels.c.id]);

    const high = await list({ minPrice: 480_000, maxPrice: 520_000 }).expect(200);
    expect(ids(high)).toEqual([hotels.a.id]);

    const onlyInactive = await list({ maxPrice: 60_000 }).expect(200);
    expect(ids(onlyInactive)).toEqual([]);

    const top = await list({ minPrice: 7_000_000 }).expect(200);
    expect(ids(top)).toEqual([hotels.a.id]);
  });

  it('filtra por categoría mínima y excluye hoteles sin categoría', async () => {
    expect(ids(await list({ minStarCategory: 4 }).expect(200))).toEqual([
      hotels.a.id,
      hotels.b.id,
    ]);
    expect(ids(await list({ minStarCategory: 5 }).expect(200))).toEqual([hotels.a.id]);
    expect(ids(await list({ minStarCategory: 3 }).expect(200))).toEqual([
      hotels.a.id,
      hotels.b.id,
      hotels.c.id,
    ]);
  });

  it('filtra por puntuación de huéspedes normalizada 0–10 desde las reseñas', async () => {
    expect(ids(await list({ minGuestScore: 7 }).expect(200))).toEqual([
      hotels.a.id,
      hotels.b.id,
      hotels.c.id,
    ]);
    expect(ids(await list({ minGuestScore: 8 }).expect(200))).toEqual([
      hotels.a.id,
      hotels.c.id,
    ]);
    expect(ids(await list({ minGuestScore: 9 }).expect(200))).toEqual([hotels.a.id]);
    expect(ids(await list({ minGuestScore: 10 }).expect(200))).toEqual([]);
  });

  it('aplica AND en servicios y OR en tipos de alojamiento', async () => {
    const wifiAndPool = await list({ amenities: 'WIFI,POOL' }).expect(200);
    expect(ids(wifiAndPool)).toEqual([hotels.a.id, hotels.d.id]);

    const wifiAndBreakfast = await request(server())
      .get('/api/v1/hotels')
      .query({
        destination: city,
        amenities: ['WIFI', 'BREAKFAST'],
        limit: 50,
      })
      .expect(200);
    expect(ids(wifiAndBreakfast)).toEqual([hotels.a.id, hotels.b.id]);
    expect(wifiAndBreakfast.body.pagination.totalItems).toBe(2);

    expect(ids(await list({ amenities: 'POOL,BREAKFAST' }).expect(200))).toEqual([
      hotels.a.id,
      hotels.c.id,
    ]);
    expect(ids(await list({ amenities: 'PARKING' }).expect(200))).toEqual([]);

    expect(ids(await list({ accommodationTypes: 'HOTEL,RESORT' }).expect(200))).toEqual([
      hotels.a.id,
      hotels.d.id,
    ]);
    expect(
      ids(await list({ accommodationTypes: ['APARTMENT', 'HOSTEL'] }).expect(200)),
    ).toEqual([hotels.b.id, hotels.c.id]);
  });

  it('mantiene los alias legacy propertyType, minRating y maxRating', async () => {
    expect(ids(await list({ propertyType: 'APARTMENT' }).expect(200))).toEqual([
      hotels.b.id,
    ]);
    expect(
      ids(await list({ accommodationTypes: 'HOTEL', propertyType: 'RESORT' }).expect(200)),
    ).toEqual([hotels.a.id, hotels.d.id]);

    expect(ids(await list({ minRating: 4 }).expect(200))).toEqual([
      hotels.a.id,
      hotels.c.id,
    ]);
    expect(ids(await list({ maxRating: 4 }).expect(200))).toEqual([
      hotels.b.id,
      hotels.c.id,
    ]);
    expect(ids(await list({ minRating: 4, minGuestScore: 9 }).expect(200))).toEqual([
      hotels.a.id,
    ]);
  });

  it('combina todos los filtros y conserva orden, paginación y cero duplicados', async () => {
    const combined = await list({
      accommodationTypes: 'HOTEL,RESORT',
      minPrice: 300_000,
      maxPrice: 800_000,
      minStarCategory: 5,
      minGuestScore: 9,
      amenities: 'WIFI,POOL',
      sortBy: 'rating',
      sortOrder: 'desc',
    }).expect(200);
    expect(ids(combined)).toEqual([hotels.a.id]);
    expect(combined.body.pagination.totalItems).toBe(1);

    const withAvailability = await list({
      accommodationTypes: 'HOTEL,RESORT',
      minPrice: 300_000,
      maxPrice: 800_000,
      minStarCategory: 5,
      minGuestScore: 9,
      amenities: 'WIFI,POOL',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 0,
      rooms: 1,
      sortBy: 'name',
      sortOrder: 'asc',
    }).expect(200);
    expect(ids(withAvailability)).toEqual([hotels.a.id]);

    const firstPage = await list({ page: 1, limit: 2, sortBy: 'name', sortOrder: 'asc' }).expect(
      200,
    );
    expect(ids(firstPage)).toEqual([hotels.a.id, hotels.b.id]);
    expect(firstPage.body.pagination).toMatchObject({ totalItems: 4, totalPages: 2 });

    const secondPage = await list({ page: 2, limit: 2, sortBy: 'name', sortOrder: 'asc' }).expect(
      200,
    );
    expect(ids(secondPage)).toEqual([hotels.c.id, hotels.d.id]);

    const servicesPage = await list({ amenities: 'WIFI,POOL', page: 1, limit: 1 }).expect(200);
    expect(ids(servicesPage)).toEqual([hotels.a.id]);
    expect(servicesPage.body.pagination).toMatchObject({ totalItems: 2, totalPages: 2 });
  });

  it('expone opciones reales del panel y el catálogo completo solo a ADMIN', async () => {
    const options = await request(server()).get('/api/v1/hotels/filter-options').expect(200);
    expect(
      (options.body.amenities as Array<{ code: string }>).map((amenity) => amenity.code),
    ).toEqual(['WIFI', 'POOL', 'BREAKFAST', 'PARKING', 'AIR_CONDITIONING']);
    expect(options.body.accommodationTypes).toEqual([
      HotelAccommodationType.HOTEL,
      HotelAccommodationType.APARTMENT,
      HotelAccommodationType.RESORT,
      HotelAccommodationType.HOSTEL,
    ]);
    expect(options.body.starCategories).toEqual([5, 4, 3]);
    expect(options.body.guestScoreThresholds).toEqual([7, 8, 9]);
    expect(options.body.priceRange.minPrice).toBeLessThanOrEqual(100_000);
    expect(options.body.priceRange.maxPrice).toBeGreaterThanOrEqual(7_777_000);

    await request(server()).get('/api/v1/hotels/amenity-catalog').expect(401);
    await request(server())
      .get('/api/v1/hotels/amenity-catalog')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    const catalog = await request(server())
      .get('/api/v1/hotels/amenity-catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const entries = catalog.body as Array<{
      code: string;
      name: string;
      isFilterable: boolean;
    }>;
    expect(entries.some((entry) => entry.code === 'WIFI' && entry.isFilterable)).toBe(true);
    expect(entries.some((entry) => entry.code === 'SPA' && !entry.isFilterable)).toBe(true);
    expect(entries.some((entry) => entry.code === 'RESTAURANT' && !entry.isFilterable)).toBe(true);
  });

  it('rechaza parámetros inválidos y mantiene los filtros combinables', async () => {
    for (const query of [
      { minPrice: -1 },
      { maxPrice: 'abc' },
      { minPrice: 300_000, maxPrice: 200_000 },
      { minStarCategory: 0 },
      { minStarCategory: 6 },
      { minGuestScore: 11 },
      { minGuestScore: -1 },
      { amenities: 'WIFI,DESCONOCIDA' },
      { accommodationTypes: 'CASA' },
    ]) {
      await request(server()).get('/api/v1/hotels').query(query).expect(400);
    }
  });

  it('conserva en la respuesta los alias, servicios heredados y agregados de la demo', async () => {
    const detail = await request(server())
      .get('/api/v1/hotels/a2b8d1d0-0000-4000-8000-000000000002')
      .expect(200);

    expect(detail.body).toMatchObject({
      accommodationType: 'HOTEL',
      propertyType: 'HOTEL',
      starCategory: 5,
      rating: 4.5,
      reviewCount: 2,
      priceFrom: 234_000,
      currency: 'COP',
      amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'RESTAURANT', 'BAR'],
      amenities: ['Piscina', 'Desayuno', 'Wi-Fi', 'Restaurante', 'Bar'],
    });
  });
});
