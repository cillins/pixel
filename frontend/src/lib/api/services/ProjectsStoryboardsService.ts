/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CreateStoryboardRequest } from '../models/CreateStoryboardRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { UpdateStoryboardRequest } from '../models/UpdateStoryboardRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ProjectsStoryboardsService {
    /**
     * Create Storyboard
     * Create a new storyboard
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createStoryboard(
        projectId: string,
        requestBody: CreateStoryboardRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/storyboards',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Storyboard
     * Update a storyboard
     * @param projectId
     * @param storyboardId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateStoryboard(
        projectId: string,
        storyboardId: string,
        requestBody: UpdateStoryboardRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/storyboards/{storyboard_id}',
            path: {
                'project_id': projectId,
                'storyboard_id': storyboardId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Storyboard
     * Delete a storyboard
     * @param projectId
     * @param storyboardId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteStoryboard(
        projectId: string,
        storyboardId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}/storyboards/{storyboard_id}',
            path: {
                'project_id': projectId,
                'storyboard_id': storyboardId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
