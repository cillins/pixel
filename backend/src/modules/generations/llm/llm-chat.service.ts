/**
 * Lightweight LLM chat service — TypeScript port of
 * `backend/src/services/script/pipeline/llm_client.py` (278 lines).
 *
 * Uses the `openai` npm package (OpenAI-compatible protocol) with
 * DashScope as the default provider and qwen-plus as the default model.
 *
 * Three-tier structured output fallback:
 *   1. Function Calling (tool_choice forced)
 *   2. JSON Mode (response_format: json_object)
 *   3. Plain text + jsonrepair
 */
import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { jsonrepair } from 'jsonrepair';
import type { LlmResponse, JsonSchemaDefinition } from '../script/types';

const DEFAULT_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const MAX_RETRIES = 3;
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 10_000;

@Injectable()
export class LlmChatService {
  private readonly logger = new Logger(LlmChatService.name);
  private provider: string;
  private modelName: string;
  private baseUrl: string;
  private apiKey: string | null;
  private client: OpenAI | null = null;

  constructor() {
    this.provider = 'dashscope';
    this.modelName = 'qwen-plus';
    this.baseUrl = process.env.SCRIPT_DASHSCOPE_BASE_URL
      ?? process.env.DASHSCOPE_BASE_URL
      ?? DEFAULT_BASE_URL;
    this.apiKey = process.env.SCRIPT_DASHSCOPE_API_KEY
      ?? process.env.DASHSCOPE_API_KEY
      ?? null;
  }

  /** Configure provider/model/baseUrl/apiKey for this pipeline run. */
  configure(opts: {
    provider?: string;
    modelName?: string;
    baseUrl?: string;
    apiKey?: string;
  }): void {
    if (opts.provider) this.provider = opts.provider;
    if (opts.modelName) {
      // Support "provider/model" format
      if (opts.modelName.includes('/')) {
        const [p, m] = opts.modelName.split('/', 2);
        this.provider = p;
        this.modelName = m;
      } else {
        this.modelName = opts.modelName;
      }
    }
    if (opts.baseUrl) this.baseUrl = opts.baseUrl;
    if (opts.apiKey) this.apiKey = opts.apiKey;
    // Reset client so it rebuilds with new config
    this.client = null;
  }

  /** Dynamically update the API key (BYOK mode). */
  setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
    this.client = null;
  }

  /** Send a chat completion with optional structured output. */
  async chat(
    systemPrompt: string,
    userMessage: string,
    schema?: JsonSchemaDefinition,
  ): Promise<LlmResponse> {
    const client = this.ensureClient();
    const messages: OpenAI.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ];

    if (!schema) {
      return this.callPlain(client, messages);
    }

    // Three-tier fallback
    try {
      return await this.callWithFunctionCalling(client, messages, schema);
    } catch (e) {
      this.logger.warn(`Function calling failed, falling back to JSON mode: ${(e as Error).message}`);
    }

    try {
      return await this.callWithJsonMode(client, messages, schema);
    } catch (e) {
      this.logger.warn(`JSON mode failed, falling back to raw parse: ${(e as Error).message}`);
    }

    return this.callPlainAndParse(client, messages, schema);
  }

  // ─── Private: client management ───

  private ensureClient(): OpenAI {
    if (!this.client) {
      const resolvedKey = this.apiKey ?? this.resolveEnvKey();
      if (!resolvedKey) {
        throw new Error(
          `No API key for provider "${this.provider}". ` +
          'Set DASHSCOPE_API_KEY or pass an API key via BYOK.',
        );
      }
      this.client = new OpenAI({
        apiKey: resolvedKey,
        baseURL: this.baseUrl,
      });
      this.logger.log(`LlmChatService initialized: model=${this.modelName}, base_url=${this.baseUrl}`);
    }
    return this.client;
  }

  private resolveEnvKey(): string | null {
    if (this.provider === 'dashscope' || this.modelName.startsWith('qwen')) {
      return process.env.SCRIPT_DASHSCOPE_API_KEY ?? process.env.DASHSCOPE_API_KEY ?? null;
    }
    return process.env.SCRIPT_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY ?? null;
  }

  // ─── Private: call strategies ───

  private async callPlain(
    client: OpenAI,
    messages: OpenAI.ChatCompletionMessageParam[],
  ): Promise<LlmResponse> {
    const response = await this.withRetry(() =>
      client.chat.completions.create({
        model: this.modelName,
        messages,
      }),
    );
    const content = response.choices[0]?.message?.content ?? '';
    return { content };
  }

  /** Tier 1: Function Calling with forced tool_choice. */
  private async callWithFunctionCalling(
    client: OpenAI,
    messages: OpenAI.ChatCompletionMessageParam[],
    schema: JsonSchemaDefinition,
  ): Promise<LlmResponse> {
    const response = await this.withRetry(() =>
      client.chat.completions.create({
        model: this.modelName,
        messages,
        tools: [{
          type: 'function',
          function: {
            name: schema.name,
            description: schema.description,
            parameters: schema.parameters,
          },
        }],
        tool_choice: { type: 'function', function: { name: schema.name } },
      }),
    );

    const msg = response.choices[0]?.message;
    const toolCalls = msg?.tool_calls;
    if (!toolCalls?.length) throw new Error('No tool call in response');

    const args = (toolCalls[0] as { function: { arguments: string } }).function.arguments;
    const parsed = JSON.parse(jsonrepair(args));
    return { content: msg?.content ?? '', parsed };
  }

  /** Tier 2: JSON Mode. */
  private async callWithJsonMode(
    client: OpenAI,
    messages: OpenAI.ChatCompletionMessageParam[],
    schema: JsonSchemaDefinition,
  ): Promise<LlmResponse> {
    const jsonMessages: OpenAI.ChatCompletionMessageParam[] = [
      ...messages,
      { role: 'system', content: `Respond only with valid JSON matching the required schema for ${schema.name}.` },
    ];

    const response = await this.withRetry(() =>
      client.chat.completions.create({
        model: this.modelName,
        messages: jsonMessages,
        response_format: { type: 'json_object' },
      }),
    );

    const content = response.choices[0]?.message?.content ?? '';
    const parsed = JSON.parse(jsonrepair(content));
    return { content, parsed };
  }

  /** Tier 3: Plain text + best-effort JSON extraction. */
  private async callPlainAndParse(
    client: OpenAI,
    messages: OpenAI.ChatCompletionMessageParam[],
    _schema: JsonSchemaDefinition,
  ): Promise<LlmResponse> {
    const response = await this.withRetry(() =>
      client.chat.completions.create({
        model: this.modelName,
        messages,
      }),
    );

    const content = response.choices[0]?.message?.content ?? '';

    try {
      const parsed = JSON.parse(jsonrepair(content));
      return { content, parsed };
    } catch {
      // Try extracting JSON from markdown code blocks
      const extracted = this.extractJsonFromText(content);
      if (extracted) {
        return { content, parsed: extracted };
      }
    }

    return { content };
  }

  // ─── Private: retry + helpers ───

  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err as Error;
        const delay = Math.min(RETRY_BASE_MS * Math.pow(2, attempt), RETRY_MAX_MS);
        this.logger.warn(`LLM call attempt ${attempt + 1}/${MAX_RETRIES} failed: ${lastError.message}. Retrying in ${delay}ms`);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
    throw lastError!;
  }

  private extractJsonFromText(text: string): Record<string, unknown> | null {
    // Try ```json ... ``` blocks
    const match = /```(?:json)?\s*\n([\s\S]*?)\n```/.exec(text);
    if (match) {
      try {
        return JSON.parse(jsonrepair(match[1]));
      } catch { /* continue */ }
    }
    // Try parsing the whole text
    try {
      return JSON.parse(jsonrepair(text));
    } catch {
      return null;
    }
  }
}
