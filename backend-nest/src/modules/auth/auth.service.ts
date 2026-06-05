import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from './auth.repository';
// bcrypt is still used for password hashing in register/login flows
import { LoginDto, RegisterDto } from './dto/auth.dto';

const ACCESS_TOKEN_TTL_SECONDS = 60 * 30; // 30 minutes
const REFRESH_TOKEN_TTL_DAYS = 14;

export interface AuthUserPayload {
  id: string;
  username: string;
  email: string | null;
  is_active: boolean;
  is_superuser: boolean;
  roles: string[];
  permissions: string[];
}

export interface JwtClaims {
  sub: string;
  username: string;
  type: 'access' | 'refresh';
  sid?: string;
  fam?: string;
  is_superuser?: boolean;
  roles?: string[];
  permissions?: string[];
  iat?: number;
  exp?: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.users.findByUsername(dto.username);
    if (existing) {
      throw new ConflictException({
        code: '4090',
        message: 'Username already taken',
      });
    }
    if (dto.email) {
      const byEmail = await this.users.findByEmail(dto.email);
      if (byEmail) {
        throw new ConflictException({
          code: '4090',
          message: 'Email already registered',
        });
      }
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.create({
      username: dto.username,
      email: dto.email,
      passwordHash,
    });
    return this.toUserPayload(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByUsername(dto.username);
    if (!user || !user.is_active) {
      throw new UnauthorizedException({
        code: '4010',
        message: 'Invalid username or password',
      });
    }
    const ok = await bcrypt.compare(dto.password, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException({
        code: '4010',
        message: 'Invalid username or password',
      });
    }
    await this.users.updateLastLogin(user.id);
    return this.toUserPayload(user);
  }

  async issueTokens(user: AuthUserPayload) {
    const sessionFamilyId = `fam-${crypto.randomUUID()}`;
    const expiresAt = Date.now() / 1000 + REFRESH_TOKEN_TTL_DAYS * 86_400;
    const { id: sessionId } = await this.users.storeSession({
      userId: user.id,
      sessionFamilyId,
      expiresAt,
    });
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        username: user.username,
        type: 'access',
        fam: sessionFamilyId,
        is_superuser: user.is_superuser,
        roles: user.roles,
        permissions: user.permissions,
      },
      { expiresIn: ACCESS_TOKEN_TTL_SECONDS },
    );
    const refreshToken = await this.jwt.signAsync(
      {
        sub: user.id,
        username: user.username,
        type: 'refresh',
        sid: sessionId,
        fam: sessionFamilyId,
      },
      { expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d` },
    );
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'bearer' as const,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      user,
    };
  }

  async refresh(refreshToken: string) {
    let claims: JwtClaims;
    try {
      claims = await this.jwt.verifyAsync<JwtClaims>(refreshToken);
    } catch {
      throw new UnauthorizedException({
        code: '4010',
        message: 'Invalid refresh token',
      });
    }
    if (claims.type !== 'refresh' || !claims.sid) {
      throw new UnauthorizedException({
        code: '4010',
        message: 'Not a valid refresh token',
      });
    }
    // Direct session lookup by sid — no bcrypt, no scan
    const session = await this.users.findSessionById(claims.sid);
    if (!session || session.status !== 'active') {
      throw new UnauthorizedException({
        code: '4010',
        message: 'Refresh token revoked',
      });
    }
    if (session.expires_at < Date.now() / 1000) {
      await this.users.revokeSessionById(session.id);
      throw new UnauthorizedException({
        code: '4010',
        message: 'Refresh token expired',
      });
    }
    const user = await this.users.findById(claims.sub);
    if (!user || !user.is_active) {
      throw new UnauthorizedException({
        code: '4010',
        message: 'User not found or inactive',
      });
    }
    // Rotate: revoke old, issue new (keeps the same session family for
    // device-tracking; could optionally start a new family for stricter
    // reuse detection).
    await this.users.revokeSessionById(session.id);
    return this.issueTokens(this.toUserPayload(user));
  }

  async logout(refreshToken: string): Promise<void> {
    let claims: JwtClaims;
    try {
      claims = await this.jwt.verifyAsync<JwtClaims>(refreshToken);
    } catch {
      return; // Invalid token — nothing to revoke
    }
    if (claims.sid) {
      await this.users.revokeSessionById(claims.sid);
    }
  }

  async getUserById(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw new BadRequestException({
        code: '4000',
        message: 'User not found',
      });
    }
    return this.toUserPayload(user);
  }

  private toUserPayload(user: {
    id: string;
    username: string;
    email: string | null;
    is_active: boolean;
    is_superuser: boolean;
    roles?: unknown;
    permissions?: unknown;
  }): AuthUserPayload {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      roles: Array.isArray(user.roles) ? (user.roles as string[]) : [],
      permissions: Array.isArray(user.permissions)
        ? (user.permissions as string[])
        : [],
    };
  }
}
