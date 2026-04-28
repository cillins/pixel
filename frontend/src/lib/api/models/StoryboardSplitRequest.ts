/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StoryboardSplitRequest = {
    /**
     * Novel text (full or chapter)
     */
    novel_text: string;
    project_id?: (string | null);
    model?: (string | null);
    /**
     * Target language for storyboard
     */
    language?: (string | null);
    known_characters?: null;
    known_scenes?: null;
    known_props?: null;
    extraParams?: (Record<string, any> | null);
};

