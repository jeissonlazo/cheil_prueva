import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  HotelPropertyType,
  HotelStatus,
} from '../../../generated/prisma/enums.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export type HotelSortField = 'name' | 'city' | 'createdAt' | 'rating';
export type HotelSortOrder = 'asc' | 'desc';

export class HotelQueryDto {
  /** Búsqueda parcial por nombre (sin distinguir mayúsculas). */
  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(150, { message: 'search no puede superar 150 caracteres' })
  search?: string;

  /** Búsqueda parcial por ciudad (sin distinguir mayúsculas). */
  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'city debe ser texto' })
  @MaxLength(100, { message: 'city no puede superar 100 caracteres' })
  city?: string;

  /** Destino de la barra pública: coincide por nombre de hotel o por ciudad. */
  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'destination debe ser texto' })
  @MaxLength(150, { message: 'destination no puede superar 150 caracteres' })
  destination?: string;

  /** Tipo de alojamiento. */
  @IsOptional()
  @IsEnum(HotelPropertyType, {
    message: 'propertyType debe ser HOTEL, APARTMENT, RESORT o HOSTEL',
  })
  propertyType?: HotelPropertyType;

  /** Fechas de la búsqueda de disponibilidad; deben enviarse juntas. */
  @IsOptional()
  @IsString({ message: 'checkIn debe ser texto' })
  @Matches(DATE_PATTERN, { message: 'checkIn debe tener el formato YYYY-MM-DD' })
  checkIn?: string;

  @IsOptional()
  @IsString({ message: 'checkOut debe ser texto' })
  @Matches(DATE_PATTERN, { message: 'checkOut debe tener el formato YYYY-MM-DD' })
  checkOut?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'adults debe ser un entero' })
  @Min(1, { message: 'adults debe ser mayor o igual a 1' })
  @Max(50, { message: 'adults no puede superar 50' })
  adults?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'children debe ser un entero' })
  @Min(0, { message: 'children debe ser mayor o igual a 0' })
  @Max(50, { message: 'children no puede superar 50' })
  children?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'rooms debe ser un entero' })
  @Min(1, { message: 'rooms debe ser mayor o igual a 1' })
  @Max(50, { message: 'rooms no puede superar 50' })
  rooms?: number;

  /** Calificación mínima (inclusive), entre 1 y 5. Excluye hoteles sin reseñas. */
  @Type(() => Number)
  @IsOptional()
  @IsNumber({}, { message: 'minRating debe ser numérico' })
  @Min(1, { message: 'minRating debe ser mayor o igual a 1' })
  @Max(5, { message: 'minRating no puede superar 5' })
  minRating?: number;

  /** Calificación máxima (inclusive), entre 1 y 5. Excluye hoteles sin reseñas. */
  @Type(() => Number)
  @IsOptional()
  @IsNumber({}, { message: 'maxRating debe ser numérico' })
  @Min(1, { message: 'maxRating debe ser mayor o igual a 1' })
  @Max(5, { message: 'maxRating no puede superar 5' })
  maxRating?: number;

  /** Campo de ordenamiento. Por defecto: name. */
  @IsOptional()
  @IsIn(['name', 'city', 'createdAt', 'rating'], {
    message: 'sortBy debe ser name, city, createdAt o rating',
  })
  sortBy?: HotelSortField;

  /** Dirección del ordenamiento. Por defecto: asc. */
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'sortOrder debe ser asc o desc',
  })
  sortOrder?: HotelSortOrder;

  /** Filtro por estado: solo disponible para administradores. */
  @IsOptional()
  @IsEnum(HotelStatus, { message: 'status debe ser ACTIVE o INACTIVE' })
  status?: HotelStatus;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'page debe ser un entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'limit debe ser un entero' })
  @Min(1, { message: 'limit debe ser mayor o igual a 1' })
  @Max(50, { message: 'limit no puede superar 50' })
  limit?: number;
}
