"""简单任务记录服务

这是一个轻量级的异步任务管理器，仅供 Agent 工具（agents/tools/*.py）用于记录任务状态。它不负责任务的实际执行。

对于主要的生成接口（generations.py），请使用 task_manager，
它提供完整的异步任务执行和工作池调度功能。

用法说明：
- Agent 工具：用于简单的任务增删改查（CRUD）操作
- API 端点：请从 task_manager.py 使用 task_manager
"""

import asyncio
import logging
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlmodel import select

from src.config.database import init_db
from src.config.database_async import get_async_session_context
from src.models.entities import TaskDB
from src.models.schemas import Task

logger = logging.getLogger(__name__)


class TaskManager:
    def __init__(self):
        self._lock = asyncio.Lock()
        init_db()

    async def create_task(self, type: str, model: str, params: Dict[str, Any], user_id: Optional[str] = None) -> Task:
        # 创建 TaskDB object
        # 注意: id, created_at, updated_at have defaults in TaskDB
        task_db = TaskDB(type=type, model=model, params=params, status="pending", user_id=user_id)

        async with get_async_session_context() as session:
            session.add(task_db)
            await session.commit()
            await session.refresh(task_db)

            return self._db_to_task(task_db)

    async def get_task(self, task_id: str) -> Optional[Task]:
        async with get_async_session_context() as session:
            task_db = await session.get(TaskDB, task_id)
            if not task_db:
                return None
            return self._db_to_task(task_db)

    async def list_tasks(self, type: Optional[str] = None, limit: int = 50, offset: int = 0) -> List[Task]:
        async with get_async_session_context() as session:
            statement = select(TaskDB).order_by(TaskDB.created_at.desc())
            if type:
                statement = statement.where(TaskDB.type == type)
            statement = statement.offset(offset).limit(limit)

            results = list((await session.execute(statement)).scalars().all())
            return [self._db_to_task(task) for task in results]

    async def update_task(self, task_id: str, **updates) -> Optional[Task]:
        async with self._lock:  # Keep lock for concurrency safety if needed
            async with get_async_session_context() as session:
                task_db = await session.get(TaskDB, task_id)
                if not task_db:
                    return None

                updates["updated_at"] = datetime.now().timestamp()

                for k, v in updates.items():
                    if hasattr(task_db, k):
                        setattr(task_db, k, v)

                session.add(task_db)
                await session.commit()
                await session.refresh(task_db)

                return self._db_to_task(task_db)

    def _db_to_task(self, task_db: TaskDB) -> Task:
        return Task(
            id=task_db.id,
            type=task_db.type,  # type: ignore
            status=task_db.status,
            created_at=task_db.created_at,
            updated_at=task_db.updated_at,
            model=task_db.model or "",  # Handle optional model if Pydantic requires str
            provider=task_db.provider,
            params=task_db.params,
            provider_task_id=task_db.provider_task_id,
            result=task_db.result,
            error=task_db.error,
            retry_count=task_db.retry_count,
            max_retries=task_db.max_retries,
            started_at=task_db.started_at,
            completed_at=task_db.completed_at,
            user_id=task_db.user_id,
            project_id=task_db.project_id,
            deleted_at=task_db.deleted_at,
        )


task_manager = TaskManager()
