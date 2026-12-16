import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  HotelAccommodationType,
  HotelStatus,
  RoomTypeStatus,
} from '../../generated/prisma/enums.js';
import { CloudinaryService } from '../hotel-photos/cloudinary.service.js';
import { AvailabilityService } from '../rooms/availability/availability.service.js';
import {
  FILTERABLE_AMENITY_CODES,
  GUEST_SCORE_THRESHOLDS,
  STAR_CATEGORY_THRESHOLDS,
} from './amenity.constants.js';
import type { CreateHotelDto } from './dto/create-hotel.dto.js';
import type {
  HotelAmenityCatalogEntryDto,
  HotelFilterOptionsResponseDto,
} from './dto/hotel-filter-options.dto.js';
import { toHotelResponse } from './dto/hotel-response.dto.js';
import type { HotelResponseDto, PaginatedHotelsResponse } from './dto/hotel-response.dto.js';
import type { HotelQueryDto } from './dto/hotel-query.dto.js';
import type { UpdateHotelStatusDto } from './dto/update-hotel-status.dto.js';
import type { UpdateHotelDto } from './dto/update-hotel.dto.js';

interface ResolvedAmenity {
  amenityId: string;
  sortOrder: number;
}

function normalizeDescription(description: string | null | undefined): string | null {
  if (description === undefined || description === null) {
    return null;
  }
  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function uniqueValues<T>(values: T[]): T[] {
  return [...new Set(values)];
}

@Injectable()
export class HotelsService {
  private readonly cardInclude = {
    photos: {
      select: { url: true },
      orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
      take: 1,
    },
    roomTypes: {
      where: { status: RoomTypeStatus.ACTIVE },
      select: { basePrice: true, currency: true },
      orderBy: { basePrice: 'asc' as const },
      take: 1,
    },
    hotelAmenities: {
      include: { amenity: { select: { code: true, name: true } } },
      orderBy: { sortOrder: 'asc' as const },
    },
  } satisfies Prisma.HotelInclude;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  async create(dto: CreateHotelDto): Promise<HotelResponseDto> {
    const amenityRelations = await this.resolveAmenityRelations(
      dto.amenityCodes,
      dto.amenities,
    );
    const accommodationType = this.resolveAccommodationType(
      dto.accommodationType,
      dto.propertyType,
      HotelAccommodationType.HOTEL,
    );
    const data: Prisma.HotelUncheckedCreateInput = {
      name: dto.name.trim(),
      description: normalizeDescription(dto.description),
      address: dto.address.trim(),
      city: dto.city.trim(),
      country: dto.country.trim(),
      accommodationType,
      starCategory: dto.starCategory ?? null,
      status: dto.status ?? HotelStatus.ACTIVE,
      ...(amenityRelations && amenityRelations.length > 0
        ? { hotelAmenities: { create: amenityRelations } }
        : {}),
    };

    const hotel = await this.prisma.hotel.create({
      data,
      include: this.cardInclude,
    });

    return toHotelResponse(hotel);
  }

  /**
   * Lista hoteles paginados.
   * - Público: siempre solo ACTIVE y no puede filtrar por INACTIVE.
   * - ADMIN: puede filtrar por estado; si no lo indica, ve todos.
   */
  async findAll(query: HotelQueryDto, isAdmin: boolean): Promise<PaginatedHotelsResponse> {
    if (!isAdmin && query.status && query.status !== HotelStatus.ACTIVE) {
      throw new BadRequestException(
        'El filtro de estado solo está disponible para administradores',
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();
    const city = query.city?.trim();
    const destination = query.destination?.trim();
    const checkIn = query.checkIn?.trim();
    const checkOut = query.checkOut?.trim();
    const adults = query.adults ?? 1;
    const children = query.children ?? 0;
    const rooms = query.rooms ?? 1;
    const minRating = query.minRating;
    const maxRating = query.maxRating;
    const minPrice = query.minPrice;
    const maxPrice = query.maxPrice;
    const minStarCategory = query.minStarCategory;
    const minGuestScore = query.minGuestScore;
    const sortBy = query.sortBy ?? 'name';
    const sortOrder = query.sortOrder ?? 'asc';

    if (Boolean(checkIn) !== Boolean(checkOut)) {
      throw new BadRequestException('checkIn y checkOut deben enviarse juntos');
    }
    if (minRating !== undefined && maxRating !== undefined && minRating > maxRating) {
      throw new BadRequestException('minRating no puede ser mayor que maxRating');
    }
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new BadRequestException('minPrice no puede ser mayor que maxPrice');
    }

    const requestedTypes = uniqueValues([
      ...(query.accommodationTypes ?? []),
      ...(query.propertyType ? [query.propertyType] : []),
    ]);
    const requestedAmenities = uniqueValues(query.amenities ?? []);

    let effectiveMinRating = minRating;
    if (minGuestScore !== undefined) {
      const guestRatingOnFiveScale = minGuestScore / 2;
      effectiveMinRating =
        effectiveMinRating === undefined
          ? guestRatingOnFiveScale
          : Math.max(effectiveMinRating, guestRatingOnFiveScale);
    }

    const where: Prisma.HotelWhereInput = {
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
      ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
      ...(destination
        ? {
            OR: [
              { name: { contains: destination, mode: 'insensitive' } },
              { city: { contains: destination, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(requestedTypes.length > 0
        ? { accommodationType: { in: requestedTypes } }
        : {}),
      ...(minStarCategory !== undefined
        ? { starCategory: { gte: minStarCategory } }
        : {}),
      ...(effectiveMinRating !== undefined || maxRating !== undefined
        ? {
            ratingAvg: {
              ...(effectiveMinRating !== undefined ? { gte: effectiveMinRating } : {}),
              ...(maxRating !== undefined ? { lte: maxRating } : {}),
            },
          }
        : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            roomTypes: {
              some: {
                status: RoomTypeStatus.ACTIVE,
                basePrice: {
                  ...(minPrice !== undefined ? { gte: minPrice } : {}),
                  ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
                },
              },
            },
          }
        : {}),
      ...(isAdmin
        ? query.status
          ? { status: query.status }
          : {}
        : { status: HotelStatus.ACTIVE }),
      ...(requestedAmenities.length > 0
        ? {
            AND: requestedAmenities.map((code) => ({
              hotelAmenities: { some: { amenity: { code } } },
            })),
          }
        : {}),
    };

    const orderBy: Prisma.HotelOrderByWithRelationInput[] =
      sortBy === 'rating'
        ? [{ ratingAvg: { sort: sortOrder, nulls: 'last' } }, { id: 'asc' }]
        : sortBy === 'city'
          ? [{ city: sortOrder }, { id: 'asc' }]
          : sortBy === 'createdAt'
            ? [{ createdAt: sortOrder }, { id: 'asc' }]
            : [{ name: sortOrder }, { id: 'asc' }];

    if (checkIn && checkOut) {
      // La disponibilidad debe filtrarse antes de paginar: no basta con
      // aplicar el filtro sobre la página ya recortada.
      const candidates = await this.prisma.hotel.findMany({
        where,
        orderBy,
        select: { id: true },
      });
      const availableHotelIds = await this.availabilityService.findAvailableHotelIds(
        candidates.map((hotel) => hotel.id),
        {
          checkIn,
          checkOut,
          guests: adults + children,
          rooms,
        },
      );
      const filteredIds = candidates
        .map((hotel) => hotel.id)
        .filter((id) => availableHotelIds.has(id));
      const totalItems = filteredIds.length;
      const skip = (page - 1) * limit;
      const pageIds = filteredIds.slice(skip, skip + limit);
      const pageHotels =
        pageIds.length > 0
          ? await this.prisma.hotel.findMany({
              where: { id: { in: pageIds } },
              include: this.cardInclude,
            })
          : [];
      const hotelsById = new Map(pageHotels.map((hotel) => [hotel.id, hotel]));

      return {
        items: pageIds.flatMap((id) => {
          const hotel = hotelsById.get(id);
          return hotel ? [toHotelResponse(hotel)] : [];
        }),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit),
        },
      };
    }

    const [hotels, totalItems] = await this.prisma.$transaction([
      this.prisma.hotel.findMany({
        where,
        include: this.cardInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.hotel.count({ where }),
    ]);

    return {
      items: hotels.map((hotel) => toHotelResponse(hotel)),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  async findOne(id: string, isAdmin: boolean): Promise<HotelResponseDto> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id },
      include: this.cardInclude,
    });

    if (!hotel || (!isAdmin && hotel.status !== HotelStatus.ACTIVE)) {
      throw new NotFoundException('Hotel no encontrado');
    }

    return toHotelResponse(hotel);
  }

  /** Ciudades distintas de los hoteles activos, para el filtro público del catálogo. */
  async findCities(): Promise<string[]> {
    const hotels = await this.prisma.hotel.findMany({
      where: { status: HotelStatus.ACTIVE },
      select: { city: true },
    });

    const uniqueCities = new Map<string, string>();
    for (const hotel of hotels) {
      const city = hotel.city.trim();
      if (!city) {
        continue;
      }
      const key = city.toLocaleLowerCase('es');
      if (!uniqueCities.has(key)) {
        uniqueCities.set(key, city);
      }
    }

    return [...uniqueCities.values()].sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' }),
    );
  }

  /** Rango de precios y catálogo filtrable, sin valores fijos en frontend. */
  async findFilterOptions(): Promise<HotelFilterOptionsResponseDto> {
    const [priceAggregate, amenities] = await this.prisma.$transaction([
      this.prisma.roomType.aggregate({
        where: {
          status: RoomTypeStatus.ACTIVE,
          hotel: { status: HotelStatus.ACTIVE },
        },
        _min: { basePrice: true },
        _max: { basePrice: true },
      }),
      this.prisma.amenity.findMany({
        where: { isFilterable: true },
        select: { code: true, name: true },
      }),
    ]);

    const minimum = priceAggregate._min.basePrice;
    const maximum = priceAggregate._max.basePrice;
    const order = new Map(
      FILTERABLE_AMENITY_CODES.map((code, index) => [code, index] as const),
    );
    const orderedAmenities = [...amenities].sort(
      (a, b) =>
        (order.get(a.code as (typeof FILTERABLE_AMENITY_CODES)[number]) ?? 99) -
        (order.get(b.code as (typeof FILTERABLE_AMENITY_CODES)[number]) ?? 99),
    );

    return {
      priceRange: {
        minPrice: minimum === null ? null : Number(minimum),
        maxPrice: maximum === null ? null : Number(maximum),
      },
      amenities: orderedAmenities,
      accommodationTypes: Object.values(
        HotelAccommodationType,
      ) as HotelAccommodationType[],
      starCategories: [...STAR_CATEGORY_THRESHOLDS],
      guestScoreThresholds: [...GUEST_SCORE_THRESHOLDS],
    };
  }

  /** Catálogo completo (incluye servicios heredados) para el formulario admin. */
  async findAmenityCatalog(): Promise<HotelAmenityCatalogEntryDto[]> {
    return this.prisma.amenity.findMany({
      orderBy: { name: 'asc' },
      select: { code: true, name: true, isFilterable: true },
    });
  }

  async update(id: string, dto: UpdateHotelDto): Promise<HotelResponseDto> {
    const existing = await this.prisma.hotel.findUnique({
      where: { id },
      include: this.cardInclude,
    });

    if (!existing) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const amenityRelations = await this.resolveAmenityRelations(
      dto.amenityCodes,
      dto.amenities,
    );
    const nextAccommodationType = this.resolveAccommodationType(
      dto.accommodationType,
      dto.propertyType,
    );
    const data: Prisma.HotelUncheckedUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      data.description = normalizeDescription(dto.description);
    }
    if (dto.address !== undefined) {
      data.address = dto.address.trim();
    }
    if (dto.city !== undefined) {
      data.city = dto.city.trim();
    }
    if (dto.country !== undefined) {
      data.country = dto.country.trim();
    }
    if (nextAccommodationType !== undefined) {
      data.accommodationType = nextAccommodationType;
    }
    if (dto.starCategory !== undefined) {
      data.starCategory = dto.starCategory;
    }
    if (amenityRelations !== undefined) {
      data.hotelAmenities = {
        deleteMany: {},
        create: amenityRelations,
      };
    }

    if (Object.keys(data).length === 0) {
      return toHotelResponse(existing);
    }

    const hotel = await this.prisma.hotel.update({
      where: { id },
      data,
      include: this.cardInclude,
    });
    return toHotelResponse(hotel);
  }

  async updateStatus(id: string, dto: UpdateHotelStatusDto): Promise<HotelResponseDto> {
    const existing = await this.prisma.hotel.findUnique({
      where: { id },
      include: this.cardInclude,
    });

    if (!existing) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const hotel = await this.prisma.hotel.update({
      where: { id },
      data: { status: dto.status },
      include: this.cardInclude,
    });

    return toHotelResponse(hotel);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.prisma.hotel.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Hotel no encontrado');
    }

    // Las fotos se eliminan en cascada en la base; sus binarios se borran de Cloudinary.
    const photos = await this.prisma.hotelPhoto.findMany({
      where: { hotelId: id },
      select: { publicId: true },
    });

    if (photos.length > 0) {
      await this.cloudinaryService.deleteImages(photos.map((photo) => photo.publicId));
    }

    await this.prisma.hotel.delete({ where: { id } });
  }

  private resolveAccommodationType(
    accommodationType: HotelAccommodationType | undefined,
    legacyPropertyType: HotelAccommodationType | undefined,
    fallback: HotelAccommodationType,
  ): HotelAccommodationType;
  private resolveAccommodationType(
    accommodationType: HotelAccommodationType | undefined,
    legacyPropertyType: HotelAccommodationType | undefined,
  ): HotelAccommodationType | undefined;
  private resolveAccommodationType(
    accommodationType: HotelAccommodationType | undefined,
    legacyPropertyType: HotelAccommodationType | undefined,
    fallback?: HotelAccommodationType,
  ): HotelAccommodationType | undefined {
    if (
      accommodationType !== undefined &&
      legacyPropertyType !== undefined &&
      accommodationType !== legacyPropertyType
    ) {
      throw new BadRequestException(
        'accommodationType y propertyType no pueden diferir',
      );
    }

    return accommodationType ?? legacyPropertyType ?? fallback;
  }

  /**
   * Resuelve códigos nuevos o nombres/códigos legados contra el catálogo.
   * Todos los textos deben existir; no se crean servicios implícitamente.
   */
  private async resolveAmenityRelations(
    amenityCodes: string[] | undefined,
    legacyAmenities: string[] | undefined,
  ): Promise<ResolvedAmenity[] | undefined> {
    if (amenityCodes === undefined && legacyAmenities === undefined) {
      return undefined;
    }

    const catalog = await this.prisma.amenity.findMany({
      select: { id: true, code: true, name: true },
    });
    const byCode = new Map(catalog.map((amenity) => [amenity.code.toUpperCase(), amenity.id]));
    const byName = new Map(
      catalog.map((amenity) => [
        amenity.name.trim().toLocaleLowerCase('es'),
        amenity.id,
      ]),
    );
    const resolvedIds: string[] = [];
    const unknown: string[] = [];

    const addAmenity = (raw: string, preferCode: boolean): void => {
      const label = raw.trim();
      if (!label) {
        return;
      }
      const id = preferCode
        ? byCode.get(label.toUpperCase())
        : (byCode.get(label.toUpperCase()) ??
          byName.get(label.toLocaleLowerCase('es')));
      if (!id) {
        unknown.push(label);
        return;
      }
      if (!resolvedIds.includes(id)) {
        resolvedIds.push(id);
      }
    };

    for (const code of amenityCodes ?? []) {
      addAmenity(code, true);
    }
    for (const amenity of legacyAmenities ?? []) {
      addAmenity(amenity, false);
    }

    if (unknown.length > 0) {
      throw new BadRequestException(
        `Amenidades desconocidas: ${uniqueValues(unknown).join(', ')}`,
      );
    }

    return resolvedIds.map((amenityId, sortOrder) => ({ amenityId, sortOrder }));
  }
}
