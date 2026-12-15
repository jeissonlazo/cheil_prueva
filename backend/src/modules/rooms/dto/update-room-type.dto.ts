import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { RoomTypeStatus } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimAndUpperCase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const isProvided = (_object: unknown, value: unknown): boolean => value !== undefined;

export class UpdateRoomTypeDto {
  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(100, { message: 'El nombre no puede superar 100 caracteres' })
  name?: string;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(2000, { message: 'La descripción no puede superar 2000 caracteres' })
  description?: string | null;

  @ValidateIf(isProvided)
  @IsInt({ message: 'La capacidad debe ser un entero' })
  @Min(1, { message: 'La capacidad debe ser mayor o igual a 1' })
  capacity?: number;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'La configuración de camas debe ser texto' })
  @MaxLength(150, {
    message: 'La configuración de camas no puede superar 150 caracteres',
  })
  bedConfiguration?: string | null;

  @ValidateIf(isProvided)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El precio base debe ser un número con máximo 2 decimales' },
  )
  @Min(0, { message: 'El precio base debe ser mayor o igual a 0' })
  basePrice?: number;

  @ValidateIf(isProvided)
  @Transform(trimAndUpperCase)
  @IsString({ message: 'La moneda debe ser texto' })
  @Matches(/^[A-Z]{3}$/, {
    message: 'La moneda debe ser un código ISO 4217 de 3 letras',
  })
  currency?: string;

  @ValidateIf(isProvided)
  @IsEnum(RoomTypeStatus, { message: 'El estado debe ser ACTIVE o INACTIVE' })
  status?: RoomTypeStatus;
}
