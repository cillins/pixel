/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AdminUserCreateRequest } from '../models/AdminUserCreateRequest';
import type { AdminUserUpdateRequest } from '../models/AdminUserUpdateRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { SystemSettingUpdateRequest } from '../models/SystemSettingUpdateRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminService {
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
    /**
     * List Users
     * List all users with pagination
     *
     * Supports filtering by is_active, is_superuser, and search by username/email.
     * Requires admin privileges.
     * @param page Page number, starting from 1
     * @param pageSize Items per page
     * @param sort Sort field, format: field:asc or field:desc
     * @param filter Filter conditions, JSON format
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listUsers(
        page: number = 1,
        pageSize: number = 20,
        sort?: (string | null),
        filter?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/users',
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
     * Create User
     * Create a new user
     *
     * Requires admin privileges.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createUser(
        requestBody: AdminUserCreateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/users',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get User
     * Get user details by ID
     *
     * Requires admin privileges.
     * @param userId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getUser(
        userId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/users/{user_id}',
            path: {
                'user_id': userId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update User
     * Update user information
     *
     * Requires admin privileges.
     * @param userId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateUser(
        userId: string,
        requestBody: AdminUserUpdateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/admin/users/{user_id}',
            path: {
                'user_id': userId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete User
     * Delete a user
     *
     * Requires admin privileges.
     * @param userId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteUser(
        userId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/admin/users/{user_id}',
            path: {
                'user_id': userId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Toggle User Active
     * Toggle user active status
     *
     * Requires admin privileges.
     * @param userId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static toggleUserActive(
        userId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/users/{user_id}/toggle-active',
            path: {
                'user_id': userId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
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
    /**
     * Get System Settings
     * Get system settings
     *
     * Returns all configurable system settings.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getSystemSettings(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/settings',
        });
    }
    /**
     * Update System Setting
     * Update a system setting
     *
     * Requires admin privileges.
     * @param key
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateSystemSetting(
        key: string,
        requestBody: SystemSettingUpdateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/admin/settings/{key}',
            path: {
                'key': key,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
