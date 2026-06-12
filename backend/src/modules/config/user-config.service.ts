import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { SystemConfigDto } from './dto/config.dto';

/**
 * Read/write `src/config/user_config.json` — the user-overridable
 * defaults (default image / video / audio / llm model, default style).
 * Mirrors `backend/src/api/config/system.py`.
 */
@Injectable()
export class UserConfigService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UserConfigService.name);
  private readonly filePath = path.join(
    process.cwd(),
    'src',
    'config',
    'user_config.json',
  );

  onApplicationBootstrap(): void {
    // Ensure the parent dir exists (first run on a fresh checkout).
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      const defaults: SystemConfigPayload = {};
      fs.writeFileSync(this.filePath, JSON.stringify(defaults, null, 2), 'utf-8');
      this.logger.log(`initialized empty user_config.json`);
    }
  }

  read(): SystemConfigPayload {
    if (!fs.existsSync(this.filePath)) return {};
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as SystemConfigPayload;
    } catch (err) {
      this.logger.error(`failed to parse user_config.json: ${(err as Error).message}`);
      return {};
    }
  }

  /** Merge the incoming patch into the existing file. Keys are camelCase
   * (DTO contract — see `SystemConfigSchema`). The disk format is also
   * camelCase, so we merge as-is. */
  update(patch: SystemConfigDto): SystemConfigPayload {
    const current = this.read();
    const merged: SystemConfigPayload = { ...current };
    for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
      if (v === undefined) continue;
      (merged as Record<string, unknown>)[k] = v;
    }
    fs.writeFileSync(this.filePath, JSON.stringify(merged, null, 2), 'utf-8');
    return merged;
  }
}

export type SystemConfigPayload = Partial<{
  defaultImageModel: string;
  defaultVideoModel: string;
  defaultAudioModel: string;
  defaultLLMModel: string;
  defaultStyle: string;
  defaultAspectRatio: string;
  defaultResolution: string;
  defaultRatio: string;
}>;
