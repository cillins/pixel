/**
 * OpenAI request/response shapes.
 * Uses https://api.openai.com/v1 (or custom OPENAI_BASE_URL).
 */

export const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1';

export interface OpenAIImageRequest {
  model: string;
  prompt: string;
  n?: number;
  size?: string;
  quality?: string;
  style?: string;
  response_format?: 'url' | 'b64_json';
}

export interface OpenAIImageResponse {
  created?: number;
  data?: Array<{ url?: string; b64_json?: string; revised_prompt?: string }>;
}

export interface OpenAIAudioRequest {
  model: string;
  input: string;
  voice: string;
  response_format?: string;
  speed?: number;
}
