import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class RoomAvailabilityQueryDto {
  @IsString({ message: 'checkIn debe ser texto' })
  @Matches(DATE_PATTERN, { message: 'checkIn debe tener el formato YYYY-MM-DD' })
  checkIn!: string;

  @IsString({ message: 'checkOut debe ser texto' })
  @Matches(DATE_PATTERN, { message: 'checkOut debe tener el formato YYYY-MM-DD' })
  checkOut!: string;

  @Type(() => Number)
  @IsInt({ message: 'guests debe ser un entero' })
  @Min(1, { message: 'guests debe ser mayor o igual a 1' })
  guests!: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'rooms debe ser un entero' })
  @Min(1, { message: 'rooms debe ser mayor o igual a 1' })
  @Max(50, { message: 'rooms no puede superar 50' })
  rooms?: number;
}
