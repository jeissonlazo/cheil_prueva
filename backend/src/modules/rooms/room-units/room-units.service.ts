import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import { RoomUnitStatus } from '../../../generated/prisma/enums.js';
import type { CreateRoomUnitDto } from '../dto/create-room-unit.dto.js';
import type { RoomUnitQueryDto } from '../dto/room-unit-query.dto.js';
import {
  toRoomUnitResponse,
  type RoomUnitResponseDto,
} from '../dto/room-unit-response.dto.js';
import type { UpdateRoomUnitDto } from '../dto/update-room-unit.dto.js';
import { isUniqueConstraintError } from '../rooms.utils.js';

type RoomUnitUpdateData = {
  roomTypeId?: string;
  roomNumber?: string;
  floor?: number | null;
  status?: RoomUnitStatus;
};

const ROOM_UNIT_INCLUDE = {
  roomType: { select: { name: true } },
} as const;

@Injectable()
export class RoomUnitsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(hotelId: string, query: RoomUnitQueryDto): Promise<RoomUnitResponseDto[]> {
    await this.ensureHotelExists(hotelId);

    const units = await this.prisma.roomUnit.findMany({
      where: {
        hotelId,
        ...(query.roomTypeId ? { roomTypeId: query.roomTypeId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.search
          ? { roomNumber: { contains: query.search, mode: 'insensitive' } }
          : {}),
      },
      include: ROOM_UNIT_INCLUDE,
      orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
    });

    return units.map((unit) => toRoomUnitResponse(unit));
  }

  async create(hotelId: string, dto: CreateRoomUnitDto): Promise<RoomUnitResponseDto> {
    await this.ensureHotelExists(hotelId);
    await this.ensureRoomTypeBelongsToHotel(hotelId, dto.roomTypeId);

    const roomNumber = dto.roomNumber.trim();
    await this.ensureRoomNumberAvailable(hotelId, roomNumber);

    try {
      const unit = await this.prisma.roomUnit.create({
        data: {
          hotelId,
          roomTypeId: dto.roomTypeId,
          roomNumber,
          floor: dto.floor ?? null,
          status: dto.status ?? RoomUnitStatus.AVAILABLE,
        },
        include: ROOM_UNIT_INCLUDE,
      });

      return toRoomUnitResponse(unit);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Ya existe una habitación con ese número en el hotel',
        );
      }
      throw error;
    }
  }

  async update(
    hotelId: string,
    unitId: string,
    dto: UpdateRoomUnitDto,
  ): Promise<RoomUnitResponseDto> {
    const existing = await this.prisma.roomUnit.findFirst({
      where: { id: unitId, hotelId },
      include: ROOM_UNIT_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException('Habitación no encontrada');
    }

    const data: RoomUnitUpdateData = {};

    if (dto.roomTypeId !== undefined) {
      await this.ensureRoomTypeBelongsToHotel(hotelId, dto.roomTypeId);
      data.roomTypeId = dto.roomTypeId;
    }
    if (dto.roomNumber !== undefined) {
      const roomNumber = dto.roomNumber.trim();
      await this.ensureRoomNumberAvailable(hotelId, roomNumber, unitId);
      data.roomNumber = roomNumber;
    }
    if (dto.floor !== undefined) {
      data.floor = dto.floor;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
    }

    if (Object.keys(data).length === 0) {
      return toRoomUnitResponse(existing);
    }

    try {
      const unit = await this.prisma.roomUnit.update({
        where: { id: unitId },
        data,
        include: ROOM_UNIT_INCLUDE,
      });
      return toRoomUnitResponse(unit);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Ya existe una habitación con ese número en el hotel',
        );
      }
      throw error;
    }
  }

  async remove(hotelId: string, unitId: string): Promise<void> {
    const existing = await this.prisma.roomUnit.findFirst({
      where: { id: unitId, hotelId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Habitación no encontrada');
    }

    await this.prisma.roomUnit.delete({ where: { id: unitId } });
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

  private async ensureRoomTypeBelongsToHotel(
    hotelId: string,
    roomTypeId: string,
  ): Promise<void> {
    const roomType = await this.prisma.roomType.findFirst({
      where: { id: roomTypeId, hotelId },
      select: { id: true },
    });

    if (!roomType) {
      throw new BadRequestException('El tipo de habitación no pertenece al hotel');
    }
  }

  private async ensureRoomNumberAvailable(
    hotelId: string,
    roomNumber: string,
    excludeId?: string,
  ): Promise<void> {
    const duplicate = await this.prisma.roomUnit.findFirst({
      where: {
        hotelId,
        roomNumber: { equals: roomNumber, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException(
        'Ya existe una habitación con ese número en el hotel',
      );
    }
  }
}
