/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ScriptProcessRequest = {
    project_id: string;
    /**
     * Original novel text
     */
    novel_text: string;
    /**
     * Style ID for script adaptation
     */
    style_id?: (string | null);
    provider?: (string | null);
    model?: (string | null);
    /**
     * Max input tokens for LLM
     */
    max_input_tokens?: (number | null);
    /**
     * Whether to skip storyboard generation
     */
    skip_storyboard?: (boolean | null);
    extraParams?: (Record<string, any> | null);
};

