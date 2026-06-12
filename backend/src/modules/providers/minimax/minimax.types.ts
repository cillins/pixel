/**
 * MiniMax request/response shapes.
 *
 * MiniMax uses https://api.minimaxi.com/v1 for all endpoints.
 * Auth is via Bearer token + optional x-minimax-group-id header.
 */

export const MINIMAX_BASE_URL = 'https://api.minimaxi.com/v1';

// ============================================================================
// Common
// ============================================================================

export interface MiniMaxBaseResponse {
  base_resp?: {
    status_code?: number;
    status_msg?: string;
  };
}

// ============================================================================
// Video
// ============================================================================

export interface MiniMaxVideoSubmitRequest {
  model: string;
  prompt: string;
  first_frame_image?: string;
  last_frame_image?: string;
  duration?: number;
  resolution?: string;
  aigc_watermark?: boolean;
  prompt_optimizer?: boolean;
  fast_pretreatment?: boolean;
  callback_url?: string;
}

export interface MiniMaxVideoSubmitResponse extends MiniMaxBaseResponse {
  task_id?: string;
  id?: string;
  data?: { task_id?: string; id?: string };
}

export interface MiniMaxVideoPollResponse extends MiniMaxBaseResponse {
  task_id?: string;
  status?: string;
  file_id?: string;
  video_url?: string;
  download_url?: string;
  error_message?: string;
  message?: string;
  file?: { download_url?: string };
}

export interface MiniMaxFileRetrieveResponse extends MiniMaxBaseResponse {
  file?: { download_url?: string };
  download_url?: string;
}

// ============================================================================
// Audio (TTS)
// ============================================================================

export interface MiniMaxAudioVoiceSetting {
  voice_id: string;
  speed?: number;
  vol?: number;
  pitch?: number;
}

export interface MiniMaxAudioSetting {
  audio_sample_rate?: number;
  sample_rate?: number;
  bitrate?: number;
  format?: string;
  channel?: number;
}

export interface MiniMaxAudioSubmitRequest {
  model: string;
  text?: string;
  text_file_id?: string;
  language_boost?: string;
  voice_setting: MiniMaxAudioVoiceSetting;
  audio_setting: MiniMaxAudioSetting;
  pronunciation_dict?: Record<string, unknown>;
  voice_modify?: Record<string, unknown>;
}

export interface MiniMaxAudioSubmitResponse extends MiniMaxBaseResponse {
  task_id?: string;
  id?: string;
  data?: { task_id?: string; id?: string };
}

export interface MiniMaxAudioPollResponse extends MiniMaxBaseResponse {
  task_id?: string;
  status?: string;
  file_id?: string;
  download_url?: string;
  audio_url?: string;
  url?: string;
  task_status?: string;
  data?: {
    task_id?: string;
    status?: string;
    task_status?: string;
    file_id?: string;
    download_url?: string;
    audio_url?: string;
    url?: string;
    extra_info?: Record<string, unknown>;
  };
  extra_info?: Record<string, unknown>;
}

// ============================================================================
// Image
// ============================================================================

export interface MiniMaxImageSubmitRequest {
  model: string;
  prompt: string;
  n?: number;
  response_format?: 'url' | 'base64';
  aspect_ratio?: string;
  width?: number;
  height?: number;
  seed?: number;
  style?: { style_type?: string; style_weight?: number } | string;
  subject_reference?: Array<{ type: string; image_file: string }>;
  prompt_optimizer?: boolean;
  aigc_watermark?: boolean;
}

export interface MiniMaxImageResponse extends MiniMaxBaseResponse {
  id?: string;
  data?: {
    image_urls?: string[];
    image_base64?: string[];
  };
}

// ============================================================================
// Music
// ============================================================================

export interface MiniMaxMusicSubmitRequest {
  model: string;
  lyrics: string;
  prompt?: string;
  output_format?: 'url' | 'hex';
  stream?: boolean;
  aigc_watermark?: boolean;
  audio_setting?: Record<string, unknown>;
}

export interface MiniMaxMusicResponse extends MiniMaxBaseResponse {
  trace_id?: string;
  id?: string;
  data?: {
    status?: number;
    audio?: string;
  };
}

export interface MiniMaxLyricsRequest {
  mode: string;
  prompt: string;
  title?: string;
  lyrics?: string;
}

export interface MiniMaxLyricsResponse extends MiniMaxBaseResponse {
  lyrics?: string;
  song_title?: string;
  style_tags?: string[];
}
