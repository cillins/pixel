import {
  BadRequestException,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ModelConfigService } from './model-config.service';

/**
 * Admin-only config operations. Mirrors
 * `backend/src/api/config/admin.py`. Real persistence still lives in
 * the JSON files — these endpoints are advisory stubs that surface
 * the intended state for the admin UI.
 */
@ApiTags('config-admin')
@Controller('v1/admin')
export class ConfigAdminController {
  constructor(private readonly models: ModelConfigService) {}

  @Roles('admin')
  @Post('providers/:provider_id/toggle')
  @ApiOperation({ operationId: 'admin_toggle_provider', summary: 'Toggle provider enabled state' })
  toggleProvider(@Param('provider_id') providerId: string) {
    return {
      data: {
        provider_id: providerId,
        note: 'Provider enable/disable is read from JSON `enabled` field. Edit the file and call /config/health to verify.',
      },
    };
  }

  @Roles('admin')
  @Delete('providers/:provider_id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'admin_delete_provider', summary: 'Delete a provider configuration' })
  deleteProvider(@Param('provider_id') providerId: string) {
    // v1: refuse to mutate JSON from HTTP — refuse explicitly.
    throw new BadRequestException({
      code: '4400',
      message: `Provider deletion is not exposed over HTTP. Remove the directory src/config/services/${providerId} and restart.`,
    });
  }

  @Roles('admin')
  @Post('models/:model_id/toggle')
  @ApiOperation({ operationId: 'admin_toggle_model', summary: 'Toggle model enabled state' })
  toggleModel(@Param('model_id') modelId: string) {
    return {
      data: {
        model_id: modelId,
        current: this.models.getConfig(modelId),
        note: 'Model enable/disable is read from JSON `enabled` field. Edit the file and call /config/models to verify.',
      },
    };
  }

  @Roles('admin')
  @Post('models/:model_id/default')
  @ApiOperation({ operationId: 'admin_set_default_model', summary: 'Set a model as the default for its type' })
  setDefault(@Param('model_id') modelId: string) {
    const cfg = this.models.getConfig(modelId);
    if (!cfg) {
      throw new BadRequestException({ code: '4040', message: `Model not found: ${modelId}` });
    }
    return {
      data: {
        model_id: modelId,
        type: cfg.type,
        note: 'Edit src/config/services/default.json to set this model as the default, then restart.',
      },
    };
  }

  @Roles('admin')
  @Post('models/:model_id/test')
  @ApiOperation({ operationId: 'admin_test_model', summary: 'Run a smoke test against a model' })
  testModel(@Param('model_id') modelId: string) {
    const cfg = this.models.getConfig(modelId);
    if (!cfg) {
      throw new BadRequestException({ code: '4040', message: `Model not found: ${modelId}` });
    }
    return {
      data: {
        model_id: modelId,
        test: 'config-time check passed',
        runtime_check: 'submit a real task via POST /api/v1/tasks to exercise the provider',
      },
    };
  }
}
