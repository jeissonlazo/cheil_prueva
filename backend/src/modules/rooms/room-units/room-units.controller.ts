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
  Query,
} from '@nestjs/common';
import { UserRole } from '../../../generated/prisma/enums.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { CreateRoomUnitDto } from '../dto/create-room-unit.dto.js';
import type { RoomUnitResponseDto } from '../dto/room-unit-response.dto.js';
import { RoomUnitQueryDto } from '../dto/room-unit-query.dto.js';
import { UpdateRoomUnitDto } from '../dto/update-room-unit.dto.js';
import { RoomUnitsService } from './room-units.service.js';

/** La gestión de unidades físicas es exclusivamente administrativa. */
@Roles(UserRole.ADMIN)
@Controller('hotels/:hotelId/room-units')
export class RoomUnitsController {
  constructor(private readonly roomUnitsService: RoomUnitsService) {}

  @Get()
  findAll(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Query() query: RoomUnitQueryDto,
  ): Promise<RoomUnitResponseDto[]> {
    return this.roomUnitsService.findAll(hotelId, query);
  }

  @Post()
  create(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Body() dto: CreateRoomUnitDto,
  ): Promise<RoomUnitResponseDto> {
    return this.roomUnitsService.create(hotelId, dto);
  }

  @Patch(':unitId')
  update(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('unitId', ParseUUIDPipe) unitId: string,
    @Body() dto: UpdateRoomUnitDto,
  ): Promise<RoomUnitResponseDto> {
    return this.roomUnitsService.update(hotelId, unitId, dto);
  }

  @Delete(':unitId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('unitId', ParseUUIDPipe) unitId: string,
  ): Promise<void> {
    return this.roomUnitsService.remove(hotelId, unitId);
  }
}
