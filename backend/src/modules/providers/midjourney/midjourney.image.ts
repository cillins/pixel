import { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { AiProvider } from '../ai-provider.decorator';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';
import {
  GenerationOutput,
  PollResult,
  Provider,
  ProviderContext,
  SubmitResult,
} from '../types';

/**
 * MidjourneyImageService — image generation via Midjourney Proxy or Youchuan API.
 *
 * Supports two modes:
 *   1. Youchuan (优传): app_id + secret_key → https://ali.youchuan.cn
 *   2. Proxy: api_key as proxy URL or secret → custom proxy server
 *
 * Both modes are async: submit returns a task_id, poll checks status.
 */
@Injectable()
@AiProvider()
export class MidjourneyImageService implements Provider {
  readonly id = 'midjourney' as const;
  readonly kinds = ['image'] as const;
  private readonly logger = new Logger(MidjourneyImageService.name);

  constructor(private readonly userApiKeys: UserApiKeysService) {}

  supports(modelKey: string): boolean {
    return modelKey === 'midjourney' || modelKey.startsWith('mj-');
  }

  async submit(
    _modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required', 'midjourney', 'MISSING_PROMPT', false);
    }

    // Resolve auth
    const { apiKey, apiSecret, proxyUrl } = await this.resolveAuth(ctx?.userId);
    const useYouchuan = !!apiSecret;

    if (useYouchuan) {
      return this.submitYouchuan(prompt, apiKey, apiSecret!);
    } else if (proxyUrl) {
      return this.submitProxy(prompt, proxyUrl, apiKey);
    }

    throw new ProviderError(
      'Midjourney: neither Youchuan credentials nor proxy URL configured',
      'midjourney',
      'NO_CONFIG',
      false,
    );
  }

  async poll(
    _modelKey: string,
    providerTaskId: string,
    ctx?: ProviderContext,
  ): Promise<PollResult> {
    const { apiKey, apiSecret, proxyUrl } = await this.resolveAuth(ctx?.userId);
    const useYouchuan = !!apiSecret;

    try {
      if (useYouchuan) {
        return this.pollYouchuan(providerTaskId, apiKey, apiSecret!);
      } else if (proxyUrl) {
        return this.pollProxy(providerTaskId, proxyUrl, apiKey);
      }
      return { status: 'failed', providerTaskId, error: 'Midjourney: no config for polling', code: 'NO_CONFIG' };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`midjourney poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      return { status: 'pending', providerTaskId };
    }
  }

  // ===========================================================================
  // Youchuan mode
  // ===========================================================================

  private async submitYouchuan(prompt: string, apiKey: string, apiSecret: string): Promise<SubmitResult> {
    const axios = (await import('axios')).default;
    const response = await axios.post(
      'https://ali.youchuan.cn/v1/tob/diffusion',
      { text: prompt, callback: '' },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-youchuan-app': apiKey,
          'x-youchuan-secret': apiSecret,
        },
        timeout: 60_000,
      },
    );
    const data = response.data;
    const taskId = data.taskId ?? data.data?.taskId ?? data.id;
    if (!taskId) {
      throw new ProviderError('Youchuan: no taskId returned', 'midjourney', 'NO_TASK_ID', false);
    }
    return { providerTaskId: String(taskId), meta: { mode: 'youchuan' } };
  }

  private async pollYouchuan(providerTaskId: string, apiKey: string, apiSecret: string): Promise<PollResult> {
    const axios = (await import('axios')).default;
    const response = await axios.post(
      'https://ali.youchuan.cn/v1/tob/query',
      { taskId: providerTaskId },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-youchuan-app': apiKey,
          'x-youchuan-secret': apiSecret,
        },
        timeout: 60_000,
      },
    );
    const data = response.data;
    const inner = data.data ?? data;
    const statusVal = String(inner.status ?? '');
    const imgUrl = inner.imgUrl ?? inner.url;

    if (['2', 'SUCCESS', 'success', 'succeeded'].includes(statusVal)) {
      if (!imgUrl) {
        return { status: 'failed', providerTaskId, error: 'Youchuan succeeded but no image URL', code: 'NO_OUTPUT' };
      }
      const result: GenerationOutput = { images: [{ url: imgUrl, contentType: 'image/png' }] };
      return { status: 'succeeded', providerTaskId, result };
    }

    if (['3', 'FAILED', 'failed', 'failure'].includes(statusVal)) {
      return { status: 'failed', providerTaskId, error: `Youchuan task failed`, code: statusVal };
    }

    return { status: 'processing', providerTaskId };
  }

  // ===========================================================================
  // Proxy mode
  // ===========================================================================

  private async submitProxy(prompt: string, proxyUrl: string, apiKey: string): Promise<SubmitResult> {
    const axios = (await import('axios')).default;
    const base = proxyUrl.replace(/\/$/, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey && !apiKey.startsWith('http')) {
      headers['mj-api-secret'] = apiKey;
    }

    const response = await axios.post(
      `${base}/mj/submit/imagine`,
      { prompt, base64Array: [], notifyHook: '', state: '' },
      { headers, timeout: 60_000 },
    );
    const data = response.data;
    const taskId = data.result ?? data.id;
    if (!taskId) {
      throw new ProviderError('MJ Proxy: no task ID returned', 'midjourney', 'NO_TASK_ID', false);
    }
    return { providerTaskId: String(taskId), meta: { mode: 'proxy' } };
  }

  private async pollProxy(providerTaskId: string, proxyUrl: string, apiKey: string): Promise<PollResult> {
    const axios = (await import('axios')).default;
    const base = proxyUrl.replace(/\/$/, '');
    const headers: Record<string, string> = {};
    if (apiKey && !apiKey.startsWith('http')) {
      headers['mj-api-secret'] = apiKey;
    }

    const response = await axios.get(
      `${base}/mj/task/${providerTaskId}/fetch`,
      { headers, timeout: 60_000 },
    );
    const data = response.data;
    const statusStr = data.status ?? '';
    const statusMap: Record<string, 'pending' | 'processing' | 'succeeded' | 'failed'> = {
      SUBMITTED: 'pending',
      IN_PROGRESS: 'processing',
      SUCCESS: 'succeeded',
      FAILURE: 'failed',
    };

    const mapped = statusMap[statusStr] ?? 'pending';

    if (mapped === 'succeeded') {
      const imageUrl = data.imageUrl;
      if (!imageUrl) {
        return { status: 'failed', providerTaskId, error: 'MJ Proxy succeeded but no image URL', code: 'NO_OUTPUT' };
      }
      const result: GenerationOutput = { images: [{ url: imageUrl, contentType: 'image/png' }] };
      return { status: 'succeeded', providerTaskId, result };
    }

    if (mapped === 'failed') {
      return { status: 'failed', providerTaskId, error: data.failReason ?? 'MJ Proxy task failed', code: statusStr };
    }

    return { status: mapped, providerTaskId };
  }

  // ===========================================================================
  // Auth resolution
  // ===========================================================================

  private async resolveAuth(userId?: string): Promise<{ apiKey: string; apiSecret: string | null; proxyUrl: string | null }> {
    // Env-based resolution
    const apiKey = process.env.MIDJOURNEY_API_KEY ?? process.env.YOUCHUAN_APP_ID ?? '';
    const apiSecret = process.env.YOUCHUAN_SECRET_KEY ?? null;
    const proxyUrl = process.env.MIDJOURNEY_PROXY_URL ?? null;

    if (apiKey || proxyUrl) {
      return { apiKey, apiSecret, proxyUrl };
    }

    // BYOK fallback
    if (userId) {
      const key = await this.userApiKeys.getDecryptedKey(userId, 'midjourney');
      if (key) return { apiKey: key, apiSecret: null, proxyUrl: null };
    }

    return { apiKey: '', apiSecret: null, proxyUrl: null };
  }
}
