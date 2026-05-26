/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class TasksService {
    /**
     * List Tasks
     * 列出任务（分页）
     *
     * 只返回当前用户的任务
     *
     * Args:
     * task_type: 任务类型过滤
     * status: 状态过滤
     * page: 页码
     * page_size: 每页数量
     *
     * Returns:
     * 分页的任务列表
     * @param taskType Filter by task type (image, video, script)
     * @param status Filter by status
     * @param page 页码,从1开始
     * @param pageSize 每页数量,最大100
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listTasks(
        taskType?: (string | null),
        status?: (string | null),
        page: number = 1,
        pageSize: number = 20,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/tasks',
            query: {
                'task_type': taskType,
                'status': status,
                'page': page,
                'page_size': pageSize,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Task Status
     * 获取任务状态
     *
     * 只能访问当前用户的任务
     *
     * Args:
     * task_id: 任务 ID
     *
     * Returns:
     * 任务详情
     *
     * Raises:
     * TaskNotFoundException: 任务不存在或无权访问
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTaskStatus(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/tasks/{task_id}',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Cancel Task
     * 取消任务
     *
     * 只能取消当前用户的任务
     *
     * Args:
     * task_id: 任务 ID
     *
     * Returns:
     * 取消结果
     *
     * Raises:
     * TaskNotFoundException: 任务不存在或无权访问
     * BusinessException: 取消失败
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static cancelTask(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/tasks/{task_id}',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Task Stats
     * 获取任务统计信息
     *
     * Returns:
     * 任务统计数据
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTaskStats(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/tasks/stats',
        });
    }
}
