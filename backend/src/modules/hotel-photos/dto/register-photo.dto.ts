import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Metadatos de una fotografía ya subida a Cloudinary. */
export class RegisterPhotoDto {
  @Transform(trim)
  @IsString({ message: 'publicId debe ser texto' })
  @IsNotEmpty({ message: 'publicId es obligatorio' })
  @MaxLength(255, { message: 'publicId no puede superar 255 caracteres' })
  publicId!: string;

  @Transform(trim)
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { message: 'url debe ser una URL https válida' },
  )
  url!: string;

  @Transform(trim)
  @IsOptional()
  @IsString({ message: 'altText debe ser texto' })
  @MaxLength(200, { message: 'altText no puede superar 200 caracteres' })
  altText?: string | null;

  @IsOptional()
  @IsInt({ message: 'sortOrder debe ser un entero' })
  @Min(0, { message: 'sortOrder debe ser mayor o igual a 0' })
  sortOrder?: number;

  @IsOptional()
  @IsBoolean({ message: 'isPrimary debe ser booleano' })
  isPrimary?: boolean;
}
