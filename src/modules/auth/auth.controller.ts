import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import type { AuthUser } from './interfaces/jwt-payload.interface';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) { return successResponse('Account registered successfully', await this.auth.register(dto)); }

  @Post('login')
  async login(@Body() dto: LoginDto) { return successResponse('Login successful', await this.auth.login(dto)); }

  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto) { return successResponse('Token refreshed successfully', await this.auth.refresh(dto)); }

  @Post('logout')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: AuthUser) { await this.auth.logout(user.sub); return successResponse('Logged out successfully'); }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: AuthUser) { return successResponse('Current user fetched successfully', await this.auth.me(user.sub)); }

  @Patch('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) { return successResponse('Profile updated successfully', await this.auth.updateProfile(user.sub, dto)); }

  @Patch('me/password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) { await this.auth.changePassword(user.sub, dto); return successResponse('Password changed successfully'); }

  @Patch('me/preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async preferences(@CurrentUser() user: AuthUser, @Body() dto: UpdatePreferencesDto) { return successResponse('Preferences updated successfully', await this.auth.updatePreferences(user.sub, dto)); }
}
