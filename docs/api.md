# API reference (v1)

This file owns every JSON schema on the wire. The FastAPI app generates OpenAPI 3.1 at `/api/v1/openapi.json`; TypeScript types are generated from it with `openapi-typescript` into `packages/api-types`. If this doc and the OpenAPI output disagree, fix the code or this doc in the same PR.

- **Base URL:** `https://api.<domain>/api/v1` (demo: `http://localhost:8000/api/v1`)
- **Format:** JSON (UTF-8), `snake_case` fields, timestamps in RFC 3339 UTC.
- **Server push:** Server-Sent Events ([ADR 0005](adr/0005-sse-for-server-push.md)).
- Table and key names refer to [data-model.md](data-model.md).

---

## 1. Conventions

### Authentication
- Sign-in via OAuth 2.0 / OIDC with Google or Microsoft (Authorization Code + PKCE, handled by the API).
- **Access token:** JWT (EdDSA), 15 min, sent as `Authorization: Bearer <token>`, held in memory by the SPA.
- **Refresh token:** opaque, 30 days, rotating, `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/api/v1/auth`. Reuse of a rotated token revokes the whole family.
- Every request runs in a DB transaction with `SET LOCAL app.user_id` (row-level security).

### Idempotency
Every state-changing `POST` accepts `Idempotency-Key: <uuid>`. Required on `/telemetry/minutes`, `/calendar/breaks`, `/agent/actions/{id}/confirm`. Replays within 24 h return the stored response (Redis `dt:idem:*`).

### Errors — RFC 9457 `application/problem+json`
```json
{
  "type": "https://docs.desktwin.app/errors/consent-required",
  "title": "Consent required",
  "status": 403,
  "detail": "Uploading pulse estimates requires consent 'sensing_health'.",
  "instance": "/api/v1/telemetry/minutes",
  "code": "consent_required",
  "request_id": "01JF3K..."
}
```

| HTTP | `code` | When |
|---|---|---|
| 400 | `validation_error` | Schema violation (`errors[]` lists fields) |
| 401 | `unauthenticated` | Missing or expired token |
| 403 | `forbidden`, `consent_required` | Role or consent missing |
| 404 | `not_found` | |
| 409 | `conflict`, `idempotency_mismatch` | Same key, different body |
| 422 | `k_anonymity_violation` | Team query would reveal a cell with fewer than k users |
| 429 | `rate_limited` | See `Retry-After` |
| 502 | `upstream_unavailable` | LLM or calendar provider failure after fallbacks |
| 503 | `degraded` | Dependency down (e.g. Redis): retry |

### Rate limits
Headers follow the IETF `RateLimit` draft: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.

| Bucket | Limit | Endpoints |
|---|---|---|
| `api` | 300 req/min per user | everything else |
| `llm` | 20 req/min, 300 req/day per user | `/agent/*`, `/nudges/evaluate` (LLM part only) |
| `ingest` | 10 req/min per device | `/telemetry/minutes` |
| `anon` | 30 req/min per IP | `/auth/*` |

### Pagination
Cursor-based: `?limit=50&cursor=<opaque>` → response `{ "items": [...], "next_cursor": "..." | null }`.

### Versioning
URI-versioned (`/api/v1`). Additive changes stay in v1; breaking changes go to v2 with 6 months' overlap. The `Deprecation` and `Sunset` headers announce removals.

---

## 2. Endpoints

### Health
| Method | Path | Notes |
|---|---|---|
| GET | `/healthz` | Liveness, no dependencies |
| GET | `/readyz` | Checks Postgres and Redis; 503 if either fails |

### Auth
| Method | Path | Notes |
|---|---|---|
| GET | `/auth/{provider}/login` | `provider` = `google` \| `microsoft`. 302 to provider; state + PKCE in `dt:oauth:state:*` |
| GET | `/auth/{provider}/callback` | Creates or finds the user, sets the refresh cookie, 302 to the app |
| POST | `/auth/refresh` | Rotates the refresh cookie, returns `{access_token, expires_in}` |
| POST | `/auth/logout` | Revokes the refresh family |
| POST | `/auth/sse-ticket` | Bearer auth → `{ticket, expires_in: 60}`. Single-use ticket for `GET /events?ticket=` (EventSource cannot send headers) |

### Me, privacy rights
| Method | Path | Notes |
|---|---|---|
| GET | `/me` | `User` |
| PATCH | `/me` | `{display_name?, locale?, timezone?}` |
| DELETE | `/me` | 202. Soft delete now, hard delete job ≤ 30 days (KVKK Art. 7, GDPR Art. 17) |
| POST | `/me/export` | 202 `{job_id}`. ZIP of all user data as JSON (GDPR Art. 20) |
| GET | `/jobs/{job_id}` | `{status: queued\|running\|done\|failed, download_url?}` (URL valid 15 min) |

### Consents
| Method | Path | Notes |
|---|---|---|
| GET | `/consents` | Current state per purpose: `[{purpose, granted, text_version, updated_at}]` |
| PUT | `/consents/{purpose}` | `{granted: bool, text_version: string}`. Appends a row; revoking `sensing_health` makes the API reject pulse fields and enqueues deletion of stored pulse values |

### Devices and calibration
| Method | Path | Body → Response |
|---|---|---|
| POST | `/devices` | `{label?, platform}` → `Device` |
| POST | `/calibrations` | `Calibration` (without id) → `Calibration` |
| GET | `/calibrations/latest?device_id=` | `Calibration` or 404 |

### Telemetry ingest
`POST /telemetry/minutes` · `Idempotency-Key` required · body `{device_id, rows: MinuteMetric[1..120]}`

Response `202`:
```json
{ "accepted": 58, "duplicates": 2, "rejected": [] }
```
Rules:
- Rows with `ts` more than 7 days old or more than 2 min in the future are rejected.
- If `sensing_health` consent is not granted, `pulse_*` fields must be null; otherwise 403 `consent_required`.
- Insert, skipping rows that already exist for `(user_id, ts, device_id)` (counted as `duplicates`).
- After insert, the API enqueues `episodes.detect(user_id, window)` (debounced 5 min).

### Semantic layer (metrics)
| Method | Path | Notes |
|---|---|---|
| GET | `/metrics` | Registry: `[{name, view, description, unit, range, dimensions}]` |
| POST | `/metrics/query` | `MetricQuery` → `MetricResult`. Cached 60 s |
| GET | `/summary/today` | Precomputed dashboard tiles from `v_daily_summary` |

### Episodes
| Method | Path | Notes |
|---|---|---|
| GET | `/episodes?from=&to=&type=&limit=&cursor=` | `Episode[]` |
| POST | `/episodes/search` | `{query?: string, like_episode_id?: uuid, k?: 1..20}` → `{items: [{episode: Episode, score}]}`. Text → caption embedding; `like_episode_id` → `state_vec` cosine kNN |

### Nudges
| Method | Path | Notes |
|---|---|---|
| POST | `/nudges/evaluate` | `NudgeTrigger` → `NudgeDecision`. The client calls this when a local trigger fires |
| POST | `/nudges/{id}/response` | `{action: "accepted" \| "dismissed" \| "snoozed"}` → 204 |
| GET | `/nudges?from=&to=` | History |
| GET | `/nudges/stats` | Per-arm posterior means and pull counts (for the "what works for you" panel) |

Decision pipeline: lock → receptivity rules → bandit → LLM phrasing → publish. Details in [design.md](design.md#nudge-loop) and [ai.md](ai.md#bandit).

### Check-ins
| Method | Path | Notes |
|---|---|---|
| POST | `/checkins` | `{energy?, self_reported_stress?, eye_discomfort?, neck_discomfort?}` (1–5) → 201 |
| GET | `/checkins?from=&to=` | History |

### Calendar
| Method | Path | Notes |
|---|---|---|
| GET | `/calendar/connections` | `[{id, provider, scopes, last_synced_at}]` |
| GET | `/calendar/{provider}/connect` | 302 to the provider consent screen (scopes: free/busy read + event write) |
| GET | `/calendar/{provider}/callback` | Stores encrypted tokens, triggers sync |
| DELETE | `/calendar/connections/{id}` | Revokes at provider, deletes tokens and busy blocks |
| GET | `/calendar/busy?date=` | `[{starts_at, ends_at, is_meeting}]` (cached client-side for `in_meeting`) |
| GET | `/calendar/free-slots?date=&duration_min=` | `[{starts_at, ends_at}]` within working hours |
| POST | `/calendar/breaks` | `Idempotency-Key` required. `{starts_at, duration_min (5..30), title?}` → `{event_id, provider}` |

### Agent
| Method | Path | Notes |
|---|---|---|
| POST | `/agent/conversations` | → `{id}` |
| GET | `/agent/conversations/{id}` | Messages with `structured` answers |
| POST | `/agent/conversations/{id}/messages` | `{text}` → `text/event-stream` (agent stream events below) |
| POST | `/agent/actions/{id}/confirm` | `Idempotency-Key` required → `{status: "executed", result}` |
| POST | `/agent/actions/{id}/reject` | → 204 |

### Insights
| Method | Path | Notes |
|---|---|---|
| GET | `/insights/daily?date=` | `DailyInsight` (generated by the nightly job or on demand) |

### Org / team (role `admin` or `ohs_provider`)
| Method | Path | Notes |
|---|---|---|
| GET | `/orgs/{org_id}/aggregates?from=&to=` | `[{day, n_users, posture_ok_pct, break_adherence}]`; cells with `n_users < k` are omitted, and a query that could only return such cells → 422 |
| POST | `/orgs/{org_id}/invites` | `{emails[]}` → 202 |

Individual data is **never** exposed to org roles. There is no endpoint that returns another user's rows.

### Admin / evals (role `staff`)
| Method | Path | Notes |
|---|---|---|
| POST | `/admin/evals/run` | `{suite}` → 202 `{run_id}` |
| GET | `/admin/evals/{run_id}` | `EvalRun` with items |

### Server events
`GET /events?ticket=` → `text/event-stream`. Supports `Last-Event-ID` replay from `dt:events:{user_id}`. Heartbeat comment every 25 s.

| `event` | `data` |
|---|---|
| `nudge.delivered` | `Nudge` |
| `nudge.expired` | `{id}` |
| `insight.ready` | `{date}` |
| `calibration.stale` | `{device_id, reason}` (e.g. camera moved) |
| `action.executed` | `{action_id, result}` |
| `consent.changed` | `{purpose, granted}` |

---

## 3. Schemas

### MinuteMetric
```json
{
  "ts": "2026-12-05T11:42:00Z",
  "presence_s": 57,
  "posture_state": "drift",
  "posture_drift": 0.42,
  "head_pitch_delta_deg": 11.5,
  "face_scale_ratio": 1.18,
  "slouch_ratio_delta": -0.07,
  "shoulder_tilt_deg": 3.1,
  "blink_count": 9,
  "blink_rate_pm": 9.5,
  "incomplete_blink_ratio": 0.11,
  "pulse_bpm": 74.2,
  "pulse_sqi": 6.8,
  "pulse_valid": true,
  "in_meeting": false,
  "calibration_id": "6f1c...",
  "client_version": "web-0.3.1"
}
```
`pulse_bpm` is null whenever `pulse_valid` is false. No other physiological field exists.

### Calibration
```json
{ "id": "6f1c...", "device_id": "...", "head_pitch_deg": -4.2, "face_scale": 0.118,
  "nose_shoulder_ratio": 0.61, "shoulder_tilt_deg": 0.8, "pose_visible": true,
  "created_at": "2026-12-05T09:01:12Z" }
```

### MetricQuery / MetricResult
```json
{ "metric": "posture_ok_pct", "start": "2026-11-28", "end": "2026-12-05",
  "group_by": ["day", "in_meeting"], "filters": {} }
```
```json
{ "query_id": "q_01JF3M...", "metric": "posture_ok_pct", "unit": "%",
  "columns": ["day", "in_meeting", "posture_ok_pct"],
  "rows": [["2026-12-01", true, 41.0], ["2026-12-01", false, 72.5]] }
```
`metric` must be in the registry; `group_by` must be in that metric's `dimensions`. Free-form SQL is not accepted on this endpoint.

### Episode
```json
{ "id": "...", "type": "posture_drift", "started_at": "...", "ended_at": "...",
  "caption": "35 min posture drift (avg 0.48) during a meeting, 15:05–15:40; blink rate 31% below your baseline.",
  "features": { "duration_min": 35, "posture_drift_avg": 0.48, "blink_rate_vs_baseline": -0.31, "in_meeting_ratio": 1.0 } }
```

### NudgeTrigger
```json
{ "device_id": "...", "trigger": "posture_drift", "severity": 0.55,
  "since": "2026-12-05T11:36:00Z", "client_context": { "typing_fast": false, "fullscreen_video": false } }
```
`typing_fast` is a boolean from the desktop app's global input rate ([Target]); no keystrokes are captured or sent. The browser client always sends `false`.

### NudgeDecision
```json
{ "decision": "deliver", "nudge": { "...": "Nudge" } }
```
```json
{ "decision": "suppress", "reason": "in_meeting", "retry_after_s": 1260 }
```
`reason` ∈ `in_meeting | cooldown | daily_cap | backoff | control_arm | locked`. `control_arm` means the bandit picked `none` (randomized control); the client shows nothing.

### Nudge
```json
{ "id": "...", "arm": "eye_20_20_20", "trigger": "low_blink",
  "message": "Gözlerin 25 dakikadır ekranda. 20 saniye boyunca 6 metre uzağa bak — sonra kaldığın yerden devam.",
  "guideline": { "id": "G-EYE-202020", "title": "20-20-20 rule", "source_url": "https://..." },
  "why": "Blink rate 34% below your baseline for 12 min; not in a meeting.",
  "expires_at": "2026-12-05T11:52:00Z" }
```
`why` is generated by code from the trigger, not by the LLM.

### AgentAnswer
Returned as the final `answer` stream event and stored in `agent_messages.structured`.
```json
{
  "answer_text": "Your posture was in range 41% of meeting time vs 73% outside meetings this week...",
  "claims": [
    { "text": "41% of meeting time", "value": 41.0, "unit": "%", "source_query_id": "q_01JF3M..." },
    { "text": "73% outside meetings", "value": 72.5, "unit": "%", "source_query_id": "q_01JF3M..." }
  ],
  "citations": [ { "guideline_id": "G-MICROBREAK-01" } ],
  "proposed_actions": [ { "action_id": "...", "kind": "create_break_event",
      "payload": { "starts_at": "2026-12-06T13:30:00Z", "duration_min": 5, "title": "Mikro mola" } } ],
  "followups": ["Show my blink trend", "Which break works best for me?"],
  "grounding": { "passed": true, "checked_numbers": 2, "unmatched": [] }
}
```

### Agent stream events (`text/event-stream`)
| `event` | `data` |
|---|---|
| `route` | `{route: "data" \| "coach" \| "out_of_scope" \| "red_flag", model}` |
| `tool_call` | `{query_id, tool, args}` |
| `tool_result` | `{query_id, rows_preview, row_count, duration_ms}` |
| `token` | `{delta}` (optional streaming of `answer_text`) |
| `answer` | `AgentAnswer` |
| `action.proposed` | `{action_id, kind, payload, expires_at}` |
| `error` | Problem object |
| `done` | `{message_id, latency_ms}` |

`red_flag` (e.g. chest pain, fainting) short-circuits to a fixed safe reply recommending professional care; no LLM text is generated.

### DailyInsight
```json
{ "date": "2026-12-05", "headline": "...", "claims": [ /* as AgentAnswer.claims */ ],
  "citations": [], "tiles": { "posture_ok_pct": 63, "breaks_taken": 4, "blink_rate_avg": 12.1 } }
```

### User, Device
```json
{ "id": "...", "email": "...", "display_name": "...", "locale": "tr-TR", "timezone": "Europe/Istanbul", "orgs": [{ "id": "...", "role": "member" }] }
```
```json
{ "id": "...", "label": "Work laptop", "platform": "web", "last_seen_at": "..." }
```
