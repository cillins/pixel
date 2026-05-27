"""
Pydantic Schemas Package

统一导出所有 Pydantic 模型，保持向后兼容。
"""

# Common types
# Re-export ResponseModel for backward compatibility
from src.models.response import ErrorResponse, PaginationMetadata, PaginationParams, ResponseModel

# Asset schemas
from .asset import (
    Asset,
    AudioAsset,
    BaseAsset,
    CharacterAsset,
    CreateAssetRequest,
    CreateCharacterAssetRequest,
    CreateOtherAssetRequest,
    CreatePropAssetRequest,
    CreateSceneAssetRequest,
    OtherAsset,
    PropAsset,
    SceneAsset,
    UpdateAssetRequest,
)

# Canvas schemas
from .canvas import (
    CanvasMetadata,
    CanvasState,
    CreateGeneralCanvasRequest,
    UpdateCanvasMetadataRequest,
)
from .common import AssetType, GenerationStatus, StoryboardStatus

# Generation schemas
from .generation import (
    AudioGenerationRequest,
    AudioResponse,
    BaseGenerationRecord,
    ExportProjectRequest,
    ExportResponse,
    GenerateAudioRequest,
    GenerationRecord,
    GenerationResponse,
    ImageGenerationParams,
    ImageGenerationRecord,
    ImageGenerationRequest,
    MusicGenerationRequest,
    StandardImageParams,
    StandardVideoParams,
    UpscaleImageRequest,
    UpscaleImageResponse,
    VideoGenerationParams,
    VideoGenerationRecord,
    VideoGenerationRequest,
)

# Model configuration schemas
from .model_config import (
    ModelCapability,
    ModelConfig,
    ModelDefaults,
    ModelsResponse,
    ProviderConfig,
)

# Project schemas
from .project import (
    CreateEpisodeRequest,
    CreateProjectRequest,
    CreateStoryboardRequest,
    Episode,
    InitializationProgress,
    InitializeProjectRequest,
    ProjectData,
    Storyboard,
    UpdateEpisodeRequest,
    UpdateProjectRequest,
    UpdateStoryboardRequest,
)

# Script schemas
from .script import (
    Chapter,
    ChapterSplitRequest,
    ChapterSplitResponse,
    CharacterExtractionRequest,
    CharacterExtractionResponse,
    CharacterProfile,
    NovelSummaryRequest,
    NovelSummaryResponse,
    PromptOptimizationRequest,
    PromptOptimizationResponse,
    PropExtractionRequest,
    PropExtractionResponse,
    PropProfile,
    SceneExtractionRequest,
    SceneExtractionResponse,
    SceneProfile,
    ScriptProcessRequest,
    ScriptResponse,
    ScriptScene,
    StoryboardSplitItem,
    StoryboardSplitRequest,
    StoryboardSplitResponse,
    StyleRecommendationRequest,
    StyleRecommendationResponse,
)

# Task schemas
from .task import Task

__all__ = [
    # Common
    "AssetType",
    "GenerationStatus",
    "StoryboardStatus",
    # Model Config
    "ModelCapability",
    "ModelConfig",
    "ProviderConfig",
    "ModelDefaults",
    "ModelsResponse",
    # Generation
    "BaseGenerationRecord",
    "ImageGenerationParams",
    "ImageGenerationRecord",
    "VideoGenerationParams",
    "VideoGenerationRecord",
    "GenerationRecord",
    "StandardVideoParams",
    "StandardImageParams",
    "ImageGenerationRequest",
    "VideoGenerationRequest",
    "AudioGenerationRequest",
    "MusicGenerationRequest",
    "GenerationResponse",
    "UpscaleImageRequest",
    "UpscaleImageResponse",
    "GenerateAudioRequest",
    "AudioResponse",
    "ExportProjectRequest",
    "ExportResponse",
    # Asset
    "BaseAsset",
    "CharacterAsset",
    "SceneAsset",
    "PropAsset",
    "AudioAsset",
    "OtherAsset",
    "Asset",
    "CreateCharacterAssetRequest",
    "CreateSceneAssetRequest",
    "CreatePropAssetRequest",
    "CreateOtherAssetRequest",
    "CreateAssetRequest",
    "UpdateAssetRequest",
    # Project
    "Episode",
    "Storyboard",
    "InitializeProjectRequest",
    "CreateProjectRequest",
    "UpdateProjectRequest",
    "InitializationProgress",
    "ProjectData",
    "CreateEpisodeRequest",
    "UpdateEpisodeRequest",
    "CreateStoryboardRequest",
    "UpdateStoryboardRequest",
    # Script
    "ScriptProcessRequest",
    "ScriptScene",
    "NovelSummaryRequest",
    "CharacterProfile",
    "NovelSummaryResponse",
    "CharacterExtractionRequest",
    "CharacterExtractionResponse",
    "SceneProfile",
    "SceneExtractionRequest",
    "SceneExtractionResponse",
    "PropProfile",
    "PropExtractionRequest",
    "PropExtractionResponse",
    "StoryboardSplitItem",
    "StoryboardSplitRequest",
    "StoryboardSplitResponse",
    "Chapter",
    "ChapterSplitRequest",
    "ChapterSplitResponse",
    "ScriptResponse",
    "PromptOptimizationRequest",
    "PromptOptimizationResponse",
    "StyleRecommendationRequest",
    "StyleRecommendationResponse",
    # Task
    "Task",
    # Canvas
    "CanvasState",
    "CanvasMetadata",
    "CreateGeneralCanvasRequest",
    "UpdateCanvasMetadataRequest",
    # Response
    "ResponseModel",
    "ErrorResponse",
    "PaginationParams",
    "PaginationMetadata",
]
