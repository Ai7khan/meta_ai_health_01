"""Devices, consents and minute-telemetry ingest (docs/api.md: Consents, Devices, Telemetry ingest)."""

import json
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Header, Request
from pydantic import BaseModel, Field
from sqlalchemy import text

from desktwin.auth import CurrentUser
from desktwin.db import user_session
from desktwin.errors import Problem

router = APIRouter(prefix="/api/v1", tags=["telemetry"])

Purpose = Literal["sensing_health", "sensing_physical", "calendar", "llm_processing", "team_aggregates"]


class DeviceIn(BaseModel):
    label: str | None = Field(None, max_length=80)
    platform: str = Field(max_length=40)


@router.post("/devices", status_code=201)
async def create_device(body: DeviceIn, user: CurrentUser, request: Request) -> dict:
    async with user_session(user) as s:
        row = (
            await s.execute(
                text("""INSERT INTO devices (user_id, label, platform, user_agent)
                        VALUES (:u, :label, :platform, :ua) RETURNING id, label, platform, created_at"""),
                {"u": user, **body.model_dump(), "ua": request.headers.get("user-agent", "")[:300]},
            )
        ).one()
    return dict(row._mapping)


class ConsentIn(BaseModel):
    granted: bool
    text_version: str = Field(max_length=40)


@router.put("/consents/{purpose}")
async def set_consent(purpose: Purpose, body: ConsentIn, user: CurrentUser) -> dict:
    # Append-only: app_rw has no UPDATE/DELETE on consents (migration 0002).
    async with user_session(user) as s:
        await s.execute(
            text("INSERT INTO consents (user_id, purpose, granted, text_version) VALUES (:u, :p, :g, :v)"),
            {"u": user, "p": purpose, "g": body.granted, "v": body.text_version},
        )
    # shortcut: revoking sensing_health doesn't yet enqueue deletion of stored pulse values; add with the worker jobs.
    return {"purpose": purpose, **body.model_dump()}


@router.get("/consents")
async def list_consents(user: CurrentUser) -> list[dict]:
    async with user_session(user) as s:
        rows = await s.execute(
            text("""SELECT DISTINCT ON (purpose) purpose, granted, text_version, created_at AS updated_at
                    FROM consents ORDER BY purpose, created_at DESC""")
        )
        return [dict(r._mapping) for r in rows]


class MinuteMetric(BaseModel):
    ts: datetime
    presence_s: int = Field(ge=0, le=60)
    posture_state: Literal["ok", "drift", "poor", "unknown"]
    posture_drift: float | None = Field(None, ge=0, le=1)
    head_pitch_delta_deg: float | None = None
    face_scale_ratio: float | None = None
    slouch_ratio_delta: float | None = None
    shoulder_tilt_deg: float | None = None
    blink_count: int | None = Field(None, ge=0, le=200)
    blink_rate_pm: float | None = Field(None, ge=0, le=200)
    incomplete_blink_ratio: float | None = Field(None, ge=0, le=1)
    pulse_bpm: float | None = Field(None, ge=40, le=200)
    pulse_sqi: float | None = None
    pulse_valid: bool = False
    in_meeting: bool = False
    calibration_id: UUID | None = None
    client_version: str = Field(max_length=40)


class MinutesIn(BaseModel):
    device_id: UUID
    rows: list[MinuteMetric] = Field(min_length=1, max_length=120)


COLUMNS = list(MinuteMetric.model_fields)
RECORD_TYPES = {
    "ts": "timestamptz", "presence_s": "smallint", "posture_state": "posture_state", "posture_drift": "real",
    "head_pitch_delta_deg": "real", "face_scale_ratio": "real", "slouch_ratio_delta": "real",
    "shoulder_tilt_deg": "real", "blink_count": "smallint", "blink_rate_pm": "real",
    "incomplete_blink_ratio": "real", "pulse_bpm": "real", "pulse_sqi": "real", "pulse_valid": "boolean",
    "in_meeting": "boolean", "calibration_id": "uuid", "client_version": "text",
}  # fmt: skip
# The client can't see the calendar: a minute is "in a meeting" if a synced meeting block covers it.
MEETING_EXPR = """(r.in_meeting OR EXISTS (SELECT 1 FROM calendar_busy_blocks b
                    WHERE b.user_id = :u AND b.is_meeting AND r.ts >= b.starts_at AND r.ts < b.ends_at))"""
INSERT = text(f"""
    INSERT INTO minute_metrics (user_id, device_id, {", ".join(COLUMNS)})
    SELECT :u, :d, {", ".join(MEETING_EXPR if c == "in_meeting" else f"r.{c}" for c in COLUMNS)}
    FROM jsonb_to_recordset(CAST(:rows AS jsonb)) AS r({", ".join(f"{c} {RECORD_TYPES[c]}" for c in COLUMNS)})
    ON CONFLICT (user_id, ts, device_id) DO NOTHING
    RETURNING 1""")


@router.post("/telemetry/minutes", status_code=202)
async def ingest_minutes(
    body: MinutesIn,
    user: CurrentUser,
    request: Request,
    idempotency_key: Annotated[UUID | None, Header()] = None,
) -> dict:
    if idempotency_key is None:
        raise Problem(400, "validation_error", "Idempotency-Key header is required")
    redis = request.app.state.redis
    idem_key = f"dt:idem:{user}:{idempotency_key}"
    if cached := await redis.get(idem_key):
        return json.loads(cached)

    now = datetime.now(UTC)
    valid, rejected = [], []
    for i, row in enumerate(body.rows):
        ts = row.ts if row.ts.tzinfo else row.ts.replace(tzinfo=UTC)
        if ts < now - timedelta(days=7) or ts > now + timedelta(minutes=2):
            rejected.append({"index": i, "reason": "ts_out_of_window"})
        else:
            valid.append(row)

    async with user_session(user) as s:
        # RLS makes these lookups user-scoped: a foreign device or calibration id simply isn't found.
        if not (await s.execute(text("SELECT 1 FROM devices WHERE id = :d"), {"d": body.device_id})).first():
            raise Problem(404, "not_found", "Unknown device")
        cal_ids = {r.calibration_id for r in valid if r.calibration_id}
        if cal_ids:
            found = (
                await s.execute(text("SELECT count(*) FROM calibrations WHERE id = ANY(:ids)"), {"ids": list(cal_ids)})
            ).scalar_one()
            if found != len(cal_ids):
                raise Problem(404, "not_found", "Unknown calibration")
        if any(r.pulse_bpm is not None or r.pulse_sqi is not None or r.pulse_valid for r in valid):
            granted = (
                await s.execute(
                    text("""SELECT granted FROM consents WHERE purpose = 'sensing_health'
                            ORDER BY created_at DESC LIMIT 1""")
                )
            ).scalar()
            if not granted:
                raise Problem(403, "consent_required", "Pulse fields need sensing_health consent")
        accepted = 0
        if valid:
            rows_json = json.dumps([r.model_dump(mode="json") for r in valid])
            accepted = len((await s.execute(INSERT, {"u": user, "d": body.device_id, "rows": rows_json})).all())
        await s.execute(text("UPDATE devices SET last_seen_at = now() WHERE id = :d"), {"d": body.device_id})

    result = {"accepted": accepted, "duplicates": len(valid) - accepted, "rejected": rejected}
    await redis.set(idem_key, json.dumps(result), ex=86400)
    # shortcut: episodes.detect enqueue (debounced 5 min) is added with the episode job.
    return result


class CalibrationIn(BaseModel):
    device_id: UUID
    head_pitch_deg: float = Field(ge=-90, le=90)
    face_scale: float = Field(gt=0, le=1)
    nose_shoulder_ratio: float | None = Field(None, ge=-5, le=5)
    shoulder_tilt_deg: float | None = Field(None, ge=-90, le=90)
    pose_visible: bool


CAL_COLS = "id, device_id, head_pitch_deg, face_scale, nose_shoulder_ratio, shoulder_tilt_deg, pose_visible, created_at"


@router.post("/calibrations", status_code=201)
async def create_calibration(body: CalibrationIn, user: CurrentUser) -> dict:
    async with user_session(user) as s:
        if not (await s.execute(text("SELECT 1 FROM devices WHERE id = :d"), {"d": body.device_id})).first():
            raise Problem(404, "not_found", "Unknown device")
        row = (
            await s.execute(
                text(f"""INSERT INTO calibrations (user_id, device_id, head_pitch_deg, face_scale,
                           nose_shoulder_ratio, shoulder_tilt_deg, pose_visible)
                         VALUES (:u, :device_id, :head_pitch_deg, :face_scale, :nose_shoulder_ratio,
                           :shoulder_tilt_deg, :pose_visible) RETURNING {CAL_COLS}"""),
                {"u": user, **body.model_dump()},
            )
        ).one()
    return dict(row._mapping)


@router.get("/calibrations/latest")
async def latest_calibration(device_id: UUID, user: CurrentUser) -> dict:
    async with user_session(user) as s:
        row = (
            await s.execute(
                text(f"SELECT {CAL_COLS} FROM calibrations WHERE device_id = :d ORDER BY created_at DESC LIMIT 1"),
                {"d": device_id},
            )
        ).first()
    if not row:
        raise Problem(404, "not_found", "No calibration for this device")
    return dict(row._mapping)
