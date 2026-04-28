/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SceneExtractionRequest = {
    /**
     * Novel text to extract scenes from
     */
    novel_text: string;
    /**
     * Target language
     */
    language?: (string | null);
    project_id?: (string | null);
    provider?: (string | null);
    model?: (string | null);
    extraParams?: (Record<string, any> | null);
    /**
     * Global summary of the novel for context
     */
    global_summary?: (string | null);
    /**
     * List of already known scenes
     */
    known_scenes?: null;
};

