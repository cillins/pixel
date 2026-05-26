/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Generic Audio Generation Request
 */
export type AudioGenerationRequest = {
    text: string;
    model: string;
    voice?: (string | null);
    projectId?: (string | null);
    storyboardId?: (string | null);
    source?: (string | null);
    sourceId?: (string | null);
    extraParams?: (Record<string, any> | null);
};

