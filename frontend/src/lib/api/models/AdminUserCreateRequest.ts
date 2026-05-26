/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Create user request for admin
 */
export type AdminUserCreateRequest = {
    /**
     * 用户名
     */
    username: string;
    /**
     * 邮箱
     */
    email: string;
    /**
     * 密码
     */
    password: string;
    /**
     * 是否激活
     */
    is_active?: boolean;
    /**
     * 是否超级用户
     */
    is_superuser?: boolean;
    /**
     * 用户角色
     */
    roles?: Array<string>;
    /**
     * 用户权限
     */
    permissions?: Array<string>;
};

