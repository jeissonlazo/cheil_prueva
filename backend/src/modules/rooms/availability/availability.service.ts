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
  type ReservationBlock,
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

export interface AvailabilitySearchCriteria {
  checkIn: string;
  checkOut: string;
  /** Total de huéspedes (adultos + niños). */
  guests: number;
  /** Habitaciones solicitadas. Por defecto 1. */
  rooms?: number;
}

interface ParsedAvailabilityCriteria {
  checkIn: Date;
  checkOut: Date;
  guestsPerRoom: number;
  rooms: number;
}

interface RoomUnitStatusRow {
  id: string;
  status: RoomUnitStatus;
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
   * AVAILABLE de tipos ACTIVE. El proveedor de reservas permite descontar
   * solapamientos cuando exista Reservation.
   *
   * Regla por habitación: se requiere que cada habitación pueda alojar
   * `ceil(guests / rooms)` huéspedes y que existan al menos `rooms` unidades
   * disponibles de un mismo tipo. Es una regla v1 conservadora; no combina
   * tipos de habitación distintos.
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

    const criteria = this.parseCriteria(query);
    const roomTypes = await this.prisma.roomType.findMany({
      where: {
        hotelId,
        status: RoomTypeStatus.ACTIVE,
        capacity: { gte: criteria.guestsPerRoom },
      },
      include: {
        units: { select: { id: true, status: true } },
      },
      orderBy: { name: 'asc' },
    });

    const blocks = await this.reservations.findActiveBlocks(hotelId);
    const occupiedUnitIds = this.occupiedUnitIds(blocks, criteria);

    return {
      hotelId,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      guests: query.guests,
      rooms: criteria.rooms,
      roomTypes: roomTypes
        .map((roomType) => ({
          roomTypeId: roomType.id,
          name: roomType.name,
          capacity: roomType.capacity,
          basePrice: Number(roomType.basePrice),
          currency: roomType.currency,
          availableUnits: this.countAvailableUnits(roomType.units, occupiedUnitIds),
        }))
        .filter((roomType) => roomType.availableUnits >= criteria.rooms),
    };
  }

  /**
   * Devuelve los hoteles candidatos que tienen disponibilidad para la búsqueda.
   * Se usa antes de paginar el catálogo; por eso trabaja sobre todos los IDs
   * candidatos y no sobre una página ya recortada.
   */
  async findAvailableHotelIds(
    hotelIds: string[],
    query: AvailabilitySearchCriteria,
  ): Promise<Set<string>> {
    const criteria = this.parseCriteria(query);

    if (hotelIds.length === 0) {
      return new Set();
    }

    const roomTypes = await this.prisma.roomType.findMany({
      where: {
        hotelId: { in: hotelIds },
        status: RoomTypeStatus.ACTIVE,
        capacity: { gte: criteria.guestsPerRoom },
      },
      select: {
        hotelId: true,
        units: { select: { id: true, status: true } },
      },
    });

    const typesByHotel = new Map<string, RoomUnitStatusRow[][]>();
    for (const roomType of roomTypes) {
      const types = typesByHotel.get(roomType.hotelId) ?? [];
      types.push(roomType.units);
      typesByHotel.set(roomType.hotelId, types);
    }

    const availableHotelIds = new Set<string>();
    const withoutReservations = new Set<string>();

    for (const [hotelId, unitGroups] of typesByHotel) {
      const hasPotentialAvailability = unitGroups.some(
        (units) => this.countAvailableUnits(units, withoutReservations) >= criteria.rooms,
      );
      if (!hasPotentialAvailability) {
        continue;
      }

      const blocks = await this.reservations.findActiveBlocks(hotelId);
      const occupiedUnitIds = this.occupiedUnitIds(blocks, criteria);
      const hasAvailability = unitGroups.some(
        (units) => this.countAvailableUnits(units, occupiedUnitIds) >= criteria.rooms,
      );

      if (hasAvailability) {
        availableHotelIds.add(hotelId);
      }
    }

    return availableHotelIds;
  }

  private parseCriteria(query: AvailabilitySearchCriteria): ParsedAvailabilityCriteria {
    const checkIn = parseCalendarDate(query.checkIn, 'checkIn');
    const checkOut = parseCalendarDate(query.checkOut, 'checkOut');

    if (checkOut.getTime() <= checkIn.getTime()) {
      throw new BadRequestException('checkOut debe ser posterior a checkIn');
    }
    if (checkIn.getTime() < startOfLocalToday()) {
      throw new BadRequestException('checkIn no puede ser anterior a hoy');
    }
    if (!Number.isInteger(query.guests) || query.guests < 1) {
      throw new BadRequestException('guests debe ser un entero mayor o igual a 1');
    }

    const rooms = query.rooms ?? 1;
    if (!Number.isInteger(rooms) || rooms < 1) {
      throw new BadRequestException('rooms debe ser un entero mayor o igual a 1');
    }

    return {
      checkIn,
      checkOut,
      guestsPerRoom: Math.ceil(query.guests / rooms),
      rooms,
    };
  }

  private occupiedUnitIds(
    blocks: ReservationBlock[],
    criteria: ParsedAvailabilityCriteria,
  ): Set<string> {
    return new Set(
      blocks
        .filter((block) => rangesOverlap(block, criteria))
        .map((block) => block.roomUnitId),
    );
  }

  private countAvailableUnits(
    units: RoomUnitStatusRow[],
    occupiedUnitIds: Set<string>,
  ): number {
    return units.filter(
      (unit) => unit.status === RoomUnitStatus.AVAILABLE && !occupiedUnitIds.has(unit.id),
    ).length;
  }
}
