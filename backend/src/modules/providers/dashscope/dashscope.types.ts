/**
 * DashScope request/response shapes used by the image, video, and audio
 * services in this folder.
 *
 * Not exhaustive — only the fields we actually read are typed. Anything
 * else comes back as `unknown` and is ignored.
 */

export type DashScopeRegion = 'cn' | 'intl';

export const DASHSCOPE_BASE_URLS: Record<DashScopeRegion, string> = {
  cn: 'https://dashscope.aliyuncs.com/api/v1',
  intl: 'https://dashscope-intl.aliyuncs.com/api/v1',
};

// ============================================================================
// Image
// ============================================================================

export interface DashScopeImageContent {
  text?: string;
  image?: string;
}

export interface DashScopeImageMessage {
  role: 'user';
  content: DashScopeImageContent[];
}

export interface DashScopeImageInput {
  messages: DashScopeImageMessage[];
}

/**
 * Legacy async endpoints (`text2image/image-synthesis`,
 * `image2image/image-synthesis`) use a flat `input` shape — `prompt` at the
 * top level, optionally `images` and `negative_prompt`. We keep this in a
 * union with the modern `messages` shape rather than guessing.
 */
export interface DashScopeLegacyImageInput {
  prompt: string;
  images?: string[];
  negative_prompt?: string;
  [key: string]: unknown;
}

export type DashScopeImageInputUnion =
  | DashScopeImageInput
  | DashScopeLegacyImageInput;

export interface DashScopeImageParameters {
  size?: string;
  n?: number;
  watermark?: boolean;
  seed?: number;
  negative_prompt?: string;
  prompt_extend?: boolean;
  /** wan2.7-image-pro — controls reasoning effort ('low' | 'medium' | 'high'). */
  thinking_mode?: string;
  /** wan2.7-image-pro — chain-of-thought image generation. */
  enable_sequential?: boolean;
  [key: string]: unknown;
}

export interface DashScopeSubmitRequest {
  model: string;
  input: DashScopeImageInputUnion;
  parameters?: DashScopeImageParameters;
}

// ============================================================================
// Video
// ============================================================================

/**
 * One entry in a Wan 2.7 / HappyHorse `media[]` array. The API distinguishes
 * references by `type` — first frame for I2V, reference images / videos for
 * R2V, source video for V2V.
 */
export interface DashScopeVideoMediaItem {
  type: 'first_frame' | 'reference_image' | 'reference_video' | 'video';
  url: string;
}

/**
 * Unified video input. Different generations use different subsets of these
 * fields — we keep them all optional and the service code decides which to
 * send.
 */
export interface DashScopeVideoInput {
  prompt: string;
  negative_prompt?: string;
  audio_url?: string;
  /** wan 2.7 / happyhorse — unified media array. */
  media?: DashScopeVideoMediaItem[];
  /** wan 2.6 R2V. */
  reference_urls?: string[];
  /** wan 2.2 KF2V / legacy i2v. */
  first_frame_url?: string;
  last_frame_url?: string;
  /** legacy t2v/i2v. */
  img_url?: string;
  reference_video_urls?: string[];
  [key: string]: unknown;
}

export interface DashScopeVideoParameters {
  size?: string;
  resolution?: string;
  /** wan 2.7 / happyhorse — '16:9' | '9:16' | '1:1' | etc. */
  ratio?: string;
  duration?: number;
  shot_type?: string;
  template?: string;
  /** wan 2.6 R2V — enable audio generation. */
  audio?: boolean;
  /** wan 2.7 video edit / happyhorse video edit. */
  audio_setting?: string;
  seed?: number;
  watermark?: boolean;
  prompt_extend?: boolean;
  [key: string]: unknown;
}

export interface DashScopeVideoSubmitRequest {
  model: string;
  input: DashScopeVideoInput;
  parameters?: DashScopeVideoParameters;
}

// ============================================================================
// Audio
// ============================================================================

export interface DashScopeAudioInput {
  text: string;
  voice?: string;
  language_type?: string;
  [key: string]: unknown;
}

export interface DashScopeAudioRequest {
  model: string;
  input: DashScopeAudioInput;
}

/**
 * TTS sync response — `output.audio.url` is the primary shape. Some models
 * also surface the audio under `output.choices[0].message.content[].audio`.
 */
export interface DashScopeAudioResponse {
  output?: {
    /** String URL or { url } object — both observed. */
    audio?: string | { url?: string };
    choices?: DashScopeChoice[];
    code?: string;
    message?: string;
  };
  usage?: DashScopeUsage;
  request_id?: string;
  code?: string;
  message?: string;
}

// ============================================================================
// Common response shapes
// ============================================================================

/**
 * Submit response is shared across three endpoints that return *different*
 * output shapes:
 *   - async (unified) → `{ task_id, task_status }`
 *   - async (legacy)  → `{ task_id, task_status }`
 *   - sync (multimodal) → `{ choices[*].message.content[*].image }`
 * We model all of them as optional on a single type.
 */
export interface DashScopeSubmitResponse {
  output?: {
    task_id?: string;
    task_status?: string;
    text?: string;
    finish_reason?: string;
    choices?: DashScopeChoice[];
    /** Legacy image endpoint. */
    results?: Array<{ url?: string; orig_prompt?: string; actual_prompt?: string }>;
    /** Sync TTS — see DashScopeAudioResponse for the dedicated shape. */
    audio?: string | { url?: string };
    code?: string;
    message?: string;
  };
  usage?: DashScopeUsage;
  request_id?: string;
  code?: string;
  message?: string;
}

export interface DashScopeChoiceMessageContent {
  type?: string;
  image?: string;
  video?: string;
  audio?: string | { url?: string };
  text?: string;
}

export interface DashScopeChoiceMessage {
  role?: string;
  content?: DashScopeChoiceMessageContent[];
}

export interface DashScopeChoice {
  finish_reason?: string;
  message?: DashScopeChoiceMessage;
}

export interface DashScopePollOutput {
  task_id?: string;
  task_status?: string;
  submit_time?: string;
  scheduled_time?: string;
  end_time?: string;
  finished?: boolean;
  choices?: DashScopeChoice[];
  // Old endpoints put images under `results[]`.
  results?: Array<{ url?: string; orig_prompt?: string; actual_prompt?: string }>;
  // Async video endpoints put the result URL here.
  video_url?: string;
  // Multimodal sync endpoint error info
  code?: string;
  message?: string;
}

export interface DashScopeUsage {
  image_count?: number;
  video_count?: number;
  video_duration?: number;
  size?: string;
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  [key: string]: unknown;
}

export interface DashScopePollResponse {
  output?: DashScopePollOutput;
  usage?: DashScopeUsage;
  request_id?: string;
  code?: string;
  message?: string;
}

