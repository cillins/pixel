/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseModel } from '../models/ResponseModel';
import type { SystemSettingUpdateRequest } from '../models/SystemSettingUpdateRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminSettingsService {
    /**
     * Get System Settings
     * Get system settings
     *
     * Returns all configurable system settings.
     * Requires admin privileges.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getSystemSettings(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/admin/settings',
        });
    }
    /**
     * Update System Setting
     * Update a system setting
     *
     * Requires admin privileges.
     * @param key
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateSystemSetting(
        key: string,
        requestBody: SystemSettingUpdateRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/admin/settings/{key}',
            path: {
                'key': key,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
