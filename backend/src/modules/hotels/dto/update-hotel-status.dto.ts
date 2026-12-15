import { IsEnum } from 'class-validator';
import { HotelStatus } from '../../../generated/prisma/enums.js';

export class UpdateHotelStatusDto {
  @IsEnum(HotelStatus, { message: 'El estado debe ser ACTIVE o INACTIVE' })
  status!: HotelStatus;
}
