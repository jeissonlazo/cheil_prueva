import { Module } from '@nestjs/common';
import { HotelReviewsController } from './hotel-reviews.controller.js';
import { HotelReviewsService } from './hotel-reviews.service.js';

@Module({
  controllers: [HotelReviewsController],
  providers: [HotelReviewsService],
  exports: [HotelReviewsService],
})
export class ReviewsModule {}
