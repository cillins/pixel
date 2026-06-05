/**
 * Kling request/response shapes used by the video service in this folder.
 *
 * Kling is offered on Aliyun Bailian's DashScope platform — the request
 * goes to `dashscope.aliyuncs.com` with a `KLING_API_KEY` bearer, but the
 * payload shape is Kling's own. Only the fields we actually read are
 * typed; everything else passes through as `unknown`.
 */

export const KLING_BASE_URL = 'https://dashscope.aliyuncs.com/api/v1';

// ============================================================================
// Submit
// ============================================================================

export type KlingMediaType =
  | 'first_frame'
  | 'last_frame'
  | 'refer'
  | 'base'
  | 'feature';

export interface KlingMediaItem {
  type: KlingMediaType;
  url: string;
  /** Only valid when `type` is `base` or `feature`. `'yes'` / `'no'`. */
  keep_original_sound?: 'yes' | 'no';
  [key: string]: unknown;
}

export interface KlingMultiPrompt {
  index: number;
  prompt: string;
  duration: number;
  [key: string]: unknown;
}

export interface KlingElement {
  element_id: number;
  [key: string]: unknown;
}

export interface KlingVideoInput {
  /** Omit when `shot_type=customize` — `multi_prompt` drives content. */
  prompt?: string;
  media?: KlingMediaItem[];
  multi_shot?: boolean;
  shot_type?: 'intelligence' | 'customize';
  multi_prompt?: KlingMultiPrompt[];
  element_list?: KlingElement[];
  [key: string]: unknown;
}

export interface KlingVideoParameters {
  mode?: 'pro' | 'std';
  aspect_ratio?: '16:9' | '9:16' | '1:1';
  duration?: number;
  audio?: boolean;
  watermark?: boolean;
  [key: string]: unknown;
}

export interface KlingVideoSubmitRequest {
  /** DashScope Bailian format: always `kling/<modelKey>`. */
  model: string;
  input: KlingVideoInput;
  parameters?: KlingVideoParameters;
}

export interface KlingSubmitResponse {
  output?: {
    task_id?: string;
    task_status?: string;
    code?: string;
    message?: string;
  };
  request_id?: string;
  code?: string;
  message?: string;
}

// ============================================================================
// Poll
// ============================================================================

export interface KlingPollOutput {
  task_id?: string;
  task_status?: string;
  submit_time?: string;
  scheduled_time?: string;
  end_time?: string;
  /** Final unwatermarked video. */
  video_url?: string;
  /** Same video with the Kling AI watermark baked in. */
  watermark_video_url?: string;
  orig_prompt?: string;
  code?: string;
  message?: string;
  [key: string]: unknown;
}

export interface KlingUsage {
  duration?: number;
  size?: string;
  fps?: number;
  /** Resolution bucket — `'720'` or `'1080'`. */
  SR?: string;
  audio?: boolean;
  video_count?: number;
  [key: string]: unknown;
}

export interface KlingPollResponse {
  output?: KlingPollOutput;
  usage?: KlingUsage;
  request_id?: string;
  code?: string;
  message?: string;
}
