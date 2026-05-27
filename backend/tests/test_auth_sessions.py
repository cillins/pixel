from datetime import datetime, timedelta
import tempfile
import os

import pytest
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlmodel import SQLModel

from src.auth.jwt import create_token_pair, decode_token_unsafe
from src.models.entities import UserDB
import src.services.session_service as session_service_module
from src.services.session_service import SessionService


@pytest.fixture
def db_path():
    """Create a unique temporary database file for each test."""
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    yield path
    try:
        os.unlink(path)
    except OSError:
        pass


@pytest.fixture
def setup_db(db_path):
    """Use sync engine to create tables — avoids aiosqlite async fixture issues."""
    sync_eng = create_engine(f"sqlite:///{db_path}")
    SQLModel.metadata.create_all(sync_eng)
    yield sync_eng
    sync_eng.dispose()


@pytest.fixture
def session_service(db_path, setup_db, monkeypatch):
    """Async session service backed by a per-test temp database."""
    # Reset singleton for test isolation
    SessionService._instance = None

    async_eng = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
    test_session_maker = async_sessionmaker(
        async_eng, class_=AsyncSession, expire_on_commit=False, autoflush=False,
    )

    def _get_test_session():
        return test_session_maker()

    # Patch where it's looked up (session_service module), not where it's defined
    monkeypatch.setattr(
        session_service_module, "get_async_session_context", _get_test_session
    )
    svc = SessionService()
    yield svc
    SessionService._instance = None


@pytest.fixture
def user_id(setup_db):
    """Insert test user via sync connection — guaranteed isolation."""
    now = datetime.now().timestamp()
    uid = "user-test"
    user = UserDB(
        id=uid,
        username="session_user",
        email="session@example.com",
        password_hash="hashed-password",
        is_active=True,
        is_superuser=False,
        permissions=[],
        roles=["user"],
        created_at=now,
        updated_at=now,
    )

    with setup_db.connect() as conn:
        conn.execute(
            UserDB.__table__.insert().values(**user.model_dump(exclude_unset=True))
        )
        conn.commit()

    return uid


def test_create_token_pair_includes_session_claims():
    tokens = create_token_pair(
        user_id="user-1",
        scopes=["user"],
        session_id="session-1",
        session_family_id="family-1",
    )

    access_payload = decode_token_unsafe(tokens.access_token)
    refresh_payload = decode_token_unsafe(tokens.refresh_token)

    assert tokens.session_id == "session-1"
    assert tokens.session_family_id == "family-1"
    assert access_payload["sid"] == "session-1"
    assert refresh_payload["sid"] == "session-1"
    assert refresh_payload["sfid"] == "family-1"


async def test_session_service_create_and_validate_refresh_token(session_service, user_id):
    created = await session_service.create_session(
        user_id=user_id,
        refresh_token="refresh-token-1",
        session_id="session-1",
        session_family_id="family-1",
    )

    validated = await session_service.validate_refresh_token(created.id, "refresh-token-1")

    assert created.id == "session-1"
    assert created.session_family_id == "family-1"
    assert validated is not None
    assert validated.id == created.id
    assert await session_service.is_session_active(created.id) is True


async def test_rotate_refresh_token_revokes_previous_session(session_service, user_id):
    created = await session_service.create_session(
        user_id=user_id,
        refresh_token="refresh-token-1",
        session_id="session-1",
        session_family_id="family-1",
    )

    rotated = await session_service.rotate_refresh_token(
        created.id,
        "refresh-token-1",
        "refresh-token-2",
        new_session_id="session-2",
    )

    previous = await session_service.get_session(created.id)

    assert rotated is not None
    assert rotated.id == "session-2"
    assert rotated.session_family_id == "family-1"
    assert previous is not None
    assert previous.status == "rotated"
    assert previous.replaced_by_session_id == "session-2"
    assert await session_service.validate_refresh_token("session-2", "refresh-token-2") is not None


async def test_refresh_token_reuse_revokes_session_family(session_service, user_id):
    created = await session_service.create_session(
        user_id=user_id,
        refresh_token="refresh-token-1",
        session_id="session-1",
        session_family_id="family-1",
    )
    rotated = await session_service.rotate_refresh_token(
        created.id,
        "refresh-token-1",
        "refresh-token-2",
        new_session_id="session-2",
    )

    invalidated = await session_service.validate_refresh_token("session-2", "wrong-refresh-token")
    active_sessions = await session_service.list_user_sessions(user_id, include_inactive=True)

    assert rotated is not None
    assert invalidated is None
    assert all(session.status in {"rotated", "revoked"} for session in active_sessions)
    assert any(session.id == "session-2" and session.status == "revoked" for session in active_sessions)


async def test_expired_session_is_not_active(session_service, user_id):
    expired_session = await session_service.create_session(
        user_id=user_id,
        refresh_token="refresh-token-expired",
        session_id="session-expired",
        expires_at=(datetime.now() - timedelta(minutes=1)).timestamp(),
    )

    validated = await session_service.validate_refresh_token(expired_session.id, "refresh-token-expired")
    expired = await session_service.get_session(expired_session.id)

    assert validated is None
    assert expired is not None
    assert expired.status == "revoked"
    assert expired.revoked_reason == "expired"
