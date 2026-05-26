/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Request to register a new model.
 */
export type ModelRegistrationRequest = {
    name: string;
    model_id: string;
    provider: string;
    type: string;
    family?: (string | null);
    capabilities?: (Record<string, boolean> | null);
    variants?: (Record<string, string> | null);
    resolutions?: null;
    durations?: null;
    voices?: (Array<Record<string, string>> | null);
    args?: null;
};

