/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PropExtractionRequest = {
    /**
     * Novel text to extract props from
     */
    novel_text: string;
    /**
     * Target language
     */
    language?: (string | null);
    project_id?: (string | null);
    provider?: (string | null);
    model?: (string | null);
    extraParams?: (Record<string, any> | null);
    /**
     * Global summary for context
     */
    global_summary?: (string | null);
    /**
     * Already known props
     */
    known_props?: null;
};

