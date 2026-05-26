/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ResponseMeta } from './ResponseMeta';
/**
 * 统一响应模型
 *
 * 所有 API 响应都应使用此格式包装。
 *
 * Attributes:
 * code: 业务状态码 (ErrorCode.SUCCESS=成功，4xxx=客户端错误，5xxx=服务端错误)
 * message: 人类可读的消息
 * data: 响应数据
 * meta: 响应元数据
 */
export type ResponseModel = {
    code?: string;
    message?: string;
    data?: null;
    meta?: ResponseMeta;
};

