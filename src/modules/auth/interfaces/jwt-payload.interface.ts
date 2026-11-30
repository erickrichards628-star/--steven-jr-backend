import { RoleCode } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  roles: RoleCode[];
}

export interface AuthUser extends JwtPayload {
  name: string;
}
