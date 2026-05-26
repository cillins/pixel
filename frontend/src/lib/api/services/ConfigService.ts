/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ModelRegistrationRequest } from '../models/ModelRegistrationRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { SystemConfig } from '../models/SystemConfig';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class ConfigService {
    /**
     * Get System Config
     * Get system configuration (cached for 5 minutes).
     *
     * Raises:
     * BusinessException: Failed to load system config
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getSystemConfig(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/system',
        });
    }
    /**
     * Update System Config
     * Update system configuration.
     *
     * Raises:
     * BusinessException: Failed to update system config
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateSystemConfig(
        requestBody: SystemConfig,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/config/system',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Providers
     * Get list of supported providers and their capabilities (cached for 5 minutes).
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getProviders(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/providers',
        });
    }
    /**
     * Get Models Config
     * Get all registered models configuration grouped by type (cached for 5 minutes).
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getModelsConfig(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/models',
        });
    }
    /**
     * Register New Model
     * Register a new model configuration.
     *
     * Raises:
     * InvalidParameterException: Invalid model configuration
     * ResourceNotFoundException: Template not found
     * BusinessException: Failed to register model
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static registerNewModel(
        requestBody: ModelRegistrationRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/config/models',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Search Models
     * Search for models by criteria.
     * @param provider
     * @param type
     * @param enabledOnly
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static searchModels(
        provider?: (string | null),
        type?: (string | null),
        enabledOnly: boolean = true,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/models/search',
            query: {
                'provider': provider,
                'type': type,
                'enabled_only': enabledOnly,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Model Config
     * Get detailed configuration for a specific model.
     * @param modelId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getModelConfig(
        modelId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/models/{model_id}',
            path: {
                'model_id': modelId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Defaults
     * Get default models for each type (cached for 5 minutes).
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getDefaults(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/defaults',
        });
    }
    /**
     * Get Provider Configs
     * Get supported provider configurations for user API key management.
     *
     * Configurations are dynamically built from provider.json files,
     * ensuring a single source of truth for provider metadata.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getProviderConfigs(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/provider-configs',
        });
    }
    /**
     * Get Styles
     * Get all style configurations (cached for 5 minutes).
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getStyles(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/styles',
        });
    }
    /**
     * Create Style
     * Create a new style configuration.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static createStyle(
        requestBody: Record<string, any>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/config/styles',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Style
     * Update an existing style configuration.
     * @param styleId
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static updateStyle(
        styleId: string,
        requestBody: Record<string, any>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/api/v1/config/styles/{style_id}',
            path: {
                'style_id': styleId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Style
     * Delete a style configuration.
     * @param styleId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteStyle(
        styleId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/config/styles/{style_id}',
            path: {
                'style_id': styleId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Generation Options
     * Get generation options (cached for 5 minutes).
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getGenerationOptions(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/generation-options',
        });
    }
    /**
     * Get Health Status
     * Get health status of all registered services.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getHealthStatus(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/health',
        });
    }
    /**
     * Get Service Health
     * Get detailed health status for a specific service.
     * @param serviceId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getServiceHealth(
        serviceId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/health/{service_id}',
            path: {
                'service_id': serviceId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Check Service Health
     * Manually trigger a health check for a specific service.
     * @param serviceId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static checkServiceHealth(
        serviceId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/config/health/{service_id}/check',
            path: {
                'service_id': serviceId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Validate Configurations
     * Validate all service configurations.
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static validateConfigurations(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/validate',
        });
    }
    /**
     * Validate Service Configuration
     * Validate a single service configuration.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static validateServiceConfiguration(
        requestBody: Record<string, any>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/config/validate/service',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Validate Config File
     * Validate a specific configuration file.
     * @param filename
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static validateConfigFile(
        filename: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/config/validate/file/{filename}',
            path: {
                'filename': filename,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Toggle Provider
     * Enable/disable Provider (Admin only).
     * @param providerId
     * @param enabled
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static toggleProvider(
        providerId: string,
        enabled: boolean,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/providers/{provider_id}/toggle',
            path: {
                'provider_id': providerId,
            },
            query: {
                'enabled': enabled,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Provider
     * Delete custom Provider (Admin only).
     * @param providerId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static deleteProvider(
        providerId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/admin/providers/{provider_id}',
            path: {
                'provider_id': providerId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Toggle Model
     * Enable/disable model (Admin only).
     * @param modelId
     * @param enabled
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static toggleModel(
        modelId: string,
        enabled: boolean,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/models/{model_id}/toggle',
            path: {
                'model_id': modelId,
            },
            query: {
                'enabled': enabled,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Set Default Model
     * Set default model (Admin only).
     * @param modelId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static setDefaultModel(
        modelId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/models/{model_id}/default',
            path: {
                'model_id': modelId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Test Model
     * Test model connection (Admin only).
     * @param modelId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static testModel(
        modelId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/admin/models/{model_id}/test',
            path: {
                'model_id': modelId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Sign Url Endpoint
     * Re-sign an OSS URL.
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static signUrlEndpoint(
        requestBody: Record<string, any>,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/storage/sign-url',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
