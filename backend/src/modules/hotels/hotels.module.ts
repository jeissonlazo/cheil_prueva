import { Module } from '@nestjs/common';
import { HotelPhotosModule } from '../hotel-photos/hotel-photos.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { HotelsController } from './hotels.controller.js';
import { HotelsService } from './hotels.service.js';

@Module({
  imports: [HotelPhotosModule, RoomsModule],
  controllers: [HotelsController],
  providers: [HotelsService],
  exports: [HotelsService],
})
export class HotelsModule {}
