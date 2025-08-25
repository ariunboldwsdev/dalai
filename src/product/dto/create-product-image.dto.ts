import { IsHexColor, IsOptional, IsString, IsBoolean, IsNumber, IsInt, Min, IsArray, ValidateNested, IsIn } from 'class-validator';

export class CreateProductImageDto {
  @IsString()
  path!: string;

  @IsOptional()
  @IsString()
  alt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}