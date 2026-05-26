/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminDashboardService {
    /**
     * Get Dashboard Stats
     * Get dashboard statistics
     *
     * Returns counts of users, projects, and tasks by status.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getDashboardStats(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/dashboard/stats',
        });
    }
    /**
     * Get System Resources
     * Get system resource information
     *
     * Returns CPU, memory, disk usage and uptime.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getSystemResources(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/dashboard/system',
        });
    }
    /**
     * Get Recent Activity
     * Get recent system activity
     *
     * Returns recent user, project, and task activities.
     * Requires admin privileges.
     * @param limit
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getRecentActivity(
        limit: number = 20,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/dashboard/activity',
            query: {
                'limit': limit,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
