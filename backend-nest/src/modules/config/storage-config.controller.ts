import { Body, Controller, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { Public } from '../../common/decorators/public.decorator';
import { StorageService } from '../storage/storage.service';
import { SignUrlDto, SignUrlSchema } from './dto/config.dto';

/**
 * Storage utilities that aren't model-related. Mirrors
 * `backend/src/api/config/storage.py`. Currently exposes a single
 * `sign-url` route that asks the local / OSS storage to make a
 * remote URL fetchable (used by the canvas preview to bypass
 * CORS / referer checks on provider-hosted images).
 */
@ApiTags('config-storage')
@Controller('v1/storage')
export class StorageConfigController {
  constructor(private readonly storage: StorageService) {}

  @Public()
  @Post('sign-url')
  @ApiOperation({ operationId: 'storage_sign_url', summary: 'Proxy-fetch a remote URL and return a local / signed URL' })
  signUrl(@Body(new ZodValidationPipe(SignUrlSchema)) dto: SignUrlDto) {
    return this.storage.proxyUrl(dto.url);
  }
}
