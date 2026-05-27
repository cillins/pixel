"""
Admin Service - Projects Module

包含项目管理相关功能。
"""

import logging
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from sqlmodel import func, select

from src.config.database_async import get_async_session_context
from src.models.admin_schemas import (
    AdminProjectDetailResponse,
    AdminProjectListItem,
)
from src.models.entities import AssetDB, EpisodeDB, ProjectDB, StoryboardDB, UserDB

logger = logging.getLogger(__name__)


def _timestamp_to_iso(ts: Optional[float]) -> str:
    """Convert timestamp to ISO format string"""
    if not ts:
        return ""
    return datetime.fromtimestamp(ts).isoformat()


class ProjectManagementService:
    """Project management service for admin operations"""

    async def list_projects(
        self,
        page: int = 1,
        page_size: int = 20,
        filters: Optional[Dict[str, Any]] = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
    ) -> Tuple[List[AdminProjectListItem], int]:
        """List projects with pagination and filtering"""
        async with get_async_session_context() as session:
            query = select(ProjectDB)

            # Apply filters
            if filters:
                if filters.get("status"):
                    query = query.where(ProjectDB.status == filters["status"])
                if filters.get("type"):
                    query = query.where(ProjectDB.type == filters["type"])
                if filters.get("search"):
                    search = f"%{filters['search']}%"
                    query = query.where(ProjectDB.name.ilike(search))

            # Get total count
            total = (await session.execute(select(func.count()).select_from(query.subquery()))).scalar()

            # Apply sorting
            if sort_by == "created_at":
                sort_column = ProjectDB.created_at
            elif sort_by == "updated_at":
                sort_column = ProjectDB.updated_at
            elif sort_by == "name":
                sort_column = ProjectDB.name
            else:
                sort_column = ProjectDB.created_at

            if sort_order.lower() == "desc":
                query = query.order_by(sort_column.desc())
            else:
                query = query.order_by(sort_column.asc())

            # Apply pagination
            offset = (page - 1) * page_size
            query = query.offset(offset).limit(page_size)

            projects = list((await session.execute(query)).scalars().all())
            project_ids = [p.id for p in projects]

            # Batch count queries (3 queries instead of 3N)
            asset_counts = dict(
                (await session.execute(
                    select(AssetDB.project_id, func.count())
                    .where(AssetDB.project_id.in_(project_ids))
                    .group_by(AssetDB.project_id)
                )).all()
            )

            episode_counts = dict(
                (await session.execute(
                    select(EpisodeDB.project_id, func.count())
                    .where(EpisodeDB.project_id.in_(project_ids))
                    .group_by(EpisodeDB.project_id)
                )).all()
            )

            storyboard_counts = dict(
                (await session.execute(
                    select(StoryboardDB.project_id, func.count())
                    .where(StoryboardDB.project_id.in_(project_ids))
                    .group_by(StoryboardDB.project_id)
                )).all()
            )

            # Batch user lookup (1 query instead of N)
            user_ids = {p.user_id for p in projects if p.user_id}
            users = {}
            if user_ids:
                for user in list((await session.execute(
                    select(UserDB).where(UserDB.id.in_(user_ids))
                )).scalars().all()):
                    users[user.id] = user

            items = []
            for project in projects:
                owner = users.get(project.user_id) if project.user_id else None

                items.append(
                    AdminProjectListItem(
                        id=project.id,
                        name=project.name,
                        description=project.description,
                        type=project.type,
                        status=project.status,
                        created_at=_timestamp_to_iso(project.created_at),
                        updated_at=_timestamp_to_iso(project.updated_at),
                        owner_id=project.user_id,
                        owner_name=owner.username if owner else None,
                        owner_email=owner.email if owner else None,
                        asset_count=asset_counts.get(project.id, 0),
                        episode_count=episode_counts.get(project.id, 0),
                        storyboard_count=storyboard_counts.get(project.id, 0),
                    )
                )

            return items, total

    async def get_project(self, project_id: str) -> Optional[AdminProjectDetailResponse]:
        """Get project details by ID"""
        async with get_async_session_context() as session:
            project = (await session.execute(
                select(ProjectDB).where(ProjectDB.id == project_id)
            )).scalars().one_or_none()

            if not project:
                return None

            # Get related entities
            assets = list((await session.execute(
                select(AssetDB).where(AssetDB.project_id == project_id)
            )).scalars().all())

            episodes = list((await session.execute(
                select(EpisodeDB).where(EpisodeDB.project_id == project_id)
            )).scalars().all())

            storyboards = list((await session.execute(
                select(StoryboardDB).where(StoryboardDB.project_id == project_id)
            )).scalars().all())

            # Get owner info
            owner_name = None
            owner_email = None
            if project.user_id:
                user = (await session.execute(
                    select(UserDB).where(UserDB.id == project.user_id)
                )).scalars().one_or_none()
                if user:
                    owner_name = user.username
                    owner_email = user.email

            return AdminProjectDetailResponse(
                id=project.id,
                name=project.name,
                description=project.description,
                type=project.type,
                status=project.status,
                created_at=_timestamp_to_iso(project.created_at),
                updated_at=_timestamp_to_iso(project.updated_at),
                owner_id=project.user_id,
                owner_name=owner_name,
                owner_email=owner_email,
                assets=[
                    {
                        "id": a.id,
                        "name": a.name,
                        "type": a.type,
                        "desc": a.desc,
                    }
                    for a in assets
                ],
                episodes=[
                    {
                        "id": e.id,
                        "title": e.title,
                        "order": e.order_index,
                        "status": e.status,
                    }
                    for e in episodes
                ],
                storyboards=[
                    {
                        "id": s.id,
                        "shot": s.shot,
                        "order": s.order_index,
                        "type": s.type,
                    }
                    for s in storyboards
                ],
            )

    async def delete_project(self, project_id: str) -> bool:
        """Delete a project"""
        async with get_async_session_context() as session:
            project = (await session.execute(
                select(ProjectDB).where(ProjectDB.id == project_id)
            )).scalars().one_or_none()

            if not project:
                return False

            session.delete(project)
            await session.commit()
            return True
