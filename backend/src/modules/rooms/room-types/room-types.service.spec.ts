import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { HotelStatus, RoomTypeStatus } from '../../../generated/prisma/enums.js';
import { RoomTypesService } from './room-types.service.js';

type MockFn = ReturnType<typeof vi.fn>;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const hotelId = '11111111-1111-4111-8111-111111111111';
const roomTypeId = '22222222-2222-4222-8222-222222222222';

function makeRoomType(overrides: Record<string, unknown> = {}) {
  return {
    id: roomTypeId,
    hotelId,
    name: 'Estándar',
    description: 'Descripción',
    capacity: 2,
    bedConfiguration: '1 cama doble',
    basePrice: 180000,
    currency: 'COP',
    status: RoomTypeStatus.ACTIVE,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

describe('RoomTypesService', () => {
  let service: RoomTypesService;
  let prisma: {
    hotel: { findUnique: MockFn };
    roomType: {
      findMany: MockFn;
      findFirst: MockFn;
      create: MockFn;
      update: MockFn;
      deleteMany: MockFn;
    };
  };

  beforeEach(() => {
    prisma = {
      hotel: { findUnique: vi.fn() },
      roomType: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
    };
    service = new RoomTypesService(prisma as unknown as PrismaService);
  });

  describe('findAll', () => {
    it('lista solo tipos activos para el público', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId, status: HotelStatus.ACTIVE });
      prisma.roomType.findMany.mockResolvedValue([makeRoomType()]);

      const result = await service.findAll(hotelId, false);

      expect(prisma.roomType.findMany).toHaveBeenCalledWith({
        where: { hotelId, status: RoomTypeStatus.ACTIVE },
        orderBy: { name: 'asc' },
      });
      expect(result[0]).toMatchObject({
        id: roomTypeId,
        name: 'Estándar',
        basePrice: 180000,
        status: RoomTypeStatus.ACTIVE,
      });
    });

    it('incluye tipos inactivos para el ADMIN y oculta hoteles inactivos al público', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId, status: HotelStatus.INACTIVE });
      prisma.roomType.findMany.mockResolvedValue([
        makeRoomType({ status: RoomTypeStatus.INACTIVE }),
      ]);

      await expect(service.findAll(hotelId, false)).rejects.toBeInstanceOf(NotFoundException);

      const result = await service.findAll(hotelId, true);
      expect(prisma.roomType.findMany).toHaveBeenCalledWith({
        where: { hotelId },
        orderBy: { name: 'asc' },
      });
      expect(result).toHaveLength(1);
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.findAll(hotelId, false)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('normaliza los campos y usa los valores por defecto', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.create.mockResolvedValue(makeRoomType({ name: 'Suite' }));

      const result = await service.create(hotelId, {
        name: '  Suite  ',
        description: '  Amplia  ',
        capacity: 4,
        bedConfiguration: '  King  ',
        basePrice: 450000,
      });

      expect(prisma.roomType.findFirst).toHaveBeenCalledWith({
        where: {
          hotelId,
          name: { equals: 'Suite', mode: 'insensitive' },
        },
        select: { id: true },
      });
      expect(prisma.roomType.create).toHaveBeenCalledWith({
        data: {
          hotelId,
          name: 'Suite',
          description: 'Amplia',
          capacity: 4,
          bedConfiguration: 'King',
          basePrice: 450000,
          currency: 'COP',
          status: RoomTypeStatus.ACTIVE,
        },
      });
      expect(result.name).toBe('Suite');
    });

    it('rechaza nombres duplicados dentro del hotel', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue({ id: 'otro-tipo' });

      await expect(
        service.create(hotelId, { name: 'Suite', capacity: 4, basePrice: 450000 }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.roomType.create).not.toHaveBeenCalled();
    });

    it('mapea la violación única de Prisma a 409', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue(null);
      prisma.roomType.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.create(hotelId, { name: 'Suite', capacity: 4, basePrice: 450000 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(
        service.create(hotelId, { name: 'Suite', capacity: 4, basePrice: 450000 }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.roomType.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('actualiza los campos indicados', async () => {
      prisma.roomType.findFirst.mockResolvedValue(makeRoomType());
      prisma.roomType.update.mockResolvedValue(
        makeRoomType({ capacity: 3, status: RoomTypeStatus.INACTIVE }),
      );

      const result = await service.update(hotelId, roomTypeId, {
        capacity: 3,
        status: RoomTypeStatus.INACTIVE,
      });

      expect(prisma.roomType.update).toHaveBeenCalledWith({
        where: { id: roomTypeId },
        data: { capacity: 3, status: RoomTypeStatus.INACTIVE },
      });
      expect(result.capacity).toBe(3);
    });

    it('rechaza un nombre duplicado al editar', async () => {
      prisma.roomType.findFirst
        .mockResolvedValueOnce(makeRoomType())
        .mockResolvedValueOnce({ id: 'otro-tipo' });

      await expect(
        service.update(hotelId, roomTypeId, { name: 'Suite' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.roomType.update).not.toHaveBeenCalled();
    });

    it('devuelve el tipo actual si no hay cambios', async () => {
      const existing = makeRoomType();
      prisma.roomType.findFirst.mockResolvedValue(existing);

      const result = await service.update(hotelId, roomTypeId, {});

      expect(prisma.roomType.update).not.toHaveBeenCalled();
      expect(result.id).toBe(existing.id);
    });

    it('lanza 404 si el tipo no pertenece al hotel', async () => {
      prisma.roomType.findFirst.mockResolvedValue(null);

      await expect(service.update(hotelId, roomTypeId, { capacity: 3 })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('bloquea el borrado si tiene unidades asociadas', async () => {
      prisma.roomType.findFirst.mockResolvedValue({ id: roomTypeId });
      prisma.roomType.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.remove(hotelId, roomTypeId)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('elimina el tipo cuando no tiene unidades', async () => {
      prisma.roomType.findFirst.mockResolvedValue({ id: roomTypeId });
      prisma.roomType.deleteMany.mockResolvedValue({ count: 1 });

      await service.remove(hotelId, roomTypeId);

      expect(prisma.roomType.deleteMany).toHaveBeenCalledWith({
        where: { id: roomTypeId, hotelId, units: { none: {} } },
      });
    });

    it('lanza 404 si el tipo no existe en el hotel', async () => {
      prisma.roomType.findFirst.mockResolvedValue(null);

      await expect(service.remove(hotelId, roomTypeId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.roomType.deleteMany).not.toHaveBeenCalled();
    });
  });
});
