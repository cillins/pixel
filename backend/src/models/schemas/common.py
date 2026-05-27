"""
Common types and enums for schemas.
"""

from typing import Literal

# Asset types
AssetType = Literal["character", "scene", "prop", "audio", "other"]
GenerationStatus = Literal["pending", "processing", "success", "failed"]
StoryboardStatus = Literal["draft", "production", "completed"]
