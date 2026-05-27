"""
Admin Service - Tasks Module

包含任务管理相关功能。
"""

import logging
import time
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from sqlmodel import func, select

from src.config.database_async import get_async_session_context
from src.models.admin_schemas import (
    AdminTaskListItem,
    AdminTaskQueueStatusResponse,
    AdminTaskStatsResponse,
)
from src.models.entities import ProjectDB, TaskDB, UserDB

logger = logging.getLogger(__name__)


def _timestamp_to_iso(ts: Optional[float]) -> str:
    """Convert timestamp to ISO format string"""
    if not ts:
        return ""
    return datetime.fromtimestamp(ts).isoformat()


class TaskManagementService:
    """Task management service for admin operations"""

    async def list_tasks(
        self,
        page: int = 1,
        page_size: int = 20,
        filters: Optional[Dict[str, Any]] = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
    ) -> Tuple[List[AdminTaskListItem], int]:
        """List tasks with pagination and filtering"""
        async with get_async_session_context() as session:
            query = select(TaskDB)

            # Apply filters
            if filters:
                if filters.get("status"):
                    query = query.where(TaskDB.status == filters["status"])
                if filters.get("type"):
                    query = query.where(TaskDB.type == filters["type"])
                if filters.get("provider"):
                    query = query.where(TaskDB.provider == filters["provider"])
                if filters.get("user_id"):
                    query = query.where(TaskDB.user_id == filters["user_id"])
                if filters.get("project_id"):
                    query = query.where(TaskDB.project_id == filters["project_id"])

            # Get total count
            total = (await session.execute(
                select(func.count()).select_from(query.subquery())
            )).scalar()

            # Apply sorting
            if sort_by == "created_at":
                sort_column = TaskDB.created_at
            elif sort_by == "updated_at":
                sort_column = TaskDB.updated_at
            else:
                sort_column = TaskDB.created_at

            if sort_order.lower() == "desc":
                query = query.order_by(sort_column.desc())
            else:
                query = query.order_by(sort_column.asc())

            # Apply pagination
            offset = (page - 1) * page_size
            query = query.offset(offset).limit(page_size)

            tasks = list((await session.execute(query)).scalars().all())

            # Batch user lookup (1 query instead of N)
            user_ids = {t.user_id for t in tasks if t.user_id}
            users = {}
            if user_ids:
                for u in list((await session.execute(
                    select(UserDB).where(UserDB.id.in_(user_ids))
                )).scalars().all()):
                    users[u.id] = u

            # Batch project lookup (1 query instead of N)
            project_ids = {t.project_id for t in tasks if t.project_id}
            projects = {}
            if project_ids:
                for p in list((await session.execute(
                    select(ProjectDB).where(ProjectDB.id.in_(project_ids))
                )).scalars().all()):
                    projects[p.id] = p

            items = []
            for task in tasks:
                user = users.get(task.user_id) if task.user_id else None
                project = projects.get(task.project_id) if task.project_id else None

                # Calculate duration in seconds
                duration = None
                if task.started_at and task.completed_at:
                    duration = int(task.completed_at - task.started_at)
                elif task.started_at:
                    # Task is still running
                    duration = int(time.time() - task.started_at)

                items.append(
                    AdminTaskListItem(
                        id=task.id,
                        type=task.type,
                        status=task.status,
                        model=task.model,
                        provider=task.provider,
                        created_at=_timestamp_to_iso(task.created_at),
                        updated_at=_timestamp_to_iso(task.updated_at),
                        started_at=_timestamp_to_iso(task.started_at),
                        completed_at=_timestamp_to_iso(task.completed_at),
                        duration=duration,
                        user_id=task.user_id,
                        user_name=user.username if user else None,
                        user_email=user.email if user else None,
                        project_id=task.project_id,
                        project_name=project.name if project else None,
                        retry_count=task.retry_count,
                        max_retries=task.max_retries,
                        error=task.error,
                    )
                )

            return items, total

    async def get_task_detail(self, task_id: str) -> Optional[AdminTaskListItem]:
        """Get task detail by ID"""
        async with get_async_session_context() as session:
            task = await session.get(TaskDB, task_id)
            if not task:
                return None

            # Get user name and email
            user_name = None
            user_email = None
            if task.user_id:
                user = (await session.execute(
                    select(UserDB).where(UserDB.id == task.user_id)
                )).scalars().one_or_none()
                if user:
                    user_name = user.username
                    user_email = user.email

            # Get project name
            project_name = None
            if task.project_id:
                project = (await session.execute(
                    select(ProjectDB).where(ProjectDB.id == task.project_id)
                )).scalars().one_or_none()
                if project:
                    project_name = project.name

            # Calculate duration in seconds
            duration = None
            if task.started_at and task.completed_at:
                duration = int(task.completed_at - task.started_at)
            elif task.started_at:
                # Task is still running
                duration = int(time.time() - task.started_at)

            return AdminTaskListItem(
                id=task.id,
                type=task.type,
                status=task.status,
                model=task.model,
                provider=task.provider,
                created_at=_timestamp_to_iso(task.created_at),
                updated_at=_timestamp_to_iso(task.updated_at),
                started_at=_timestamp_to_iso(task.started_at),
                completed_at=_timestamp_to_iso(task.completed_at),
                duration=duration,
                user_id=task.user_id,
                user_name=user_name,
                user_email=user_email,
                project_id=task.project_id,
                project_name=project_name,
                retry_count=task.retry_count,
                max_retries=task.max_retries,
                error=task.error,
            )

    async def get_task_stats(self) -> AdminTaskStatsResponse:
        """Get task statistics"""
        async with get_async_session_context() as session:
            # Count by status (single GROUP BY query instead of 6 individual queries)
            status_rows = list((await session.execute(
                select(TaskDB.status, func.count()).group_by(TaskDB.status)
            )).all())
            status_counts = {row[0]: row[1] for row in status_rows}
            for status in ["pending", "processing", "success", "failed", "timeout", "retrying"]:
                status_counts.setdefault(status, 0)

            # Count by type (single GROUP BY query instead of 5 individual queries)
            type_rows = list((await session.execute(
                select(TaskDB.type, func.count()).group_by(TaskDB.type)
            )).all())
            type_counts = {row[0]: row[1] for row in type_rows}
            for task_type in ["image", "video", "audio", "music", "script"]:
                type_counts.setdefault(task_type, 0)

            # Count by provider
            providers = list((await session.execute(
                select(TaskDB.provider, func.count()).where(TaskDB.provider.is_not(None)).group_by(TaskDB.provider)
            )).all())
            provider_counts = {p[0]: p[1] for p in providers}

            # Total count
            total = (await session.execute(select(func.count()).select_from(TaskDB))).scalar()

            # Success rate
            success_count = status_counts.get("success", 0)
            failed_count = status_counts.get("failed", 0)
            completed_count = success_count + failed_count
            success_rate = (success_count / completed_count * 100) if completed_count > 0 else 0.0

            # Average processing time
            completed_tasks = list((await session.execute(
                select(TaskDB).where(
                    TaskDB.status == "success",
                    TaskDB.started_at.is_not(None),
                    TaskDB.completed_at.is_not(None),
                )
            )).scalars().all())

            avg_processing_time = None
            if completed_tasks:
                total_time = sum(task.completed_at - task.started_at for task in completed_tasks)
                avg_processing_time = total_time / len(completed_tasks)

            return AdminTaskStatsResponse(
                total=total,
                by_status=status_counts,
                by_type=type_counts,
                by_provider=provider_counts,
                avg_processing_time=avg_processing_time,
                success_rate=success_rate,
            )

    async def get_task_queue_status(self) -> AdminTaskQueueStatusResponse:
        """Get task queue status"""
        async with get_async_session_context() as session:
            # Single GROUP BY query instead of 3 individual count queries
            status_rows = list((await session.execute(
                select(TaskDB.status, func.count())
                .where(TaskDB.status.in_(["pending", "processing", "retrying"]))
                .group_by(TaskDB.status)
            )).all())
            counts = {row[0]: row[1] for row in status_rows}
            pending = counts.get("pending", 0)
            processing = counts.get("processing", 0)
            retrying = counts.get("retrying", 0)

        # Get task manager info if available
        try:
            from src.services.task_manager import task_manager

            max_workers = task_manager.max_workers
            active_workers = len(task_manager._active_tasks)
        except Exception as e:
            logger.warning(f"Failed to get task manager info: {e}")
            max_workers = 0
            active_workers = 0

        return AdminTaskQueueStatusResponse(
            queue_length=pending,
            processing_count=processing,
            max_workers=max_workers,
            active_workers=active_workers,
            pending_tasks=pending,
            retry_tasks=retrying,
        )

    async def retry_task(self, task_id: str) -> Optional[TaskDB]:
        """Retry a failed task"""
        async with get_async_session_context() as session:
            task = (await session.execute(
                select(TaskDB).where(TaskDB.id == task_id)
            )).scalars().one_or_none()

            if not task:
                return None

            # Only allow retry for failed or timeout tasks
            if task.status not in ["failed", "timeout"]:
                return None

            # Reset task status
            task.status = "pending"
            task.retry_count = 0
            task.error = None
            task.updated_at = datetime.now().timestamp()

            session.add(task)
            await session.commit()
            await session.refresh(task)

            return task

    async def delete_task(self, task_id: str) -> bool:
        """Delete a task"""
        async with get_async_session_context() as session:
            task = (await session.execute(
                select(TaskDB).where(TaskDB.id == task_id)
            )).scalars().one_or_none()

            if not task:
                return False

            session.delete(task)
            await session.commit()
            return True
