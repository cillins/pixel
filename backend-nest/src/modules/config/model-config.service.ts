import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { ProviderConfigDto, ProviderKeyFieldDto } from './dto/config.dto';

/**
 * Loads the provider / model catalog from `src/config/services/<provider>/*.json`
 * and exposes Python-equivalent helpers:
 *   - listProviders()      →  [{ id, name, description, helpUrl, fields, models: [...] }]
 *   - listModels()         →  { image, video, audio, lyrics, music, llm, upscale }
 *   - getConfig(modelId)   →  merged config object
 *   - getDefault(type)     →  composite model id (e.g. "dashscope/z-image")
 *   - getDefaults()        →  { image, video, audio, ... } id map
 *
 * The catalog is loaded once on bootstrap. There is no live registry of
 * service factories like Python's `ModelRegistry` — NestJS providers
 * are DI-injected directly into `ProviderRegistry` (the runtime
 * counterpart). This service is read-only and config-shaped.
 *
 * Model JSON shape (per file, keyed by model_key):
 *   {
 *     "z-image": {
 *       "name": "Z-Image",
 *       "args": ["z-image"],
 *       "capabilities": { "supportsRefImage": false, ... },
 *       "variants": { "t2i": "z-image-turbo" },
 *       "resolutions": { "1K": { "16:9": "1536*864", ... } },
 *       "counts": { "min": 1, "max": 4 },
 *       "enabled": true,
 *       ...
 *     },
 *     ...
 *   }
 */
@Injectable()
export class ModelConfigService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ModelConfigService.name);
  /** `src/config/services/`. Computed from cwd so it works in both `tsc` (dist/) and `tsx` (src/) runtimes. */
  private readonly servicesDir = path.join(process.cwd(), 'src', 'config', 'services');

  /** Composite id ("dashscope/z-image") → flat config with provider name. */
  private readonly models = new Map<string, FlatModelConfig>();
  /** Provider id → ProviderConfig (UI metadata). */
  private readonly providers = new Map<string, ProviderConfigDto>();
  /** Type → composite id (default model for that type). */
  private readonly defaults = new Map<string, string>();

  onApplicationBootstrap(): void {
    this.load();
  }

  /** Public for tests / hot-reload. */
  load(): void {
    this.models.clear();
    this.providers.clear();
    this.defaults.clear();

    if (!fs.existsSync(this.servicesDir)) {
      this.logger.warn(`services dir missing: ${this.servicesDir}`);
      return;
    }

    const providerDirs = fs
      .readdirSync(this.servicesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory());

    for (const dirent of providerDirs) {
      const providerId = dirent.name;
      const dir = path.join(this.servicesDir, providerId);
      this.loadProvider(providerId, dir);
    }

    // Build defaults from default.json. Tolerates both short names
    // ("z-image") and composite ids ("dashscope/z-image") — Python
    // stores short names here, and a few operators have written the
    // composite form. Resolve short names by scanning known models.
    const defaultFile = path.join(this.servicesDir, 'default.json');
    if (fs.existsSync(defaultFile)) {
      const def = this.readJson<Record<string, string>>(defaultFile) ?? {};
      for (const [type, raw] of Object.entries(def)) {
        if (this.models.has(raw)) {
          this.defaults.set(type, raw);
          continue;
        }
        // Short name → scan for a model with matching model_key.
        for (const m of this.models.values()) {
          if (m.model_key === raw) {
            this.defaults.set(type, m.id);
            break;
          }
        }
      }
    }

    this.logger.log(
      `loaded ${this.models.size} models across ${this.providers.size} providers, ${this.defaults.size} defaults`,
    );
  }

  private loadProvider(providerId: string, dir: string): void {
    const providerJson = path.join(dir, 'provider.json');
    if (fs.existsSync(providerJson)) {
      const raw = this.readJson<{
        id: string;
        name: string;
        description: string;
        helpUrl?: string;
        fields?: Array<{ name: string; label: string; placeholder: string; required: boolean; type?: string }>;
      }>(providerJson);
      if (raw) {
        this.providers.set(providerId, {
          id: providerId,
          name: raw.name,
          description: raw.description ?? '',
          helpUrl: raw.helpUrl ?? null,
          fields: (raw.fields ?? []).map(
            (f) =>
              ({
                name: f.name,
                label: f.label,
                placeholder: f.placeholder,
                required: f.required,
                type: f.type ?? 'text',
              }) satisfies ProviderKeyFieldDto,
          ),
        });
      }
    }

    // Each JSON file inside the provider dir is a "type" group (image, video, audio, llm).
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'provider.json');
    for (const file of files) {
      const type = file.replace(/\.json$/, ''); // "image" | "video" | ...
      const filePath = path.join(dir, file);
      const data = this.readJson<Record<string, Record<string, unknown>>>(filePath);
      if (!data) continue;
      for (const [modelKey, cfg] of Object.entries(data)) {
        const composite = `${providerId}/${modelKey}`;
        const flat: FlatModelConfig = {
          id: composite,
          provider: providerId,
          model_key: modelKey,
          type,
          name: (cfg['name'] as string) ?? modelKey,
          args: (cfg['args'] as unknown[]) ?? [],
          capabilities: (cfg['capabilities'] as Record<string, unknown>) ?? {},
          variants: (cfg['variants'] as Record<string, string>) ?? {},
          resolutions: (cfg['resolutions'] as Record<string, unknown>) ?? null,
          durations: (cfg['durations'] as Record<string, unknown> | unknown[]) ?? null,
          counts: (cfg['counts'] as { min: number; max: number }) ?? { min: 1, max: 1 },
          modes: (cfg['modes'] as string[]) ?? [],
          voices: (cfg['voices'] as Array<{ id: string; name: string; gender: string; desc?: string }>) ?? [],
          fallback_models: (cfg['fallback_models'] as string[]) ?? [],
          enabled: (cfg['enabled'] as boolean) ?? true,
        };
        this.models.set(composite, flat);
      }
    }
  }

  private readJson<T>(p: string): T | null {
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
    } catch (err) {
      this.logger.error(`failed to read ${p}: ${(err as Error).message}`);
      return null;
    }
  }

  // =========================================================================
  // Public API — Python equivalent
  // =========================================================================

  /** Python: `list_providers()`. Returns a list with model counts per provider. */
  listProviders(): Array<{
    id: string;
    name: string;
    description: string;
    helpUrl: string | null;
    fields: ProviderKeyFieldDto[];
    models: number;
  }> {
    const counts = new Map<string, number>();
    for (const m of this.models.values()) {
      counts.set(m.provider, (counts.get(m.provider) ?? 0) + 1);
    }
    const result: Array<{
      id: string;
      name: string;
      description: string;
      helpUrl: string | null;
      fields: ProviderKeyFieldDto[];
      models: number;
    }> = [];
    for (const [id, cfg] of this.providers.entries()) {
      result.push({
        id,
        name: cfg.name,
        description: cfg.description,
        helpUrl: cfg.helpUrl ?? null,
        fields: cfg.fields,
        models: counts.get(id) ?? 0,
      });
    }
    result.sort((a, b) => a.id.localeCompare(b.id));
    return result;
  }

  /** Python: `list_models()` — grouped by type, with `is_default` flag. */
  listModels(): Record<string, Record<string, FlatModelConfig & { is_default: boolean }>> {
    const grouped: Record<string, Record<string, FlatModelConfig & { is_default: boolean }>> = {
      image: {},
      video: {},
      audio: {},
      lyrics: {},
      music: {},
      llm: {},
      upscale: {},
    };
    for (const m of this.models.values()) {
      if (!(m.type in grouped)) continue;
      grouped[m.type][m.id] = { ...m, is_default: this.defaults.get(m.type) === m.id };
    }
    return grouped;
  }

  /** Python: `get_config(model_id)`. Accepts composite or short id. */
  getConfig(modelId: string): FlatModelConfig | null {
    if (this.models.has(modelId)) return this.models.get(modelId)!;
    // Try resolving a short key by scanning all providers (Python does this).
    for (const m of this.models.values()) {
      if (m.model_key === modelId) return m;
    }
    return null;
  }

  /** Python: `get_default_id(type)`. */
  getDefault(type: string): string | null {
    return this.defaults.get(type) ?? null;
  }

  /** Python: `get_defaults()`. */
  getDefaults(): Record<string, { id: string; config: FlatModelConfig }> {
    const out: Record<string, { id: string; config: FlatModelConfig }> = {};
    for (const [type, id] of this.defaults.entries()) {
      const cfg = this.models.get(id);
      if (cfg) out[type] = { id, config: cfg };
    }
    return out;
  }
}

export interface FlatModelConfig {
  id: string;
  provider: string;
  model_key: string;
  type: string;
  name: string;
  args: unknown[];
  capabilities: Record<string, unknown>;
  variants: Record<string, string>;
  resolutions: Record<string, unknown> | null;
  durations: Record<string, unknown> | unknown[] | null;
  counts: { min: number; max: number };
  modes: string[];
  voices: Array<{ id: string; name: string; gender: string; desc?: string }>;
  fallback_models: string[];
  enabled: boolean;
}
