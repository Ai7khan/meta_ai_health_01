"""Semantic-layer views (docs/data-model.md §3): the only relations the agent can read.

Views keep the default security_invoker=false: they run as the owner, and FORCE RLS on the base tables still
filters by app.user_id. So any reader (worker included) must set app.user_id first; cross-user jobs read base tables.
shortcut: buckets use Europe/Istanbul local time for the demo, join users.timezone when users span time zones.

Revision ID: 0004
Revises: 0003
"""

from alembic import op

revision = "0004"
down_revision = "0003"

TZ = "'Europe/Istanbul'"
VIEWS = ["v_daily_summary", "v_meeting_metrics", "v_hourly_posture", "v_metrics_hourly", "v_sessions"]

UP = [
    # Hourly rollup (TimescaleDB refuses continuous aggregates on RLS hypertables).
    f"""CREATE VIEW v_metrics_hourly AS
        SELECT user_id,
               time_bucket('1 hour', ts, {TZ}) AS hour,
               count(*) FILTER (WHERE presence_s >= 30)                          AS present_minutes,
               count(*) FILTER (WHERE posture_state = 'ok')                      AS minutes_ok,
               count(*) FILTER (WHERE posture_state IN ('drift', 'poor'))        AS minutes_drift,
               avg(posture_drift)                                                AS posture_drift_avg,
               avg(blink_rate_pm)                                                AS blink_rate_avg,
               avg(pulse_bpm) FILTER (WHERE pulse_valid)                         AS pulse_bpm_avg,
               count(*) FILTER (WHERE in_meeting)                                AS meeting_minutes
        FROM minute_metrics GROUP BY 1, 2""",
    """CREATE VIEW v_hourly_posture AS
        SELECT user_id, hour, posture_drift_avg, minutes_ok, minutes_drift FROM v_metrics_hourly""",
    # Session = run of present minutes; a gap of 5+ minutes ends it.
    f"""CREATE VIEW v_sessions AS
        WITH present AS (
          SELECT user_id, ts,
                 CASE WHEN ts - lag(ts) OVER (PARTITION BY user_id ORDER BY ts) < interval '5 minutes'
                      THEN 0 ELSE 1 END AS is_start
          FROM minute_metrics WHERE presence_s >= 30),
        numbered AS (
          SELECT user_id, ts, sum(is_start) OVER (PARTITION BY user_id ORDER BY ts) AS session_no FROM present)
        SELECT user_id, session_no,
               min(ts) AS started_at, max(ts) + interval '1 minute' AS ended_at,
               (min(ts) AT TIME ZONE {TZ})::date AS day,
               count(*) AS minutes
        FROM numbered GROUP BY user_id, session_no""",
    f"""CREATE VIEW v_daily_summary AS
        WITH m AS (
          SELECT user_id, (ts AT TIME ZONE {TZ})::date AS day,
                 count(*) FILTER (WHERE presence_s >= 30)                    AS screen_minutes,
                 count(*) FILTER (WHERE posture_state = 'ok')                AS ok_min,
                 count(*) FILTER (WHERE posture_state <> 'unknown')          AS known_min,
                 count(*) FILTER (WHERE posture_state IN ('drift', 'poor'))  AS drift_minutes,
                 avg(blink_rate_pm)                                          AS blink_rate_avg,
                 avg(pulse_bpm) FILTER (WHERE pulse_valid)                   AS pulse_bpm_avg
          FROM minute_metrics GROUP BY 1, 2),
        s AS (
          SELECT user_id, day, greatest(count(*) - 1, 0) AS breaks_taken, max(minutes) AS longest_session_min
          FROM v_sessions GROUP BY 1, 2)
        SELECT m.user_id, m.day, m.screen_minutes,
               round(100.0 * m.ok_min / nullif(m.known_min, 0), 1) AS posture_ok_pct,
               m.drift_minutes, m.blink_rate_avg, m.pulse_bpm_avg,
               coalesce(s.breaks_taken, 0) AS breaks_taken, s.longest_session_min
        FROM m LEFT JOIN s USING (user_id, day)""",
    f"""CREATE VIEW v_meeting_metrics AS
        SELECT user_id, (ts AT TIME ZONE {TZ})::date AS day, in_meeting,
               round(100.0 * count(*) FILTER (WHERE posture_state = 'ok')
                     / nullif(count(*) FILTER (WHERE posture_state <> 'unknown'), 0), 1) AS posture_ok_pct,
               avg(blink_rate_pm) AS blink_rate_avg,
               count(*) AS minutes
        FROM minute_metrics GROUP BY 1, 2, 3""",
    *[f"REVOKE ALL ON {v} FROM app_rw, worker_rw" for v in VIEWS],  # drop write rights from default privileges
    *[f"GRANT SELECT ON {v} TO app_rw, worker_rw, agent_ro" for v in VIEWS],
]


def upgrade() -> None:
    for stmt in UP:
        op.execute(stmt)


def downgrade() -> None:
    for v in ["v_meeting_metrics", "v_daily_summary", "v_sessions", "v_hourly_posture", "v_metrics_hourly"]:
        op.execute(f"DROP VIEW IF EXISTS {v}")
