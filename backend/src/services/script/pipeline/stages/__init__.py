"""
Pipeline stages package.

Each stage represents a specific processing step in the script analysis pipeline.
"""

from .deduplication import DeduplicationStage
from .extraction import CharacterExtractionStage, PropExtractionStage, SceneExtractionStage
from .optimization import OptimizationStage
from .storyboard import StoryboardStage
from .summarization import SummarizationStage

__all__ = [
    "SummarizationStage",
    "CharacterExtractionStage",
    "SceneExtractionStage",
    "PropExtractionStage",
    "DeduplicationStage",
    "StoryboardStage",
    "OptimizationStage",
]
