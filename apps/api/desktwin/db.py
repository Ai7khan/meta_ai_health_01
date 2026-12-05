from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from desktwin.config import settings

# API connects as app_rw (non-owner), so row-level security applies. See docs/data-model.md.
engine = create_async_engine(settings.database_url, pool_pre_ping=True, pool_size=10)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


@asynccontextmanager
async def user_session(user_id: UUID) -> AsyncIterator[AsyncSession]:
    """Transaction scoped to one user: every RLS policy filters on app.user_id."""
    async with SessionLocal() as session, session.begin():
        # set_config(..., true) == SET LOCAL, but accepts a bind parameter.
        await session.execute(text("SELECT set_config('app.user_id', :uid, true)"), {"uid": str(user_id)})
        yield session
