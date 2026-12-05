"""Row-level security isolation against the real database (docs/testing.md §2, test 3).

Needs Postgres from `docker compose up -d postgres` with migrations applied. Skipped when the
database is unreachable, so CI (no Postgres service yet) does NOT cover these tests.
"""

import asyncio
import uuid

import asyncpg
import pytest

from desktwin.config import settings


def _dsn(url: str) -> str:
    return url.replace("postgresql+asyncpg://", "postgresql://")


async def _reachable() -> bool:
    try:
        conn = await asyncpg.connect(_dsn(settings.worker_database_url), timeout=5)
    except (OSError, asyncpg.PostgresError, TimeoutError):
        return False
    try:
        return await conn.fetchval("SELECT to_regclass('public.minute_metrics') IS NOT NULL")
    finally:
        await conn.close()


pytestmark = pytest.mark.skipif(not asyncio.run(_reachable()), reason="Postgres with migrations not reachable")


async def _seed_two_users(worker: asyncpg.Connection) -> tuple[uuid.UUID, uuid.UUID]:
    ids = []
    for _ in range(2):
        tag = uuid.uuid4().hex[:8]
        uid = await worker.fetchval(
            "INSERT INTO users (email, auth_provider, auth_subject) VALUES ($1, 'test', $2) RETURNING id",
            f"rls-{tag}@example.test",
            tag,
        )
        dev = await worker.fetchval("INSERT INTO devices (user_id, platform) VALUES ($1, 'web') RETURNING id", uid)
        await worker.execute(
            """INSERT INTO minute_metrics (user_id, device_id, ts, presence_s, posture_state, client_version)
               VALUES ($1, $2, date_trunc('minute', now()), 60, 'ok', 'test')""",
            uid,
            dev,
        )
        ids.append(uid)
    return ids[0], ids[1]


async def _run_isolation() -> None:
    worker = await asyncpg.connect(_dsn(settings.worker_database_url))
    app = await asyncpg.connect(_dsn(settings.database_url))
    agent = await asyncpg.connect(_dsn(settings.database_url_agent_ro))
    a, b = await _seed_two_users(worker)
    try:
        # As app_rw with A's id: only A's rows, from a hypertable and from users.
        async with app.transaction():
            await app.execute("SELECT set_config('app.user_id', $1, true)", str(a))
            owners = {r["user_id"] for r in await app.fetch("SELECT user_id FROM minute_metrics")}
            assert owners == {a}
            assert {r["id"] for r in await app.fetch("SELECT id FROM users")} == {a}

        # Same connection, next transaction, nothing set: setting now reads '' → zero rows, no error.
        async with app.transaction():
            assert await app.fetchval("SELECT count(*) FROM minute_metrics") == 0
            assert await app.fetchval("SELECT count(*) FROM users") == 0

        # app_rw cannot write rows for another user (policy USING doubles as WITH CHECK).
        async with app.transaction():
            await app.execute("SELECT set_config('app.user_id', $1, true)", str(a))
            with pytest.raises(asyncpg.InsufficientPrivilegeError):
                await app.execute("INSERT INTO checkins (user_id, energy) VALUES ($1, 3)", b)

        # agent_ro has no access to base tables at all.
        for table in ("minute_metrics", "users", "nudges", "agent_messages"):
            with pytest.raises(asyncpg.InsufficientPrivilegeError):
                await agent.fetch(f"SELECT 1 FROM {table} LIMIT 1")

        # Semantic views: owner-run, still filtered by app.user_id, for every reader role incl. BYPASSRLS worker.
        for conn in (agent, app, worker):
            async with conn.transaction():
                assert await conn.fetchval("SELECT count(*) FROM v_daily_summary WHERE user_id = $1", a) == 0
                await conn.execute("SELECT set_config('app.user_id', $1, true)", str(a))
                owners = {r["user_id"] for r in await conn.fetch("SELECT user_id FROM v_daily_summary")}
                assert owners == {a}
                assert await conn.fetchval("SELECT count(*) FROM v_metrics_hourly") >= 1
        writable = await worker.fetch(
            """SELECT table_name, grantee FROM information_schema.role_table_grants
               WHERE table_name LIKE 'v\\_%' AND privilege_type <> 'SELECT'
                 AND grantee IN ('app_rw', 'worker_rw', 'agent_ro')"""
        )
        assert writable == []

        # Login path works before any app.user_id exists.
        uid = await app.fetchval("SELECT auth_upsert_user('test', $1, $2)", f"login-{a}", f"login-{a}@example.test")
        assert isinstance(uid, uuid.UUID)
        await worker.execute("DELETE FROM users WHERE id = $1", uid)
    finally:
        await worker.execute("DELETE FROM users WHERE id = ANY($1::uuid[])", [a, b])
        for c in (worker, app, agent):
            await c.close()


async def _tables_missing_rls() -> list[str]:
    conn = await asyncpg.connect(_dsn(settings.worker_database_url))
    try:
        rows = await conn.fetch(
            """SELECT c.relname
               FROM pg_class c
               JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
               JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped
               WHERE c.relkind IN ('r', 'p')
                 AND NOT (c.relrowsecurity AND c.relforcerowsecurity)"""
        )
        return [r["relname"] for r in rows]
    finally:
        await conn.close()


def test_user_isolation():
    asyncio.run(_run_isolation())


def test_every_user_table_forces_rls():
    # Guard: a table added later with a user_id column must not silently skip RLS.
    assert asyncio.run(_tables_missing_rls()) == []
