# Data model

The single source of truth for table names, columns, Redis keys and client storage. Other docs reference this file; change names here first.

- **Postgres 16 + TimescaleDB + pgvector** is the system of record ([ADR 0002](adr/0002-postgres-source-of-truth.md)).
- **Redis 7** holds only ephemeral state ([ADR 0006](adr/0006-redis-is-ephemeral.md)).
- **Browser IndexedDB** holds an offline buffer only.

**Never stored anywhere, on the client or the server:** video frames, images, face landmarks, per-frame RGB traces, or any inferred emotion, stress, mood or burnout value ([ADR 0003](adr/0003-on-device-physical-only-sensing.md)).

Legend: 🩺 = health data (KVKK special category / GDPR Art. 9). Encrypted at rest, consent-gated, retention-limited.

---

## 1. Entity overview

```mermaid
erDiagram
  users ||--o{ org_memberships : has
  orgs ||--o{ org_memberships : has
  users ||--o{ consents : grants
  users ||--o{ devices : owns
  users ||--o{ calibrations : has
  users ||--o{ minute_metrics : produces
  users ||--o{ episodes : has
  users ||--o{ calendar_connections : links
  users ||--o{ calendar_busy_blocks : has
  users ||--o{ nudges : receives
  users ||--o{ bandit_arms : has
  users ||--o{ checkins : submits
  users ||--o{ agent_conversations : has
  agent_conversations ||--o{ agent_messages : contains
  agent_messages ||--o{ tool_query_log : runs
  agent_conversations ||--o{ agent_actions : proposes
  guidelines ||--o{ nudges : cited_by
```

## 2. Tables (DDL)

Conventions: `uuid` primary keys (`gen_random_uuid()`), `timestamptz` everywhere (UTC), `created_at`/`updated_at` defaults, soft delete only on `users` (hard delete follows within 30 days).

### Identity, orgs, consent

```sql
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         citext UNIQUE NOT NULL,
  display_name  text,
  locale        text NOT NULL DEFAULT 'tr-TR',      -- 'tr-TR' | 'en-US'
  timezone      text NOT NULL DEFAULT 'Europe/Istanbul',
  auth_provider text NOT NULL,                      -- 'google' | 'microsoft'
  auth_subject  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  UNIQUE (auth_provider, auth_subject)
);

CREATE TABLE orgs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text NOT NULL,
  k_anonymity_min   int  NOT NULL DEFAULT 5 CHECK (k_anonymity_min >= 5),
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE org_role AS ENUM ('member', 'admin', 'ohs_provider');

CREATE TABLE org_memberships (
  org_id   uuid REFERENCES orgs(id) ON DELETE CASCADE,
  user_id  uuid REFERENCES users(id) ON DELETE CASCADE,
  role     org_role NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

CREATE TYPE consent_purpose AS ENUM (
  'sensing_health',      -- pulse estimate upload (🩺)
  'sensing_physical',    -- posture/blink/presence upload
  'calendar',            -- read busy blocks, write break events
  'llm_processing',      -- send de-identified metrics to LLM providers
  'team_aggregates'      -- contribute to k-anonymous org aggregates
);

CREATE TABLE consents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     consent_purpose NOT NULL,
  granted     boolean NOT NULL,
  text_version text NOT NULL,           -- version of the consent text shown
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- Current consent = latest row per (user_id, purpose). Rows are append-only (audit trail).
CREATE INDEX consents_latest ON consents (user_id, purpose, created_at DESC);

CREATE TABLE devices (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label       text,
  platform    text NOT NULL,            -- 'web' | 'desktop'
  user_agent  text,
  last_seen_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
```

### Calibration and minute metrics

```sql
CREATE TABLE calibrations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id   uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  head_pitch_deg     real NOT NULL,
  face_scale         real NOT NULL,     -- inter-ocular distance / frame width
  nose_shoulder_ratio real,             -- NULL if shoulders not visible
  shoulder_tilt_deg  real,
  pose_visible       boolean NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE posture_state AS ENUM ('ok', 'drift', 'poor', 'unknown');

CREATE TABLE minute_metrics (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id   uuid NOT NULL,
  ts          timestamptz NOT NULL,     -- start of the minute, UTC, truncated
  presence_s  smallint NOT NULL CHECK (presence_s BETWEEN 0 AND 60),  -- seconds a face was detected
  -- posture (relative to latest calibration)
  posture_state        posture_state NOT NULL,
  posture_drift        real CHECK (posture_drift BETWEEN 0 AND 1),   -- 0 = calibrated, 1 = max drift
  head_pitch_delta_deg real,
  face_scale_ratio     real,            -- current / calibrated (>1 = leaning in)
  slouch_ratio_delta   real,
  shoulder_tilt_deg    real,
  -- eyes
  blink_count          smallint,
  blink_rate_pm        real,            -- normalised to presence_s
  incomplete_blink_ratio real,
  -- pulse (🩺) — only stored if consent 'sensing_health' is granted
  pulse_bpm            real CHECK (pulse_bpm IS NULL OR pulse_bpm BETWEEN 40 AND 200),
  pulse_sqi            real,            -- spectral SNR in dB
  pulse_valid          boolean NOT NULL DEFAULT false,
  -- context (derived client-side from local calendar cache, if connected)
  in_meeting           boolean NOT NULL DEFAULT false,
  calibration_id       uuid REFERENCES calibrations(id),
  client_version       text NOT NULL,
  PRIMARY KEY (user_id, ts, device_id)
);
SELECT create_hypertable('minute_metrics', 'ts', chunk_time_interval => interval '7 days');
SELECT add_retention_policy('minute_metrics', interval '90 days');
```

Hourly rollup for dashboards and the agent. **TimescaleDB refuses continuous aggregates on hypertables with row-level security** (verified: "cannot create continuous aggregate on hypertable with row security"), and RLS is not negotiable. So:

- **[Demo]** `v_metrics_hourly` is a plain view using the query below (fast enough at demo scale).
- **[Target]** an Arq job upserts the same query into a regular `metrics_hourly` table (with RLS) every 5 minutes, retained 2 years.

```sql
CREATE VIEW v_metrics_hourly AS
SELECT user_id,
       time_bucket('1 hour', ts) AS hour,
       sum(presence_s)                                   AS presence_s,
       avg(posture_drift)                                AS posture_drift_avg,
       count(*) FILTER (WHERE posture_state = 'ok')      AS minutes_ok,
       count(*) FILTER (WHERE posture_state IN ('drift','poor')) AS minutes_drift,
       avg(blink_rate_pm)                                AS blink_rate_avg,
       avg(pulse_bpm) FILTER (WHERE pulse_valid)         AS pulse_bpm_avg,
       count(*) FILTER (WHERE in_meeting)                AS minutes_in_meeting
FROM minute_metrics
GROUP BY user_id, hour;
```

### Episodes (retrieval unit)

An episode is a labelled span produced by the worker from minute rows (for example "posture drift 14:05–14:40, in meeting, blink rate −35%").

```sql
CREATE TYPE episode_type AS ENUM ('posture_drift', 'low_blink', 'long_session', 'recovery', 'break');

CREATE TABLE episodes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        episode_type NOT NULL,
  started_at  timestamptz NOT NULL,
  ended_at    timestamptz NOT NULL,
  features    jsonb NOT NULL,           -- computed stats, see ai.md#episode-captions
  caption     text NOT NULL,            -- templated, code-generated, no LLM
  caption_embedding vector(768),        -- EmbeddingGemma-300m
  state_vec   vector(16),               -- z-scored physical state, see ai.md#state-vectors
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX episodes_user_time ON episodes (user_id, started_at DESC);
CREATE INDEX episodes_caption_hnsw ON episodes USING hnsw (caption_embedding vector_cosine_ops);
CREATE INDEX episodes_state_hnsw   ON episodes USING hnsw (state_vec vector_cosine_ops);
```

### Calendar

```sql
CREATE TYPE calendar_provider AS ENUM ('google', 'microsoft');

CREATE TABLE calendar_connections (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider         calendar_provider NOT NULL,
  scopes           text[] NOT NULL,
  enc_refresh_token bytea NOT NULL,     -- envelope-encrypted, see security-privacy.md#encryption
  enc_access_token  bytea,
  access_expires_at timestamptz,
  key_id           text NOT NULL,       -- data-key id for envelope encryption
  last_synced_at   timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);

-- We store busy intervals only. No titles, attendees, descriptions or locations.
CREATE TABLE calendar_busy_blocks (
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at    timestamptz NOT NULL,
  ends_at      timestamptz NOT NULL,
  is_meeting   boolean NOT NULL,        -- has other attendees
  source_hash  text NOT NULL,           -- sha256(provider event id), for dedupe
  created_by_app boolean NOT NULL DEFAULT false, -- breaks we booked
  PRIMARY KEY (user_id, source_hash)
);
CREATE INDEX busy_user_time ON calendar_busy_blocks (user_id, starts_at);
```

### Nudges and bandit

Migration order: create `guidelines` (below) before `nudges`, because of the foreign key.

```sql
CREATE TYPE nudge_arm AS ENUM ('posture_reset', 'eye_20_20_20', 'microbreak_walk', 'paced_breathing', 'none');
CREATE TYPE nudge_status AS ENUM ('suppressed', 'delivered', 'accepted', 'dismissed', 'snoozed', 'expired');
CREATE TYPE trigger_type AS ENUM ('posture_drift', 'low_blink', 'long_session');

CREATE TABLE nudges (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trigger        trigger_type NOT NULL,
  trigger_severity real NOT NULL,
  decided_at     timestamptz NOT NULL DEFAULT now(),
  arm            nudge_arm NOT NULL,     -- 'none' = randomized no-prompt control
  propensity     real NOT NULL,          -- P(arm) at decision time, for unbiased evaluation
  suppress_reason text,                  -- 'in_meeting' | 'cooldown' | 'daily_cap' | 'backoff' | NULL
  status         nudge_status NOT NULL,
  message        text,                   -- LLM-phrased text shown to the user
  guideline_id   text REFERENCES guidelines(id),
  model          text,                   -- OpenRouter model id that phrased it
  responded_at   timestamptz,
  outcome_metric text,                   -- e.g. 'posture_drift', 'blink_rate_pm'
  pre_value      real,
  post_value     real,
  reward         real,                   -- standardized improvement, see ai.md#bandit
  outcome_computed_at timestamptz
);
CREATE INDEX nudges_user_time ON nudges (user_id, decided_at DESC);

CREATE TABLE bandit_arms (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trigger    trigger_type NOT NULL,
  arm        nudge_arm NOT NULL,
  alpha      real NOT NULL,             -- Beta posterior
  beta       real NOT NULL,
  pulls      int  NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, trigger, arm)
);
```

### Check-ins (self-report)

```sql
CREATE TABLE checkins (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at                   timestamptz NOT NULL DEFAULT now(),
  energy               smallint CHECK (energy BETWEEN 1 AND 5),
  self_reported_stress smallint CHECK (self_reported_stress BETWEEN 1 AND 5), -- typed by the user; never inferred
  eye_discomfort       smallint CHECK (eye_discomfort BETWEEN 1 AND 5),
  neck_discomfort      smallint CHECK (neck_discomfort BETWEEN 1 AND 5)
);
```

### Agent

```sql
CREATE TABLE agent_conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE agent_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- denormalized for RLS
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  text            text NOT NULL,
  structured      jsonb,                -- AgentAnswer, see api.md#agentanswer
  route           text,                 -- 'data' | 'coach' | 'out_of_scope' | 'red_flag'
  models          jsonb,                -- {router, agent} ids actually used
  grounding_passed boolean,
  tokens_in       int,
  tokens_out      int,
  latency_ms      int,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tool_query_log (
  query_id    text PRIMARY KEY,         -- 'q_' + ulid, referenced by AgentAnswer.claims[].source_query_id
  message_id  uuid NOT NULL REFERENCES agent_messages(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,      -- denormalized for RLS
  tool        text NOT NULL,            -- 'get_metric' | 'search_episodes' | 'find_free_slots' | 'search_guidelines' | 'run_sql'
  args        jsonb NOT NULL,
  result      jsonb NOT NULL,           -- truncated to 200 rows
  duration_ms int NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE action_status AS ENUM ('proposed', 'confirmed', 'executed', 'rejected', 'failed', 'expired');

CREATE TABLE agent_actions (            -- writes that need user confirmation
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind            text NOT NULL,        -- 'create_break_event'
  payload         jsonb NOT NULL,
  status          action_status NOT NULL DEFAULT 'proposed',
  result          jsonb,
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
```

### Knowledge corpus (retrieval)

```sql
CREATE TABLE guidelines (
  id           text PRIMARY KEY,        -- e.g. 'G-EYE-202020', 'G-TR-EKRAN-MADDE-7'
  title        text NOT NULL,
  body         text NOT NULL,           -- 1 passage, 50-200 words
  lang         text NOT NULL,           -- 'tr' | 'en'
  source_org   text NOT NULL,           -- 'AAO', 'EU-OSHA', 'Resmî Gazete', ...
  source_url   text NOT NULL,
  approved_instruction text NOT NULL,   -- the only advice a nudge may paraphrase
  tsv          tsvector GENERATED ALWAYS AS (to_tsvector('simple', title || ' ' || body)) STORED,
  embedding    vector(768),
  reviewed_at  date NOT NULL
);
CREATE INDEX guidelines_tsv ON guidelines USING gin (tsv);
CREATE INDEX guidelines_hnsw ON guidelines USING hnsw (embedding vector_cosine_ops);
```

### Evaluation and audit

```sql
CREATE TABLE eval_runs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suite       text NOT NULL,            -- 'agent_numeric', 'agent_rubric', 'nudge_tone'
  config      jsonb NOT NULL,           -- model ids, prompt versions
  summary     jsonb,                    -- accuracy, pass rates
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE eval_items (
  run_id     uuid REFERENCES eval_runs(id) ON DELETE CASCADE,
  item_id    text NOT NULL,
  arm        text NOT NULL,             -- 'agent' | 'numbers_in_prompt'
  question   text NOT NULL,
  expected   jsonb NOT NULL,            -- computed by SQL
  got        jsonb,
  correct    boolean,
  rubric     jsonb,                     -- boolean rubric results from judge
  PRIMARY KEY (run_id, item_id, arm)
);

CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   uuid,
  action     text NOT NULL,             -- 'consent.change', 'export.request', 'account.delete', 'org.aggregates.read', ...
  target     text,
  ip_hash    text,                      -- sha256(ip + daily salt)
  at         timestamptz NOT NULL DEFAULT now()
);
```

## 3. Semantic layer

The agent, dashboards and evals query **only** these views (plus `v_metrics_hourly`). Each view is registered in `apps/api/semantic/metrics.yaml` with a description, unit, valid range and known artifacts. The registry is rendered into the agent's system prompt ([ai.md](ai.md#semantic-layer-document)).

| View | Grain | Key columns |
|---|---|---|
| `v_daily_summary` | user × day | screen_minutes, posture_ok_pct, drift_minutes, blink_rate_avg, pulse_bpm_avg (valid only), breaks_taken, longest_session_min |
| `v_hourly_posture` | user × hour | posture_drift_avg, minutes_ok, minutes_drift |
| `v_meeting_metrics` | user × day × in_meeting | posture_ok_pct, blink_rate_avg, minutes |
| `v_break_adherence` | user × day | nudges_delivered, accepted, dismissed, breaks_booked |
| `v_nudge_outcomes` | user × arm | n, mean_reward, posterior_mean |
| `v_blink_trend` | user × day | blink_rate_avg, incomplete_blink_ratio_avg |
| `v_pulse_trend` 🩺 | user × day | pulse_bpm_avg, valid_minutes (only `pulse_valid`) |
| `v_sessions` | user × session | started_at, ended_at, minutes (a gap of 5+ minutes without presence ends a session) |

### Row-level security

Postgres **skips RLS for table owners and superusers**, so roles are split:

| Role | Used by | Rights |
|---|---|---|
| `desktwin_owner` | Alembic migrations only (`MIGRATIONS_DATABASE_URL`) | Owns all objects |
| `app_rw` | API (`DATABASE_URL`) | DML on user tables; **subject to RLS** |
| `worker_rw` | Arq worker (`WORKER_DATABASE_URL`) | `BYPASSRLS`; needed for cross-user jobs (team aggregates, retention, outcome jobs). Never used by request handlers |
| `agent_ro` | Agent `run_sql` (`DATABASE_URL_AGENT_RO`) | `SELECT` on `v_*` views only; subject to RLS; `statement_timeout = 2s` |

Implemented in migration `0003_rls`:

```sql
ALTER TABLE minute_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE minute_metrics FORCE ROW LEVEL SECURITY;   -- applies even to the owner
CREATE POLICY own_rows ON minute_metrics
  USING (user_id = NULLIF(current_setting('app.user_id', true), '')::uuid);
-- NULLIF matters: on a pooled connection that once ran SET LOCAL, the setting reads '' (not NULL)
-- in later transactions, and ''::uuid would raise. NULL → no rows, no error.
-- Same ENABLE + FORCE + policy on every table with a user_id column (agent_messages and
-- tool_query_log carry a denormalized user_id for this). The API sets app.user_id per
-- transaction with set_config('app.user_id', $1, true).
```

- **`users`** has RLS **enabled but not forced** (policy `id = current user`), so the owner-run `SECURITY DEFINER` function `auth_upsert_user(provider, subject, email) → uuid` can find or create a user at login before any `app.user_id` exists. Only `app_rw` may execute it.
- **Views (`v_*`)** are created with the default `security_invoker = false`: they run with the owner's privileges, and because RLS is **forced** on every table, the owner is still filtered by the caller's `app.user_id`. This lets `agent_ro` read views while having **no** privileges on base tables.
- **Materialized views** ignore RLS. `team_daily_aggregates` is never granted to `app_rw` or `agent_ro`; the org endpoint reads it through the worker role and applies the k filter in code.
- **Append-only:** `app_rw` has no UPDATE/DELETE on `consents`, and only INSERT on `audit_log`.

`tests/test_rls.py` checks all of this against the real database: user A sees only A's rows (including from the hypertable); an unset setting on a reused connection returns zero rows without error; inserts for another user are rejected; `agent_ro` is denied every base table; login works; and a catalog guard asserts that **every** table with a `user_id` column has RLS enabled and forced. These tests skip when Postgres is unreachable, so CI does not cover them until a Postgres service is added to CI.

### Team aggregates (k-anonymity)

```sql
CREATE MATERIALIZED VIEW team_daily_aggregates AS
SELECT m.org_id, d.day,
       count(DISTINCT d.user_id)              AS n_users,
       avg(d.posture_ok_pct)                  AS posture_ok_pct,
       avg(b.accepted::real / NULLIF(b.nudges_delivered,0)) AS break_adherence
FROM v_daily_summary d
JOIN org_memberships m USING (user_id)
JOIN v_break_adherence b USING (user_id, day)
WHERE EXISTS (SELECT 1 FROM consents c WHERE c.user_id = d.user_id
              AND c.purpose = 'team_aggregates' AND c.granted)   -- latest-row check in real impl
GROUP BY m.org_id, d.day;
-- The API returns a cell only if n_users >= orgs.k_anonymity_min. Pulse is never aggregated for orgs.
```

## 4. Redis keyspace

All keys are prefixed `dt:` and namespaced by environment (`dt:prod:`, `dt:dev:`). TTLs are mandatory except for the Arq queue.

| Key / channel | Type | TTL | Purpose |
|---|---|---|---|
| `dt:rl:user:{user_id}:{bucket}` | sorted set | window | Sliding-window rate limit per user per endpoint bucket (`llm`, `api`) |
| `dt:rl:ip:{ip_hash}` | sorted set | 60 s | Unauthenticated rate limit |
| `dt:idem:{user_id}:{key}` | string (JSON response) | 24 h | Idempotency-Key replay |
| `dt:cache:metric:{user_id}:{sha256(query)}` | string | 60 s | Semantic-layer query cache |
| `dt:cache:bandit:{user_id}:{trigger}` | hash | 1 h | Cached Beta posteriors (truth in `bandit_arms`) |
| `dt:nudge:lock:{user_id}` | string (NX) | 30 s | One decision at a time across devices |
| `dt:nudge:cooldown:{user_id}` | string | 15 min | Minimum gap between delivered nudges |
| `dt:nudge:daily:{user_id}:{yyyymmdd}` | counter | 26 h | Daily cap |
| `dt:nudge:dismiss_streak:{user_id}` | counter | 2 h | Back-off after 2 dismissals |
| `dt:events:{user_id}` | stream (XADD, MAXLEN ~500) | 24 h | Event log for SSE replay via `Last-Event-ID` |
| `user:{user_id}:events` | pub/sub channel | n/a | Live fan-out to API replicas |
| `dt:oauth:state:{state}` | string | 10 min | OAuth state + PKCE verifier |
| `dt:sse:ticket:{ticket}` | string (user_id) | 60 s | Single-use SSE auth ticket (GETDEL) |
| `dt:refresh:deny:{jti}` | string | until token expiry | Revoked refresh tokens |
| `arq:*` | Arq internal | n/a | Job queue (separate DB, `noeviction`) |

## 5. Client storage (IndexedDB via Dexie)

Database `desktwin`, version 1:

| Store | Key | Contents | Retention |
|---|---|---|---|
| `outbox` | `[ts+deviceId]` | Minute rows not yet acknowledged by `POST /telemetry/minutes`, with `idempotencyKey` | Deleted on ack; max 7 days |
| `localMinutes` | `ts` | Last 24 h of own minute rows for offline charts | 24 h rolling |
| `calibration` | `deviceId` | Latest calibration baseline | Until recalibrated |
| `busyCache` | `startsAt` | Today's busy blocks (for `in_meeting` flag and receptivity) | 24 h |
| `settings` | `key` | Preferences, sensing toggles, language | Until changed |

In-memory only (never persisted): video frames, landmarks, blendshapes, the RGB ring buffer used for POS, per-second posture features.

## 6. Retention and deletion

| Data | Retention | Mechanism |
|---|---|---|
| `minute_metrics` 🩺 | 90 days | Timescale retention policy |
| `metrics_hourly` [Target] | 2 years | Worker-maintained rollup table; no per-minute pulse. Demo uses the `v_metrics_hourly` view over the 90 days of raw rows |
| `episodes` | 180 days | Nightly job |
| `nudges`, `bandit_arms` | Life of account | Needed for personalization |
| `agent_messages`, `tool_query_log` | 30 days | Nightly job |
| `calendar_busy_blocks` | 30 days | Nightly job |
| `audit_log` | 1 year | Nightly job |
| Account deletion | Soft delete immediately, hard delete ≤ 30 days | `DELETE /me` → Arq job cascades all rows |
