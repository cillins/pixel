/**
 * VolcEngine (ByteDance / 火山引擎) request/response shapes.
 *
 * Uses the Ark API at https://ark.cn-beijing.volces.com/api/v3
 * Auth is via Bearer token (ARK API key).
 */

export const VOLCENGINE_IMAGE_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
export const VOLCENGINE_VIDEO_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks';

// ============================================================================
// Image (synchronous, OpenAI-compatible endpoint)
// ============================================================================

export interface VolcengineImageRequest {
  model: string;
  prompt: string;
  size?: string;
  n?: number;
  seed?: number;
  negative_prompt?: string;
  watermark?: boolean;
  image?: string | string[];
  sequential_image_generation?: string;
  sequential_image_generation_options?: { max_images?: number };
}

export interface VolcengineImageResponse {
  data?: Array<{ url?: string; b64_json?: string }>;
  created?: number;
}

// ============================================================================
// Video (async with task polling)
// ============================================================================

export interface VolcengineVideoContentItem {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
  role?: string;
}

export interface VolcengineVideoRequest {
  model: string;
  content: VolcengineVideoContentItem[];
  generate_audio?: boolean;
}

export interface VolcengineVideoSubmitResponse {
  id?: string;
  status?: string;
  error?: { code?: string; message?: string };
}

export interface VolcengineVideoPollResponse {
  id?: string;
  status?: string;
  content?: {
    video_url?: string;
  };
  error?: { code?: string; message?: string };
}
