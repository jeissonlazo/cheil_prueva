import { Transform, type TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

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
}
