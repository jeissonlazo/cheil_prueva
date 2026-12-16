import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { HotelAccommodationType } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimList = ({ value }: TransformFnParams): unknown =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

const isProvided = (_object: unknown, value: unknown): boolean => value !== undefined;

/**
 * Actualización parcial de un hotel. El estado se cambia con
 * `PATCH /hotels/:id/status` y la calificación no es editable.
 */
export class UpdateHotelDto {
  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name?: string;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(5000, { message: 'La descripción no puede superar 5000 caracteres' })
  description?: string | null;

  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'La dirección debe ser texto' })
  @IsNotEmpty({ message: 'La dirección es obligatoria' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres' })
  address?: string;

  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'La ciudad debe ser texto' })
  @IsNotEmpty({ message: 'La ciudad es obligatoria' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres' })
  city?: string;

  @ValidateIf(isProvided)
  @Transform(trim)
  @IsString({ message: 'El país debe ser texto' })
  @IsNotEmpty({ message: 'El país es obligatorio' })
  @MaxLength(100, { message: 'El país no puede superar 100 caracteres' })
  country?: string;

  @ValidateIf(isProvided)
  @IsEnum(HotelAccommodationType, {
    message: 'accommodationType debe ser HOTEL, APARTMENT, RESORT o HOSTEL',
  })
  accommodationType?: HotelAccommodationType;

  /** Alias legado de `accommodationType`; se conserva por compatibilidad. */
  @ValidateIf(isProvided)
  @IsEnum(HotelAccommodationType, {
    message: 'propertyType debe ser HOTEL, APARTMENT, RESORT o HOSTEL',
  })
  propertyType?: HotelAccommodationType;

  @IsOptional()
  @IsInt({ message: 'starCategory debe ser un entero' })
  @Min(1, { message: 'starCategory debe ser al menos 1' })
  @Max(5, { message: 'starCategory no puede superar 5' })
  starCategory?: number | null;

  /** Códigos del catálogo nuevo. Si se envía, reemplaza las amenidades actuales. */
  @ValidateIf(isProvided)
  @Transform(trimList)
  @IsArray({ message: 'amenityCodes debe ser una lista' })
  @ArrayMaxSize(30, { message: 'El hotel no puede tener más de 30 amenidades' })
  @IsString({ each: true, message: 'Cada amenidad debe ser texto' })
  @MaxLength(60, { each: true, message: 'Cada código de amenidad no puede superar 60 caracteres' })
  amenityCodes?: string[];

  /** Alias legado: nombres o códigos de amenidades existentes. */
  @Transform(trimList)
  @ValidateIf(isProvided)
  @IsArray({ message: 'Las amenidades deben ser una lista' })
  @ArrayMaxSize(30, { message: 'El hotel no puede tener más de 30 amenidades' })
  @IsString({ each: true, message: 'Cada amenidad debe ser texto' })
  @MaxLength(100, { each: true, message: 'Cada amenidad no puede superar 100 caracteres' })
  amenities?: string[];
}
