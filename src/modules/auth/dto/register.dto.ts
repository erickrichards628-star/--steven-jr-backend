import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, Matches, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Grace Wanjiku' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'grace@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: '+254700123456' })
  @IsOptional()
  @IsString()
  @Matches(/^[+\d\s\-()]{7,20}$/, { message: 'phone must be a valid phone number' })
  phone?: string;
}
