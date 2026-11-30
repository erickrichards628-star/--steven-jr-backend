import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ValidateCouponDto {
  @ApiProperty({ example: 'WELCOME15' }) @IsString() code!: string;
  @ApiProperty({ example: 1250, required: false }) @IsOptional() @IsNumber() @Min(0) subtotal?: number;
}
