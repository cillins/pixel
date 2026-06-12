import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

/**
 * Music generation — mirrors `MusicGenerationRequest` in
 * `backend/src/models/schemas/generation.py:430`. Supports both
 * `mode: 'music'` (lyrics + style) and `mode: 'lyrics'` (LLM
 * writes lyrics from a prompt).
 */
export const MusicGenerationSchema = z
  .object({
    model: z
      .string()
      .min(3)
      .max(200)
      .regex(/^[\w-]+\/[\w.-]+$/, {
        message: "model must be in the form 'provider/model_key'",
      }),
    mode: z.enum(['music', 'lyrics']).default('music'),
    prompt: z.string().max(8000).optional().nullable(),
    lyrics: z.string().max(8000).optional().nullable(),
    lyricsPrompt: z.string().max(8000).optional().nullable(),
    title: z.string().max(200).optional().nullable(),
    lyricsMode: z.enum(['write_full_song', 'edit']).default('write_full_song'),
    seedLyrics: z.string().max(8000).optional().nullable(),
    outputFormat: z.enum(['url', 'hex']).default('url'),
    stream: z.coerce.boolean().default(false),
    audioSetting: z.record(z.string(), z.unknown()).optional().nullable(),
    aigcWatermark: z.coerce.boolean().default(false),
    projectId: z.string().min(1).max(64).optional().nullable(),
    source: z.string().min(1).max(50).optional().nullable(),
    sourceId: z.string().min(1).max(64).optional().nullable(),
    extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
  })
  .refine(
    (d) => {
      if (d.mode === 'lyrics') {
        if (!d.prompt || !d.prompt.trim()) return false;
        if (d.lyricsMode === 'edit' && (!d.seedLyrics || !d.seedLyrics.trim())) return false;
        return true;
      }
      // mode=music
      return Boolean(d.lyrics?.trim()) || Boolean(d.lyricsPrompt?.trim()) || Boolean(d.prompt?.trim());
    },
    {
      message:
        "mode='lyrics' requires prompt; mode='music' requires lyrics or lyricsPrompt (or prompt for auto-lyrics). " +
        "lyricsMode='edit' additionally requires seedLyrics.",
    },
  );
export class MusicGenerationDto extends createZodDto(MusicGenerationSchema) {}
