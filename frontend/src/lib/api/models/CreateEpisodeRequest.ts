/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateEpisodeRequest = {
    title: string;
    order: number;
    desc?: (string | null);
    status?: CreateEpisodeRequest.status;
};
export namespace CreateEpisodeRequest {
    export enum status {
        DRAFT = 'draft',
        PRODUCTION = 'production',
        COMPLETED = 'completed',
    }
}

