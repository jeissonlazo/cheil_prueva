import { Module } from '@nestjs/common';
import { AvailabilityController } from './availability/availability.controller.js';
import { AvailabilityService } from './availability/availability.service.js';
import {
  NoReservationsAvailabilityProvider,
  RESERVATION_AVAILABILITY_PROVIDER,
} from './availability/reservation-availability.provider.js';
import { RoomTypesController } from './room-types/room-types.controller.js';
import { RoomTypesService } from './room-types/room-types.service.js';
import { RoomUnitsController } from './room-units/room-units.controller.js';
import { RoomUnitsService } from './room-units/room-units.service.js';

@Module({
  controllers: [RoomTypesController, RoomUnitsController, AvailabilityController],
  providers: [
    RoomTypesService,
    RoomUnitsService,
    AvailabilityService,
    {
      provide: RESERVATION_AVAILABILITY_PROVIDER,
      useClass: NoReservationsAvailabilityProvider,
    },
  ],
  exports: [RoomTypesService, RoomUnitsService, AvailabilityService],
})
export class RoomsModule {}
