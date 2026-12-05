"""Arq worker entry point: `arq desktwin.jobs.WorkerSettings`. Job catalogue: docs/architecture.md §4.3."""

from arq.connections import RedisSettings

from desktwin.config import settings


async def ping(ctx: dict) -> str:
    return "pong"


class WorkerSettings:
    functions = [ping]
    redis_settings = RedisSettings.from_dsn(settings.arq_redis_url)
