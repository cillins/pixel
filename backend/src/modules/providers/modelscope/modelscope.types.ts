/**
 * ModelScope request/response shapes.
 * Uses https://api-inference.modelscope.cn/v1 (DashScope-compatible API).
 */

export const MODELSCOPE_BASE_URL = 'https://api-inference.modelscope.cn/v1';

export interface ModelScopeImageRequest {
  model: string;
  prompt: string;
  negative_prompt?: string;
  size?: string;
  seed?: number;
  steps?: number;
  guidance?: number;
  image_url?: string;
  loras?: Array<{ model: string; strength?: number }>;
}

export interface ModelScopeVideoRequest {
  model: string;
  prompt: string;
  negative_prompt?: string;
  size?: string;
  steps?: number;
  guidance?: number;
  loras?: Array<{ model: string; strength?: number }>;
}

export interface ModelScopeSubmitResponse {
  task_id?: string;
  request_id?: string;
  code?: string;
  message?: string;
}

export interface ModelScopePollResponse {
  task_id?: string;
  task_status?: 'PENDING' | 'RUNNING' | 'SUCCEED' | 'FAILED';
  message?: string;
  output_images?: string[];
  output_video?: string;
  output_videos?: string[];
  output?: { prompt?: string };
}
