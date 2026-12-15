import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { RoomUnitStatus } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class RoomUnitQueryDto {
  @IsOptional()
  @IsUUID('4', { message: 'roomTypeId debe ser un UUID válido' })
  roomTypeId?: string;

  @IsOptional()
  @IsEnum(RoomUnitStatus, {
    message: 'status debe ser AVAILABLE, MAINTENANCE o INACTIVE',
  })
  status?: RoomUnitStatus;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(50, { message: 'search no puede superar 50 caracteres' })
  search?: string;
}
