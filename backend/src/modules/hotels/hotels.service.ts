import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { HotelStatus } from '../../generated/prisma/enums.js';
import { CloudinaryService } from '../hotel-photos/cloudinary.service.js';
import type { CreateHotelDto } from './dto/create-hotel.dto.js';
import { toHotelResponse } from './dto/hotel-response.dto.js';
import type { HotelResponseDto, PaginatedHotelsResponse } from './dto/hotel-response.dto.js';
import type { HotelQueryDto } from './dto/hotel-query.dto.js';
import type { UpdateHotelStatusDto } from './dto/update-hotel-status.dto.js';
import type { UpdateHotelDto } from './dto/update-hotel.dto.js';

function normalizeDescription(description: string | null | undefined): string | null {
  if (description === undefined || description === null) {
    return null;
  }
  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}

@Injectable()
export class HotelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async create(dto: CreateHotelDto): Promise<HotelResponseDto> {
    const hotel = await this.prisma.hotel.create({
      data: {
        name: dto.name.trim(),
        description: normalizeDescription(dto.description),
        address: dto.address.trim(),
        city: dto.city.trim(),
        country: dto.country.trim(),
        status: dto.status ?? HotelStatus.ACTIVE,
      },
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

    const where = {
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      ...(isAdmin
        ? query.status
          ? { status: query.status }
          : {}
        : { status: HotelStatus.ACTIVE }),
    };

    const [hotels, totalItems] = await this.prisma.$transaction([
      this.prisma.hotel.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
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
    const hotel = await this.prisma.hotel.findUnique({ where: { id } });

    if (!hotel || (!isAdmin && hotel.status !== HotelStatus.ACTIVE)) {
      throw new NotFoundException('Hotel no encontrado');
    }

    return toHotelResponse(hotel);
  }

  async update(id: string, dto: UpdateHotelDto): Promise<HotelResponseDto> {
    const existing = await this.prisma.hotel.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const data: {
      name?: string;
      description?: string | null;
      address?: string;
      city?: string;
      country?: string;
    } = {};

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

    if (Object.keys(data).length === 0) {
      return toHotelResponse(existing);
    }

    const hotel = await this.prisma.hotel.update({ where: { id }, data });
    return toHotelResponse(hotel);
  }

  async updateStatus(id: string, dto: UpdateHotelStatusDto): Promise<HotelResponseDto> {
    const existing = await this.prisma.hotel.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const hotel = await this.prisma.hotel.update({
      where: { id },
      data: { status: dto.status },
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
}
