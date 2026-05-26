/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PromptTemplateCreate } from '../models/PromptTemplateCreate';
import type { PromptTemplateUpdate } from '../models/PromptTemplateUpdate';
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class PromptTemplatesService {
    /**
     * Init Templates
     * 初始化系统默认模板（仅管理员）
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static initTemplates(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/prompt-templates/init',
        });
    }
    /**
     * List Templates
     * 获取提示词模板列表
     * @param category 分类过滤
     * @param targetType 目标类型过滤: image/video/audio/music
     * @param search 搜索关键词
     * @param favoritesOnly 仅显示收藏
     * @param page 页码
     * @param pageSize 每页数量
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listTemplates(
        category?: (string | null),
        targetType?: (string | null),
        search?: (string | null),
        favoritesOnly: boolean = false,
        page: number = 1,
        pageSize: number = 20,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/prompt-templates',
            query: {
                'category': category,
                'target_type': targetType,
                'search': search,
                'favorites_only': favoritesOnly,
                'page': page,
                'page_size': pageSize,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Template
     * 创建新模板
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createTemplate(
        requestBody: PromptTemplateCreate,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/prompt-templates',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Categories
     * 获取模板分类列表
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getCategories(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/prompt-templates/categories',
        });
    }
    /**
     * Get Template
     * 获取单个模板详情
     * @param templateId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getTemplate(
        templateId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/prompt-templates/{template_id}',
            path: {
                'template_id': templateId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Template
     * 更新模板
     * @param templateId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateTemplate(
        templateId: string,
        requestBody: PromptTemplateUpdate,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/prompt-templates/{template_id}',
            path: {
                'template_id': templateId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Template
     * 删除模板
     * @param templateId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteTemplate(
        templateId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/prompt-templates/{template_id}',
            path: {
                'template_id': templateId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Toggle Favorite
     * 切换模板收藏状态
     * @param templateId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static toggleFavorite(
        templateId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/prompt-templates/{template_id}/favorite',
            path: {
                'template_id': templateId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Apply Template
     * 应用模板到提示词
     * @param templateId
     * @param userPrompt
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static applyTemplate(
        templateId: string,
        userPrompt: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/prompt-templates/{template_id}/apply',
            path: {
                'template_id': templateId,
            },
            query: {
                'user_prompt': userPrompt,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
