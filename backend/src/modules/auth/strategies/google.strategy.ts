import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-google-oauth20';
import { AuthService } from '../auth.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  private readonly logger = new Logger(GoogleStrategy.name);

  constructor(private readonly authService: AuthService) {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID || 'placeholder',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'placeholder',
      callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:8001/api/v1/auth/google/callback',
      scope: ['email', 'profile'],
      passReqToCallback: false,
    });

    if (!process.env.GOOGLE_CLIENT_ID) {
      this.logger.warn('Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable.');
    }
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: (err: any, user?: any) => void,
  ): Promise<any> {
    this.logger.log(`Google OAuth callback for user: ${profile.displayName}`);

    const user = {
      oauth_provider: 'google',
      oauth_id: profile.id,
      username: profile.displayName?.replace(/\s+/g, '_') || profile.id,
      email: profile.emails?.[0]?.value || null,
      avatar_url: profile.photos?.[0]?.value || profile._json?.picture || null,
      access_token: accessToken,
    };

    done(null, user);
  }
}
