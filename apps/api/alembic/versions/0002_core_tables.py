"""Core tables, types, indexes, hypertable. Source of truth: docs/data-model.md §2.

Revision ID: 0002
Revises: 0001
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

# asyncpg runs one statement per execute, so DDL is a list.
UP = [
    # --- types
    "CREATE TYPE org_role AS ENUM ('member', 'admin', 'ohs_provider')",
    """CREATE TYPE consent_purpose AS ENUM
       ('sensing_health', 'sensing_physical', 'calendar', 'llm_processing', 'team_aggregates')""",
    "CREATE TYPE posture_state AS ENUM ('ok', 'drift', 'poor', 'unknown')",
    "CREATE TYPE episode_type AS ENUM ('posture_drift', 'low_blink', 'long_session', 'recovery', 'break')",
    "CREATE TYPE calendar_provider AS ENUM ('google', 'microsoft')",
    """CREATE TYPE nudge_arm AS ENUM
       ('posture_reset', 'eye_20_20_20', 'microbreak_walk', 'paced_breathing', 'none')""",
    """CREATE TYPE nudge_status AS ENUM
       ('suppressed', 'delivered', 'accepted', 'dismissed', 'snoozed', 'expired')""",
    "CREATE TYPE trigger_type AS ENUM ('posture_drift', 'low_blink', 'long_session')",
    """CREATE TYPE action_status AS ENUM
       ('proposed', 'confirmed', 'executed', 'rejected', 'failed', 'expired')""",
    # --- identity, orgs, consent
    """CREATE TABLE users (
         id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         email         citext UNIQUE NOT NULL,
         display_name  text,
         locale        text NOT NULL DEFAULT 'tr-TR',
         timezone      text NOT NULL DEFAULT 'Europe/Istanbul',
         auth_provider text NOT NULL,
         auth_subject  text NOT NULL,
         created_at    timestamptz NOT NULL DEFAULT now(),
         deleted_at    timestamptz,
         UNIQUE (auth_provider, auth_subject))""",
    """CREATE TABLE orgs (
         id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         name            text NOT NULL,
         k_anonymity_min int  NOT NULL DEFAULT 5 CHECK (k_anonymity_min >= 5),
         created_at      timestamptz NOT NULL DEFAULT now())""",
    """CREATE TABLE org_memberships (
         org_id    uuid REFERENCES orgs(id) ON DELETE CASCADE,
         user_id   uuid REFERENCES users(id) ON DELETE CASCADE,
         role      org_role NOT NULL DEFAULT 'member',
         joined_at timestamptz NOT NULL DEFAULT now(),
         PRIMARY KEY (org_id, user_id))""",
    """CREATE TABLE consents (
         id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         purpose      consent_purpose NOT NULL,
         granted      boolean NOT NULL,
         text_version text NOT NULL,
         created_at   timestamptz NOT NULL DEFAULT now())""",
    "CREATE INDEX consents_latest ON consents (user_id, purpose, created_at DESC)",
    """CREATE TABLE devices (
         id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         label        text,
         platform     text NOT NULL,
         user_agent   text,
         last_seen_at timestamptz,
         created_at   timestamptz NOT NULL DEFAULT now())""",
    # --- calibration and minute metrics
    """CREATE TABLE calibrations (
         id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         device_id           uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
         head_pitch_deg      real NOT NULL,
         face_scale          real NOT NULL,
         nose_shoulder_ratio real,
         shoulder_tilt_deg   real,
         pose_visible        boolean NOT NULL,
         created_at          timestamptz NOT NULL DEFAULT now())""",
    """CREATE TABLE minute_metrics (
         user_id                uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         device_id              uuid NOT NULL,
         ts                     timestamptz NOT NULL,
         presence_s             smallint NOT NULL CHECK (presence_s BETWEEN 0 AND 60),
         posture_state          posture_state NOT NULL,
         posture_drift          real CHECK (posture_drift BETWEEN 0 AND 1),
         head_pitch_delta_deg   real,
         face_scale_ratio       real,
         slouch_ratio_delta     real,
         shoulder_tilt_deg      real,
         blink_count            smallint,
         blink_rate_pm          real,
         incomplete_blink_ratio real,
         pulse_bpm              real CHECK (pulse_bpm IS NULL OR pulse_bpm BETWEEN 40 AND 200),
         pulse_sqi              real,
         pulse_valid            boolean NOT NULL DEFAULT false,
         in_meeting             boolean NOT NULL DEFAULT false,
         calibration_id         uuid REFERENCES calibrations(id),
         client_version         text NOT NULL,
         PRIMARY KEY (user_id, ts, device_id))""",
    "SELECT create_hypertable('minute_metrics', 'ts', chunk_time_interval => interval '7 days')",
    "SELECT add_retention_policy('minute_metrics', interval '90 days')",
    # --- episodes
    """CREATE TABLE episodes (
         id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         type              episode_type NOT NULL,
         started_at        timestamptz NOT NULL,
         ended_at          timestamptz NOT NULL,
         features          jsonb NOT NULL,
         caption           text NOT NULL,
         caption_embedding vector(768),
         state_vec         vector(16),
         created_at        timestamptz NOT NULL DEFAULT now())""",
    "CREATE INDEX episodes_user_time ON episodes (user_id, started_at DESC)",
    "CREATE INDEX episodes_caption_hnsw ON episodes USING hnsw (caption_embedding vector_cosine_ops)",
    "CREATE INDEX episodes_state_hnsw ON episodes USING hnsw (state_vec vector_cosine_ops)",
    # --- calendar (busy intervals only; never titles/attendees)
    """CREATE TABLE calendar_connections (
         id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         provider          calendar_provider NOT NULL,
         scopes            text[] NOT NULL,
         enc_refresh_token bytea NOT NULL,
         enc_access_token  bytea,
         access_expires_at timestamptz,
         key_id            text NOT NULL,
         last_synced_at    timestamptz,
         created_at        timestamptz NOT NULL DEFAULT now(),
         UNIQUE (user_id, provider))""",
    """CREATE TABLE calendar_busy_blocks (
         user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         starts_at      timestamptz NOT NULL,
         ends_at        timestamptz NOT NULL,
         is_meeting     boolean NOT NULL,
         source_hash    text NOT NULL,
         created_by_app boolean NOT NULL DEFAULT false,
         PRIMARY KEY (user_id, source_hash))""",
    "CREATE INDEX busy_user_time ON calendar_busy_blocks (user_id, starts_at)",
    # --- knowledge corpus (before nudges: FK)
    """CREATE TABLE guidelines (
         id                   text PRIMARY KEY,
         title                text NOT NULL,
         body                 text NOT NULL,
         lang                 text NOT NULL,
         source_org           text NOT NULL,
         source_url           text NOT NULL,
         approved_instruction text NOT NULL,
         tsv                  tsvector GENERATED ALWAYS AS (to_tsvector('simple', title || ' ' || body)) STORED,
         embedding            vector(768),
         reviewed_at          date NOT NULL)""",
    "CREATE INDEX guidelines_tsv ON guidelines USING gin (tsv)",
    "CREATE INDEX guidelines_hnsw ON guidelines USING hnsw (embedding vector_cosine_ops)",
    # --- nudges and bandit
    """CREATE TABLE nudges (
         id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         trigger             trigger_type NOT NULL,
         trigger_severity    real NOT NULL,
         decided_at          timestamptz NOT NULL DEFAULT now(),
         arm                 nudge_arm NOT NULL,
         propensity          real NOT NULL,
         suppress_reason     text,
         status              nudge_status NOT NULL,
         message             text,
         guideline_id        text REFERENCES guidelines(id),
         model               text,
         responded_at        timestamptz,
         outcome_metric      text,
         pre_value           real,
         post_value          real,
         reward              real,
         outcome_computed_at timestamptz)""",
    "CREATE INDEX nudges_user_time ON nudges (user_id, decided_at DESC)",
    """CREATE TABLE bandit_arms (
         user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         trigger    trigger_type NOT NULL,
         arm        nudge_arm NOT NULL,
         alpha      real NOT NULL,
         beta       real NOT NULL,
         pulls      int  NOT NULL DEFAULT 0,
         updated_at timestamptz NOT NULL DEFAULT now(),
         PRIMARY KEY (user_id, trigger, arm))""",
    # --- check-ins (self-report only)
    """CREATE TABLE checkins (
         id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id              uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         at                   timestamptz NOT NULL DEFAULT now(),
         energy               smallint CHECK (energy BETWEEN 1 AND 5),
         self_reported_stress smallint CHECK (self_reported_stress BETWEEN 1 AND 5),
         eye_discomfort       smallint CHECK (eye_discomfort BETWEEN 1 AND 5),
         neck_discomfort      smallint CHECK (neck_discomfort BETWEEN 1 AND 5))""",
    # --- agent (user_id denormalized onto every table so RLS needs no subqueries)
    """CREATE TABLE agent_conversations (
         id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         created_at timestamptz NOT NULL DEFAULT now())""",
    """CREATE TABLE agent_messages (
         id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         conversation_id  uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
         user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         role             text NOT NULL CHECK (role IN ('user', 'assistant')),
         text             text NOT NULL,
         structured       jsonb,
         route            text,
         models           jsonb,
         grounding_passed boolean,
         tokens_in        int,
         tokens_out       int,
         latency_ms       int,
         created_at       timestamptz NOT NULL DEFAULT now())""",
    """CREATE TABLE tool_query_log (
         query_id    text PRIMARY KEY,
         message_id  uuid NOT NULL REFERENCES agent_messages(id) ON DELETE CASCADE,
         user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         tool        text NOT NULL,
         args        jsonb NOT NULL,
         result      jsonb NOT NULL,
         duration_ms int NOT NULL,
         created_at  timestamptz NOT NULL DEFAULT now())""",
    """CREATE TABLE agent_actions (
         id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         conversation_id uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
         user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         kind            text NOT NULL,
         payload         jsonb NOT NULL,
         status          action_status NOT NULL DEFAULT 'proposed',
         result          jsonb,
         expires_at      timestamptz NOT NULL,
         created_at      timestamptz NOT NULL DEFAULT now())""",
    # --- evaluation and audit
    """CREATE TABLE eval_runs (
         id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         suite       text NOT NULL,
         config      jsonb NOT NULL,
         summary     jsonb,
         started_at  timestamptz NOT NULL DEFAULT now(),
         finished_at timestamptz)""",
    """CREATE TABLE eval_items (
         run_id   uuid REFERENCES eval_runs(id) ON DELETE CASCADE,
         item_id  text NOT NULL,
         arm      text NOT NULL,
         question text NOT NULL,
         expected jsonb NOT NULL,
         got      jsonb,
         correct  boolean,
         rubric   jsonb,
         PRIMARY KEY (run_id, item_id, arm))""",
    """CREATE TABLE audit_log (
         id       bigserial PRIMARY KEY,
         actor_id uuid,
         action   text NOT NULL,
         target   text,
         ip_hash  text,
         at       timestamptz NOT NULL DEFAULT now())""",
    # --- privileges beyond the 0001 defaults (app_rw/worker_rw get DML on every new table)
    "REVOKE UPDATE, DELETE ON consents FROM app_rw",  # append-only consent trail
    "REVOKE SELECT, UPDATE, DELETE ON audit_log FROM app_rw",  # API may only append
    "REVOKE INSERT, UPDATE, DELETE ON guidelines FROM app_rw",  # corpus is loaded by seed/worker
    "REVOKE ALL ON eval_runs, eval_items FROM app_rw",  # evals run in the worker
]

TABLES = [
    "audit_log", "eval_items", "eval_runs", "agent_actions", "tool_query_log", "agent_messages",
    "agent_conversations", "checkins", "bandit_arms", "nudges", "guidelines", "calendar_busy_blocks",
    "calendar_connections", "episodes", "minute_metrics", "calibrations", "devices", "consents",
    "org_memberships", "orgs", "users",
]  # fmt: skip
TYPES = [
    "action_status", "trigger_type", "nudge_status", "nudge_arm", "calendar_provider",
    "episode_type", "posture_state", "consent_purpose", "org_role",
]  # fmt: skip


def upgrade() -> None:
    for stmt in UP:
        op.execute(stmt)


def downgrade() -> None:
    for t in TABLES:
        op.execute(f"DROP TABLE IF EXISTS {t} CASCADE")
    for t in TYPES:
        op.execute(f"DROP TYPE IF EXISTS {t}")
