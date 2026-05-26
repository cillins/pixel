/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Generic Image Generation Request
 */
export type ImageGenerationRequest = {
    prompt: string;
    negativePrompt?: (string | null);
    model: string;
    imageInputs?: (Array<string> | null);
    /**
     * Resolution level e.g. 1K, 2K, 4K
     */
    resolution?: (string | null);
    /**
     * Aspect ratio e.g. 16:9
     */
    aspectRatio?: (string | null);
    'n'?: number;
    projectId?: (string | null);
    source?: (string | null);
    sourceId?: (string | null);
    extraParams?: (Record<string, any> | null);
};

