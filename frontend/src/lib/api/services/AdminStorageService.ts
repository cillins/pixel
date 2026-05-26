/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminStorageService {
    /**
     * Get Storage Stats
     * 获取存储统计信息
     *
     * 需要管理员权限。
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStorageStats(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/storage/stats',
        });
    }
    /**
     * List Storage Files
     * 列出存储文件
     *
     * 支持按用户、项目过滤。
     * 需要管理员权限。
     * @param page 页码
     * @param pageSize 每页数量
     * @param userId 按用户 ID 过滤
     * @param projectId 按项目 ID 过滤
     * @param search 搜索文件路径
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listStorageFiles(
        page: number = 1,
        pageSize: number = 20,
        userId?: (string | null),
        projectId?: (string | null),
        search?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/storage/files',
            query: {
                'page': page,
                'page_size': pageSize,
                'user_id': userId,
                'project_id': projectId,
                'search': search,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Storage User Ranking
     * 获取用户存储使用排行
     *
     * 需要管理员权限。
     * @param page 页码
     * @param pageSize 每页数量
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStorageUserRanking(
        page: number = 1,
        pageSize: number = 20,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/storage/users/ranking',
            query: {
                'page': page,
                'page_size': pageSize,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Cleanup Orphan Files
     * 清理孤立文件（没有关联项目的文件）
     *
     * 需要管理员权限。
     * @param dryRun 是否仅模拟执行
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static cleanupOrphanFiles(
        dryRun: boolean = true,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/storage/cleanup',
            query: {
                'dry_run': dryRun,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Storage Config
     * 获取存储配置信息
     *
     * 需要管理员权限。
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStorageConfig(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/storage/config',
        });
    }
}
