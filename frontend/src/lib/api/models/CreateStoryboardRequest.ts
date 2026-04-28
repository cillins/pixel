/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateStoryboardRequest = {
    episodeId: string;
    order: number;
    shot: string;
    desc: string;
    duration: string;
    type: string;
    sceneId?: (string | null);
    characterIds?: Array<string>;
    propIds?: Array<string>;
    voiceover?: (string | null);
    audioDesc?: (string | null);
    audioUrl?: (string | null);
    cameraMovement?: (string | null);
    transition?: (string | null);
    cameraAngle?: (string | null);
    lens?: (string | null);
    focus?: (string | null);
    lighting?: (string | null);
    colorStyle?: (string | null);
    location?: (string | null);
    time?: (string | null);
    originalText?: (string | null);
    mergeImagePrompt?: (string | null);
    videoPrompt?: (string | null);
    imageUrls?: (Array<string> | null);
    videoUrls?: (Array<string> | null);
};

