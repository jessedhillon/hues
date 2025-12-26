import os
import typing as t
from contextlib import asynccontextmanager

import redis.asyncio as redis

_pool: redis.ConnectionPool | None = None


def get_redis_url() -> str:
    socket_path = os.environ.get("REDIS_SOCKET_PATH")
    if socket_path:
        return f"unix://{socket_path}"
    return os.environ.get("REDIS_URL", "redis://localhost:6379")


async def get_pool() -> redis.ConnectionPool:
    global _pool
    if _pool is None:
        _pool = redis.ConnectionPool.from_url(get_redis_url())
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.disconnect()
        _pool = None


@asynccontextmanager
async def get_client() -> t.AsyncGenerator[redis.Redis, None]:
    pool = await get_pool()
    client = redis.Redis(connection_pool=pool)
    try:
        yield client
    finally:
        await client.aclose()
