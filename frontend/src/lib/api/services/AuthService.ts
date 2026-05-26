/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Body_upload_avatar } from '../models/Body_upload_avatar';
import type { ForgotPasswordRequest } from '../models/ForgotPasswordRequest';
import type { LoginRequest } from '../models/LoginRequest';
import type { LogoutAllRequest } from '../models/LogoutAllRequest';
import type { RefreshTokenRequest } from '../models/RefreshTokenRequest';
import type { RegisterRequest } from '../models/RegisterRequest';
import type { ResetPasswordRequest } from '../models/ResetPasswordRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { VerifyResetTokenRequest } from '../models/VerifyResetTokenRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AuthService {
    /**
     * Login
     * 用户登录
     *
     * 支持使用用户名或邮箱登录。
     * 成功返回 access_token 和 refresh_token。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static login(
        requestBody: LoginRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/login',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Register
     * 用户注册
     *
     * 创建新用户账号，用户名和邮箱必须唯一。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static register(
        requestBody: RegisterRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/register',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Refresh Token
     * 刷新 access token
     *
     * 使用 refresh token 获取新的 access token。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static refreshToken(
        requestBody: RefreshTokenRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/refresh',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Me
     * 获取当前登录用户信息
     *
     * 需要有效的 access token。
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getMe(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/auth/me',
        });
    }
    /**
     * Get Current Session
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getCurrentSession(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/auth/session',
        });
    }
    /**
     * List Sessions
     * @param includeInactive
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listSessions(
        includeInactive: boolean = false,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/auth/sessions',
            query: {
                'include_inactive': includeInactive,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Revoke Session
     * @param sessionId
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static revokeSession(
        sessionId: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/auth/sessions/{session_id}',
            path: {
                'session_id': sessionId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Logout
     * 用户登出
     *
     * 将当前 access token 和 refresh token 加入黑名单，使其失效。
     * 客户端也需要清除本地存储的 token。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static logout(
        requestBody: RefreshTokenRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/logout',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Logout All Devices
     * 从所有设备登出
     *
     * 撤销该用户的所有 Token，使用户在所有设备上登出。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static logoutAllDevices(
        requestBody: LogoutAllRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/logout-all',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Upload Avatar
     * 上传用户头像
     *
     * 支持 JPG、PNG 格式，最大 5MB。
     * 头像会被裁剪为正方形并压缩至 256x256 像素。
     * @param formData
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static uploadAvatar(
        formData: Body_upload_avatar,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/avatar',
            formData: formData,
            mediaType: 'multipart/form-data',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Forgot Password
     * 请求密码重置
     *
     * 发送密码重置邮件。
     * 令牌有效期为 1 小时。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static forgotPassword(
        requestBody: ForgotPasswordRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/forgot-password',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Verify Reset Token
     * 验证密码重置令牌
     *
     * 检查令牌是否有效，用于前端重置密码页面验证。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static verifyResetToken(
        requestBody: VerifyResetTokenRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/verify-reset-token',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Reset Password
     * 重置密码
     *
     * 使用有效的重置令牌设置新密码，并撤销该用户所有 Token。
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static resetPassword(
        requestBody: ResetPasswordRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/auth/reset-password',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
