import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service.js';
import { HotelStatus, RoomTypeStatus, RoomUnitStatus } from '../../../generated/prisma/enums.js';
import { AvailabilityService } from './availability.service.js';
import type {
  ReservationAvailabilityProvider,
  ReservationBlock,
} from './reservation-availability.provider.js';
import { rangesOverlap } from './reservation-overlap.js';

type MockFn = ReturnType<typeof vi.fn>;

const hotelId = '11111111-1111-4111-8111-111111111111';
const checkIn = '2099-01-10';
const checkOut = '2099-01-12';

function makeType(overrides: Record<string, unknown> = {}) {
  return {
    id: 'room-type-1',
    name: 'Estándar',
    capacity: 2,
    basePrice: 180000,
    currency: 'COP',
    status: RoomTypeStatus.ACTIVE,
    units: [
      { id: 'u1', status: RoomUnitStatus.AVAILABLE },
      { id: 'u2', status: RoomUnitStatus.AVAILABLE },
      { id: 'u3', status: RoomUnitStatus.MAINTENANCE },
      { id: 'u4', status: RoomUnitStatus.INACTIVE },
    ],
    ...overrides,
  };
}

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  let prisma: {
    hotel: { findUnique: MockFn };
    roomType: { findMany: MockFn };
  };
  let reservations: {
    findActiveBlocks: MockFn;
  };

  beforeEach(() => {
    prisma = {
      hotel: { findUnique: vi.fn().mockResolvedValue({ id: hotelId, status: HotelStatus.ACTIVE }) },
      roomType: { findMany: vi.fn().mockResolvedValue([makeType()]) },
    };
    reservations = { findActiveBlocks: vi.fn().mockResolvedValue([]) };

    service = new AvailabilityService(
      prisma as unknown as PrismaService,
      reservations as unknown as ReservationAvailabilityProvider,
    );
  });

  it('cuenta unidades AVAILABLE y filtra por capacidad y tipo activo', async () => {
    const result = await service.findAvailability(
      hotelId,
      { checkIn, checkOut, guests: 2 },
      false,
    );

    expect(prisma.roomType.findMany).toHaveBeenCalledWith({
      where: {
        hotelId,
        status: RoomTypeStatus.ACTIVE,
        capacity: { gte: 2 },
      },
      include: { units: { select: { id: true, status: true } } },
      orderBy: { name: 'asc' },
    });
    expect(result).toEqual({
      hotelId,
      checkIn,
      checkOut,
      guests: 2,
      rooms: 1,
      roomTypes: [
        {
          roomTypeId: 'room-type-1',
          name: 'Estándar',
          capacity: 2,
          basePrice: 180000,
          currency: 'COP',
          availableUnits: 2,
        },
      ],
    });
    expect(reservations.findActiveBlocks).toHaveBeenCalledWith(hotelId);
  });

  it('descuenta las unidades con reservas que se solapan y respeta los bordes semiabiertos', async () => {
    prisma.roomType.findMany.mockResolvedValue([
      makeType({
        units: [
          { id: 'u1', status: RoomUnitStatus.AVAILABLE },
          { id: 'u2', status: RoomUnitStatus.AVAILABLE },
          { id: 'u3', status: RoomUnitStatus.AVAILABLE },
        ],
      }),
    ]);

    const blocks: ReservationBlock[] = [
      {
        roomUnitId: 'u1',
        checkIn: new Date(Date.UTC(2099, 0, 9)),
        checkOut: new Date(Date.UTC(2099, 0, 10)),
      },
      {
        roomUnitId: 'u2',
        checkIn: new Date(Date.UTC(2099, 0, 12)),
        checkOut: new Date(Date.UTC(2099, 0, 13)),
      },
      {
        roomUnitId: 'u3',
        checkIn: new Date(Date.UTC(2099, 0, 11)),
        checkOut: new Date(Date.UTC(2099, 0, 13)),
      },
    ];
    reservations.findActiveBlocks.mockResolvedValue(blocks);

    const result = await service.findAvailability(
      hotelId,
      { checkIn, checkOut, guests: 2 },
      false,
    );

    expect(result.roomTypes[0]?.availableUnits).toBe(2);
  });

  it('aplica la regla de capacidad por habitación y unidades suficientes', async () => {
    prisma.roomType.findMany.mockResolvedValue([
      makeType({
        id: 'type-a',
        name: 'Doble',
        capacity: 2,
        units: [
          { id: 'a1', status: RoomUnitStatus.AVAILABLE },
          { id: 'a2', status: RoomUnitStatus.AVAILABLE },
        ],
      }),
      makeType({
        id: 'type-b',
        name: 'Familiar',
        capacity: 4,
        units: [{ id: 'b1', status: RoomUnitStatus.AVAILABLE }],
      }),
    ]);

    const result = await service.findAvailability(
      hotelId,
      { checkIn, checkOut, guests: 4, rooms: 2 },
      false,
    );

    expect(prisma.roomType.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ capacity: { gte: 2 } }) }),
    );
    expect(result).toMatchObject({ guests: 4, rooms: 2 });
    expect(result.roomTypes.map((type) => type.name)).toEqual(['Doble']);
  });

  it('calcula los hoteles disponibles para el catálogo con bloques de reservas superpuestos', async () => {
    prisma.roomType.findMany.mockResolvedValue([
      {
        hotelId: 'hotel-1',
        units: [
          { id: 'h1-u1', status: RoomUnitStatus.AVAILABLE },
          { id: 'h1-u2', status: RoomUnitStatus.AVAILABLE },
        ],
      },
      {
        hotelId: 'hotel-2',
        units: [
          { id: 'h2-u1', status: RoomUnitStatus.AVAILABLE },
          { id: 'h2-u2', status: RoomUnitStatus.AVAILABLE },
        ],
      },
      {
        hotelId: 'hotel-3',
        units: [{ id: 'h3-u1', status: RoomUnitStatus.AVAILABLE }],
      },
    ]);
    reservations.findActiveBlocks.mockImplementation(async (hotel: string) =>
      hotel === 'hotel-2'
        ? [
            {
              roomUnitId: 'h2-u1',
              checkIn: new Date(Date.UTC(2099, 0, 11)),
              checkOut: new Date(Date.UTC(2099, 0, 13)),
            },
          ]
        : [],
    );

    const result = await service.findAvailableHotelIds(
      ['hotel-1', 'hotel-2', 'hotel-3'],
      { checkIn, checkOut, guests: 4, rooms: 2 },
    );

    expect(prisma.roomType.findMany).toHaveBeenCalledWith({
      where: {
        hotelId: { in: ['hotel-1', 'hotel-2', 'hotel-3'] },
        status: RoomTypeStatus.ACTIVE,
        capacity: { gte: 2 },
      },
      select: {
        hotelId: true,
        units: { select: { id: true, status: true } },
      },
    });
    expect(result).toEqual(new Set(['hotel-1']));
    expect(reservations.findActiveBlocks).toHaveBeenCalledWith('hotel-1');
    expect(reservations.findActiveBlocks).toHaveBeenCalledWith('hotel-2');
    expect(reservations.findActiveBlocks).not.toHaveBeenCalledWith('hotel-3');
  });

  it('valida fechas reales, orden y que checkIn no sea anterior a hoy', async () => {
    await expect(
      service.findAvailability(hotelId, { checkIn: '2099-02-30', checkOut, guests: 2 }, false),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.findAvailability(hotelId, { checkIn, checkOut: checkIn, guests: 2 }, false),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.findAvailability(
        hotelId,
        { checkIn: '2000-01-01', checkOut: '2000-01-03', guests: 2 },
        false,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('oculta la disponibilidad de hoteles inactivos al público, pero no al ADMIN', async () => {
    prisma.hotel.findUnique.mockResolvedValue({ id: hotelId, status: HotelStatus.INACTIVE });

    await expect(
      service.findAvailability(hotelId, { checkIn, checkOut, guests: 2 }, false),
    ).rejects.toBeInstanceOf(NotFoundException);

    const result = await service.findAvailability(hotelId, { checkIn, checkOut, guests: 2 }, true);
    expect(result.roomTypes).toHaveLength(1);
  });

  it('lanza 404 si el hotel no existe', async () => {
    prisma.hotel.findUnique.mockResolvedValue(null);

    await expect(
      service.findAvailability(hotelId, { checkIn, checkOut, guests: 2 }, true),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.roomType.findMany).not.toHaveBeenCalled();
  });
});

describe('rangesOverlap', () => {
  const range = (start: number, end: number) => ({
    checkIn: new Date(Date.UTC(2099, 0, start)),
    checkOut: new Date(Date.UTC(2099, 0, end)),
  });

  it('solapa intervalos semiabiertos [checkIn, checkOut)', () => {
    expect(rangesOverlap(range(10, 12), range(9, 11))).toBe(true);
    expect(rangesOverlap(range(10, 12), range(11, 13))).toBe(true);
    expect(rangesOverlap(range(10, 12), range(10, 12))).toBe(true);
    expect(rangesOverlap(range(10, 12), range(12, 14))).toBe(false);
    expect(rangesOverlap(range(10, 12), range(8, 10))).toBe(false);
  });
});
