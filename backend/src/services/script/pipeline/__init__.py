"""
Script Analysis Pipeline Package

统一导出 ScriptAnalysisPipeline 类，保持向后兼容。
"""

from .config import GENERATION_OPTIONS, load_generation_options
from .core import ScriptAnalysisPipeline

__all__ = [
    "ScriptAnalysisPipeline",
    "load_generation_options",
    "GENERATION_OPTIONS",
]
