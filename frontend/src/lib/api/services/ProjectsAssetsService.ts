/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CreateCharacterAssetRequest } from '../models/CreateCharacterAssetRequest';
import type { CreateOtherAssetRequest } from '../models/CreateOtherAssetRequest';
import type { CreatePropAssetRequest } from '../models/CreatePropAssetRequest';
import type { CreateSceneAssetRequest } from '../models/CreateSceneAssetRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { UpdateAssetRequest } from '../models/UpdateAssetRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ProjectsAssetsService {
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
}
