import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as client from 'openid-client';

export type OAuthProvider = 'google' | 'github';

export interface OAuthUserProfile {
  oauth_provider: string;
  oauth_id: string;
  username: string;
  email: string | null;
  avatar_url: string | null;
}

export interface AuthorizationResult {
  /** URL to redirect the user to */
  url: string;
  /** PKCE code verifier — store in session/cookie, needed at callback */
  codeVerifier: string;
  /** CSRF state — store in session/cookie, needed at callback */
  state: string;
}

@Injectable()
export class OAuthService implements OnModuleInit {
  private readonly logger = new Logger(OAuthService.name);

  private configs: Partial<Record<OAuthProvider, client.Configuration>> = {};

  async onModuleInit(): Promise<void> {
    await Promise.all([this.initGoogle(), this.initGitHub()]);
  }

  // ─── Initialization ───────────────────────────────────────

  private async initGoogle(): Promise<void> {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      this.logger.warn('Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.');
      return;
    }
    try {
      this.configs.google = await client.discovery(
        new URL('https://accounts.google.com'),
        clientId,
        clientSecret,
      );
      this.logger.log('Google OAuth configuration initialized via OIDC discovery');
    } catch (err: any) {
      this.logger.error(`Google OIDC discovery failed: ${err.message}`);
    }
  }

  private initGitHub(): Promise<void> {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      this.logger.warn('GitHub OAuth not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.');
      return Promise.resolve();
    }
    // GitHub is a pure OAuth2 provider (no OIDC discovery)
    this.configs.github = new client.Configuration(
      {
        issuer: 'https://github.com',
        authorization_endpoint: 'https://github.com/login/oauth/authorize',
        token_endpoint: 'https://github.com/login/oauth/access_token',
      },
      clientId,
      clientSecret,
    );
    this.logger.log('GitHub OAuth configuration initialized');
    return Promise.resolve();
  }

  private getConfig(provider: OAuthProvider): client.Configuration {
    const config = this.configs[provider];
    if (!config) {
      throw new Error(`OAuth provider "${provider}" is not configured`);
    }
    return config;
  }

  // ─── Public API ───────────────────────────────────────────

  /**
   * Build an authorization URL with PKCE + state for the given provider.
   * The caller must persist `codeVerifier` and `state` (e.g. in a signed cookie)
   * and send them back at the callback.
   */
  async getAuthorizationUrl(provider: OAuthProvider): Promise<AuthorizationResult> {
    const config = this.getConfig(provider);
    const redirectUri = this.getCallbackUrl(provider);

    const codeVerifier = client.randomPKCECodeVerifier();
    const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
    const state = client.randomState();

    const parameters: Record<string, string> = {
      redirect_uri: redirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    };

    if (provider === 'google') {
      parameters.scope = 'openid email profile';
    } else if (provider === 'github') {
      parameters.scope = 'user:email';
    }

    // Always use state for CSRF protection
    parameters.state = state;

    const url = client.buildAuthorizationUrl(config, parameters);
    return { url: url.href, codeVerifier, state };
  }

  /**
   * Exchange the authorization code for tokens.
   * `currentUrl` is the full callback URL including query parameters.
   */
  async handleCallback(
    provider: OAuthProvider,
    currentUrl: URL,
    codeVerifier: string,
    state?: string,
  ): Promise<client.TokenEndpointResponse> {
    const config = this.getConfig(provider);

    const checks: client.AuthorizationCodeGrantChecks = {
      pkceCodeVerifier: codeVerifier,
    };
    if (state) {
      checks.expectedState = state;
    }

    return client.authorizationCodeGrant(config, currentUrl, checks);
  }

  /**
   * Fetch the user's profile using the access token.
   */
  async fetchUserProfile(provider: OAuthProvider, accessToken: string): Promise<OAuthUserProfile> {
    if (provider === 'google') {
      return this.fetchGoogleProfile(accessToken);
    }
    if (provider === 'github') {
      return this.fetchGitHubProfile(accessToken);
    }
    throw new Error(`Unsupported OAuth provider: ${provider}`);
  }

  // ─── Profile fetching ─────────────────────────────────────

  private async fetchGoogleProfile(accessToken: string): Promise<OAuthUserProfile> {
    const config = this.getConfig('google');
    const userInfo = await client.fetchUserInfo(config, accessToken, client.skipSubjectCheck);

    return {
      oauth_provider: 'google',
      oauth_id: userInfo.sub,
      username: (userInfo.name || userInfo.given_name || userInfo.sub).replace(/\s+/g, '_'),
      email: userInfo.email ?? null,
      avatar_url: userInfo.picture ?? null,
    };
  }

  private async fetchGitHubProfile(accessToken: string): Promise<OAuthUserProfile> {
    const res = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'pixel-app',
        Accept: 'application/vnd.github.v3+json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      this.logger.error(`GitHub userinfo request failed: ${res.status} ${body}`);
      throw new Error('Failed to fetch GitHub user profile');
    }

    const json: any = await res.json();

    // Fetch primary email if not public
    let email: string | null = json.email ?? null;
    if (!email) {
      try {
        const emailRes = await fetch('https://api.github.com/user/emails', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'User-Agent': 'pixel-app',
            Accept: 'application/vnd.github.v3+json',
          },
          signal: AbortSignal.timeout(10_000),
        });
        if (emailRes.ok) {
          const emails: any[] = await emailRes.json();
          email = emails?.find((e: any) => e.primary)?.email || emails?.[0]?.email || null;
        }
      } catch (err: any) {
        this.logger.warn(`Failed to fetch GitHub emails: ${err.message}`);
      }
    }

    return {
      oauth_provider: 'github',
      oauth_id: String(json.id),
      username: json.login || json.name || String(json.id),
      email,
      avatar_url: json.avatar_url ?? null,
    };
  }

  // ─── Helpers ──────────────────────────────────────────────

  private getCallbackUrl(provider: OAuthProvider): string {
    const base = process.env.BACKEND_URL || 'http://localhost:8001';
    return `${base}/api/v1/auth/${provider}/callback`;
  }
}
