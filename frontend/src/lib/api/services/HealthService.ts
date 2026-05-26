/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class HealthService {
    /**
     * Health Check
     * 基础健康检查
     *
     * Returns:
     * 基本的健康状态信息
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static healthCheck(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/health',
        });
    }
    /**
     * Detailed Health Check
     * 详细健康检查
     *
     * 检查所有关键组件的健康状态
     *
     * Returns:
     * 详细的健康状态信息，包括各组件状态
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static detailedHealthCheck(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/health/detailed',
        });
    }
    /**
     * Liveness Probe
     * Kubernetes liveness probe
     *
     * 简单检查应用是否运行
     *
     * Returns:
     * 200 OK if alive
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static livenessProbe(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/health/live',
        });
    }
    /**
     * Readiness Probe
     * Kubernetes readiness probe
     *
     * 检查应用是否准备好接收流量
     *
     * Returns:
     * 200 OK if ready, 503 if not ready
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static readinessProbe(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/health/ready',
        });
    }
    /**
     * Prometheus Metrics
     * Prometheus metrics endpoint
     *
     * 导出 Prometheus 格式的监控指标
     *
     * Returns:
     * Prometheus 格式的指标数据
     * @returns any Successful Response
     * @throws ApiError
     */
    public static prometheusMetrics(): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/metrics',
        });
    }
    /**
     * Task Metrics
     * 任务管理器指标
     *
     * Returns:
     * 任务管理器的详细统计信息
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static taskMetrics(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/metrics/tasks',
        });
    }
    /**
     * Model Metrics
     * 模型服务指标
     *
     * Returns:
     * 所有注册模型的健康状态和统计信息
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static modelMetrics(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/metrics/models',
        });
    }
    /**
     * Debug Info
     * 调试信息
     *
     * 提供系统配置和运行时信息（仅用于开发环境）
     *
     * Returns:
     * 系统调试信息
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static debugInfo(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/debug/info',
        });
    }
}
