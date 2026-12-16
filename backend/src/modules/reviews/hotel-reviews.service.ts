import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { HotelStatus } from '../../generated/prisma/enums.js';
import type { HotelReviewQueryDto } from './dto/hotel-review-query.dto.js';
import type {
  HotelRatingAggregateDto,
  HotelReviewItemDto,
  HotelReviewMineDto,
  PaginatedHotelReviewsResponse,
  UpsertHotelReviewResponseDto,
} from './dto/hotel-review-response.dto.js';
import type { UpsertHotelReviewDto } from './dto/upsert-hotel-review.dto.js';

function normalizeComment(comment: string | null | undefined): string | null {
  if (comment === undefined || comment === null) {
    return null;
  }
  const trimmed = comment.trim();
  return trimmed.length > 0 ? trimmed : null;
}

@Injectable()
export class HotelReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea o reemplaza la reseña del usuario autenticado y recalcula los
   * agregados del hotel en la misma transacción. El bloqueo `FOR UPDATE` de
   * la fila del hotel serializa escrituras concurrentes del mismo hotel.
   */
  async upsert(
    hotelId: string,
    userId: string,
    dto: UpsertHotelReviewDto,
  ): Promise<UpsertHotelReviewResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockActiveHotel(tx, hotelId);

      const review = await tx.hotelReview.upsert({
        where: { hotelId_userId: { hotelId, userId } },
        create: {
          hotelId,
          userId,
          rating: dto.rating,
          comment: normalizeComment(dto.comment),
        },
        update: {
          rating: dto.rating,
          comment: normalizeComment(dto.comment),
        },
      });

      const hotelRating = await this.recalculateRating(tx, hotelId);

      return {
        id: review.id,
        hotelId: review.hotelId,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        hotelRating,
      };
    });
  }

  /** Listado público paginado de reseñas de un hotel activo. */
  async findAll(
    hotelId: string,
    query: HotelReviewQueryDto,
  ): Promise<PaginatedHotelReviewsResponse> {
    await this.ensureActiveHotel(hotelId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const where = { hotelId };

    const orderBy: Prisma.HotelReviewOrderByWithRelationInput[] =
      sortBy === 'rating'
        ? [{ rating: sortOrder }, { id: 'asc' }]
        : [{ createdAt: sortOrder }, { id: 'asc' }];

    const [totalItems, reviews] = await this.prisma.$transaction([
      this.prisma.hotelReview.count({ where }),
      this.prisma.hotelReview.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: { select: { firstName: true, lastName: true } },
        },
      }),
    ]);

    const items: HotelReviewItemDto[] = reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      user: {
        firstName: review.user.firstName,
        lastName: review.user.lastName,
      },
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  /** Devuelve la reseña del usuario autenticado o `null` si aún no calificó. */
  async findMine(hotelId: string, userId: string): Promise<HotelReviewMineDto | null> {
    await this.ensureActiveHotel(hotelId);

    const review = await this.prisma.hotelReview.findUnique({
      where: { hotelId_userId: { hotelId, userId } },
      select: {
        id: true,
        hotelId: true,
        rating: true,
        comment: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return review;
  }

  /** Elimina solo la reseña del usuario autenticado y recalcula los agregados. */
  async removeMine(hotelId: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockActiveHotel(tx, hotelId);

      const deleted = await tx.hotelReview.deleteMany({
        where: { hotelId, userId },
      });

      if (deleted.count === 0) {
        throw new NotFoundException('Calificación no encontrada');
      }

      await this.recalculateRating(tx, hotelId);
    });
  }

  private async ensureActiveHotel(hotelId: string): Promise<void> {
    const hotel = await this.prisma.hotel.findFirst({
      where: { id: hotelId, status: HotelStatus.ACTIVE },
      select: { id: true },
    });

    if (!hotel) {
      throw new NotFoundException('Hotel no encontrado');
    }
  }

  private async lockActiveHotel(
    tx: Prisma.TransactionClient,
    hotelId: string,
  ): Promise<void> {
    const hotels = await tx.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT "id", "status"::text AS "status"
      FROM "hotels"
      WHERE "id" = ${hotelId}::uuid
      FOR UPDATE
    `;
    const hotel = hotels[0];

    if (!hotel || hotel.status !== HotelStatus.ACTIVE) {
      throw new NotFoundException('Hotel no encontrado');
    }
  }

  private async recalculateRating(
    tx: Prisma.TransactionClient,
    hotelId: string,
  ): Promise<HotelRatingAggregateDto> {
    const aggregate = await tx.hotelReview.aggregate({
      where: { hotelId },
      _avg: { rating: true },
      _count: { _all: true },
    });

    const reviewCount = aggregate._count._all;
    const ratingAvg =
      reviewCount > 0 && aggregate._avg.rating !== null
        ? aggregate._avg.rating
        : null;

    const hotel = await tx.hotel.update({
      where: { id: hotelId },
      data: { ratingAvg, reviewCount },
      select: { ratingAvg: true, reviewCount: true },
    });

    return {
      ratingAvg: hotel.ratingAvg === null ? null : Number(hotel.ratingAvg),
      reviewCount: hotel.reviewCount,
    };
  }
}
