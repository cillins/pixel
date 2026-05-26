/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CreateEpisodeRequest } from '../models/CreateEpisodeRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { UpdateEpisodeRequest } from '../models/UpdateEpisodeRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ProjectsEpisodesService {
    /**
     * Create Episode
     * Create a new episode
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createEpisode(
        projectId: string,
        requestBody: CreateEpisodeRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/episodes',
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
     * Update Episode
     * Update an episode
     * @param projectId
     * @param episodeId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateEpisode(
        projectId: string,
        episodeId: string,
        requestBody: UpdateEpisodeRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Episode
     * Delete an episode
     * @param projectId
     * @param episodeId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteEpisode(
        projectId: string,
        episodeId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Analyze Episode
     * Analyze a specific episode: extract summary, characters/scenes/props, storyboards.
     * @param projectId
     * @param episodeId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static analyzeEpisode(
        projectId: string,
        episodeId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}/analyze',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
