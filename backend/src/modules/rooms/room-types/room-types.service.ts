import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import { HotelStatus, RoomTypeStatus } from '../../../generated/prisma/enums.js';
import type { CreateRoomTypeDto } from '../dto/create-room-type.dto.js';
import {
  toRoomTypeResponse,
  type RoomTypeResponseDto,
} from '../dto/room-type-response.dto.js';
import type { UpdateRoomTypeDto } from '../dto/update-room-type.dto.js';
import { isUniqueConstraintError, normalizeNullableText } from '../rooms.utils.js';

type RoomTypeUpdateData = {
  name?: string;
  description?: string | null;
  capacity?: number;
  bedConfiguration?: string | null;
  basePrice?: number;
  currency?: string;
  status?: RoomTypeStatus;
};

@Injectable()
export class RoomTypesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Catálogo público: solo tipos ACTIVE de hoteles ACTIVE. ADMIN ve todo. */
  async findAll(hotelId: string, isAdmin: boolean): Promise<RoomTypeResponseDto[]> {
    await this.ensureHotelVisible(hotelId, isAdmin);

    const roomTypes = await this.prisma.roomType.findMany({
      where: {
        hotelId,
        ...(isAdmin ? {} : { status: RoomTypeStatus.ACTIVE }),
      },
      orderBy: { name: 'asc' },
    });

    return roomTypes.map((roomType) => toRoomTypeResponse(roomType));
  }

  async create(hotelId: string, dto: CreateRoomTypeDto): Promise<RoomTypeResponseDto> {
    await this.ensureHotelExists(hotelId);

    const name = dto.name.trim();
    await this.ensureNameAvailable(hotelId, name);

    try {
      const roomType = await this.prisma.roomType.create({
        data: {
          hotelId,
          name,
          description: normalizeNullableText(dto.description),
          capacity: dto.capacity,
          bedConfiguration: normalizeNullableText(dto.bedConfiguration),
          basePrice: dto.basePrice,
          currency: dto.currency ?? 'COP',
          status: dto.status ?? RoomTypeStatus.ACTIVE,
        },
      });

      return toRoomTypeResponse(roomType);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Ya existe un tipo de habitación con ese nombre en el hotel',
        );
      }
      throw error;
    }
  }

  async update(
    hotelId: string,
    roomTypeId: string,
    dto: UpdateRoomTypeDto,
  ): Promise<RoomTypeResponseDto> {
    const existing = await this.prisma.roomType.findFirst({
      where: { id: roomTypeId, hotelId },
    });

    if (!existing) {
      throw new NotFoundException('Tipo de habitación no encontrado');
    }

    const data: RoomTypeUpdateData = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      await this.ensureNameAvailable(hotelId, name, roomTypeId);
      data.name = name;
    }
    if (dto.description !== undefined) {
      data.description = normalizeNullableText(dto.description);
    }
    if (dto.capacity !== undefined) {
      data.capacity = dto.capacity;
    }
    if (dto.bedConfiguration !== undefined) {
      data.bedConfiguration = normalizeNullableText(dto.bedConfiguration);
    }
    if (dto.basePrice !== undefined) {
      data.basePrice = dto.basePrice;
    }
    if (dto.currency !== undefined) {
      data.currency = dto.currency;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
    }

    if (Object.keys(data).length === 0) {
      return toRoomTypeResponse(existing);
    }

    try {
      const roomType = await this.prisma.roomType.update({
        where: { id: roomTypeId },
        data,
      });
      return toRoomTypeResponse(roomType);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Ya existe un tipo de habitación con ese nombre en el hotel',
        );
      }
      throw error;
    }
  }

  /** Bloquea el borrado si el tipo tiene unidades asociadas. */
  async remove(hotelId: string, roomTypeId: string): Promise<void> {
    const existing = await this.prisma.roomType.findFirst({
      where: { id: roomTypeId, hotelId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Tipo de habitación no encontrado');
    }

    const deletion = await this.prisma.roomType.deleteMany({
      where: {
        id: roomTypeId,
        hotelId,
        units: { none: {} },
      },
    });

    if (deletion.count === 0) {
      throw new ConflictException(
        'No se puede eliminar un tipo de habitación con unidades asociadas',
      );
    }
  }

  private async ensureHotelVisible(hotelId: string, isAdmin: boolean): Promise<void> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true, status: true },
    });

    if (!hotel || (!isAdmin && hotel.status !== HotelStatus.ACTIVE)) {
      throw new NotFoundException('Hotel no encontrado');
    }
  }

  private async ensureHotelExists(hotelId: string): Promise<void> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true },
    });

    if (!hotel) {
      throw new NotFoundException('Hotel no encontrado');
    }
  }

  private async ensureNameAvailable(
    hotelId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const duplicate = await this.prisma.roomType.findFirst({
      where: {
        hotelId,
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException(
        'Ya existe un tipo de habitación con ese nombre en el hotel',
      );
    }
  }
}
