"""add_composite_indexes_for_query_performance

Revision ID: ece18094f4be
Revises: add_user_sessions
Create Date: 2026-05-27 02:14:23.479983

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "ece18094f4be"
down_revision: Union[str, Sequence[str], None] = "add_user_sessions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _index_exists(table_name: str, index_name: str) -> bool:
    """Check if an index already exists (safe for re-runs)."""
    from sqlalchemy import inspect

    conn = op.get_bind()
    insp = inspect(conn)
    indexes = insp.get_indexes(table_name)
    return any(idx["name"] == index_name for idx in indexes)


def upgrade() -> None:
    """Add composite indexes for high-frequency query patterns."""

    # === Projects ===
    if not _index_exists("projects", "idx_projects_user_deleted_updated"):
        op.create_index(
            "idx_projects_user_deleted_updated", "projects", ["user_id", "deleted_at", "updated_at"], unique=False
        )
    if not _index_exists("projects", "idx_projects_deleted_status"):
        op.create_index("idx_projects_deleted_status", "projects", ["deleted_at", "status"], unique=False)

    # === Assets ===
    if not _index_exists("assets", "idx_assets_project_type"):
        op.create_index("idx_assets_project_type", "assets", ["project_id", "type"], unique=False)
    if not _index_exists("assets", "idx_assets_project_deleted"):
        op.create_index("idx_assets_project_deleted", "assets", ["project_id", "deleted_at"], unique=False)

    # === Episodes ===
    if not _index_exists("episodes", "idx_episodes_project_order"):
        op.create_index("idx_episodes_project_order", "episodes", ["project_id", "order_index"], unique=False)

    # === Storyboards ===
    if not _index_exists("storyboards", "idx_storyboards_episode_order"):
        op.create_index("idx_storyboards_episode_order", "storyboards", ["episode_id", "order_index"], unique=False)
    if not _index_exists("storyboards", "idx_storyboards_project_deleted"):
        op.create_index("idx_storyboards_project_deleted", "storyboards", ["project_id", "deleted_at"], unique=False)

    # === Tasks ===
    if not _index_exists("tasks", "idx_tasks_status_created"):
        op.create_index("idx_tasks_status_created", "tasks", ["status", "created_at"], unique=False)
    if not _index_exists("tasks", "idx_tasks_user_created"):
        op.create_index("idx_tasks_user_created", "tasks", ["user_id", "created_at"], unique=False)
    if not _index_exists("tasks", "idx_tasks_type_status"):
        op.create_index("idx_tasks_type_status", "tasks", ["type", "status"], unique=False)
    if not _index_exists("tasks", "idx_tasks_status_updated"):
        op.create_index("idx_tasks_status_updated", "tasks", ["status", "updated_at"], unique=False)
    if not _index_exists("tasks", "idx_tasks_project_status"):
        op.create_index("idx_tasks_project_status", "tasks", ["project_id", "status"], unique=False)

    # === Canvas Metadata ===
    if not _index_exists("canvas_metadata", "idx_canvas_project_type_deleted"):
        op.create_index(
            "idx_canvas_project_type_deleted",
            "canvas_metadata",
            ["project_id", "canvas_type", "deleted_at"],
            unique=False,
        )
    if not _index_exists("canvas_metadata", "idx_canvas_entity_deleted"):
        op.create_index(
            "idx_canvas_entity_deleted",
            "canvas_metadata",
            ["canvas_type", "related_entity_id", "deleted_at"],
            unique=False,
        )

    # === User API Keys ===
    if not _index_exists("user_api_keys", "idx_apikeys_user_provider"):
        op.create_index("idx_apikeys_user_provider", "user_api_keys", ["user_id", "provider"], unique=False)


def downgrade() -> None:
    """Remove composite indexes."""
    indexes = [
        ("idx_projects_user_deleted_updated", "projects"),
        ("idx_projects_deleted_status", "projects"),
        ("idx_assets_project_type", "assets"),
        ("idx_assets_project_deleted", "assets"),
        ("idx_episodes_project_order", "episodes"),
        ("idx_storyboards_episode_order", "storyboards"),
        ("idx_storyboards_project_deleted", "storyboards"),
        ("idx_tasks_status_created", "tasks"),
        ("idx_tasks_user_created", "tasks"),
        ("idx_tasks_type_status", "tasks"),
        ("idx_tasks_status_updated", "tasks"),
        ("idx_tasks_project_status", "tasks"),
        ("idx_canvas_project_type_deleted", "canvas_metadata"),
        ("idx_canvas_entity_deleted", "canvas_metadata"),
        ("idx_apikeys_user_provider", "user_api_keys"),
    ]
    for index_name, table_name in indexes:
        op.drop_index(index_name, table_name=table_name)
