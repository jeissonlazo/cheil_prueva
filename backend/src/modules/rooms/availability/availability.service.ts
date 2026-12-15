import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import {
  HotelStatus,
  RoomTypeStatus,
  RoomUnitStatus,
} from '../../../generated/prisma/enums.js';
import type { AvailabilityResponseDto } from '../dto/availability-response.dto.js';
import type { RoomAvailabilityQueryDto } from '../dto/room-availability-query.dto.js';
import {
  RESERVATION_AVAILABILITY_PROVIDER,
  type ReservationAvailabilityProvider,
} from './reservation-availability.provider.js';
import { rangesOverlap } from './reservation-overlap.js';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseCalendarDate(value: string, field: string): Date {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new BadRequestException(`${field} debe tener el formato YYYY-MM-DD`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException(`${field} no es una fecha válida`);
  }

  return date;
}

/**
 * Hotel aún no tiene timezone; usamos la fecha local del servidor como "hoy",
 * expresada como medianoche UTC para comparar con las fechas del rango.
 */
function startOfLocalToday(): number {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RESERVATION_AVAILABILITY_PROVIDER)
    private readonly reservations: ReservationAvailabilityProvider,
  ) {}

  /**
   * Disponibilidad informativa. v1 no tiene reservas: cuenta unidades
   * AVAILABLE de tipos ACTIVE que cumplen la capacidad. El proveedor de
   * reservas permite descontar solapamientos cuando exista Reservation.
   */
  async findAvailability(
    hotelId: string,
    query: RoomAvailabilityQueryDto,
    isAdmin: boolean,
  ): Promise<AvailabilityResponseDto> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true, status: true },
    });

    if (!hotel || (!isAdmin && hotel.status !== HotelStatus.ACTIVE)) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const checkIn = parseCalendarDate(query.checkIn, 'checkIn');
    const checkOut = parseCalendarDate(query.checkOut, 'checkOut');

    if (checkOut.getTime() <= checkIn.getTime()) {
      throw new BadRequestException('checkOut debe ser posterior a checkIn');
    }
    if (checkIn.getTime() < startOfLocalToday()) {
      throw new BadRequestException('checkIn no puede ser anterior a hoy');
    }

    const roomTypes = await this.prisma.roomType.findMany({
      where: {
        hotelId,
        status: RoomTypeStatus.ACTIVE,
        capacity: { gte: query.guests },
      },
      include: {
        units: { select: { id: true, status: true } },
      },
      orderBy: { name: 'asc' },
    });

    const blocks = await this.reservations.findActiveBlocks(hotelId);
    const requested = { checkIn, checkOut };
    const occupiedUnitIds = new Set(
      blocks
        .filter((block) => rangesOverlap(block, requested))
        .map((block) => block.roomUnitId),
    );

    return {
      hotelId,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      guests: query.guests,
      roomTypes: roomTypes.map((roomType) => ({
        roomTypeId: roomType.id,
        name: roomType.name,
        capacity: roomType.capacity,
        basePrice: Number(roomType.basePrice),
        currency: roomType.currency,
        availableUnits: roomType.units.filter(
          (unit) =>
            unit.status === RoomUnitStatus.AVAILABLE && !occupiedUnitIds.has(unit.id),
        ).length,
      })),
    };
  }
}
