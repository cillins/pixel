/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * 标准化 API 响应格式
 *
 * 所有成功的 API 响应都应该使用这个格式，确保一致性
 */
export type BaseResponse = {
    code?: string;
    message?: string;
    data?: any;
    meta?: {
        request_id?: string;
        timestamp?: string;
        api_version?: string;
        page?: number;
        page_size?: number;
        total?: number;
        total_pages?: number;
    };
};
