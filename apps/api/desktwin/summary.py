"""Dashboard reads over the semantic views (docs/api.md: GET /summary/today)."""

from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Query
from sqlalchemy import text

from desktwin.auth import CurrentUser
from desktwin.db import user_session

router = APIRouter(prefix="/api/v1", tags=["summary"])
LOCAL_TODAY = "(now() AT TIME ZONE 'Europe/Istanbul')::date"  # matches the views' bucketing (migration 0004)


def _rows(result) -> list[dict]:
    # numeric → float, so JSON carries numbers rather than Decimal strings
    return [{k: float(v) if isinstance(v, Decimal) else v for k, v in r._mapping.items()} for r in result]


@router.get("/summary/today")
async def summary_today(user: CurrentUser, days: int = Query(14, ge=1, le=90)) -> dict:
    async with user_session(user) as s:
        me = (await s.execute(text("SELECT display_name, email, locale FROM users"))).mappings().first()
        daily = _rows(
            await s.execute(
                text(f"SELECT * FROM v_daily_summary WHERE day > {LOCAL_TODAY} - CAST(:d AS int) ORDER BY day"),
                {"d": days},
            )
        )
        hourly = _rows(
            await s.execute(
                text(f"""SELECT extract(hour FROM hour AT TIME ZONE 'Europe/Istanbul')::int AS hour,
                               minutes_ok, minutes_drift, posture_drift_avg
                        FROM v_hourly_posture WHERE (hour AT TIME ZONE 'Europe/Istanbul')::date = {LOCAL_TODAY}
                        ORDER BY 1""")
            )
        )
        meetings = _rows(
            await s.execute(
                text(f"""SELECT in_meeting, round(sum(posture_ok_pct * minutes) / nullif(sum(minutes), 0), 1)
                               AS posture_ok_pct, sum(minutes) AS minutes
                        FROM v_meeting_metrics WHERE day > {LOCAL_TODAY} - CAST(:d AS int) GROUP BY 1 ORDER BY 1"""),
                {"d": days},
            )
        )
    today = datetime.now(ZoneInfo("Europe/Istanbul")).date()
    current = next((d for d in daily if d["day"] == today), None)
    return {"user": dict(me) if me else None, "today": current, "daily": daily, "hourly": hourly, "meetings": meetings}
