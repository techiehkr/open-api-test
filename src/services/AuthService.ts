// src/services/AuthService.ts
import { AuthConfig } from '../panel/types';

export class AuthService {
  async prepareAuth(auth: AuthConfig): Promise<AuthConfig> {
    // For now, just return the auth config as-is
    // We'll implement OAuth flows later
    return auth;
  }

  getAuthConfig(type: string): Partial<AuthConfig> {
    const baseConfig: Partial<AuthConfig> = { type: type as any };

    switch (type) {
      case 'bearer':
        return { ...baseConfig, token: '' };
      case 'basic':
        return { ...baseConfig, username: '', password: '' };
      case 'apiKey':
        return { ...baseConfig, apiKey: '', apiKeyName: '', apiKeyLocation: 'header' };
      case 'oauth2':
        return { ...baseConfig, clientId: '', clientSecret: '', tokenUrl: '', accessToken: '' };
      default:
        return baseConfig;
    }
  }
}