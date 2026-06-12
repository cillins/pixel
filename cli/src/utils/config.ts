import Conf from 'conf';

export interface CliConfig {
  apiUrl: string;
  token?: string;
  refreshToken?: string;
  userId?: string;
  username?: string;
}

const config = new Conf<CliConfig>({
  projectName: 'pixel-cli',
  defaults: {
    apiUrl: 'http://localhost:8001',
  },
});

export function getConfig(): CliConfig {
  return config.store;
}

export function setConfig(updates: Partial<CliConfig>): void {
  config.set(updates);
}

export function clearConfig(): void {
  config.clear();
}

export function getToken(): string | undefined {
  return config.get('token');
}

export function setToken(token: string, refreshToken?: string): void {
  config.set({ token });
  if (refreshToken) {
    config.set({ refreshToken });
  }
}

export function clearToken(): void {
  config.delete('token');
  config.delete('refreshToken');
  config.delete('userId');
  config.delete('username');
}

export function isLoggedIn(): boolean {
  return !!config.get('token');
}
