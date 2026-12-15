import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';
import {
  RESERVATION_AVAILABILITY_PROVIDER,
  type ReservationAvailabilityProvider,
  type ReservationBlock,
} from './../src/modules/rooms/availability/reservation-availability.provider.js';

const reservationBlocks: ReservationBlock[] = [];
const reservationProvider: ReservationAvailabilityProvider = {
  findActiveBlocks: async () => reservationBlocks,
};

describe('Rooms (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let userToken: string;
  let hotelId: string;

  let estandarId: string;
  let suiteId: string;
  let inactivaId: string;

  let unit101Id: string;
  let unit102Id: string;
  let unit103Id: string;
  let unit401Id: string;
  let unit501Id: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RESERVATION_AVAILABILITY_PROVIDER)
      .useValue(reservationProvider)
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
        name: `QA Hotel Rooms ${Date.now()}`,
        description: 'Hotel para pruebas de habitaciones',
        address: 'Calle Habitaciones 1',
        city: 'Bogotá',
        country: 'Colombia',
        status: 'ACTIVE',
      })
      .expect(201);
    hotelId = created.body.id as string;
  });

  afterAll(async () => {
    reservationBlocks.length = 0;
    if (hotelId) {
      await prisma.hotel.deleteMany({ where: { id: hotelId } });
    }
    await app.close();
  });

  function createRoomType(payload: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/room-types`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
  }

  function createRoomUnit(payload: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/room-units`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
  }

  function availabilityQuery(guests = 2) {
    return `/api/v1/hotels/${hotelId}/availability?checkIn=2099-01-10&checkOut=2099-01-12&guests=${guests}`;
  }

  it('expone room-types público y exige ADMIN para escribir', async () => {
    const list = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .expect(200);
    expect(list.body).toEqual([]);

    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/room-types`)
      .send({ name: 'Suite', capacity: 2, basePrice: 100000 })
      .expect(401);
    await request(app.getHttpServer())
      .post(`/api/v1/hotels/${hotelId}/room-types`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Suite', capacity: 2, basePrice: 100000 })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units`)
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('crea, valida, actualiza y elimina tipos de habitación', async () => {
    const first = await createRoomType({
      name: '  Estándar  ',
      description: '  Descripción estándar  ',
      capacity: 2,
      bedConfiguration: '1 cama doble',
      basePrice: 180000,
    }).expect(201);
    estandarId = first.body.id as string;
    expect(first.body).toMatchObject({
      name: 'Estándar',
      description: 'Descripción estándar',
      capacity: 2,
      bedConfiguration: '1 cama doble',
      basePrice: 180000,
      currency: 'COP',
      status: 'ACTIVE',
    });

    const second = await createRoomType({
      name: 'Suite',
      capacity: 4,
      basePrice: 450000.5,
    }).expect(201);
    suiteId = second.body.id as string;
    expect(second.body.basePrice).toBe(450000.5);

    const third = await createRoomType({
      name: 'Inactiva',
      capacity: 2,
      basePrice: 100000,
      status: 'INACTIVE',
    }).expect(201);
    inactivaId = third.body.id as string;

    await createRoomType({ name: 'estándar', capacity: 2, basePrice: 100000 }).expect(409);
    await createRoomType({ name: 'Otra', capacity: 0, basePrice: 100000 }).expect(400);
    await createRoomType({
      name: 'Otra',
      capacity: 2,
      basePrice: 100000,
      currency: 'CO',
    }).expect(400);
    await createRoomType({
      name: 'Otra',
      capacity: 2,
      basePrice: 100000,
      extra: 'no permitido',
    }).expect(400);

    const publicTypes = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .expect(200);
    expect(publicTypes.body.map((type: { name: string }) => type.name).sort((a: string, b: string) => a.localeCompare(b, 'es'))).toEqual([
      'Estándar',
      'Suite',
    ]);

    const adminTypes = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminTypes.body).toHaveLength(3);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/room-types/${suiteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ basePrice: 500000, bedConfiguration: '2 camas king' })
      .expect(200);
    expect(updated.body).toMatchObject({
      basePrice: 500000,
      bedConfiguration: '2 camas king',
    });

    const temporary = await createRoomType({
      name: 'Temporal',
      capacity: 1,
      basePrice: 50000,
    }).expect(201);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/${temporary.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/no-es-uuid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('crea, valida, filtra y actualiza unidades físicas', async () => {
    const unit101 = await createRoomUnit({
      roomTypeId: estandarId,
      roomNumber: ' 101 ',
      floor: 1,
    }).expect(201);
    unit101Id = unit101.body.id as string;
    expect(unit101.body).toMatchObject({
      roomTypeId: estandarId,
      roomTypeName: 'Estándar',
      roomNumber: '101',
      floor: 1,
      status: 'AVAILABLE',
    });

    const unit102 = await createRoomUnit({
      roomTypeId: estandarId,
      roomNumber: '102',
      floor: 2,
      status: 'MAINTENANCE',
    }).expect(201);
    unit102Id = unit102.body.id as string;

    const unit103 = await createRoomUnit({
      roomTypeId: estandarId,
      roomNumber: '103',
      status: 'INACTIVE',
    }).expect(201);
    unit103Id = unit103.body.id as string;
    expect(unit103.body.floor).toBeNull();

    const unit401 = await createRoomUnit({
      roomTypeId: suiteId,
      roomNumber: '401',
      floor: 4,
    }).expect(201);
    unit401Id = unit401.body.id as string;

    const unit501 = await createRoomUnit({
      roomTypeId: inactivaId,
      roomNumber: '501',
      floor: 5,
    }).expect(201);
    unit501Id = unit501.body.id as string;

    await createRoomUnit({ roomTypeId: suiteId, roomNumber: '101' }).expect(409);
    await createRoomUnit({
      roomTypeId: '00000000-0000-4000-8000-000000000000',
      roomNumber: '999',
    }).expect(400);
    await createRoomUnit({
      roomTypeId: estandarId,
      roomNumber: '104',
      status: 'ACTIVE',
    }).expect(400);

    const all = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(all.body).toHaveLength(5);

    const maintenance = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units?status=MAINTENANCE`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(maintenance.body.map((unit: { roomNumber: string }) => unit.roomNumber)).toEqual([
      '102',
    ]);

    const byType = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units?roomTypeId=${estandarId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(byType.body).toHaveLength(3);

    const search = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units?search=40`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(search.body.map((unit: { roomNumber: string }) => unit.roomNumber)).toEqual(['401']);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/room-units/${unit102Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'AVAILABLE', floor: 2 })
      .expect(200);
    expect(updated.body).toMatchObject({ status: 'AVAILABLE', floor: 2 });

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/${estandarId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/room-units/00000000-0000-4000-8000-000000000000`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ floor: 1 })
      .expect(404);
  });

  it('consulta disponibilidad informativa, capacidad y solapamientos', async () => {
    const base = await request(app.getHttpServer())
      .get(availabilityQuery(2))
      .expect(200);
    expect(base.body).toMatchObject({
      hotelId,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 2,
    });

    const names = (base.body.roomTypes as Array<{ name: string }>)
      .map((type) => type.name)
      .sort((a, b) => a.localeCompare(b, 'es'));
    expect(names).toEqual(['Estándar', 'Suite']);

    const estandar = base.body.roomTypes.find((type: { name: string }) => type.name === 'Estándar');
    const suite = base.body.roomTypes.find((type: { name: string }) => type.name === 'Suite');
    expect(estandar).toMatchObject({
      capacity: 2,
      availableUnits: 2,
      basePrice: 180000,
      currency: 'COP',
    });
    expect(suite).toMatchObject({ capacity: 4, availableUnits: 1 });

    const threeGuests = await request(app.getHttpServer())
      .get(availabilityQuery(3))
      .expect(200);
    expect(threeGuests.body.roomTypes.map((type: { name: string }) => type.name)).toEqual([
      'Suite',
    ]);

    const fiveGuests = await request(app.getHttpServer())
      .get(availabilityQuery(5))
      .expect(200);
    expect(fiveGuests.body.roomTypes).toEqual([]);

    reservationBlocks.push(
      {
        roomUnitId: unit101Id,
        checkIn: new Date(Date.UTC(2099, 0, 11)),
        checkOut: new Date(Date.UTC(2099, 0, 13)),
      },
      {
        roomUnitId: unit102Id,
        checkIn: new Date(Date.UTC(2099, 0, 9)),
        checkOut: new Date(Date.UTC(2099, 0, 10)),
      },
      {
        roomUnitId: unit401Id,
        checkIn: new Date(Date.UTC(2099, 0, 12)),
        checkOut: new Date(Date.UTC(2099, 0, 13)),
      },
    );
    try {
      const overlapping = await request(app.getHttpServer())
        .get(availabilityQuery(2))
        .expect(200);
      const estandarWithBlock = overlapping.body.roomTypes.find(
        (type: { name: string }) => type.name === 'Estándar',
      );
      const suiteWithBlock = overlapping.body.roomTypes.find(
        (type: { name: string }) => type.name === 'Suite',
      );
      expect(estandarWithBlock.availableUnits).toBe(1);
      expect(suiteWithBlock.availableUnits).toBe(1);
    } finally {
      reservationBlocks.length = 0;
    }

    await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${hotelId}/availability?checkIn=2099-02-30&checkOut=2099-03-02&guests=2`,
      )
      .expect(400);
    await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${hotelId}/availability?checkIn=2099-01-12&checkOut=2099-01-12&guests=2`,
      )
      .expect(400);
    await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${hotelId}/availability?checkIn=2000-01-01&checkOut=2000-01-03&guests=2`,
      )
      .expect(400);
    await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${hotelId}/availability?checkIn=2099-01-10&checkOut=2099-01-12&guests=0`,
      )
      .expect(400);
    await request(app.getHttpServer())
      .get(
        `/api/v1/hotels/${hotelId}/availability?checkIn=2099-01-10&checkOut=2099-01-12`,
      )
      .expect(400);
  });

  it('elimina unidades y tipos sin unidades', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-units/${unit103Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-units/${unit501Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/${inactivaId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-units/${unit401Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/${suiteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const types = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(types.body.map((type: { name: string }) => type.name)).toEqual(['Estándar']);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-types/${estandarId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-units/${unit101Id}`)
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/api/v1/hotels/${hotelId}/room-units/${unit101Id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('oculta los tipos y la disponibilidad de un hotel inactivo al público, pero no al ADMIN', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/hotels/${hotelId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .expect(404);
    await request(app.getHttpServer()).get(availabilityQuery(2)).expect(404);

    const adminTypes = await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-types`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminTypes.body.map((type: { name: string }) => type.name)).toEqual(['Estándar']);

    const adminAvailability = await request(app.getHttpServer())
      .get(availabilityQuery(2))
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminAvailability.body.roomTypes.some((type: { name: string }) => type.name === 'Estándar')).toBe(true);
  });

  it('rechaza identificadores inválidos', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/hotels/no-es-uuid/room-types')
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/hotels/${hotelId}/room-units?roomTypeId=no-es-uuid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });
});
