from fastapi.testclient import TestClient

from desktwin.main import app


def test_healthz_needs_no_dependencies():
    with TestClient(app) as client:
        r = client.get("/api/v1/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}
