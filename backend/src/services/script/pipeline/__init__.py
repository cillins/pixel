"""
Script Analysis Pipeline Package

统一导出 ScriptAnalysisPipeline 类，保持向后兼容。
"""

from .core import ScriptAnalysisPipeline
from .config import load_generation_options, GENERATION_OPTIONS

__all__ = [
    "ScriptAnalysisPipeline",
    "load_generation_options",
    "GENERATION_OPTIONS",
]
