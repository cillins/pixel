"""
Unified Task Manager

统一任务管理器，整合了 TaskManagerV2 和 EnhancedTaskManager 的所有功能。

主要特性：
1. 任务队列管理（优先队列）
2. 并发控制（Semaphore）
3. 工作线程池
4. 任务优先级支持
5. 指数退避重试机制
6. 任务持久化和恢复
7. Prometheus 指标集成
8. 超时检测
9. 任务取消支持

Requirements: 2.1, 2.2, 2.3, 2.4
"""

import asyncio
import logging
import time
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlmodel import Session, select

from src.config.database import engine, init_db
from src.config.database_async import get_async_session_context
from src.models.entities import TaskDB
from src.models.schemas import Task
from src.services.provider.base import TaskStatus
from src.utils.errors import (
    TaskNotFoundException,
    TaskQueueFullException,
)

from .executor import call_provider
from .metrics import (
    task_active_gauge,
    task_completed_counter,
    task_created_counter,
    task_duration_histogram,
    task_execution_summary,
    task_failed_counter,
    task_queue_size_gauge,
    task_retry_counter,
    task_wait_time_histogram,
    task_zombie_counter,
)
from .models import TaskConfig, TaskItem, TaskPriority

logger = logging.getLogger(__name__)


class UnifiedTaskManager:
    """统一任务管理器

    整合了所有任务管理功能，提供单一、清晰的任务管理接口。

    特性：
    - 任务队列管理（优先队列）
    - 并发控制（每种任务类型独立的 Semaphore）
    - 工作线程池
    - 任务优先级
    - 指数退避重试机制
    - 任务持久化和系统重启后恢复
    - 超时检测
    - Prometheus 指标集成

    Requirements: 2.1, 2.2, 2.3, 2.4
    """

    # 默认轮询配置
    DEFAULT_POLL_INTERVAL = 2
    DEFAULT_MAX_POLLS = 150  # 5 分钟

    def __init__(self):
        # 任务配置
        self.task_configs: Dict[str, TaskConfig] = {
            "image": TaskConfig(max_retries=3, timeout=180, max_concurrent=10),
            "video": TaskConfig(max_retries=5, timeout=600, max_concurrent=5),
            "audio": TaskConfig(max_retries=3, timeout=240, max_concurrent=8),
            "music": TaskConfig(max_retries=3, timeout=600, max_concurrent=5),  # 音乐生成耗时长，10 分钟
            "script": TaskConfig(max_retries=2, timeout=120, max_concurrent=3),
        }

        # 并发控制（每种任务类型独立的信号量）
        self._semaphores: Dict[str, asyncio.Semaphore] = {}
        for task_type, config in self.task_configs.items():
            self._semaphores[task_type] = asyncio.Semaphore(config.max_concurrent)

        # 任务队列（使用优先队列）
        self._task_queue: asyncio.PriorityQueue = asyncio.PriorityQueue(maxsize=1000)

        # 工作线程
        self._workers: List[asyncio.Task] = []
        self._num_workers = 5
        self._running = False

        # 活跃任务跟踪
        self._active_tasks: Dict[str, asyncio.Task] = {}

        # 心跳监控（检测卡死的僵尸任务）
        self._heartbeat_task: Optional[asyncio.Task] = None
        self._heartbeat_interval = 30  # 每 30 秒检查一次
        self._heartbeat_timeout_multiplier = 1.5  # 超时阈值 = 任务配置 timeout × 1.5

        # 统计信息
        self._stats = {"total_tasks": 0, "completed_tasks": 0, "failed_tasks": 0, "queue_size": 0}

        # 初始化数据库
        init_db()

    @property
    def max_workers(self) -> int:
        """获取最大工作线程数"""
        return self._num_workers

    async def start(self):
        """启动任务管理器"""
        if self._running:
            logger.warning("Task manager is already running")
            return

        self._running = True

        # 恢复未完成的任务（系统重启后）
        await self._recover_pending_tasks()

        # 启动工作线程
        for i in range(self._num_workers):
            worker = asyncio.create_task(self._worker(f"worker-{i}"))
            self._workers.append(worker)

        # 启动心跳监控（检测卡死的僵尸任务）
        self._heartbeat_task = asyncio.create_task(self._heartbeat_monitor())

        logger.info(f"Task manager started with {self._num_workers} workers")

    async def _recover_pending_tasks(self):
        """从数据库恢复未完成的任务

        在系统重启后，将所有未完成的任务重新加入队列。
        这确保了任务的持久化和恢复能力。

        Requirements: 2.3
        """
        try:
            async with get_async_session_context() as session:
                # 查询所有未完成的任务
                statement = select(TaskDB).where(
                    TaskDB.status.in_(
                        [TaskStatus.PENDING.value, TaskStatus.PROCESSING.value, TaskStatus.RETRYING.value]
                    )
                )
                pending_tasks = list((await session.execute(statement)).scalars().all())

                recovered_count = 0
                for task_db in pending_tasks:
                    # 重置状态为 PENDING
                    task_db.status = TaskStatus.PENDING.value
                    task_db.updated_at = datetime.now().timestamp()
                    session.add(task_db)

                    # 加入队列（使用 NORMAL 优先级）
                    task_item = TaskItem(task_db.id, TaskPriority.NORMAL)
                    await self._task_queue.put(task_item)
                    recovered_count += 1

                await session.commit()

                if recovered_count > 0:
                    logger.info(f"Recovered {recovered_count} pending tasks from database")
                    self._stats["total_tasks"] += recovered_count
                    self._stats["queue_size"] = self._task_queue.qsize()
                    task_queue_size_gauge.set(self._task_queue.qsize())

        except Exception as e:
            logger.error(f"Failed to recover pending tasks: {e}", exc_info=True)

    async def stop(self):
        """停止任务管理器"""
        if not self._running:
            return

        self._running = False

        # 先停止心跳监控
        if self._heartbeat_task:
            self._heartbeat_task.cancel()
            try:
                await self._heartbeat_task
            except asyncio.CancelledError:
                pass
            self._heartbeat_task = None

        # 等待队列中的任务完成
        await self._task_queue.join()

        # 取消所有工作线程
        for worker in self._workers:
            worker.cancel()

        # 等待工作线程结束
        await asyncio.gather(*self._workers, return_exceptions=True)

        self._workers.clear()
        logger.info("Task manager stopped")

    async def create_task(
        self,
        task_type: str,
        model: str,
        params: Dict[str, Any],
        config: Optional[TaskConfig] = None,
        user_id: Optional[str] = None,
        project_id: Optional[str] = None,
        priority: TaskPriority = TaskPriority.NORMAL,
    ) -> Task:
        """创建任务并加入队列

        Args:
            task_type: 任务类型（image, video, script）
            model: 模型复合 ID（格式：provider/model_key）
            params: 任务参数
            config: 任务配置（可选）
            user_id: 用户 ID
            project_id: 项目 ID
            priority: 任务优先级

        Returns:
            Task: 创建的任务对象

        Raises:
            TaskQueueFullException: 队列已满
            ValueError: model 格式不正确
        """
        # 检查队列是否已满
        if self._task_queue.full():
            raise TaskQueueFullException(self._task_queue.maxsize)

        # 从复合 ID 中提取 provider
        # model 格式应该是 "provider/model_key"
        provider = None
        if model and "/" in model:
            provider = model.split("/", 1)[0]

        # 使用提供的配置或默认配置
        task_config = config if config else self.task_configs.get(task_type, TaskConfig())

        # 创建 TaskDB 对象
        # model 字段存储完整的复合 ID
        # provider 字段存储提取的 provider（用于索引和查询）
        task_db = TaskDB(
            id=str(uuid.uuid4()),
            type=task_type,
            model=model,
            provider=provider,
            params=params,
            status=TaskStatus.PENDING.value,
            retry_count=0,
            max_retries=task_config.max_retries,
            user_id=user_id,
            project_id=project_id,
        )

        # 保存到数据库
        async with get_async_session_context() as session:
            session.add(task_db)
            await session.commit()
            await session.refresh(task_db)

        # 加入队列
        task_item = TaskItem(task_db.id, priority)
        await self._task_queue.put(task_item)

        # 更新统计
        self._stats["total_tasks"] += 1
        self._stats["queue_size"] = self._task_queue.qsize()

        # 更新 Prometheus 指标
        task_created_counter.labels(type=task_type, priority=priority.name).inc()
        task_queue_size_gauge.set(self._task_queue.qsize())

        logger.info(
            f"Task created: {task_db.id} (type={task_type}, priority={priority.name}, queue_size={self._stats['queue_size']})"
        )

        return self._db_to_task(task_db)

    async def get_task(self, task_id: str) -> Optional[Task]:
        """获取任务信息"""
        async with get_async_session_context() as session:
            task_db = await session.get(TaskDB, task_id)
            if not task_db:
                return None
            return self._db_to_task(task_db)

    def list_tasks(
        self, type: Optional[str] = None, limit: int = 50, offset: int = 0, user_id: Optional[str] = None
    ) -> List[Task]:
        """列出任务

        Args:
            type: 任务类型过滤（可选）
            limit: 返回数量限制
            offset: 偏移量
            user_id: 用户ID过滤（可选）

        Returns:
            List[Task]: 任务列表
        """
        from sqlmodel import desc

        with Session(engine) as session:
            statement = select(TaskDB).order_by(desc(TaskDB.created_at))
            if type:
                statement = statement.where(TaskDB.type == type)
            if user_id:
                statement = statement.where(TaskDB.user_id == user_id)
            statement = statement.offset(offset).limit(limit)

            results = session.exec(statement).all()
            return [self._db_to_task(task) for task in results]

    def update_task(self, task_id: str, **updates) -> Optional[Task]:
        """更新任务信息（同步方法）

        Args:
            task_id: 任务 ID
            **updates: 要更新的字段

        Returns:
            Task: 更新后的任务对象

        Raises:
            TaskNotFoundException: 任务不存在
        """
        with Session(engine) as session:
            task_db = session.get(TaskDB, task_id)
            if not task_db:
                raise TaskNotFoundException(task_id)

            # 更新字段
            for key, value in updates.items():
                if hasattr(task_db, key):
                    setattr(task_db, key, value)

            task_db.updated_at = datetime.now().timestamp()
            session.add(task_db)
            session.commit()
            session.refresh(task_db)

            return self._db_to_task(task_db)

    async def cancel_task(self, task_id: str) -> bool:
        """取消任务"""
        async with get_async_session_context() as session:
            task_db = await session.get(TaskDB, task_id)
            if not task_db:
                raise TaskNotFoundException(task_id)

            if task_db.status in [TaskStatus.SUCCEEDED.value, TaskStatus.FAILED.value]:
                return False  # 已完成的任务无法取消

            task_db.status = TaskStatus.CANCELLED.value
            task_db.completed_at = datetime.now().timestamp()
            await session.commit()
            return True

    async def retry_task(self, task_id: str) -> bool:
        """手动重试失败的任务

        Args:
            task_id: 任务 ID

        Returns:
            bool: 是否成功加入重试队列

        Raises:
            TaskNotFoundException: 任务不存在
        """
        async with get_async_session_context() as session:
            task_db = await session.get(TaskDB, task_id)
            if not task_db:
                raise TaskNotFoundException(task_id)

            # 只有失败或超时的任务可以重试
            if task_db.status not in [TaskStatus.FAILED.value, TaskStatus.TIMEOUT.value]:
                logger.warning(f"Task {task_id} cannot be retried (status: {task_db.status})")
                return False

            # 重置任务状态
            task_db.status = TaskStatus.PENDING.value
            task_db.retry_count = 0
            task_db.error = None
            task_db.updated_at = datetime.now().timestamp()

            # 清除完成时间
            task_db.completed_at = None

            await session.commit()
            await session.refresh(task_db)

            # 重新加入队列
            task_item = TaskItem(task_db.id, TaskPriority.NORMAL)
            await self._task_queue.put(task_item)

            logger.info(f"Task {task_id} added to retry queue")
            return True

    def get_stats(self) -> Dict[str, Any]:
        """获取统计信息"""
        return {
            **self._stats,
            "queue_size": self._task_queue.qsize(),
            "workers": len(self._workers),
            "running": self._running,
        }

    async def _worker(self, name: str):
        """工作线程

        从队列中获取任务并执行
        """
        logger.info(f"Worker {name} started")

        while self._running:
            try:
                # 从队列获取任务（带超时，避免阻塞）
                try:
                    task_item: TaskItem = await asyncio.wait_for(self._task_queue.get(), timeout=1.0)
                except asyncio.TimeoutError:
                    continue

                # 跟踪活跃任务
                self._active_tasks[task_item.task_id] = asyncio.current_task()

                # 执行任务
                try:
                    await self._execute_task(task_item.task_id)
                except Exception as e:
                    logger.error(f"Worker {name} failed to execute task {task_item.task_id}: {e}", exc_info=True)
                finally:
                    # 移除活跃任务跟踪
                    self._active_tasks.pop(task_item.task_id, None)
                    self._task_queue.task_done()
                    self._stats["queue_size"] = self._task_queue.qsize()

            except asyncio.CancelledError:
                logger.info(f"Worker {name} cancelled")
                break
            except Exception as e:
                logger.error(f"Worker {name} error: {e}", exc_info=True)

        logger.info(f"Worker {name} stopped")

    async def _execute_task(self, task_id: str):
        """执行任务（带并发控制和重试）

        实现了完整的重试机制，包括：
        - 指数退避重试
        - 重试历史记录
        - 错误详情记录

        Requirements: 2.4
        """
        # 加载任务
        async with get_async_session_context() as session:
            task_db = await session.get(TaskDB, task_id)
            if not task_db:
                logger.error(f"Task {task_id} not found")
                return

        # 记录任务开始时间（用于计算等待时间）
        task_start_time = time.time()
        wait_time = task_start_time - task_db.created_at
        task_wait_time_histogram.labels(type=task_db.type).observe(wait_time)

        # 获取任务配置
        config = self.task_configs.get(task_db.type, TaskConfig())

        # 获取信号量（并发控制）— 使用 setdefault 确保信号量被持久化到 dict 中
        semaphore = self._semaphores.setdefault(task_db.type, asyncio.Semaphore(config.max_concurrent))

        # 初始化重试历史（如果不存在）
        if not task_db.result:
            task_db.result = {}
        if "retry_history" not in task_db.result:
            task_db.result["retry_history"] = []

        # 使用信号量控制并发
        async with semaphore:
            # 更新活跃任务计数
            task_active_gauge.labels(type=task_db.type).inc()

            # 记录执行开始时间
            execution_start_time = time.time()

            # 设置日志上下文，包含 user_id
            from src.utils.logging import clear_log_context, set_log_context

            log_context_set = False
            if task_db.user_id:
                set_log_context(user_id=task_db.user_id, task_id=str(task_db.id))
                log_context_set = True

            try:
                # 重试循环
                while task_db.retry_count <= task_db.max_retries:
                    retry_start_time = time.time()

                    try:
                        # 更新状态为处理中
                        task_db.status = TaskStatus.PROCESSING.value
                        task_db.started_at = datetime.now().timestamp()
                        await self._save_task(task_db)

                        # 执行任务（带超时）- 委托给 executor 模块
                        result = await asyncio.wait_for(call_provider(task_db), timeout=config.timeout)

                        # 成功
                        task_db.status = TaskStatus.SUCCEEDED.value
                        if isinstance(result, dict):
                            task_db.result = result
                        else:
                            task_db.result = result
                        task_db.completed_at = datetime.now().timestamp()
                        await self._save_task(task_db)

                        # 记录成功指标
                        execution_duration = time.time() - execution_start_time
                        task_duration_histogram.labels(type=task_db.type).observe(execution_duration)
                        task_execution_summary.labels(type=task_db.type).observe(execution_duration)
                        task_completed_counter.labels(type=task_db.type, status="succeeded").inc()

                        self._stats["completed_tasks"] += 1
                        logger.info(f"Task {task_id} completed successfully in {execution_duration:.2f}s")
                        break

                    except asyncio.TimeoutError:
                        retry_duration = time.time() - retry_start_time
                        error_msg = f"Task timed out after {config.timeout} seconds"

                        task_db.result["retry_history"].append(
                            {
                                "attempt": task_db.retry_count + 1,
                                "timestamp": datetime.now().timestamp(),
                                "duration": retry_duration,
                                "error": error_msg,
                                "error_type": "timeout",
                            }
                        )

                        logger.error(f"Task {task_id} timed out after {config.timeout}s")
                        task_db.status = TaskStatus.TIMEOUT.value
                        task_db.error = error_msg
                        task_db.completed_at = datetime.now().timestamp()
                        await self._save_task(task_db)

                        task_failed_counter.labels(type=task_db.type, reason="timeout").inc()
                        task_completed_counter.labels(type=task_db.type, status="timeout").inc()

                        self._stats["failed_tasks"] += 1
                        break

                    except Exception as e:
                        retry_duration = time.time() - retry_start_time
                        error_msg = str(e)

                        task_db.result["retry_history"].append(
                            {
                                "attempt": task_db.retry_count + 1,
                                "timestamp": datetime.now().timestamp(),
                                "duration": retry_duration,
                                "error": error_msg,
                                "error_type": type(e).__name__,
                            }
                        )

                        logger.error(f"Task {task_id} failed (attempt {task_db.retry_count + 1}): {e}")
                        task_db.retry_count += 1

                        if task_db.retry_count > task_db.max_retries:
                            # 重试次数用尽
                            task_db.status = TaskStatus.FAILED.value
                            task_db.error = error_msg
                            task_db.completed_at = datetime.now().timestamp()
                            await self._save_task(task_db)

                            task_failed_counter.labels(type=task_db.type, reason="max_retries").inc()
                            task_completed_counter.labels(type=task_db.type, status="failed").inc()

                            self._stats["failed_tasks"] += 1
                            logger.error(
                                f"Task {task_id} failed after {task_db.max_retries} retries. "
                                f"Retry history: {len(task_db.result.get('retry_history', []))} attempts"
                            )
                            break
                        else:
                            # 等待后重试
                            task_db.status = TaskStatus.RETRYING.value
                            await self._save_task(task_db)

                            task_retry_counter.labels(type=task_db.type).inc()

                            # 计算重试延迟（指数退避）
                            delay = config.retry_delay
                            if config.exponential_backoff:
                                delay = config.retry_delay * (2 ** (task_db.retry_count - 1))

                            logger.info(
                                f"Task {task_id} will retry in {delay}s "
                                f"(attempt {task_db.retry_count + 1}/{task_db.max_retries})"
                            )
                            await asyncio.sleep(delay)
            finally:
                # 更新活跃任务计数
                task_active_gauge.labels(type=task_db.type).dec()
                # 更新队列大小
                task_queue_size_gauge.set(self._task_queue.qsize())
                # 清除日志上下文
                if log_context_set:
                    clear_log_context()

    async def _save_task(self, task_db: TaskDB):
        """保存任务到数据库"""
        task_db.updated_at = datetime.now().timestamp()
        async with get_async_session_context() as session:
            session.add(task_db)
            await session.commit()
            await session.refresh(task_db)

    async def _heartbeat_monitor(self):
        """心跳监控 - 检测并清理卡死的僵尸任务

        周期性扫描数据库中处于 PROCESSING 状态的任务，如果任务已运行时间
        超过其配置 timeout 的 _heartbeat_timeout_multiplier 倍，则判定为僵尸任务
        并标记为 TIMEOUT。这防止了因 worker 崩溃或挂起导致的任务永久卡死。
        """
        logger.info("Heartbeat monitor started")

        while self._running:
            try:
                await asyncio.sleep(self._heartbeat_interval)

                if not self._running:
                    break

                now = time.time()
                zombie_count = 0

                async with get_async_session_context() as session:
                    # 查询所有处于 PROCESSING 状态的任务
                    statement = select(TaskDB).where(TaskDB.status == TaskStatus.PROCESSING.value)
                    processing_tasks = list((await session.execute(statement)).scalars().all())

                    for task_db in processing_tasks:
                        if not task_db.started_at:
                            continue

                        # 获取该任务类型的超时配置
                        config = self.task_configs.get(task_db.type, TaskConfig())
                        heartbeat_timeout = config.timeout * self._heartbeat_timeout_multiplier
                        elapsed = now - task_db.started_at

                        if elapsed > heartbeat_timeout:
                            # 检查任务是否仍在活跃任务跟踪中
                            is_active = task_db.id in self._active_tasks

                            if not is_active:
                                # Worker 已崩溃，任务无人处理 - 标记为 TIMEOUT
                                task_db.status = TaskStatus.TIMEOUT.value
                                task_db.error = (
                                    f"Zombie task detected: worker crashed. "
                                    f"Ran for {elapsed:.0f}s (timeout: {config.timeout}s)"
                                )
                                task_db.completed_at = now
                                task_db.updated_at = now
                                session.add(task_db)

                                zombie_count += 1
                                task_zombie_counter.labels(type=task_db.type).inc()
                                self._stats["failed_tasks"] += 1

                                logger.warning(
                                    f"Zombie task {task_db.id} (type={task_db.type}) "
                                    f"detected and marked as TIMEOUT. "
                                    f"Elapsed: {elapsed:.0f}s, timeout: {config.timeout}s"
                                )
                            else:
                                # 任务仍在 worker 中运行但已超时 - 记录警告
                                logger.warning(
                                    f"Task {task_db.id} (type={task_db.type}) "
                                    f"still active but exceeded heartbeat timeout. "
                                    f"Elapsed: {elapsed:.0f}s, threshold: {heartbeat_timeout:.0f}s"
                                )

                    if zombie_count > 0:
                        await session.commit()

                if zombie_count > 0:
                    logger.info(f"Heartbeat check complete: {zombie_count} zombie task(s) cleaned up")

            except asyncio.CancelledError:
                logger.info("Heartbeat monitor cancelled")
                break
            except Exception as e:
                logger.error(f"Heartbeat monitor error: {e}", exc_info=True)

        logger.info("Heartbeat monitor stopped")

    def _db_to_task(self, task_db: TaskDB) -> Task:
        """将 TaskDB 转换为 Task"""
        return Task(
            id=task_db.id,
            type=task_db.type,
            status=task_db.status,
            created_at=task_db.created_at,
            updated_at=task_db.updated_at,
            model=task_db.model,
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
        )


# 全局实例 - 统一任务管理器
task_manager = UnifiedTaskManager()
