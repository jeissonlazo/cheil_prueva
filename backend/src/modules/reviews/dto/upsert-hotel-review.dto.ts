import { Transform, type TransformFnParams } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Crear o reemplazar la calificación del usuario autenticado. */
export class UpsertHotelReviewDto {
  @IsInt({ message: 'rating debe ser un entero' })
  @Min(1, { message: 'rating debe ser al menos 1' })
  @Max(5, { message: 'rating no puede superar 5' })
  rating!: number;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'comment debe ser texto' })
  @MaxLength(2000, { message: 'comment no puede superar 2000 caracteres' })
  comment?: string | null;
}
