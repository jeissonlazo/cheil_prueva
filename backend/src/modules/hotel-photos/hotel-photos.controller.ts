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
import { UserRole } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { PublicUser } from '../users/users.types.js';
import type {
  HotelPhotoResponseDto,
  UploadSignatureResponseDto,
} from './dto/photo-response.dto.js';
import { RegisterPhotoDto } from './dto/register-photo.dto.js';
import { UpdatePhotoDto } from './dto/update-photo.dto.js';
import { HotelPhotosService } from './hotel-photos.service.js';

@Controller('hotels/:hotelId/photos')
export class HotelPhotosController {
  constructor(private readonly photosService: HotelPhotosService) {}

  /** Consulta pública para hoteles activos; ADMIN puede ver cualquier hotel. */
  @Public()
  @Get()
  findAll(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @CurrentUser() user?: PublicUser,
  ): Promise<HotelPhotoResponseDto[]> {
    return this.photosService.findAll(hotelId, user?.role === UserRole.ADMIN);
  }

  @Post('upload-signature')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN)
  uploadSignature(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
  ): Promise<UploadSignatureResponseDto> {
    return this.photosService.createUploadSignature(hotelId);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  register(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Body() dto: RegisterPhotoDto,
  ): Promise<HotelPhotoResponseDto> {
    return this.photosService.register(hotelId, dto);
  }

  @Patch(':photoId/primary')
  @Roles(UserRole.ADMIN)
  setPrimary(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ): Promise<HotelPhotoResponseDto> {
    return this.photosService.setPrimary(hotelId, photoId);
  }

  @Patch(':photoId')
  @Roles(UserRole.ADMIN)
  update(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @Body() dto: UpdatePhotoDto,
  ): Promise<HotelPhotoResponseDto> {
    return this.photosService.update(hotelId, photoId, dto);
  }

  @Delete(':photoId')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ): Promise<void> {
    return this.photosService.remove(hotelId, photoId);
  }
}
