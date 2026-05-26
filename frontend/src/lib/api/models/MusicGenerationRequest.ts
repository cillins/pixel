/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Generic Music Generation Request
 */
export type MusicGenerationRequest = {
    model: string;
    /**
     * Unified interface mode
     */
    mode?: MusicGenerationRequest.mode;
    /**
     * Music style/mood/scene description
     */
    prompt?: (string | null);
    /**
     * Lyrics content
     */
    lyrics?: (string | null);
    /**
     * Theme for auto-generated lyrics
     */
    lyricsPrompt?: (string | null);
    /**
     * Title for lyrics generation
     */
    title?: (string | null);
    lyricsMode?: ('write_full_song' | 'edit' | null);
    /**
     * Original lyrics for edit mode
     */
    seedLyrics?: (string | null);
    /**
     * Output format: url or hex
     */
    outputFormat?: (string | null);
    stream?: (boolean | null);
    audioSetting?: (Record<string, any> | null);
    aigcWatermark?: (boolean | null);
    projectId?: (string | null);
    source?: (string | null);
    sourceId?: (string | null);
    extraParams?: (Record<string, any> | null);
};
export namespace MusicGenerationRequest {
    /**
     * Unified interface mode
     */
    export enum mode {
        MUSIC = 'music',
        LYRICS = 'lyrics',
    }
}

