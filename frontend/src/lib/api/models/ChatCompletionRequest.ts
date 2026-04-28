/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type ChatCompletionRequest = {
    message: string;
    history?: Array<{
        role: string;
        content: string;
    }>;
    model?: string;
    temperature?: number;
    max_tokens?: number;
};
