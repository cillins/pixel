/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Generic Video Generation Request
 */
export type VideoGenerationRequest = {
    prompt: string;
    /**
     * Negative prompt
     */
    negativePrompt?: (string | null);
    model: string;
    /**
     * Input image list
     */
    imageInputs?: (Array<string> | null);
    /**
     * Input video list
     */
    videoInputs?: (Array<string> | null);
    /**
     * Input audio list
     */
    audioInputs?: (Array<string> | null);
    /**
     * Generate audio
     */
    enableAudio?: (boolean | null);
    duration?: number;
    aspectRatio?: (string | null);
    /**
     * Quality level e.g. 720P, 1080P
     */
    resolution?: (string | null);
    /**
     * Number of videos to generate
     */
    'n'?: number;
    /**
     * Camera control type
     */
    cameraControl?: (string | null);
    /**
     * Shot type
     */
    shotType?: (string | null);
    projectId?: (string | null);
    source?: (string | null);
    sourceId?: (string | null);
    extraParams?: (Record<string, any> | null);
};

