/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CreateCharacterAssetRequest } from '../models/CreateCharacterAssetRequest';
import type { CreateEpisodeRequest } from '../models/CreateEpisodeRequest';
import type { CreateOtherAssetRequest } from '../models/CreateOtherAssetRequest';
import type { CreateProjectRequest } from '../models/CreateProjectRequest';
import type { CreatePropAssetRequest } from '../models/CreatePropAssetRequest';
import type { CreateSceneAssetRequest } from '../models/CreateSceneAssetRequest';
import type { CreateStoryboardRequest } from '../models/CreateStoryboardRequest';
import type { InitializeProjectRequest } from '../models/InitializeProjectRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { UpdateAssetRequest } from '../models/UpdateAssetRequest';
import type { UpdateEpisodeRequest } from '../models/UpdateEpisodeRequest';
import type { UpdateProjectRequest } from '../models/UpdateProjectRequest';
import type { UpdateStoryboardRequest } from '../models/UpdateStoryboardRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ProjectsService {
    /**
     * Initialize Canvas Project From Novel
     * 使用多智能体管道从小说文本初始化项目（后台任务）
     * 步骤: 1. 立即创建项目（草稿） 2. 触发后台任务进行完整初始化
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static initializeCanvasProjectFromNovel(
        requestBody: InitializeProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/initialize-canvas-from-novel',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Initialize Canvas Project From Novel
     * 使用多智能体管道从小说文本初始化项目（后台任务）
     * 步骤: 1. 立即创建项目（草稿） 2. 触发后台任务进行完整初始化
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static initializeCanvasProjectFromNovel1(
        requestBody: InitializeProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/init-from-novel',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Initialize Canvas Project From Novel
     * 使用多智能体管道从小说文本初始化项目（后台任务）
     * 步骤: 1. 立即创建项目（草稿） 2. 触发后台任务进行完整初始化
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static initializeCanvasProjectFromNovel2(
        requestBody: InitializeProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/initialize-from-novel',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Initialize Script Project From Novel
     * 使用多 Agent 改编流程从小说文本初始化剧本项目。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static initializeScriptProjectFromNovel(
        requestBody: InitializeProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/initialize-script-from-novel',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Project
     * Create a new project
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createProject(
        requestBody: CreateProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * List Projects
     * List all projects with pagination support.
     *
     * Args:
     * page: 页码,从1开始
     * page_size: 每页数量 (1-100, 默认: 20)
     * sort: 排序字段,格式: "field:asc" 或 "field:desc"
     * filter: 过滤条件,JSON格式
     *
     * Returns:
     * 分页的项目列表
     * @param page 页码,从1开始
     * @param pageSize 每页数量,最大100
     * @param sort 排序字段,格式: field:asc 或 field:desc
     * @param filter 过滤条件,JSON格式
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
            url: '/api/v1/projects',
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
     * Get project details
     * @param projectId
     * @param includeAssets Whether to include assets in the response
     * @param includeReferencedAssets Whether to include only referenced assets (if include_assets is False)
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getProject(
        projectId: string,
        includeAssets: boolean = true,
        includeReferencedAssets: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/projects/{project_id}',
            path: {
                'project_id': projectId,
            },
            query: {
                'include_assets': includeAssets,
                'include_referenced_assets': includeReferencedAssets,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Project
     * Update a project
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateProject(
        projectId: string,
        requestBody: UpdateProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Project
     * Delete a project
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteProject(
        projectId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}',
            path: {
                'project_id': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Convert Project To Canvas
     * 将剧本项目转换为独立的画布项目。
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static convertProjectToCanvas(
        projectId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/convert-to-canvas',
            path: {
                'project_id': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Episode
     * Create a new episode
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createEpisode(
        projectId: string,
        requestBody: CreateEpisodeRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/episodes',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Episode
     * Update an episode
     * @param projectId
     * @param episodeId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateEpisode(
        projectId: string,
        episodeId: string,
        requestBody: UpdateEpisodeRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Episode
     * Delete an episode
     * @param projectId
     * @param episodeId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteEpisode(
        projectId: string,
        episodeId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Analyze Episode
     * Analyze a specific episode: extract summary, characters/scenes/props, storyboards.
     * @param projectId
     * @param episodeId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static analyzeEpisode(
        projectId: string,
        episodeId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/episodes/{episode_id}/analyze',
            path: {
                'project_id': projectId,
                'episode_id': episodeId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Asset
     * Create a new asset
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createAsset(
        projectId: string,
        requestBody: (CreateCharacterAssetRequest | CreateSceneAssetRequest | CreatePropAssetRequest | CreateOtherAssetRequest),
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/assets',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * List Project Assets
     * List assets for a project with optional filtering and pagination
     * @param projectId
     * @param assetType Filter by asset type
     * @param searchQuery Search by name or description
     * @param limit
     * @param offset
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listProjectAssets(
        projectId: string,
        assetType?: (string | null),
        searchQuery?: (string | null),
        limit: number = 50,
        offset?: number,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/projects/{project_id}/assets',
            path: {
                'project_id': projectId,
            },
            query: {
                'asset_type': assetType,
                'search_query': searchQuery,
                'limit': limit,
                'offset': offset,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Asset
     * Update an asset
     * @param projectId
     * @param assetId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateAsset(
        projectId: string,
        assetId: string,
        requestBody: UpdateAssetRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/assets/{asset_id}',
            path: {
                'project_id': projectId,
                'asset_id': assetId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Asset
     * Delete an asset
     * @param projectId
     * @param assetId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteAsset(
        projectId: string,
        assetId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}/assets/{asset_id}',
            path: {
                'project_id': projectId,
                'asset_id': assetId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Deduplicate Project Assets
     * Deduplicate all assets in the project using LLM; update storyboard references.
     * @param projectId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deduplicateProjectAssets(
        projectId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/assets/deduplicate',
            path: {
                'project_id': projectId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Batch Create Assets
     * Batch create assets
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static batchCreateAssets(
        projectId: string,
        requestBody: Array<(CreateCharacterAssetRequest | CreateSceneAssetRequest | CreatePropAssetRequest | CreateOtherAssetRequest)>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/assets/batch',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create Storyboard
     * Create a new storyboard
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createStoryboard(
        projectId: string,
        requestBody: CreateStoryboardRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/storyboards',
            path: {
                'project_id': projectId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Storyboard
     * Update a storyboard
     * @param projectId
     * @param storyboardId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateStoryboard(
        projectId: string,
        storyboardId: string,
        requestBody: UpdateStoryboardRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/storyboards/{storyboard_id}',
            path: {
                'project_id': projectId,
                'storyboard_id': storyboardId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Storyboard
     * Delete a storyboard
     * @param projectId
     * @param storyboardId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteStoryboard(
        projectId: string,
        storyboardId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/projects/{project_id}/storyboards/{storyboard_id}',
            path: {
                'project_id': projectId,
                'storyboard_id': storyboardId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
