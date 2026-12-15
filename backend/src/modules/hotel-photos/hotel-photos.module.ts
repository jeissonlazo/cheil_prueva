import { Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service.js';
import { HotelPhotosController } from './hotel-photos.controller.js';
import { HotelPhotosService } from './hotel-photos.service.js';

@Module({
  controllers: [HotelPhotosController],
  providers: [CloudinaryService, HotelPhotosService],
  exports: [CloudinaryService, HotelPhotosService],
})
export class HotelPhotosModule {}
