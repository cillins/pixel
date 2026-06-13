import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Logger,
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
  private readonly logger = new Logger(AuthService.name);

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
    if (!user.password_hash) {
      throw new UnauthorizedException({
        code: '4010',
        message: 'This account uses OAuth login. Please use GitHub or Google.',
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

  /**
   * Find or create user from OAuth profile
   */
  async findOrCreateOAuthUser(profile: {
    oauth_provider: string;
    oauth_id: string;
    username: string;
    email?: string | null;
    avatar_url?: string | null;
  }): Promise<AuthUserPayload> {
    // Try to find existing OAuth user
    let user = await this.users.findByOAuthId(profile.oauth_provider, profile.oauth_id);

    if (user) {
      // Update last login and avatar
      await this.users.updateLastLogin(user.id);
      if (profile.avatar_url && profile.avatar_url !== user.avatar_url) {
        await this.users.updateAvatarUrl(user.id, profile.avatar_url);
      }
      return this.toUserPayload(user);
    }

    // Check if email already exists (account linking)
    if (profile.email) {
      const existingUser = await this.users.findByEmail(profile.email);
      if (existingUser) {
        // Link OAuth to existing account
        this.logger.log(`Linking ${profile.oauth_provider} to existing user ${existingUser.username} (email: ${profile.email})`);
        await this.users.linkOAuth(existingUser.id, profile.oauth_provider, profile.oauth_id);
        if (profile.avatar_url && profile.avatar_url !== existingUser.avatar_url) {
          await this.users.updateAvatarUrl(existingUser.id, profile.avatar_url);
        }
        await this.users.updateLastLogin(existingUser.id);
        return this.toUserPayload(existingUser);
      }
    }

    // Generate unique username
    let username = profile.username;
    const existingUsername = await this.users.findByUsername(username);
    if (existingUsername) {
      username = `${profile.username}_${Date.now()}`;
    }

    // Create new OAuth user
    user = await this.users.createOAuthUser({
      username,
      email: profile.email,
      oauthProvider: profile.oauth_provider,
      oauthId: profile.oauth_id,
      avatarUrl: profile.avatar_url,
    });

    this.logger.log(`Created new OAuth user: ${username} via ${profile.oauth_provider}`);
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

  // ════════════════════════════════════════════════════════════
  // Session management
  // ════════════════════════════════════════════════════════════

  /** GET /auth/session — current session details */
  async getCurrentSession(claims: JwtClaims) {
    const user = await this.users.findById(claims.sub);
    if (!user) {
      throw new UnauthorizedException({ code: '4010', message: 'User not found' });
    }
    const session = claims.sid
      ? await this.users.findSessionById(claims.sid)
      : null;
    return {
      authenticated: true,
      session_id: claims.sid ?? null,
      user: this.toUserPayload(user),
      session: session ? this.serializeSession(session) : null,
    };
  }

  /** GET /auth/sessions — list user sessions */
  async listSessions(userId: string, includeInactive = false) {
    const sessions = await this.users.listSessionsByUser(userId, includeInactive);
    return {
      items: sessions.map((s) => this.serializeSession(s)),
      total: sessions.length,
    };
  }

  /** DELETE /auth/sessions/:sessionId — revoke a specific session */
  async revokeSession(userId: string, sessionId: string, currentSid?: string) {
    const isCurrent = sessionId === currentSid;
    const revoked = await this.users.revokeUserSession(userId, sessionId, 'user_request');
    if (!revoked) {
      throw new BadRequestException({ code: '4000', message: 'Session not found or already revoked' });
    }
    return { session_id: sessionId, revoked: true, current: isCurrent };
  }

  /** POST /auth/logout-all — revoke all sessions */
  async revokeAllSessions(userId: string) {
    await this.users.revokeAllSessionsForUser(userId);
    const remaining = await this.users.listSessionsByUser(userId, true);
    const revokedCount = remaining.filter((s) => s.status === 'revoked').length;
    return { user_id: userId, all_devices: true, revoked_sessions: revokedCount };
  }

  /** Update avatar URL in the users table */
  async updateAvatarUrl(userId: string, avatarUrl: string) {
    await this.users.updateAvatarUrl(userId, avatarUrl);
  }

  private toUserPayload(user: {
    id: string;
    username: string;
    email: string | null;
    is_active: boolean;
    is_superuser: boolean;
    avatar_url?: string | null;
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

  private serializeSession(session: {
    id: string;
    session_family_id: string;
    status: string;
    device_name: string | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: number;
    updated_at: number;
    expires_at: number;
    last_used_at: number | null;
    revoked_at: number | null;
    revoked_reason: string | null;
  }) {
    return {
      id: session.id,
      session_family_id: session.session_family_id,
      status: session.status,
      device_name: session.device_name,
      ip_address: session.ip_address,
      user_agent: session.user_agent,
      created_at: session.created_at,
      updated_at: session.updated_at,
      expires_at: session.expires_at,
      last_used_at: session.last_used_at,
      revoked_at: session.revoked_at,
      revoked_reason: session.revoked_reason,
    };
  }
}
