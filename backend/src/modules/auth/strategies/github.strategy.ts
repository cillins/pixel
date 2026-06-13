import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-github2';
import { AuthService } from '../auth.service';

// Extended profile type with _json field
interface ExtendedProfile extends Profile {
  _json?: {
    avatar_url?: string;
  };
}

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  private readonly logger = new Logger(GitHubStrategy.name);

  constructor(private readonly authService: AuthService) {
    super({
      clientID: process.env.GITHUB_CLIENT_ID || 'placeholder',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || 'placeholder',
      callbackURL: process.env.GITHUB_CALLBACK_URL || 'http://localhost:8001/api/v1/auth/github/callback',
      scope: ['user:email'],
      passReqToCallback: false,
    });

    if (!process.env.GITHUB_CLIENT_ID) {
      this.logger.warn('GitHub OAuth not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to enable.');
    }
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: (err: any, user?: any) => void,
  ): Promise<any> {
    this.logger.log(`GitHub OAuth callback for user: ${profile.username}`);

    const extendedProfile = profile as ExtendedProfile;

    const user = {
      oauth_provider: 'github',
      oauth_id: profile.id,
      username: profile.username || profile.displayName,
      email: profile.emails?.[0]?.value || null,
      avatar_url: profile.photos?.[0]?.value || extendedProfile._json?.avatar_url || null,
      access_token: accessToken,
    };

    done(null, user);
  }
}
