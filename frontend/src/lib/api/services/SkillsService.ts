/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RegisterSkillRequest } from '../models/RegisterSkillRequest';
import type { ResponseModel } from '../models/ResponseModel';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class SkillsService {
    /**
     * List Skills
     * List all available agent skills.
     *
     * Returns:
     * List of skill information
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static listSkills(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/skills',
        });
    }
    /**
     * Register Skill
     * Register a new agent skill.
     *
     * Args:
     * request: Skill registration request
     *
     * Returns:
     * Success message
     *
     * Raises:
     * HTTPException: If skill registration fails
     * @param requestBody
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static registerSkill(
        requestBody: RegisterSkillRequest,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/v1/skills/register',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Skills Prompt
     * Get the combined prompt for all registered skills.
     *
     * This prompt can be attached to the agent's system prompt.
     *
     * Returns:
     * Combined skills prompt
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static getSkillsPrompt(): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/v1/skills/prompt',
        });
    }
    /**
     * Remove Skill
     * Remove a registered agent skill.
     *
     * Args:
     * skill_name: Name of the skill to remove
     *
     * Returns:
     * Success message
     *
     * Raises:
     * HTTPException: If skill removal fails
     * @param skillName
     * @returns ResponseModel Successful Response
     * @throws ApiError
     */
    public static removeSkill(
        skillName: string,
    ): CancelablePromise<ResponseModel> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/api/v1/skills/{skill_name}',
            path: {
                'skill_name': skillName,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
