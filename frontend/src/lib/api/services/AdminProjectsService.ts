/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminProjectsService {
    /**
     * List Projects
     * List all projects with pagination
     *
     * Supports filtering by status, type, and search by name.
     * Requires admin privileges.
     * @param page Page number, starting from 1
     * @param pageSize Items per page
     * @param sort Sort field, format: field:asc or field:desc
     * @param filter Filter conditions, JSON format
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listProjects(
        page: number = 1,
        pageSize: number = 20,
        sort?: (string | null),
        filter?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/projects',
            query: {
                'page': page,
                'page_size': pageSize,
                'sort': sort,
                'filter': filter,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Project
     * Get project details by ID
     *
     * Requires admin privileges.
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getProject(
        projectId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/projects/{project_id}',
            path: {
                'project_id': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Project
     * Delete a project
     *
     * Requires admin privileges.
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteProject(
        projectId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/admin/projects/{project_id}',
            path: {
                'project_id': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
