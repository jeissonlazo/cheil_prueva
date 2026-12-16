import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { HotelPropertyType, HotelStatus } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimAmenities = ({ value }: TransformFnParams): unknown =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

export class CreateHotelDto {
  @Transform(trim)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name!: string;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(5000, { message: 'La descripción no puede superar 5000 caracteres' })
  description?: string | null;

  @Transform(trim)
  @IsString({ message: 'La dirección debe ser texto' })
  @IsNotEmpty({ message: 'La dirección es obligatoria' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres' })
  address!: string;

  @Transform(trim)
  @IsString({ message: 'La ciudad debe ser texto' })
  @IsNotEmpty({ message: 'La ciudad es obligatoria' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres' })
  city!: string;

  @Transform(trim)
  @IsString({ message: 'El país debe ser texto' })
  @IsNotEmpty({ message: 'El país es obligatorio' })
  @MaxLength(100, { message: 'El país no puede superar 100 caracteres' })
  country!: string;

  @IsOptional()
  @Transform(trimAmenities)
  @IsArray({ message: 'Las amenidades deben ser una lista' })
  @ArrayMaxSize(30, { message: 'El hotel no puede tener más de 30 amenidades' })
  @IsString({ each: true, message: 'Cada amenidad debe ser texto' })
  @MaxLength(40, { each: true, message: 'Cada amenidad no puede superar 40 caracteres' })
  amenities?: string[];

  @IsOptional()
  @IsEnum(HotelPropertyType, {
    message: 'propertyType debe ser HOTEL, APARTMENT, RESORT o HOSTEL',
  })
  propertyType?: HotelPropertyType;

  @IsOptional()
  @IsEnum(HotelStatus, { message: 'El estado debe ser ACTIVE o INACTIVE' })
  status?: HotelStatus;
}
