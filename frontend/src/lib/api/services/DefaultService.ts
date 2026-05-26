/**
 * Compatibility re-export layer — aggregates methods from individual services
 * so existing imports of `DefaultService` continue to work after API regeneration.
 */
import { CanvasService } from './CanvasService';
import { ConfigService } from './ConfigService';
import { GenerationsService } from './GenerationsService';
import { ProjectsService } from './ProjectsService';
import { ProjectsAssetsService } from './ProjectsAssetsService';
import { ProjectsEpisodesService } from './ProjectsEpisodesService';
import { ProjectsStoryboardsService } from './ProjectsStoryboardsService';
import { TasksService } from './TasksService';

export const DefaultService = {
    // ProjectsService
    getProject: ProjectsService.getProject,
    createProject: ProjectsService.createProject,
    updateProject: ProjectsService.updateProject,
    convertProjectToCanvas: ProjectsService.convertProjectToCanvas,
    initializeScriptProjectFromNovel: ProjectsService.initializeScriptProjectFromNovel,
    initializeCanvasProjectFromNovel: ProjectsService.initializeCanvasProjectFromNovel,
    updateAsset: ProjectsService.updateAsset,
    updateStoryboard: ProjectsService.updateStoryboard,
    updateEpisode: ProjectsService.updateEpisode,
    analyzeEpisode: ProjectsService.analyzeEpisode,
    listProjectAssets: ProjectsService.listProjectAssets,

    // ConfigService
    getSystemConfig: ConfigService.getSystemConfig,
    updateSystemConfig: ConfigService.updateSystemConfig,
    getModelsConfig: ConfigService.getModelsConfig,
    getProviderConfigs: ConfigService.getProviderConfigs,
    getProviders: ConfigService.getProviders,
    getDefaults: ConfigService.getDefaults,
    getStyles: ConfigService.getStyles,
    createStyle: ConfigService.createStyle,
    updateStyle: ConfigService.updateStyle,
    deleteStyle: ConfigService.deleteStyle,
    getOptionsConfig: ConfigService.getGenerationOptions,
    signUrlEndpoint: ConfigService.signUrlEndpoint,
    registerNewModel: ConfigService.registerNewModel,

    // GenerationsService
    cancelTask: GenerationsService.cancelTask,
    optimizePromptEndpoint: GenerationsService.optimizePromptEndpoint,
    splitStoryboardsEndpoint: GenerationsService.splitStoryboardsEndpoint,

    // TasksService
    getTaskStatus: TasksService.getTaskStatus,

    // CanvasService
    getCanvasState: CanvasService.getCanvasState,
    saveCanvasState: CanvasService.saveCanvasState,
};
