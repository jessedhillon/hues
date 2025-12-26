import typing as t
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

import fakeredis.aioredis
import pytest
from httpx import ASGITransport, AsyncClient

from hues import redis as redis_client
from hues.app import app


@pytest.fixture
async def fake_redis() -> AsyncGenerator[fakeredis.aioredis.FakeRedis, None]:
    """Create a fake Redis instance for testing."""
    fake = fakeredis.aioredis.FakeRedis()
    yield fake
    await fake.aclose()


@pytest.fixture
async def mock_redis(fake_redis: fakeredis.aioredis.FakeRedis, monkeypatch: pytest.MonkeyPatch) -> None:
    """Patch the redis client to use fake redis."""

    @asynccontextmanager
    async def mock_get_client() -> t.AsyncGenerator[fakeredis.aioredis.FakeRedis, None]:
        yield fake_redis

    monkeypatch.setattr(redis_client, "get_client", mock_get_client)


@pytest.fixture
async def client(mock_redis: None) -> AsyncGenerator[AsyncClient, None]:
    """Create an async HTTP client for testing the FastAPI app."""
    transport = ASGITransport(app=app)  # type: ignore[arg-type]
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
