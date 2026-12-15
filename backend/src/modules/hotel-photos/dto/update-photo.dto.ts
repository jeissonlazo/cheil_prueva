import { Transform, type TransformFnParams } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min, ValidateIf } from 'class-validator';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Edición de altText u orden. La URL, el publicId y isPrimary no se modifican aquí. */
export class UpdatePhotoDto {
  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'altText debe ser texto' })
  @MaxLength(200, { message: 'altText no puede superar 200 caracteres' })
  altText?: string | null;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt({ message: 'sortOrder debe ser un entero' })
  @Min(0, { message: 'sortOrder debe ser mayor o igual a 0' })
  sortOrder?: number;
}
