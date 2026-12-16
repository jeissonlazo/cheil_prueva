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
import { UserRole } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { PublicUser } from '../users/users.types.js';
import { CreateHotelDto } from './dto/create-hotel.dto.js';
import { HotelQueryDto } from './dto/hotel-query.dto.js';
import type {
  HotelAmenityCatalogEntryDto,
  HotelFilterOptionsResponseDto,
} from './dto/hotel-filter-options.dto.js';
import type { HotelResponseDto, PaginatedHotelsResponse } from './dto/hotel-response.dto.js';
import { UpdateHotelStatusDto } from './dto/update-hotel-status.dto.js';
import { UpdateHotelDto } from './dto/update-hotel.dto.js';
import { HotelsService } from './hotels.service.js';

@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotelsService: HotelsService) {}

  @Public()
  @Get()
  findAll(
    @Query() query: HotelQueryDto,
    @CurrentUser() user?: PublicUser,
  ): Promise<PaginatedHotelsResponse> {
    return this.hotelsService.findAll(query, user?.role === UserRole.ADMIN);
  }

  @Public()
  @Get('cities')
  findCities(): Promise<string[]> {
    return this.hotelsService.findCities();
  }

  /** Opciones del panel público: rango real de precios y catálogo filtrable. */
  @Public()
  @Get('filter-options')
  findFilterOptions(): Promise<HotelFilterOptionsResponseDto> {
    return this.hotelsService.findFilterOptions();
  }

  /** Catálogo completo para el formulario admin, incluidos servicios heredados. */
  @Get('amenity-catalog')
  @Roles(UserRole.ADMIN)
  findAmenityCatalog(): Promise<HotelAmenityCatalogEntryDto[]> {
    return this.hotelsService.findAmenityCatalog();
  }

  @Public()
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: PublicUser,
  ): Promise<HotelResponseDto> {
    return this.hotelsService.findOne(id, user?.role === UserRole.ADMIN);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateHotelDto): Promise<HotelResponseDto> {
    return this.hotelsService.create(dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHotelStatusDto,
  ): Promise<HotelResponseDto> {
    return this.hotelsService.updateStatus(id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHotelDto,
  ): Promise<HotelResponseDto> {
    return this.hotelsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.hotelsService.remove(id);
  }
}
