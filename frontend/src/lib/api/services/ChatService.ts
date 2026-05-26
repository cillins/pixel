/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ChatCompletionRequest } from '../models/ChatCompletionRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ChatService {
    /**
     * Chat Completions
     * OpenAI-compatible chat completion endpoint.
     * Supports streaming and non-streaming modes.
     * Now integrated with AgentScope.
     *
     * Raises:
     * BusinessException: Chat completion failed
     * @param requestBody
     * @returns any Successful Response
     * @throws ApiError
     */
    public static chatCompletions(
        requestBody: ChatCompletionRequest,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/chat/completions',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Chat Completions
     * OpenAI-compatible chat completion endpoint.
     * Supports streaming and non-streaming modes.
     * Now integrated with AgentScope.
     *
     * Raises:
     * BusinessException: Chat completion failed
     * @param requestBody
     * @returns any Successful Response
     * @throws ApiError
     */
    public static chatCompletions1(
        requestBody: ChatCompletionRequest,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/completions',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
