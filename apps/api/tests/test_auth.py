from uuid import uuid4

from fastapi.testclient import TestClient

from desktwin import auth
from desktwin.main import app

client = TestClient(app)


def test_dev_login_is_404_outside_local(monkeypatch):
    monkeypatch.setattr(auth.settings, "app_env", "production")
    r = client.post("/api/v1/auth/dev-login", json={"email": "a@example.com"})
    assert r.status_code == 404
    assert r.headers["content-type"] == "application/problem+json"


def test_token_roundtrip_and_rejection():
    import asyncio

    uid = uuid4()
    assert asyncio.run(auth.current_user(f"Bearer {auth.issue_token(uid)}")) == uid
    for bad in (None, "Bearer nope", "Basic x"):
        try:
            asyncio.run(auth.current_user(bad))
            raise AssertionError("accepted bad token")
        except auth.Problem as p:
            assert p.status == 401
