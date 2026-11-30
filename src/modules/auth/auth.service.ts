import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RoleCode, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AuthUser, JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('An account with this email already exists');
    const role = await this.prisma.role.upsert({ where: { code: RoleCode.CUSTOMER }, update: {}, create: { code: RoleCode.CUSTOMER, name: 'Customer' } });
    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        phone: dto.phone,
        passwordHash: await bcrypt.hash(dto.password, 12),
        roles: { create: { roleId: role.id } },
        preference: { create: {} },
      },
      include: { roles: { include: { role: true } } },
    });
    return this.withTokens(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: { roles: { include: { role: true } } },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('This account is not active');
    return this.withTokens(user);
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(dto.refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const tokens = await this.prisma.refreshToken.findMany({
      where: { userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    const stored = await Promise.all(tokens.map(async (token) => ({ token, matches: await bcrypt.compare(dto.refreshToken, token.tokenHash) })));
    const match = stored.find((item) => item.matches)?.token;
    if (!match) throw new UnauthorizedException('Refresh token has been revoked');
    await this.prisma.refreshToken.update({ where: { id: match.id }, data: { revokedAt: new Date() } });
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: payload.sub }, include: { roles: { include: { role: true } } } });
    return this.withTokens(user);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, email: true, avatar: true, phone: true, status: true, createdAt: true, roles: { select: { role: { select: { code: true, name: true } } } }, preference: true },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({ where: { id: userId }, data: dto, select: { id: true, name: true, email: true, avatar: true, phone: true, status: true, createdAt: true, roles: { select: { role: { select: { code: true, name: true } } } }, preference: true } });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(dto.newPassword, 12) } });
    await this.logout(userId);
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    const preferences = { ...dto, currency: 'KES' };
    return this.prisma.userPreference.upsert({ where: { userId }, update: preferences, create: { userId, ...preferences } });
  }

  private async withTokens(user: User & { roles: { role: { code: RoleCode } }[] }) {
    const roles = user.roles.map((item) => item.role.code);
    const payload: JwtPayload = { sub: user.id, email: user.email, roles };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', '15m'),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '30d'),
    });
    const refreshDays = Number(this.config.get('JWT_REFRESH_DAYS', 30));
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: await bcrypt.hash(refreshToken, 12), expiresAt: new Date(Date.now() + refreshDays * 86_400_000) },
    });
    return { accessToken, refreshToken, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, roles } };
  }
}
