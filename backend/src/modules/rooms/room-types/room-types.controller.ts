import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { UserRole } from '../../../generated/prisma/enums.js';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { Public } from '../../auth/decorators/public.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import type { PublicUser } from '../../users/users.types.js';
import { CreateRoomTypeDto } from '../dto/create-room-type.dto.js';
import type { RoomTypeResponseDto } from '../dto/room-type-response.dto.js';
import { UpdateRoomTypeDto } from '../dto/update-room-type.dto.js';
import { RoomTypesService } from './room-types.service.js';

@Controller('hotels/:hotelId/room-types')
export class RoomTypesController {
  constructor(private readonly roomTypesService: RoomTypesService) {}

  /** Público para hoteles ACTIVE; ADMIN ve también tipos inactivos. */
  @Public()
  @Get()
  findAll(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @CurrentUser() user?: PublicUser,
  ): Promise<RoomTypeResponseDto[]> {
    return this.roomTypesService.findAll(hotelId, user?.role === UserRole.ADMIN);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Body() dto: CreateRoomTypeDto,
  ): Promise<RoomTypeResponseDto> {
    return this.roomTypesService.create(hotelId, dto);
  }

  @Patch(':roomTypeId')
  @Roles(UserRole.ADMIN)
  update(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('roomTypeId', ParseUUIDPipe) roomTypeId: string,
    @Body() dto: UpdateRoomTypeDto,
  ): Promise<RoomTypeResponseDto> {
    return this.roomTypesService.update(hotelId, roomTypeId, dto);
  }

  @Delete(':roomTypeId')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('roomTypeId', ParseUUIDPipe) roomTypeId: string,
  ): Promise<void> {
    return this.roomTypesService.remove(hotelId, roomTypeId);
  }
}
