import typing as t
from contextlib import asynccontextmanager

from fastapi import FastAPI

from hues import redis as redis_client
from hues.routes import router


@asynccontextmanager
async def lifespan(app: FastAPI) -> t.AsyncGenerator[None, None]:
    yield
    await redis_client.close_pool()


app = FastAPI(title="Hues", description="A multiplayer color-guessing party game", lifespan=lifespan)
app.include_router(router)


@app.get("/health")
async def health() -> dict[str, str]:
    async with redis_client.get_client() as r:
        await r.ping()  # type: ignore[misc]
    return {"status": "ok"}
