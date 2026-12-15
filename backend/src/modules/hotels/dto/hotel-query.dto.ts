import { Transform, Type, type TransformFnParams } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { HotelStatus } from '../../../generated/prisma/enums.js';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class HotelQueryDto {
  /** Búsqueda parcial por nombre (sin distinguir mayúsculas). */
  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(150, { message: 'search no puede superar 150 caracteres' })
  search?: string;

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
