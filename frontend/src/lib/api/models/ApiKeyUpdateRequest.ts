/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * 更新 API Key 请求
 */
export type ApiKeyUpdateRequest = {
    /**
     * 新名称
     */
    name?: (string | null);
    /**
     * 新 API Key 值
     */
    api_key?: (string | null);
    /**
     * 是否启用
     */
    is_active?: (boolean | null);
    /**
     * 额外配置
     */
    extra_config?: (Record<string, any> | null);
};

