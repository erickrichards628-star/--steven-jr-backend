import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsEmail, IsEnum, IsInt, IsOptional, Matches, IsString, Min, ValidateNested } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class ShippingDto {
  @ApiProperty() @IsString() firstName!: string;
  @ApiProperty() @IsString() lastName!: string;
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @Matches(/^[+\d\s\-()]{7,20}$/, { message: 'shipping.phone must be a valid phone number' }) phone!: string;
  @ApiProperty() @IsString() address!: string;
  @ApiProperty() @IsString() city!: string;
  @ApiProperty() @IsString() country!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() zip?: string;
}

export class OrderItemDto {
  @ApiProperty() @IsString() productId!: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) quantity!: number;
}

export class CreateOrderDto {
  @ApiProperty({ type: [OrderItemDto] }) @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemDto) items!: OrderItemDto[];
  @ApiProperty({ type: ShippingDto }) @ValidateNested() @Type(() => ShippingDto) shipping!: ShippingDto;
  @ApiProperty({ enum: PaymentMethod, example: 'MPESA' }) @Transform(({ value }) => String(value).toUpperCase()) @IsEnum(PaymentMethod) paymentMethod!: PaymentMethod;
  @ApiPropertyOptional({ example: '0712345678' }) @IsOptional() @IsString() @Matches(/^[+\d\s\-()]{7,20}$/, { message: 'mpesaPhone must be a valid phone number' }) mpesaPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() couponCode?: string;
}
