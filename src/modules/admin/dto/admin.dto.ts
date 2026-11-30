import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { CampaignStatus, OrderStatus, StaffStatus, TaskPriority } from '@prisma/client';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus }) @Transform(({ value }) => String(value).toUpperCase()) @IsEnum(OrderStatus) status!: OrderStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}

export class CreatePromotionDto {
  @ApiProperty() @IsString() title!: string;
  @ApiProperty() @IsString() description!: string;
  @ApiProperty() @IsString() code!: string;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0) discount!: number;
  @ApiProperty({ example: 'percentage' }) @IsString() type!: string;
  @ApiProperty() @IsDateString() validUntil!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateTaskDto {
  @ApiProperty() @IsString() title!: string;
  @ApiProperty({ enum: TaskPriority }) @IsEnum(TaskPriority) priority!: TaskPriority;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignee?: string;
}

export class CreateEventDto {
  @ApiProperty() @IsString() title!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiProperty() @IsDateString() startsAt!: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() color?: string;
}

export class CreateCampaignDto {
  @ApiProperty() @IsString() name!: string;
  @ApiPropertyOptional({ enum: CampaignStatus }) @IsOptional() @IsEnum(CampaignStatus) status?: CampaignStatus;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) reach?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) clicks?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) conversions?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) budget?: number;
}

export class CreateEmployeeDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() role!: string;
  @ApiProperty() @IsString() department!: string;
  @ApiProperty() @IsString() email!: string;
  @ApiProperty() @IsString() phone!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() avatar?: string;
  @ApiPropertyOptional({ enum: StaffStatus }) @IsOptional() @IsEnum(StaffStatus) status?: StaffStatus;
}

export class CreateBlogPostDto {
  @ApiProperty() @IsString() title!: string;
  @ApiProperty() @IsString() excerpt!: string;
  @ApiProperty() @IsString() content!: string;
  @ApiProperty() @IsString() authorName!: string;
  @ApiProperty() @IsString() category!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() authorAvatar?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) readTime?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() published?: boolean;
}
