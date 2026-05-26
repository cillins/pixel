/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * 创建 API Key 请求
 */
export type ApiKeyCreateRequest = {
    /**
     * 提供商，如 openai, dashscope
     */
    provider: string;
    /**
     * API Key 值
     */
    api_key: string;
    /**
     * 自定义名称
     */
    name?: (string | null);
    /**
     * 额外配置
     */
    extra_config?: (Record<string, any> | null);
};

