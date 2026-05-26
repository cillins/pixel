/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AdminUserCreateRequest } from '../models/AdminUserCreateRequest';
import type { AdminUserUpdateRequest } from '../models/AdminUserUpdateRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminUsersService {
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
}
