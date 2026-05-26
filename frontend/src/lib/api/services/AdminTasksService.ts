/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminTasksService {
    /**
     * List Tasks
     * List all tasks with pagination
     *
     * Supports filtering by status, type, provider, user_id, and project_id.
     * Requires admin privileges.
     * @param page Page number, starting from 1
     * @param pageSize Items per page
     * @param sort Sort field, format: field:asc or field:desc
     * @param filter Filter conditions, JSON format
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listTasks(
        page: number = 1,
        pageSize: number = 20,
        sort?: (string | null),
        filter?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/tasks',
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
     * Get Task Stats
     * Get task statistics
     *
     * Returns counts by status, type, provider, and success rate.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTaskStats(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/tasks/stats',
        });
    }
    /**
     * Get Task Queue Status
     * Get task queue status
     *
     * Returns queue length, processing count, and worker status.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTaskQueueStatus(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/tasks/queue',
        });
    }
    /**
     * Get Task Detail
     * Get task detail by ID
     *
     * Returns detailed task information including user and project details.
     * Requires admin privileges.
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTaskDetail(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/tasks/{task_id}',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Task
     * Delete a task
     *
     * Requires admin privileges.
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteTask(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/admin/tasks/{task_id}',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Retry Task
     * Retry a failed task
     *
     * Requires admin privileges.
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static retryTask(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/tasks/{task_id}/retry',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Batch Retry Tasks
     * Batch retry failed tasks
     *
     * Requires admin privileges.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static batchRetryTasks(
        requestBody: Array<string>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/tasks/batch-retry',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Batch Cancel Tasks
     * Batch cancel pending/processing tasks
     *
     * Requires admin privileges.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static batchCancelTasks(
        requestBody: Array<string>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/tasks/batch-cancel',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Batch Delete Tasks
     * Batch delete tasks
     *
     * Requires admin privileges.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static batchDeleteTasks(
        requestBody: Array<string>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/tasks/batch-delete',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Cleanup Completed Tasks
     * Cleanup completed tasks older than specified days
     *
     * Requires admin privileges.
     * @param days 清理多少天前的已完成任务
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static cleanupCompletedTasks(
        days: number = 30,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/tasks/cleanup-completed',
            query: {
                'days': days,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
