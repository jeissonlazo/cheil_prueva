import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { UserRole } from '../../../generated/prisma/enums.js';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { Public } from '../../auth/decorators/public.decorator.js';
import type { PublicUser } from '../../users/users.types.js';
import type { AvailabilityResponseDto } from '../dto/availability-response.dto.js';
import { RoomAvailabilityQueryDto } from '../dto/room-availability-query.dto.js';
import { AvailabilityService } from './availability.service.js';

@Controller('hotels/:hotelId/availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  /** Consulta pública; ADMIN puede consultar también hoteles inactivos. */
  @Public()
  @Get()
  findAvailability(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Query() query: RoomAvailabilityQueryDto,
    @CurrentUser() user?: PublicUser,
  ): Promise<AvailabilityResponseDto> {
    return this.availabilityService.findAvailability(
      hotelId,
      query,
      user?.role === UserRole.ADMIN,
    );
  }
}
