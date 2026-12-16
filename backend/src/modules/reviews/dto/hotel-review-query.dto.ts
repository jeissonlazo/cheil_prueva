import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export type HotelReviewSortField = 'createdAt' | 'rating';
export type HotelReviewSortOrder = 'asc' | 'desc';

export class HotelReviewQueryDto {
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

  @IsOptional()
  @IsIn(['createdAt', 'rating'], {
    message: 'sortBy debe ser createdAt o rating',
  })
  sortBy?: HotelReviewSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'sortOrder debe ser asc o desc',
  })
  sortOrder?: HotelReviewSortOrder;
}
