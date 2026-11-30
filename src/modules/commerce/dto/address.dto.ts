import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, Matches, IsString, MinLength } from 'class-validator';

export class AddressDto {
  @ApiProperty({ example: 'Home' }) @IsString() @MinLength(2) label!: string;
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() address!: string;
  @ApiProperty() @IsString() city!: string;
  @ApiProperty() @IsString() country!: string;
  @ApiProperty() @IsString() @Matches(/^[+\d\s\-()]{7,20}$/, { message: 'phone must be a valid phone number' }) phone!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() zip?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
}
