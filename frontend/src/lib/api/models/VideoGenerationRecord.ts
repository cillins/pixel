/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { VideoGenerationParams } from './VideoGenerationParams';
export type VideoGenerationRecord = {
    id?: string;
    timestamp?: number;
    status: VideoGenerationRecord.status;
    model: string;
    prompt: string;
    resultUrl?: (string | null);
    resultUrls?: (Array<string> | null);
    error?: (string | null);
    type?: string;
    params: VideoGenerationParams;
};
export namespace VideoGenerationRecord {
    export enum status {
        PENDING = 'pending',
        PROCESSING = 'processing',
        SUCCESS = 'success',
        FAILED = 'failed',
    }
}

