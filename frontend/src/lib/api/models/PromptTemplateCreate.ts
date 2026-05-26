/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * 创建模板请求模型
 */
export type PromptTemplateCreate = {
    name: string;
    description?: (string | null);
    content: string;
    category?: string;
    tags?: (string | null);
    target_type?: string;
    is_public?: boolean;
};

