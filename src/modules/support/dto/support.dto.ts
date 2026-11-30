import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class ContactMessageDto {
  @ApiProperty() @IsString() @MinLength(2) name!: string;
  @ApiProperty() @IsEmail() email!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subject?: string;
  @ApiProperty() @IsString() @MinLength(5) message!: string;
}

export class NewsletterDto {
  @ApiProperty() @IsEmail() email!: string;
}

export class SupportMessageDto {
  @ApiProperty() @IsString() @MinLength(1) text!: string;
}

export class AssistantMessageDto {
  @ApiProperty() @IsString() @MinLength(1) content!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() conversationId?: string;
}
