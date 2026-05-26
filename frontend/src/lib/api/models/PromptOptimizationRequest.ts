/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PromptOptimizationRequest = {
    /**
     * Original prompt to optimize
     */
    prompt: string;
    /**
     * Target generation type
     */
    target_type?: string;
    /**
     * Optimization template name
     */
    template?: (string | null);
    model?: (string | null);
    provider?: (string | null);
    /**
     * Target language
     */
    language?: (string | null);
    extraParams?: (Record<string, any> | null);
};

