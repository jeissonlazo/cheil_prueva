import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import type { PublicUser } from '../users/users.types.js';
import { HotelReviewQueryDto } from './dto/hotel-review-query.dto.js';
import type {
  HotelReviewMineDto,
  PaginatedHotelReviewsResponse,
  UpsertHotelReviewResponseDto,
} from './dto/hotel-review-response.dto.js';
import { UpsertHotelReviewDto } from './dto/upsert-hotel-review.dto.js';
import { HotelReviewsService } from './hotel-reviews.service.js';

@Controller('hotels/:hotelId/reviews')
export class HotelReviewsController {
  constructor(private readonly reviewsService: HotelReviewsService) {}

  @Public()
  @Get()
  findAll(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @Query() query: HotelReviewQueryDto,
  ): Promise<PaginatedHotelReviewsResponse> {
    return this.reviewsService.findAll(hotelId, query);
  }

  @Get('me')
  findMine(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @CurrentUser() user: PublicUser,
  ): Promise<HotelReviewMineDto | null> {
    return this.reviewsService.findMine(hotelId, user.id);
  }

  @Post()
  upsert(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @CurrentUser() user: PublicUser,
    @Body() dto: UpsertHotelReviewDto,
  ): Promise<UpsertHotelReviewResponseDto> {
    return this.reviewsService.upsert(hotelId, user.id, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMine(
    @Param('hotelId', ParseUUIDPipe) hotelId: string,
    @CurrentUser() user: PublicUser,
  ): Promise<void> {
    return this.reviewsService.removeMine(hotelId, user.id);
  }
}
