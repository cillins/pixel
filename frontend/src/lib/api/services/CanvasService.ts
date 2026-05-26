/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CanvasState } from '../models/CanvasState';
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class CanvasService {
    /**
     * Get Canvas State
     * Get canvas state by ID
     *
     * Returns empty default state if canvas not found.
     *
     * Raises:
     * BusinessException: Failed to fetch canvas
     * @param id
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getCanvasState(
        id: string = 'default',
        projectId?: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/canvas',
            query: {
                'id': id,
                'projectId': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Save Canvas State
     * Save canvas state
     *
     * Raises:
     * BusinessException: Failed to save canvas
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static saveCanvasState(
        requestBody: CanvasState,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/canvas',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
