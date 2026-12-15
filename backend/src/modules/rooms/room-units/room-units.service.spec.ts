import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { RoomUnitStatus } from '../../../generated/prisma/enums.js';
import { RoomUnitsService } from './room-units.service.js';

type MockFn = ReturnType<typeof vi.fn>;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const hotelId = '11111111-1111-4111-8111-111111111111';
const roomTypeId = '22222222-2222-4222-8222-222222222222';
const unitId = '33333333-3333-4333-8333-333333333333';

function makeUnit(overrides: Record<string, unknown> = {}) {
  return {
    id: unitId,
    hotelId,
    roomTypeId,
    roomNumber: '101',
    floor: 1,
    status: RoomUnitStatus.AVAILABLE,
    createdAt,
    updatedAt: createdAt,
    roomType: { name: 'Estándar' },
    ...overrides,
  };
}

describe('RoomUnitsService', () => {
  let service: RoomUnitsService;
  let prisma: {
    hotel: { findUnique: MockFn };
    roomType: { findFirst: MockFn };
    roomUnit: {
      findMany: MockFn;
      findFirst: MockFn;
      create: MockFn;
      update: MockFn;
      delete: MockFn;
    };
  };

  beforeEach(() => {
    prisma = {
      hotel: { findUnique: vi.fn() },
      roomType: { findFirst: vi.fn() },
      roomUnit: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new RoomUnitsService(prisma as unknown as PrismaService);
  });

  describe('findAll', () => {
    it('aplica los filtros y devuelve el nombre del tipo', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomUnit.findMany.mockResolvedValue([makeUnit()]);

      const result = await service.findAll(hotelId, {
        roomTypeId,
        status: RoomUnitStatus.MAINTENANCE,
        search: '10',
      });

      expect(prisma.roomUnit.findMany).toHaveBeenCalledWith({
        where: {
          hotelId,
          roomTypeId,
          status: RoomUnitStatus.MAINTENANCE,
          roomNumber: { contains: '10', mode: 'insensitive' },
        },
        include: { roomType: { select: { name: true } } },
        orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
      });
      expect(result[0]).toMatchObject({
        id: unitId,
        roomTypeName: 'Estándar',
        roomNumber: '101',
        floor: 1,
        status: RoomUnitStatus.AVAILABLE,
      });
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.findAll(hotelId, {})).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('normaliza el número y usa los valores por defecto', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue({ id: roomTypeId });
      prisma.roomUnit.create.mockResolvedValue(
        makeUnit({ roomNumber: '101', floor: null }),
      );

      const result = await service.create(hotelId, {
        roomTypeId,
        roomNumber: '  101  ',
      });

      expect(prisma.roomUnit.findFirst).toHaveBeenCalledWith({
        where: {
          hotelId,
          roomNumber: { equals: '101', mode: 'insensitive' },
        },
        select: { id: true },
      });
      expect(prisma.roomUnit.create).toHaveBeenCalledWith({
        data: {
          hotelId,
          roomTypeId,
          roomNumber: '101',
          floor: null,
          status: RoomUnitStatus.AVAILABLE,
        },
        include: { roomType: { select: { name: true } } },
      });
      expect(result.roomTypeName).toBe('Estándar');
    });

    it('rechaza un tipo de habitación que no pertenece al hotel', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue(null);

      await expect(
        service.create(hotelId, { roomTypeId, roomNumber: '101' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.roomUnit.create).not.toHaveBeenCalled();
    });

    it('rechaza un número de habitación duplicado', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue({ id: roomTypeId });
      prisma.roomUnit.findFirst.mockResolvedValue({ id: 'unidad-existente' });

      await expect(
        service.create(hotelId, { roomTypeId, roomNumber: '101' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.roomUnit.create).not.toHaveBeenCalled();
    });

    it('mapea la violación única de Prisma a 409', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.roomType.findFirst.mockResolvedValue({ id: roomTypeId });
      prisma.roomUnit.findFirst.mockResolvedValue(null);
      prisma.roomUnit.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.create(hotelId, { roomTypeId, roomNumber: '101' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('actualiza estado y piso', async () => {
      prisma.roomUnit.findFirst.mockResolvedValue(makeUnit());
      prisma.roomUnit.update.mockResolvedValue(
        makeUnit({ status: RoomUnitStatus.MAINTENANCE, floor: 2 }),
      );

      const result = await service.update(hotelId, unitId, {
        status: RoomUnitStatus.MAINTENANCE,
        floor: 2,
      });

      expect(prisma.roomUnit.update).toHaveBeenCalledWith({
        where: { id: unitId },
        data: { floor: 2, status: RoomUnitStatus.MAINTENANCE },
        include: { roomType: { select: { name: true } } },
      });
      expect(result.status).toBe(RoomUnitStatus.MAINTENANCE);
    });

    it('verifica el tipo y la unicidad al cambiarlos', async () => {
      prisma.roomUnit.findFirst
        .mockResolvedValueOnce(makeUnit())
        .mockResolvedValueOnce({ id: 'unidad-existente' })
        .mockResolvedValueOnce(makeUnit());

      await expect(
        service.update(hotelId, unitId, { roomNumber: '102' }),
      ).rejects.toBeInstanceOf(ConflictException);

      prisma.roomType.findFirst.mockResolvedValue(null);
      await expect(
        service.update(hotelId, unitId, { roomTypeId: 'otro-tipo' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('devuelve la unidad actual si no hay cambios', async () => {
      const existing = makeUnit();
      prisma.roomUnit.findFirst.mockResolvedValue(existing);

      const result = await service.update(hotelId, unitId, {});

      expect(prisma.roomUnit.update).not.toHaveBeenCalled();
      expect(result.id).toBe(existing.id);
    });

    it('lanza 404 si la unidad no existe en el hotel', async () => {
      prisma.roomUnit.findFirst.mockResolvedValue(null);

      await expect(
        service.update(hotelId, unitId, { floor: 2 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('elimina la unidad existente', async () => {
      prisma.roomUnit.findFirst.mockResolvedValue({ id: unitId });

      await service.remove(hotelId, unitId);

      expect(prisma.roomUnit.delete).toHaveBeenCalledWith({ where: { id: unitId } });
    });

    it('lanza 404 si la unidad no existe en el hotel', async () => {
      prisma.roomUnit.findFirst.mockResolvedValue(null);

      await expect(service.remove(hotelId, unitId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.roomUnit.delete).not.toHaveBeenCalled();
    });
  });
});
