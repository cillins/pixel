/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ApiKeyCreateRequest } from '../models/ApiKeyCreateRequest';
import type { ApiKeyUpdateRequest } from '../models/ApiKeyUpdateRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class UserApiKeysService {
    /**
     * List Api Keys
     * 获取当前用户的所有 API Key
     *
     * Args:
     * include_inactive: 是否包含已禁用的 Key
     * @param includeInactive
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listApiKeys(
        includeInactive: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/user-api-keys',
            query: {
                'include_inactive': includeInactive,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Api Key
     * 创建新的 API Key
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createApiKey(
        requestBody: ApiKeyCreateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/user-api-keys',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Api Key
     * 获取指定 API Key 的详细信息
     * @param keyId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getApiKey(
        keyId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/user-api-keys/{key_id}',
            path: {
                'key_id': keyId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Api Key
     * 更新 API Key
     * @param keyId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateApiKey(
        keyId: string,
        requestBody: ApiKeyUpdateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/user-api-keys/{key_id}',
            path: {
                'key_id': keyId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Api Key
     * 删除 API Key
     * @param keyId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteApiKey(
        keyId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/user-api-keys/{key_id}',
            path: {
                'key_id': keyId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Verify Api Key
     * 验证 API Key 是否有效
     * @param keyId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static verifyApiKey(
        keyId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/user-api-keys/{key_id}/verify',
            path: {
                'key_id': keyId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Admin List Api Keys
     * 管理员列出所有 API Keys
     *
     * 支持分页、按用户 ID、提供商过滤。
     * 需要管理员权限。
     * @param page 页码
     * @param pageSize 每页数量
     * @param userId 按用户 ID 过滤
     * @param provider 按提供商过滤
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static adminListApiKeys(
        page: number = 1,
        pageSize: number = 20,
        userId?: (string | null),
        provider?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/user-api-keys/admin/api-keys',
            query: {
                'page': page,
                'page_size': pageSize,
                'user_id': userId,
                'provider': provider,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Admin Revoke Api Key
     * 撤销 API Key
     *
     * 需要管理员权限。
     * @param keyId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static adminRevokeApiKey(
        keyId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/user-api-keys/admin/api-keys/{key_id}/revoke',
            path: {
                'key_id': keyId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Admin Get Api Key Usage
     * 获取 API Key 使用记录
     *
     * 需要管理员权限。
     * @param keyId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static adminGetApiKeyUsage(
        keyId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/user-api-keys/admin/api-keys/{key_id}/usage',
            path: {
                'key_id': keyId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
