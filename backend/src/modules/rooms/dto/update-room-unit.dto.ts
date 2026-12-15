import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { RoomUnitStatus } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const isProvided = (_object: unknown, value: unknown): boolean => value !== undefined;

export class UpdateRoomUnitDto {
  @ValidateIf(isProvided)
  @IsUUID('4', { message: 'El tipo de habitación debe ser un UUID válido' })
  roomTypeId?: string;

  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'El número de habitación debe ser texto' })
  @IsNotEmpty({ message: 'El número de habitación es obligatorio' })
  @MaxLength(20, { message: 'El número de habitación no puede superar 20 caracteres' })
  roomNumber?: string;

  @IsOptional()
  @IsInt({ message: 'El piso debe ser un entero' })
  floor?: number | null;

  @ValidateIf(isProvided)
  @IsEnum(RoomUnitStatus, {
    message: 'El estado debe ser AVAILABLE, MAINTENANCE o INACTIVE',
  })
  status?: RoomUnitStatus;
}
