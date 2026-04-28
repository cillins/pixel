/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NovelSummaryRequest = {
    /**
     * The novel text to summarize
     */
    novel_text: string;
    project_id?: (string | null);
    provider?: (string | null);
    model?: (string | null);
    /**
     * Target language for summary
     */
    language?: (string | null);
    extraParams?: (Record<string, any> | null);
    /**
     * Global summary of the novel for context if summarizing a chapter
     */
    global_summary?: (string | null);
};

