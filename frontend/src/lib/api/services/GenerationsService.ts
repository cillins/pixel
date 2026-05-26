/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AudioGenerationRequest } from '../models/AudioGenerationRequest';
import type { BatchGenerationRequest } from '../models/BatchGenerationRequest';
import type { ChapterSplitRequest } from '../models/ChapterSplitRequest';
import type { CharacterExtractionRequest } from '../models/CharacterExtractionRequest';
import type { ExportProjectRequest } from '../models/ExportProjectRequest';
import type { GenerateAudioRequest } from '../models/GenerateAudioRequest';
import type { ImageGenerationRequest } from '../models/ImageGenerationRequest';
import type { MusicGenerationRequest } from '../models/MusicGenerationRequest';
import type { NovelSummaryRequest } from '../models/NovelSummaryRequest';
import type { PromptOptimizationRequest } from '../models/PromptOptimizationRequest';
import type { PropExtractionRequest } from '../models/PropExtractionRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { SceneExtractionRequest } from '../models/SceneExtractionRequest';
import type { ScriptProcessRequest } from '../models/ScriptProcessRequest';
import type { StoryboardSplitRequest } from '../models/StoryboardSplitRequest';
import type { StyleRecommendationRequest } from '../models/StyleRecommendationRequest';
import type { UpscaleImageRequest } from '../models/UpscaleImageRequest';
import type { VideoGenerationRequest } from '../models/VideoGenerationRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class GenerationsService {
    /**
     * Analyze Script
     * Analyze novel text and generate script
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static analyzeScript(
        requestBody: ScriptProcessRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/analyze',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Optimize Prompt Endpoint
     * Optimize prompt for image or video generation
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static optimizePromptEndpoint(
        requestBody: PromptOptimizationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/prompt/optimize',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Recommend Style
     * Recommend an art style based on novel text.
     *
     * Backend automatically fetches available styles with full descriptions from config.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static recommendStyle(
        requestBody: StyleRecommendationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/style/recommend',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Summarize Novel Endpoint
     * 总和marize novel text into a concise overview (without characters)
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static summarizeNovelEndpoint(
        requestBody: NovelSummaryRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/summary',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Extract Characters Endpoint
     * 提取 characters from novel text
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static extractCharactersEndpoint(
        requestBody: CharacterExtractionRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/characters',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Extract Scenes Endpoint
     * 提取 scenes from novel text
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static extractScenesEndpoint(
        requestBody: SceneExtractionRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/scenes',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Extract Props Endpoint
     * 提取 props from novel text
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static extractPropsEndpoint(
        requestBody: PropExtractionRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/props',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Split Storyboards Endpoint
     * Split novel text into storyboards (shots)
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static splitStoryboardsEndpoint(
        requestBody: StoryboardSplitRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/storyboards',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Split Chapters Endpoint
     * Split novel text into chapters using regex or agent
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static splitChaptersEndpoint(
        requestBody: ChapterSplitRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/script/split',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Cancel Task
     * Cancel a pending/processing task.
     * 仅更新本地任务状态为 CANCELLED，不保证下游 provider 真正中止计算，
     * 但对于绝大多数异步生成场景已经足够（前端不再轮询，结果也不会再写入）。
     * @param taskId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static cancelTask(
        taskId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/tasks/{task_id}/cancel',
            path: {
                'task_id': taskId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Generate Image
     * 泛型 Image Generation Endpoint.
     * Supports generation for any context (Storyboard, Asset, etc.)
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateImage(
        requestBody: ImageGenerationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/generations/image',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Upscale Image
     * Upscale image resolution
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static upscaleImage(
        requestBody: UpscaleImageRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/image/upscale',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Generate Video
     * 泛型 Video Generation Endpoint.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateVideo(
        requestBody: VideoGenerationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/generations/video',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Generate Audio
     * 生成 audio from text（兼容旧接口，内部走统一任务系统）
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateAudio(
        requestBody: GenerateAudioRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/audio/generate',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Generate Audio Unified
     * 统一音频生成端点（推荐）
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateAudioUnified(
        requestBody: AudioGenerationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/generations/audio',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Export Project
     * 导出 project to video
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static exportProject(
        projectId: string,
        requestBody: ExportProjectRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/export/project/{project_id}',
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
     * Generate Music
     * 统一 Music/Lyrics Generation Endpoint.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateMusic(
        requestBody: MusicGenerationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/generations/music',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Generate Batch
     * 批量创建生成任务
     *
     * 支持同时创建多个图片、视频、音频、音乐生成任务
     *
     * Args:
     * request: 批量生成请求，包含任务列表
     *
     * Returns:
     * 批量生成响应，包含创建的任务ID列表
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static generateBatch(
        requestBody: BatchGenerationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/generations/batch',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
