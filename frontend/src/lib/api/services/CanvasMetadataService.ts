/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CreateGeneralCanvasRequest } from '../models/CreateGeneralCanvasRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { UpdateCanvasMetadataRequest } from '../models/UpdateCanvasMetadataRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class CanvasMetadataService {
    /**
     * List Project Canvases
     * 查询 all canvases for a project.
     *
     * Args:
     * project_id: Project ID
     * canvas_type: Optional filter by canvas type (general, asset, storyboard)
     * include_deleted: Whether to include soft-deleted canvases
     *
     * Returns:
     * List of canvas metadata
     *
     * Raises:
     * BusinessException: Failed to list canvases
     * @param projectId
     * @param canvasType Filter by type: general, asset, storyboard
     * @param includeDeleted Include deleted canvases
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listProjectCanvases(
        projectId: string,
        canvasType?: (string | null),
        includeDeleted: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/projects/{project_id}/canvases',
            path: {
                'project_id': projectId,
            },
            query: {
                'canvas_type': canvasType,
                'include_deleted': includeDeleted,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * List Project Canvases
     * 查询 all canvases for a project.
     *
     * Args:
     * project_id: Project ID
     * canvas_type: Optional filter by canvas type (general, asset, storyboard)
     * include_deleted: Whether to include soft-deleted canvases
     *
     * Returns:
     * List of canvas metadata
     *
     * Raises:
     * BusinessException: Failed to list canvases
     * @param projectId
     * @param canvasType Filter by type: general, asset, storyboard
     * @param includeDeleted Include deleted canvases
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listProjectCanvases1(
        projectId: string,
        canvasType?: (string | null),
        includeDeleted: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/projects/{project_id}/canvases',
            path: {
                'project_id': projectId,
            },
            query: {
                'canvas_type': canvasType,
                'include_deleted': includeDeleted,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Create General Canvas
     * Create a new general canvas for a project.
     *
     * Args:
     * project_id: Project ID
     * request: Canvas creation request with name and optional description
     *
     * Returns:
     * Created canvas metadata
     *
     * Raises:
     * BusinessException: Failed to create canvas
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createGeneralCanvas(
        projectId: string,
        requestBody: CreateGeneralCanvasRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/canvases',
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
     * Create General Canvas
     * Create a new general canvas for a project.
     *
     * Args:
     * project_id: Project ID
     * request: Canvas creation request with name and optional description
     *
     * Returns:
     * Created canvas metadata
     *
     * Raises:
     * BusinessException: Failed to create canvas
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createGeneralCanvas1(
        projectId: string,
        requestBody: CreateGeneralCanvasRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/projects/{project_id}/canvases',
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
     * Get Canvas Metadata
     * Get canvas metadata by ID.
     *
     * Args:
     * canvas_id: Canvas ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Canvas not found
     * BusinessException: Failed to get canvas metadata
     * @param canvasId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getCanvasMetadata(
        canvasId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/canvases/{canvas_id}/metadata',
            path: {
                'canvas_id': canvasId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Canvas Metadata
     * Get canvas metadata by ID.
     *
     * Args:
     * canvas_id: Canvas ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Canvas not found
     * BusinessException: Failed to get canvas metadata
     * @param canvasId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getCanvasMetadata1(
        canvasId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/canvases/{canvas_id}/metadata',
            path: {
                'canvas_id': canvasId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Canvas Metadata
     * 更新 canvas metadata.
     *
     * Args:
     * canvas_id: Canvas ID
     * request: Update request with optional fields
     *
     * Returns:
     * Updated canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Canvas not found
     * BusinessException: Failed to update canvas
     * @param canvasId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateCanvasMetadata(
        canvasId: string,
        requestBody: UpdateCanvasMetadataRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/canvases/{canvas_id}/metadata',
            path: {
                'canvas_id': canvasId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Canvas Metadata
     * 更新 canvas metadata.
     *
     * Args:
     * canvas_id: Canvas ID
     * request: Update request with optional fields
     *
     * Returns:
     * Updated canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Canvas not found
     * BusinessException: Failed to update canvas
     * @param canvasId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateCanvasMetadata1(
        canvasId: string,
        requestBody: UpdateCanvasMetadataRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/canvases/{canvas_id}/metadata',
            path: {
                'canvas_id': canvasId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Asset Canvas
     * Get canvas associated with an asset.
     * Automatically creates the canvas if it doesn't exist.
     *
     * Args:
     * asset_id: Asset ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Asset not found
     * BusinessException: Failed to get asset canvas
     * @param assetId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getAssetCanvas(
        assetId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/assets/{asset_id}/canvas',
            path: {
                'asset_id': assetId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Asset Canvas
     * Get canvas associated with an asset.
     * Automatically creates the canvas if it doesn't exist.
     *
     * Args:
     * asset_id: Asset ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Asset not found
     * BusinessException: Failed to get asset canvas
     * @param assetId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getAssetCanvas1(
        assetId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/assets/{asset_id}/canvas',
            path: {
                'asset_id': assetId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Storyboard Canvas
     * Get canvas associated with a storyboard.
     * Automatically creates the canvas if it doesn't exist.
     *
     * Args:
     * storyboard_id: Storyboard ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Storyboard not found
     * BusinessException: Failed to get storyboard canvas
     * @param storyboardId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStoryboardCanvas(
        storyboardId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/storyboards/{storyboard_id}/canvas',
            path: {
                'storyboard_id': storyboardId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Storyboard Canvas
     * Get canvas associated with a storyboard.
     * Automatically creates the canvas if it doesn't exist.
     *
     * Args:
     * storyboard_id: Storyboard ID
     *
     * Returns:
     * Canvas metadata
     *
     * Raises:
     * ResourceNotFoundException: Storyboard not found
     * BusinessException: Failed to get storyboard canvas
     * @param storyboardId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStoryboardCanvas1(
        storyboardId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/storyboards/{storyboard_id}/canvas',
            path: {
                'storyboard_id': storyboardId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Reorder Canvases
     * 批处理 update canvas order indices.
     *
     * Args:
     * project_id: Project ID
     * canvas_orders: List of {id, order_index} objects
     *
     * Returns:
     * Success confirmation
     *
     * Raises:
     * BusinessException: Failed to reorder canvases
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static reorderCanvases(
        projectId: string,
        requestBody: Array<Record<string, any>>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/canvases/reorder',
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
     * Reorder Canvases
     * 批处理 update canvas order indices.
     *
     * Args:
     * project_id: Project ID
     * canvas_orders: List of {id, order_index} objects
     *
     * Returns:
     * Success confirmation
     *
     * Raises:
     * BusinessException: Failed to reorder canvases
     * @param projectId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static reorderCanvases1(
        projectId: string,
        requestBody: Array<Record<string, any>>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/projects/{project_id}/canvases/reorder',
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
     * Delete Canvas
     * 删除 a canvas.
     *
     * Args:
     * canvas_id: Canvas ID
     * hard_delete: If true, permanently delete; if false, soft delete
     *
     * Returns:
     * Success confirmation
     *
     * Raises:
     * BusinessException: Failed to delete canvas
     * @param canvasId
     * @param hardDelete Permanently delete (true) or soft delete (false)
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteCanvas(
        canvasId: string,
        hardDelete: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/canvases/{canvas_id}',
            path: {
                'canvas_id': canvasId,
            },
            query: {
                'hard_delete': hardDelete,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Canvas
     * 删除 a canvas.
     *
     * Args:
     * canvas_id: Canvas ID
     * hard_delete: If true, permanently delete; if false, soft delete
     *
     * Returns:
     * Success confirmation
     *
     * Raises:
     * BusinessException: Failed to delete canvas
     * @param canvasId
     * @param hardDelete Permanently delete (true) or soft delete (false)
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteCanvas1(
        canvasId: string,
        hardDelete: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/canvases/{canvas_id}',
            path: {
                'canvas_id': canvasId,
            },
            query: {
                'hard_delete': hardDelete,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
