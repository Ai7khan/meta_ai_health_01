import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy.ext.asyncio import create_async_engine

from desktwin.config import settings

if context.config.config_file_name:
    fileConfig(context.config.config_file_name)


def _run(connection) -> None:
    context.configure(connection=connection, target_metadata=None)
    with context.begin_transaction():
        context.run_migrations()


async def _main() -> None:
    # Owner role: tables are owned by desktwin_owner, so the app roles stay subject to RLS.
    engine = create_async_engine(settings.migrations_database_url)
    async with engine.connect() as conn:
        await conn.run_sync(_run)
    await engine.dispose()


asyncio.run(_main())
