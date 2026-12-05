"""Auth: JWT access tokens + local-only dev login. OIDC (Google/Microsoft) comes later (docs/api.md Auth)."""

from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel, Field
from sqlalchemy import text

from desktwin.config import settings
from desktwin.db import SessionLocal
from desktwin.errors import Problem

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

ACCESS_TTL = timedelta(minutes=15)
# shortcut: dev-login tokens live 12 h so the demo never hits a refresh flow; real OIDC uses ACCESS_TTL + refresh.
DEV_TTL = timedelta(hours=12)


def issue_token(user_id: UUID, ttl: timedelta = ACCESS_TTL) -> str:
    now = datetime.now(UTC)
    return jwt.encode({"sub": str(user_id), "iat": now, "exp": now + ttl}, settings.jwt_private_key, algorithm="EdDSA")


async def current_user(authorization: Annotated[str | None, Header()] = None) -> UUID:
    if not authorization or not authorization.startswith("Bearer "):
        raise Problem(401, "unauthenticated", "Missing bearer token")
    try:
        claims = jwt.decode(authorization[7:], settings.jwt_public_key, algorithms=["EdDSA"])
        return UUID(claims["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise Problem(401, "unauthenticated", "Invalid or expired token") from exc


CurrentUser = Annotated[UUID, Depends(current_user)]


class DevLoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+$")


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user_id: UUID


@router.post("/dev-login", response_model=TokenOut)
async def dev_login(body: DevLoginIn) -> TokenOut:
    if settings.app_env != "local":
        raise Problem(404, "not_found", "Not found")
    async with SessionLocal() as session, session.begin():
        # SECURITY DEFINER function: finds/creates the user before any app.user_id exists (migration 0003).
        user_id = (
            await session.execute(text("SELECT auth_upsert_user('dev', :email, :email)"), {"email": body.email.lower()})
        ).scalar_one()
    return TokenOut(
        access_token=issue_token(user_id, DEV_TTL), expires_in=int(DEV_TTL.total_seconds()), user_id=user_id
    )
