"""Seed 2 synthetic personas × 14 days + the guideline corpus: `python -m desktwin.scripts.seed [--allow-unreviewed]`.

Idempotent (deletes the personas, then reinserts) and relative to the run date: re-run on demo morning so "today",
"yesterday" and "last week" have data. Runs as worker_rw: seeding writes rows for users other than app.user_id.
Log in as a persona with POST /auth/dev-login {"email": "elif@demo.desktwin.test"}.
Nudge and bandit history are NOT seeded here: they come from replaying the real bandit code (docs/ai.md evals).
"""

import argparse
import asyncio
import hashlib
import math
import random
import uuid
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import asyncpg
import yaml

from desktwin.config import settings

TZ = ZoneInfo("Europe/Istanbul")
DAYS = 14
CORPUS = Path(__file__).resolve().parents[2] / "corpus" / "guidelines.yaml"


@dataclass(frozen=True)
class Persona:
    email: str
    name: str
    start: time
    hours: float
    meetings_per_day: int
    pulse_base: float
    afternoon_drift: float  # extra drift probability after 14:00
    meeting_drift: float  # extra drift probability in meetings
    afternoon_blink_drop: float  # blinks/min lost after 14:00


PERSONAS = [
    # PRD §3: Elif, developer, neck pain by afternoon, few meetings.
    Persona("elif@demo.desktwin.test", "Elif", time(9, 30), 9.5, 1, 68, 0.35, 0.05, 2.0),
    # PRD §3: Murat, analyst, back-to-back meetings, eyes burn by 16:00.
    Persona("murat@demo.desktwin.test", "Murat", time(9, 0), 9.0, 5, 75, 0.10, 0.30, 6.0),
]


def _meetings(p: Persona, day: date, rng: random.Random) -> list[tuple[datetime, datetime]]:
    slots = [time(10, 0)] + [time(h, m) for h in range(11, 18) for m in (0, 30) if not 12 <= h < 14]
    picked = sorted(rng.sample(slots[1:], p.meetings_per_day - 1)) if p.meetings_per_day > 1 else []
    out = []
    for i, t in enumerate([slots[0], *picked]):
        start = datetime.combine(day, t, TZ)
        out.append((start, start + timedelta(minutes=15 if i == 0 else rng.choice([30, 45, 60]))))
    return out


def _day_rows(p: Persona, day: date, device_id, user_id, now: datetime, rng: random.Random):
    meetings = _meetings(p, day, rng)
    t = datetime.combine(day, p.start, TZ)
    end = min(t + timedelta(hours=p.hours), now)
    lunch = (datetime.combine(day, time(12, 30), TZ), datetime.combine(day, time(13, 15), TZ))
    next_break = t + timedelta(minutes=rng.randint(60, 110))
    rows = []
    while t < end:
        if lunch[0] <= t < lunch[1]:
            t = lunch[1]
            continue
        if t >= next_break:  # away from the desk: a break of 5-15 min (no rows = no presence)
            t += timedelta(minutes=rng.randint(5, 15))
            next_break = t + timedelta(minutes=rng.randint(50, 120))
            continue
        in_meeting = any(s <= t < e for s, e in meetings)
        afternoon = t.hour >= 14
        p_drift = 0.15 + (p.afternoon_drift if afternoon else 0) + (p.meeting_drift if in_meeting else 0)
        r = rng.random()
        state = (
            "unknown" if r < 0.03 else "poor" if r < 0.03 + p_drift * 0.3 else "drift" if r < 0.03 + p_drift else "ok"
        )
        drift = {"ok": rng.uniform(0, 0.25), "drift": rng.uniform(0.3, 0.6), "poor": rng.uniform(0.6, 1.0)}.get(state)
        blink = max(4.0, rng.gauss(16 - (p.afternoon_blink_drop if afternoon else 0) - (2 if not in_meeting else 0), 3))
        pulse_ok = state != "unknown" and rng.random() < 0.4
        rows.append((
            user_id, device_id, t.astimezone(TZ), 60 if rng.random() > 0.05 else rng.randint(30, 59), state,
            None if drift is None else round(drift, 3),
            None if drift is None else round(drift * 18, 1), None if drift is None else round(1 + drift * 0.15, 3),
            None if drift is None else round(drift * 0.2, 3), round(rng.gauss(0, 2), 1),
            round(blink), round(blink, 1), round(min(1, max(0, rng.gauss(0.2 + (0.1 if afternoon else 0), 0.05))), 3),
            round(rng.gauss(p.pulse_base + 3 * math.sin(t.hour / 3), 3), 1) if pulse_ok else None,
            round(rng.uniform(3, 9), 2) if pulse_ok else None, pulse_ok, in_meeting, "seed-1",
        ))  # fmt: skip
        t += timedelta(minutes=1)
    return rows, meetings


MM_COLUMNS = [
    "user_id", "device_id", "ts", "presence_s", "posture_state", "posture_drift", "head_pitch_delta_deg",
    "face_scale_ratio", "slouch_ratio_delta", "shoulder_tilt_deg", "blink_count", "blink_rate_pm",
    "incomplete_blink_ratio", "pulse_bpm", "pulse_sqi", "pulse_valid", "in_meeting", "client_version",
]  # fmt: skip


async def seed_corpus(conn: asyncpg.Connection, allow_unreviewed: bool) -> int:
    n = 0
    for g in yaml.safe_load(CORPUS.read_text(encoding="utf-8")):
        reviewed = g.get("reviewed_at")
        if not reviewed and not allow_unreviewed:
            continue
        await conn.execute(
            """INSERT INTO guidelines (id, title, body, lang, source_org, source_url, approved_instruction, reviewed_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, lang = EXCLUDED.lang,
                 source_org = EXCLUDED.source_org, source_url = EXCLUDED.source_url,
                 approved_instruction = EXCLUDED.approved_instruction, reviewed_at = EXCLUDED.reviewed_at""",
            g["id"], g["title"], g["body"], g["lang"], g["source_org"], g["source_url"],
            g["approved_instruction"], reviewed or date(1970, 1, 1),  # epoch date marks "unreviewed, local only"
        )  # fmt: skip
        n += 1
    return n


async def seed_persona(conn: asyncpg.Connection, p: Persona, now: datetime) -> int:
    await conn.execute("DELETE FROM users WHERE auth_provider = 'dev' AND auth_subject = $1", p.email)
    # Stable id across reseeds, so a browser still holding a persona's token keeps working.
    uid = await conn.fetchval(
        """INSERT INTO users (id, email, display_name, auth_provider, auth_subject)
           VALUES ($4, $1, $2, 'dev', $3) RETURNING id""",
        p.email,
        p.name,
        p.email,
        uuid.uuid5(uuid.NAMESPACE_URL, f"desktwin-persona:{p.email}"),
    )
    dev = await conn.fetchval(
        "INSERT INTO devices (user_id, label, platform) VALUES ($1, 'Laptop webcam', 'web') RETURNING id", uid
    )
    for purpose in ("sensing_physical", "sensing_health", "calendar", "llm_processing"):
        await conn.execute(
            "INSERT INTO consents (user_id, purpose, granted, text_version) VALUES ($1, $2, true, 'seed-1')",
            uid,
            purpose,
        )
    rng = random.Random(int(hashlib.sha256(p.email.encode()).hexdigest(), 16) % 2**32)
    total = 0
    today = now.astimezone(TZ).date()
    for offset in range(DAYS - 1, -1, -1):
        day = today - timedelta(days=offset)
        if day.weekday() >= 5 and offset > 1:  # weekends off, but today/yesterday always have data (demo is Sunday)
            continue
        rows, meetings = _day_rows(p, day, dev, uid, now, rng)
        await conn.copy_records_to_table("minute_metrics", records=rows, columns=MM_COLUMNS)
        await conn.executemany(
            """INSERT INTO calendar_busy_blocks (user_id, starts_at, ends_at, is_meeting, source_hash)
               VALUES ($1, $2, $3, true, $4)""",
            [(uid, s, e, hashlib.sha256(f"{p.email}{s.isoformat()}".encode()).hexdigest()[:16]) for s, e in meetings],
        )
        total += len(rows)
    return total


async def main(allow_unreviewed: bool) -> None:
    conn = await asyncpg.connect(settings.worker_database_url.replace("postgresql+asyncpg://", "postgresql://"))
    try:
        now = datetime.now(TZ)
        async with conn.transaction():
            n_g = await seed_corpus(conn, allow_unreviewed)
            for p in PERSONAS:
                print(f"{p.name}: {await seed_persona(conn, p, now)} minute rows")
        print(f"guidelines: {n_g}" + ("" if n_g else " (none reviewed; pass --allow-unreviewed for local dev)"))
    finally:
        await conn.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--allow-unreviewed", action="store_true", help="local dev: also load unreviewed draft passages")
    args = ap.parse_args()
    if args.allow_unreviewed and settings.app_env != "local":
        raise SystemExit("--allow-unreviewed is local-only")
    asyncio.run(main(args.allow_unreviewed))
