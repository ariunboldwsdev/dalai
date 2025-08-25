import { IsOptional, IsString, IsHexColor, IsBoolean, IsNumber, IsIn, IsInt, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class ListProductsQuery {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const v = String(value).toLowerCase();
    if (v === 'true' || v === '1' || v === 'yes') return true;
    if (v === 'false' || v === '0' || v === 'no') return false;
    return value;
  })
  todayMark?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  take?: number = 20;

  @IsOptional()
  @IsIn(['new', 'priceAsc', 'priceDesc', 'updated'])
  sort?: 'new' | 'priceAsc' | 'priceDesc' | 'updated' = 'new';
}