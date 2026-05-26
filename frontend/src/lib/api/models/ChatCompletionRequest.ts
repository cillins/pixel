/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Message } from './Message';
export type ChatCompletionRequest = {
    messages: Array<Message>;
    model?: (string | null);
    stream?: boolean;
    temperature?: (number | null);
    maxTokens?: (number | null);
};

