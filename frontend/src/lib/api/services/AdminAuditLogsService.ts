/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminAuditLogsService {
    /**
     * List Audit Logs
     * 列出审计日志
     *
     * 支持高级搜索：按用户、操作类型、资源类型、时间范围过滤。
     * 需要管理员权限。
     * @param page 页码
     * @param pageSize 每页数量
     * @param userId 按用户 ID 过滤
     * @param action 按操作类型过滤
     * @param resourceType 按资源类型过滤
     * @param resourceId 按资源 ID 过滤
     * @param startDate 开始日期 (ISO format)
     * @param endDate 结束日期 (ISO format)
     * @param sortBy 排序字段
     * @param sortOrder 排序方向
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listAuditLogs(
        page: number = 1,
        pageSize: number = 20,
        userId?: (string | null),
        action?: (string | null),
        resourceType?: (string | null),
        resourceId?: (string | null),
        startDate?: (string | null),
        endDate?: (string | null),
        sortBy: string = 'created_at',
        sortOrder: string = 'desc',
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/audit-logs',
            query: {
                'page': page,
                'page_size': pageSize,
                'user_id': userId,
                'action': action,
                'resource_type': resourceType,
                'resource_id': resourceId,
                'start_date': startDate,
                'end_date': endDate,
                'sort_by': sortBy,
                'sort_order': sortOrder,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Audit Log
     * 获取审计日志详情
     *
     * 需要管理员权限。
     * @param logId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getAuditLog(
        logId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/audit-logs/{log_id}',
            path: {
                'log_id': logId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Export Audit Logs
     * 导出审计日志为 CSV
     *
     * 需要管理员权限。
     * @param userId 按用户 ID 过滤
     * @param action 按操作类型过滤
     * @param resourceType 按资源类型过滤
     * @param startDate 开始日期 (ISO format)
     * @param endDate 结束日期 (ISO format)
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static exportAuditLogs(
        userId?: (string | null),
        action?: (string | null),
        resourceType?: (string | null),
        startDate?: (string | null),
        endDate?: (string | null),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/audit-logs/export/csv',
            query: {
                'user_id': userId,
                'action': action,
                'resource_type': resourceType,
                'start_date': startDate,
                'end_date': endDate,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
