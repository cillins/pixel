/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ImageGenerationParams } from './ImageGenerationParams';
export type ImageGenerationRecord = {
    id?: string;
    timestamp?: number;
    status: ImageGenerationRecord.status;
    model: string;
    prompt: string;
    resultUrl?: (string | null);
    resultUrls?: (Array<string> | null);
    error?: (string | null);
    type?: string;
    params: ImageGenerationParams;
};
export namespace ImageGenerationRecord {
    export enum status {
        PENDING = 'pending',
        PROCESSING = 'processing',
        SUCCESS = 'success',
        FAILED = 'failed',
    }
}

