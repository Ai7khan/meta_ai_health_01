"""Dev login → device → consent → ingest, against the real Postgres + Redis (skipped when unreachable)."""

import asyncio
import uuid
from datetime import UTC, datetime, timedelta

import asyncpg
import pytest
from fastapi.testclient import TestClient

from desktwin.config import settings
from desktwin.main import app
from tests.test_rls import _dsn, _reachable

pytestmark = pytest.mark.skipif(not asyncio.run(_reachable()), reason="Postgres with migrations not reachable")


def _login(c: TestClient) -> tuple[dict, str]:
    r = c.post("/api/v1/auth/dev-login", json={"email": f"ingest-{uuid.uuid4().hex[:8]}@example.test"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, r.json()["user_id"]


def _row(minutes_ago: float, **kw) -> dict:
    ts = (datetime.now(UTC) - timedelta(minutes=minutes_ago)).replace(second=0, microsecond=0)
    return {"ts": ts.isoformat(), "presence_s": 60, "posture_state": "ok", "client_version": "test", **kw}


def test_ingest_flow():
    users = []
    with TestClient(app) as c:
        try:
            h, uid = _login(c)
            h2, uid2 = _login(c)
            users += [uid, uid2]
            dev = c.post("/api/v1/devices", json={"platform": "web"}, headers=h).json()["id"]
            other_dev = c.post("/api/v1/devices", json={"platform": "web"}, headers=h2).json()["id"]
            post = lambda body, key=None, hdr=h: c.post(  # noqa: E731
                "/api/v1/telemetry/minutes", json=body, headers={**hdr, "Idempotency-Key": key or str(uuid.uuid4())}
            )

            assert (
                c.post("/api/v1/telemetry/minutes", json={"device_id": dev, "rows": [_row(1)]}, headers=h).status_code
                == 400
            )
            assert post({"device_id": dev, "rows": [_row(1, pulse_bpm=70)]}).status_code == 403
            assert post({"device_id": other_dev, "rows": [_row(1)]}).status_code == 404

            c.put("/api/v1/consents/sensing_health", json={"granted": True, "text_version": "v1"}, headers=h)
            body = {"device_id": dev, "rows": [_row(2, pulse_bpm=70, pulse_valid=True), _row(1), _row(60 * 24 * 8)]}
            key = str(uuid.uuid4())
            r = post(body, key)
            assert r.status_code == 202 and r.json() == {
                "accepted": 2, "duplicates": 0, "rejected": [{"index": 2, "reason": "ts_out_of_window"}]
            }  # fmt: skip
            assert post(body, key).json() == r.json()  # idempotent replay
            assert post(body).json()["duplicates"] == 2  # same rows, new key

            summary = c.get("/api/v1/consents", headers=h).json()
            assert summary[0]["purpose"] == "sensing_health" and summary[0]["granted"] is True
        finally:

            async def cleanup():
                w = await asyncpg.connect(_dsn(settings.worker_database_url))
                await w.execute("DELETE FROM users WHERE id = ANY($1::uuid[])", users)
                await w.close()

            asyncio.run(cleanup())


def test_summary_today_for_seeded_persona():
    with TestClient(app) as c:
        h, _ = _login(c)
        r = c.get("/api/v1/summary/today", headers=h)
        assert r.status_code == 200
        assert set(r.json()) == {"user", "today", "daily", "hourly", "meetings"}
        assert c.get("/api/v1/summary/today").status_code == 401
