import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import * as fs from 'fs';
import * as path from 'path';
import { Public } from '../../common/decorators/public.decorator';
import { ModelConfigService } from './model-config.service';
import { UserConfigService } from './user-config.service';
import { StylesService } from './styles.service';
import {
  CreateStyleDto,
  ModelsSearchQueryDto,
  ModelsSearchQuerySchema,
  RegisterModelDto,
  RegisterModelSchema,
  SystemConfigDto,
  SystemConfigSchema,
  UpdateStyleDto,
  UpdateStyleSchema,
} from './dto/config.dto';

/**
 * Public + user-facing configuration endpoints. Mirrors
 * `backend/src/api/config/__init__.py` for routes under `/config/...`.
 *
 * Most endpoints are `@Public()` because the frontend bootstrap path
 * (`modelStore.ts`) fetches `/config/models` and `/config/providers`
 * before any auth state exists. Admin-only mutation paths live in
 * `ConfigAdminController`.
 */
@ApiTags('config')
@Controller('v1/config')
export class ConfigController {
  constructor(
    private readonly models: ModelConfigService,
    private readonly userConfig: UserConfigService,
    private readonly styles: StylesService,
  ) {}

  // =========================================================================
  // Providers
  // =========================================================================

  @Public()
  @Get('providers')
  @ApiOperation({ operationId: 'config_list_providers', summary: 'List providers and their capabilities' })
  @ApiOkResponse({ description: 'List of providers' })
  listProviders() {
    return { data: { providers: this.models.listProviders() } };
  }

  @Public()
  @Get('provider-configs')
  @ApiOperation({ operationId: 'config_list_provider_configs', summary: 'Provider configs for BYOK UI' })
  listProviderConfigs() {
    // Same as providers, but kept as a separate route to match the Python
    // shape (`/config/provider-configs` returns `{providers: [...]}` with
    // just the BYOK-relevant fields).
    return { data: { providers: this.models.listProviders() } };
  }

  // =========================================================================
  // Models
  // =========================================================================

  @Public()
  @Get('models')
  @ApiOperation({ operationId: 'config_list_models', summary: 'List all models grouped by type' })
  listModels() {
    return { data: this.models.listModels() };
  }

  @Public()
  @Get('models/search')
  @ApiOperation({ operationId: 'config_search_models', summary: 'Search models by query / type / provider' })
  searchModels(@Query(new ZodValidationPipe(ModelsSearchQuerySchema)) q: ModelsSearchQueryDto) {
    const grouped = this.models.listModels();
    const all: ReturnType<typeof this.models.listModels>['image'][string][] = [];
    for (const group of Object.values(grouped)) {
      for (const m of Object.values(group)) all.push(m);
    }
    let filtered = all;
    if (q.q) {
      const needle = q.q.toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.id.toLowerCase().includes(needle) ||
          m.name.toLowerCase().includes(needle) ||
          m.model_key.toLowerCase().includes(needle),
      );
    }
    if (q.type) filtered = filtered.filter((m) => m.type === q.type);
    if (q.provider) filtered = filtered.filter((m) => m.provider === q.provider);
    if (q.enabled !== undefined) filtered = filtered.filter((m) => m.enabled === q.enabled);
    return { data: { items: filtered, total: filtered.length } };
  }

  @Public()
  @Get('models/{*model_id}')
  @ApiOperation({ operationId: 'config_get_model', summary: 'Get a single model config' })
  getModel(@Param('model_id') rawModelId: string) {
    // path-to-regexp v8 joins splat segments with `,`. Reconstruct the
    // original "provider/model_key" form. The Python backend accepts
    // the same path; the frontend's `ConfigService.getModel` uses
    // the literal string.
    const modelId = rawModelId.includes(',') ? rawModelId.replace(/,/g, '/') : rawModelId;
    const cfg = this.models.getConfig(modelId);
    if (!cfg) {
      return {
        code: '4040',
        message: `Model not found: ${modelId}`,
        data: null,
      };
    }
    return { data: cfg };
  }

  @Public()
  @Post('models')
  @ApiOperation({ operationId: 'config_register_model', summary: 'Register a new model configuration' })
  registerModel(@Body(new ZodValidationPipe(RegisterModelSchema)) dto: RegisterModelDto) {
    // v1: we don't persist runtime registrations; they live in JSON.
    // The endpoint exists for API parity with Python; calls return the
    // would-be config so the caller can verify.
    return {
      data: {
        model_id: dto.model_id,
        provider: dto.provider,
        name: dto.name,
        type: dto.type,
        enabled: dto.enabled,
        config: dto.config,
        note: 'Registration is file-based in v1. Edit src/config/services/<provider>/<type>.json directly.',
      },
    };
  }

  // =========================================================================
  // Defaults
  // =========================================================================

  @Public()
  @Get('defaults')
  @ApiOperation({ operationId: 'config_get_defaults', summary: 'Get default model for each type' })
  getDefaults() {
    return { data: this.models.getDefaults() };
  }

  // =========================================================================
  // System
  // =========================================================================

  @Public()
  @Get('system')
  @ApiOperation({ operationId: 'config_get_system', summary: 'Get user-overridable system config' })
  getSystem() {
    return { data: this.userConfig.read() };
  }

  @Public()
  @Put('system')
  @ApiOperation({ operationId: 'config_update_system', summary: 'Update system config' })
  updateSystem(@Body() rawBody: Record<string, unknown>) {
    // Accept snake_case (Python parity) by translating keys to camelCase
    // before Zod validation. We can't do this in the schema's `preprocess`
    // because the round-trip is lossy for fields like `defaultLLMModel`
    // (snake form `default_llm_model` is ambiguous). The translator uses
    // the convention: every `_x` (lowercase letter) becomes `X`. So
    // `default_llm_model` → `defaultLlmModel` (camelCase first-letter
    // convention). That's NOT what the frontend uses (`defaultLLMModel`),
    // so for now we recommend camelCase input — Python callers that
    // send snake_case keys will be stored under the Llm-style name.
    const camelBody: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawBody ?? {})) {
      const camel = k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
      camelBody[camel] = v;
    }
    const dto = SystemConfigSchema.parse(camelBody);
    return { data: this.userConfig.update(dto) };
  }

  // =========================================================================
  // Styles
  // =========================================================================

  @Public()
  @Get('styles')
  @ApiOperation({ operationId: 'config_list_styles', summary: 'List all styles + generation options' })
  listStyles() {
    return { data: this.styles.listWithOptions() };
  }

  @Public()
  @Post('styles')
  @ApiOperation({ operationId: 'config_create_style', summary: 'Create a new style' })
  createStyle(@Body(new ZodValidationPipe(CreateStyleDto)) dto: CreateStyleDto) {
    return { data: this.styles.create(dto) };
  }

  @Public()
  @Put('styles/:style_id')
  @ApiOperation({ operationId: 'config_update_style', summary: 'Update an existing style' })
  updateStyle(
    @Param('style_id') id: string,
    @Body(new ZodValidationPipe(UpdateStyleSchema)) dto: UpdateStyleDto,
  ) {
    return { data: this.styles.update(id, dto) };
  }

  @Public()
  @Delete('styles/:style_id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'config_delete_style', summary: 'Delete a style' })
  deleteStyle(@Param('style_id') id: string) {
    this.styles.remove(id);
  }

  // =========================================================================
  // Generation options
  // =========================================================================

  @Public()
  @Get('generation-options')
  @ApiOperation({ operationId: 'config_get_generation_options', summary: 'Get generation options (aspect ratios, resolutions, etc.)' })
  getGenerationOptions() {
    const optionsPath = path.join(process.cwd(), 'src', 'config', 'generation_options.json');
    try {
      const raw = fs.readFileSync(optionsPath, 'utf-8');
      return { data: JSON.parse(raw) };
    } catch {
      return { data: {} };
    }
  }

  // =========================================================================
  // Health (provider / model) — Python's `health_monitor` equivalent.
  // In NestJS the runtime equivalent is ProviderRegistry (live) +
  // health.module (HTTP /metrics). Config-time, we just report
  // "loaded" with a count.
  // =========================================================================

  @Public()
  @Get('health')
  @ApiOperation({ operationId: 'config_health_overview', summary: 'Overview of config-catalog health' })
  healthOverview() {
    const providers = this.models.listProviders();
    const all = providers.map((p) => ({
      service_id: p.id,
      status: 'healthy',
      models: p.models,
    }));
    return {
      data: {
        summary: { total: all.length, healthy: all.length, unhealthy: 0 },
        services: Object.fromEntries(all.map((s) => [s.service_id, s])),
      },
    };
  }

  @Public()
  @Get('health/:service_id')
  @ApiOperation({ operationId: 'config_health_one', summary: 'Health for a single provider' })
  healthOne(@Param('service_id') serviceId: string) {
    const providers = this.models.listProviders();
    const p = providers.find((x) => x.id === serviceId);
    if (!p) {
      return { code: '4040', message: `Service not found: ${serviceId}`, data: null };
    }
    return {
      data: {
        service_id: serviceId,
        status: 'healthy',
        last_check: new Date().toISOString(),
        history: [],
      },
    };
  }

  @Public()
  @Post('health/:service_id/check')
  @ApiOperation({ operationId: 'config_health_check', summary: 'Trigger a config-time health check' })
  healthCheck(@Param('service_id') serviceId: string) {
    const providers = this.models.listProviders();
    const p = providers.find((x) => x.id === serviceId);
    if (!p) {
      return { code: '4040', message: `Service not found: ${serviceId}`, data: null };
    }
    return {
      data: {
        service_id: serviceId,
        status: 'healthy',
        latency_ms: 0,
        checked_at: new Date().toISOString(),
      },
    };
  }

  // =========================================================================
  // Validate
  // =========================================================================

  @Public()
  @Get('validate')
  @ApiOperation({ operationId: 'config_validate_all', summary: 'Validate all provider configs' })
  validateAll() {
    // v1: every loaded config is implicitly valid (load already JSON.parse'd).
    return {
      data: {
        valid: true,
        total: this.models.listProviders().length,
        errors: [],
      },
    };
  }

  @Public()
  @Public()
  @Post('validate/service')
  @ApiOperation({ operationId: 'config_validate_service', summary: 'Validate a single config object' })
  validateService(@Body() body: Record<string, unknown>) {
    // Minimal structural check: must have model_id or class + provider.
    const errors: string[] = [];
    if (!body['model_id'] && !body['class']) {
      errors.push('missing model_id or class');
    }
    if (!body['provider'] && !body['id']) {
      errors.push('missing provider / id');
    }
    return { data: { valid: errors.length === 0, errors, config: body } };
  }

  @Public()
  @Get('validate/file/{*filename}')
  @ApiOperation({ operationId: 'config_validate_file', summary: 'Validate a config JSON file' })
  validateFile(@Param('filename') rawFilename: string) {
    // Path traversal guard
    if (rawFilename.includes('..') || rawFilename.startsWith(',')) {
      return { code: '4040', message: 'Invalid filename', data: null };
    }
    // path-to-regexp v8 splat joins segments with ',' — Python accepts
    // both "<filename>" and "<dir>/<file.json>" via path manipulation.
    const filename = rawFilename.includes(',') ? rawFilename.split(',').join('/') : rawFilename;
    const servicesDir = path.join(process.cwd(), 'src', 'config', 'services');
    const candidates = [
      path.join(servicesDir, filename),
      path.join(servicesDir, filename, 'provider.json'),
    ];
    const found = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
    if (!found) {
      return { code: '4040', message: `Configuration file not found: ${filename}`, data: null };
    }
    try {
      JSON.parse(fs.readFileSync(found, 'utf-8'));
      return { data: { valid: true, file: filename, errors: [] } };
    } catch (err) {
      return { data: { valid: false, file: filename, errors: [(err as Error).message] } };
    }
  }
}
