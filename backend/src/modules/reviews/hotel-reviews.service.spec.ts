import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { HotelStatus } from '../../generated/prisma/enums.js';
import { HotelReviewsService } from './hotel-reviews.service.js';

const hotelId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const createdAt = new Date('2026-12-16T10:00:00.000Z');
const updatedAt = new Date('2026-12-16T11:00:00.000Z');

describe('HotelReviewsService', () => {
  let service: HotelReviewsService;
  let prisma: {
    hotel: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    hotelReview: {
      count: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let tx: {
    $queryRaw: ReturnType<typeof vi.fn>;
    hotelReview: {
      upsert: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
      aggregate: ReturnType<typeof vi.fn>;
    };
    hotel: {
      update: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: hotelId, status: HotelStatus.ACTIVE }]),
      hotelReview: {
        upsert: vi.fn().mockResolvedValue({
          id: 'review-1',
          hotelId,
          userId,
          rating: 5,
          comment: 'Excelente',
          createdAt,
          updatedAt,
        }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        aggregate: vi.fn().mockResolvedValue({
          _avg: { rating: 4.5 },
          _count: { _all: 2 },
        }),
      },
      hotel: {
        update: vi.fn().mockResolvedValue({ ratingAvg: 4.5, reviewCount: 2 }),
      },
    };

    prisma = {
      hotel: {
        findFirst: vi.fn().mockResolvedValue({ id: hotelId }),
      },
      hotelReview: {
        count: vi.fn().mockResolvedValue(12),
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'review-1',
            rating: 5,
            comment: 'Excelente',
            createdAt,
            user: { firstName: 'Ana', lastName: 'Pérez' },
          },
        ]),
        findUnique: vi.fn().mockResolvedValue({
          id: 'review-1',
          hotelId,
          rating: 5,
          comment: 'Excelente',
          createdAt,
          updatedAt,
        }),
      },
      $transaction: vi.fn().mockImplementation((arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (client: unknown) => unknown)(tx);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    service = new HotelReviewsService(prisma as unknown as PrismaService);
  });

  it('crea/actualiza la reseña y recalcula los agregados en la misma transacción', async () => {
    const result = await service.upsert(hotelId, userId, {
      rating: 5,
      comment: '  Excelente  ',
    });

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.hotelReview.upsert).toHaveBeenCalledWith({
      where: { hotelId_userId: { hotelId, userId } },
      create: { hotelId, userId, rating: 5, comment: 'Excelente' },
      update: { rating: 5, comment: 'Excelente' },
    });
    expect(tx.hotelReview.aggregate).toHaveBeenCalledWith({
      where: { hotelId },
      _avg: { rating: true },
      _count: { _all: true },
    });
    expect(tx.hotel.update).toHaveBeenCalledWith({
      where: { id: hotelId },
      data: { ratingAvg: 4.5, reviewCount: 2 },
      select: { ratingAvg: true, reviewCount: true },
    });
    expect(result).toEqual({
      id: 'review-1',
      hotelId,
      rating: 5,
      comment: 'Excelente',
      createdAt,
      hotelRating: { ratingAvg: 4.5, reviewCount: 2 },
    });
  });

  it('normaliza un comentario vacío a null y no usa userId del body', async () => {
    await service.upsert(hotelId, userId, { rating: 4, comment: '   ' });

    expect(tx.hotelReview.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ userId, comment: null }),
        update: expect.objectContaining({ comment: null }),
      }),
    );
  });

  it('rechaza hoteles inexistentes o inactivos sin escribir reseñas', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ id: hotelId, status: HotelStatus.INACTIVE }]);

    await expect(service.upsert(hotelId, userId, { rating: 5 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.hotelReview.upsert).not.toHaveBeenCalled();

    tx.$queryRaw.mockResolvedValueOnce([]);

    await expect(service.removeMine(hotelId, userId)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.hotelReview.deleteMany).not.toHaveBeenCalled();
  });

  it('lista reseñas paginadas, ordenadas por fecha y solo con nombre del autor', async () => {
    const result = await service.findAll(hotelId, { page: 2, limit: 5 });

    expect(prisma.hotel.findFirst).toHaveBeenCalledWith({
      where: { id: hotelId, status: HotelStatus.ACTIVE },
      select: { id: true },
    });
    expect(prisma.hotelReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { hotelId },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: 5,
        take: 5,
      }),
    );
    expect(result.pagination).toEqual({
      page: 2,
      limit: 5,
      totalItems: 12,
      totalPages: 3,
    });
    expect(result.items).toEqual([
      {
        id: 'review-1',
        rating: 5,
        comment: 'Excelente',
        createdAt,
        user: { firstName: 'Ana', lastName: 'Pérez' },
      },
    ]);
    expect(JSON.stringify(result.items)).not.toContain('email');
    expect(JSON.stringify(result.items)).not.toContain(userId);
  });

  it('ordena por puntuación cuando se solicita y oculta hoteles inactivos', async () => {
    await service.findAll(hotelId, { sortBy: 'rating', sortOrder: 'asc' });

    expect(prisma.hotelReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ rating: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 10,
      }),
    );

    prisma.hotel.findFirst.mockResolvedValueOnce(null);
    await expect(service.findAll(hotelId, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('devuelve la reseña propia o null sin exponer datos privados', async () => {
    const mine = await service.findMine(hotelId, userId);
    expect(mine).toEqual({
      id: 'review-1',
      hotelId,
      rating: 5,
      comment: 'Excelente',
      createdAt,
      updatedAt,
    });

    prisma.hotelReview.findUnique.mockResolvedValueOnce(null);
    await expect(service.findMine(hotelId, userId)).resolves.toBeNull();
  });

  it('elimina solo la reseña propia y deja los agregados en null/0 si era la última', async () => {
    tx.hotelReview.aggregate.mockResolvedValueOnce({
      _avg: { rating: null },
      _count: { _all: 0 },
    });
    tx.hotel.update.mockResolvedValueOnce({ ratingAvg: null, reviewCount: 0 });

    await service.removeMine(hotelId, userId);

    expect(tx.hotelReview.deleteMany).toHaveBeenCalledWith({
      where: { hotelId, userId },
    });
    expect(tx.hotel.update).toHaveBeenCalledWith({
      where: { id: hotelId },
      data: { ratingAvg: null, reviewCount: 0 },
      select: { ratingAvg: true, reviewCount: true },
    });

    tx.hotelReview.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.removeMine(hotelId, userId)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.hotel.update).toHaveBeenCalledTimes(1);
  });
});
