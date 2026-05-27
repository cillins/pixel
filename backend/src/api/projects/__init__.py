"""
Projects API Package

项目 API 模块，包含：
- core: 项目核心 CRUD 功能
- episodes: 剧集管理
- assets: 资产管理
- storyboards: 分镜管理
"""

from fastapi import APIRouter

from .assets import router as assets_router
from .core import router as core_router
from .episodes import router as episodes_router
from .storyboards import router as storyboards_router

# 创建主路由器
router = APIRouter(tags=["projects"])

# 包含所有子路由
router.include_router(core_router)
router.include_router(episodes_router)
router.include_router(assets_router)
router.include_router(storyboards_router)

__all__ = [
    "router",
]
