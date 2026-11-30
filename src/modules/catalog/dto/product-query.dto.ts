import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

const csv = ({ value }: { value: unknown }) => typeof value === 'string' ? value.split(',').map((item) => item.trim()).filter(Boolean) : value;

export class ProductQueryDto {
  @ApiPropertyOptional({ example: 'sofa' }) @IsOptional() @IsString() q?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() category?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(csv) @IsString({ each: true }) materials?: string[];
  @ApiPropertyOptional() @IsOptional() @Transform(csv) @IsString({ each: true }) colors?: string[];
  @ApiPropertyOptional() @IsOptional() @Transform(csv) @IsString({ each: true }) brands?: string[];
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === undefined ? value : Number(value)) @IsInt() @Min(0) minPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === undefined ? value : Number(value)) @IsInt() @Min(0) maxPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean() inStock?: boolean;
  @ApiPropertyOptional({ enum: ['featured', 'newest', 'price-low', 'price-high', 'rating'] }) @IsOptional() @IsString() sort = 'featured';
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) page = 1;
  @ApiPropertyOptional({ default: 20 }) @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) @Max(100) limit = 20;
}
