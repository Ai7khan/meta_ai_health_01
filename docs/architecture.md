# Architecture and technical specification

> **Product name:** "DeskTwin" is a working placeholder. Rename with one find-and-replace across the repo.

Every component is tagged **[Demo]** (runs in the Dec 6 hackathon demo) or **[Target]** (production design, not in the demo). The README's claims must match the **[Demo]** set.

Related: [data-model.md](data-model.md) (schemas, Redis keys) · [api.md](api.md) (contracts) · [design.md](design.md) (interaction flows) · [ai.md](ai.md) (models, agent, bandit) · [sensing.md](sensing.md) (computer vision) · [security-privacy.md](security-privacy.md) · [deployment.md](deployment.md) · [ADRs](adr/README.md)

---

## 1. Goals and constraints

| # | Requirement | Consequence |
|---|---|---|
| C1 | No video or images leave the device | All CV in the browser; the wire carries minute aggregates only ([ADR 0003](adr/0003-on-device-physical-only-sensing.md)) |
| C2 | No emotion, stress, mood or burnout inference from camera data (EU AI Act Art. 5(1)(f)) | Physical signals only; stress context only via self-report |
| C3 | Health data under KVKK / GDPR Art. 9 | Explicit per-purpose consent, encryption, RLS, retention limits, data residency |
| C4 | Numbers in LLM answers must be true | Code computes; LLM explains; a grounding check verifies every number |
| C5 | Works on an ordinary laptop | Face model at 30 fps, pose at 5 fps, in a Web Worker; total CPU target < 25% |
| C6 | Live demo must not fail | Each external dependency has a fallback (model fallbacks, mock calendar, recorded video source) |

### Non-functional targets **[Target]**
| Metric | Target |
|---|---|
| API p95 latency (non-LLM) | < 150 ms |
| Nudge decision p95 (incl. LLM phrasing) | < 2.5 s; template fallback after 3 s |
| Agent first token p95 | < 4 s |
| Ingest throughput | 10k minute rows/s per API replica group |
| Availability | 99.5% monthly (sensing keeps working offline) |
| RPO / RTO | 15 min / 4 h |
| Cost | LLM < $0.30 per active user per month |

---

## 2. System context (C4 level 1)

```mermaid
flowchart LR
  U[Desk worker] -->|webcam stays local| W[DeskTwin web app<br/>browser]
  W -->|minute metrics, REST| API[DeskTwin backend]
  API -->|SSE: nudges, insights| W
  API -->|LLM calls, ZDR| OR[OpenRouter<br/>Sol, Ember, Glimmer, judge]
  API -->|OAuth, free/busy, create event| CAL[Google Calendar /<br/>Microsoft Graph]
  A[Org admin / OSGB physician] -->|k-anonymous aggregates only| API
```

## 3. Containers (C4 level 2)

```mermaid
flowchart TB
  subgraph Browser
    UI[React SPA<br/>Vite, TS, Tailwind, shadcn/ui]
    WK[Sensing Web Worker<br/>MediaPipe Face + Pose, POS rPPG]
    IDB[(IndexedDB<br/>outbox, 24h cache)]
    UI <--> WK
    UI <--> IDB
  end
  subgraph Backend
    GW[Reverse proxy<br/>Caddy demo / managed LB target]
    API[API service<br/>FastAPI, Uvicorn]
    WRK[Worker<br/>Arq]
    SCH[Scheduler<br/>Arq cron]
    EMB[Embedding + rerank service<br/>EmbeddingGemma, bge-reranker]
    PG[(PostgreSQL 16<br/>TimescaleDB + pgvector)]
    RD[(Redis 7)]
  end
  UI -->|HTTPS REST| GW --> API
  API -->|SSE| GW --> UI
  API --> PG
  API --> RD
  WRK --> PG
  WRK --> RD
  SCH --> RD
  WRK --> EMB
  API --> EMB
  API --> OR[OpenRouter]
  WRK --> OR
  API --> CAL[Calendar APIs]
  WRK --> CAL
```

| Container | Responsibility | Tag |
|---|---|---|
| **React SPA** | Dashboard, calibration, nudge cards, agent chat, privacy panel, settings | [Demo] |
| **Sensing Web Worker** | Camera frames → posture/blink/pulse features → minute rows; never posts frames to the main thread or network | [Demo] |
| **IndexedDB** | Offline outbox and 24 h local history | [Demo] |
| **API (FastAPI)** | Auth, consent, ingest, semantic layer, nudge decisions, agent orchestration, calendar, SSE | [Demo] |
| **Worker (Arq)** | Episode detection + captions, embeddings, nudge outcome computation, nightly insights, exports, deletion, calendar sync, evals | [Demo] (outcomes, episodes, evals) / [Target] (rest) |
| **Scheduler** | Cron: nightly insights 02:00 local, retention jobs, calendar sync every 10 min | [Target] |
| **Embedding + rerank service** | Self-hosted text embeddings (768-d) and cross-encoder reranking | [Target]; demo uses Postgres full-text search for guidelines and `state_vec` kNN for episodes |
| **PostgreSQL** | System of record, semantic views, RLS, vectors | [Demo] |
| **Redis** | Queue, rate limits, pub/sub, idempotency, caches, locks ([ADR 0006](adr/0006-redis-is-ephemeral.md)) | [Demo] |
| **Reverse proxy** | TLS, HTTP/2, SSE-friendly buffering off, security headers | [Demo]: Caddy in Compose |

## 4. Components (C4 level 3)

### 4.1 Web client

```
apps/web/src/
  sensing/
    worker.ts            # entry of the Web Worker: frame loop, scheduling (face 30 fps, pose 5 fps)
    mediapipe.ts         # FaceLandmarker (blendshapes + transform matrix), PoseLandmarker, delegate "GPU" → "CPU"
    posture.ts           # drift vs calibration, hysteresis, posture_state
    blink.ts             # blendshape hysteresis blink detector, rolling rate
    rppg/pos.ts          # POS projection, band-pass, FFT, SNR (sensing.md#pulse)
    aggregate.ts         # per-second features → MinuteMetric
    source.ts            # camera | recorded MP4 (demo fallback), same pipeline
  sync/
    outbox.ts            # Dexie outbox, batch upload every 60 s, exponential backoff
    events.ts            # EventSource with Last-Event-ID, reconnect
  triggers/
    rules.ts             # local trigger detection → POST /nudges/evaluate
  features/
    dashboard/ calibration/ nudges/ agent/ privacy/ settings/ team/
  api/                   # generated types (packages/api-types) + fetch client with auth refresh
```

- **State:** TanStack Query for server state; Zustand for sensing/UI state.
- **Rendering:** the camera preview is a `<video>` plus an overlay `<canvas>`. Frames go to the worker as `ImageBitmap` (transferable); landmarks come back only for the overlay and are dropped after drawing.
- **i18n:** `react-i18next`, Turkish and English.
- **Accessibility:** WCAG 2.2 AA; nudges are announced via `aria-live="polite"`; every visual cue has a text equivalent; reduced-motion respected.

### 4.2 API service

```
apps/api/desktwin/
  main.py                # FastAPI app, middleware (request id, auth, RLS session, rate limit, CORS)
  auth/                  # OIDC (Authlib), JWT (EdDSA), refresh rotation
  consent/
  telemetry/             # ingest, validation, upsert, enqueue episode detection
  semantic/
    metrics.yaml         # metric registry (single source for views + prompt document)
    registry.py          # MetricQuery → parameterized SQL over v_* views
  nudges/
    receptivity.py       # JITAI rules (in_meeting, cooldown, cap, backoff)
    bandit.py            # Beta Thompson sampling with control arm (ai.md#bandit)
    phrasing.py          # Ember call, strict schema, template fallback
  agent/
    router.py            # Glimmer scope/route classification
    loop.py              # tool-calling loop (Sol), max 6 steps
    tools.py             # get_metric, search_episodes, search_guidelines, find_free_slots, propose_break, run_sql
    grounding.py         # number + citation verification, one regeneration
  calendar/              # Google + Microsoft adapters behind one interface
  events/                # SSE endpoint, Redis pub/sub + stream replay
  llm/
    client.py            # OpenAI SDK pointed at OpenRouter; ZDR + require_parameters; fallbacks; tracing
  orgs/                  # k-anonymous aggregates
  db/                    # SQLAlchemy 2 async models, Alembic migrations
  jobs/                  # Arq task definitions (shared with worker)
```

### 4.3 Worker jobs (Arq)

| Job | Trigger | Tag |
|---|---|---|
| `nudges.compute_outcome(nudge_id)` | Deferred 6 min after decision | [Demo] |
| `episodes.detect(user_id, window)` | After ingest, debounced 5 min | [Demo] |
| `episodes.embed(episode_id)` | After detect | [Target] |
| `insights.daily(user_id, date)` | Cron 02:00 user-local, or on demand | [Demo] (on demand) |
| `calendar.sync(connection_id)` | Cron every 10 min + webhook | [Target]; demo syncs on connect and on demand |
| `privacy.export(user_id)` / `privacy.delete(user_id)` | API request | [Target] |
| `retention.sweep()` | Nightly | [Target] (Timescale policy is [Demo]) |
| `evals.run(suite)` | Admin request | [Demo] |

---

## 5. Technology stack

Versions: use the latest stable release at build time and pin exact versions in lockfiles (`pnpm-lock.yaml`, `uv.lock`).

| Layer | Choice | Why | Tag |
|---|---|---|---|
| Web framework | **React 19 + Vite + TypeScript (strict)** | SPA; avoids SSR issues with MediaPipe and camera APIs | [Demo] |
| Styling / UI kit | Tailwind CSS + shadcn/ui (Radix) | Accessible primitives, fast iteration | [Demo] |
| Charts | Recharts | Simple time series, enough for the dashboard | [Demo] |
| 3D (optional) | three.js via @react-three/fiber | Posture avatar ("digital twin") | [Demo] if time (P2) |
| On-device CV | `@mediapipe/tasks-vision` (FaceLandmarker, PoseLandmarker) | Blendshapes + head transform, runs in browser on GPU or CPU | [Demo] |
| Client storage | Dexie (IndexedDB) | Typed offline outbox | [Demo] |
| API | **Python 3.12, FastAPI, Pydantic v2, Uvicorn** | Async, OpenAPI generation, team skills | [Demo] |
| DB access / migrations | SQLAlchemy 2 Core (async, asyncpg), no ORM models; Alembic migrations in raw SQL | Hypertables, vectors, RLS and views are Postgres-specific SQL; ORM models would duplicate the schema | [Demo] |
| Jobs | **Arq** (Redis-backed, asyncio) | Lightweight, async-native, cron support | [Demo] |
| Database | **PostgreSQL 16 + TimescaleDB + pgvector** (image `timescale/timescaledb-ha`) | Time series + vectors + RLS in one store | [Demo] |
| Cache / queue / pub-sub | **Redis 7** | See ADR 0006 | [Demo] |
| LLM gateway | OpenRouter via the official OpenAI Python SDK (`base_url`) | One key, many models, fallbacks, ZDR routing | [Demo] |
| Schema validation (LLM) | Pydantic models → JSON Schema `strict: true` | Structured output enforced and re-validated | [Demo] |
| Embeddings | EmbeddingGemma-300m (sentence-transformers, ONNX) | Multilingual (Turkish), small, self-hosted | [Target] |
| Reranker | bge-reranker-v2-m3 | Multilingual cross-encoder | [Target] |
| Auth | Authlib (OIDC Google/Microsoft), PyJWT (EdDSA) | No third-party auth vendor holding health-adjacent identities | [Demo]: Google only |
| Calendar | Google Calendar API, Microsoft Graph | Free/busy read + event write | [Demo]: Google + mock adapter |
| LLM observability | Langfuse (self-hosted) | Traces, prompt versions, eval scores | [Target] |
| Observability | OpenTelemetry → Prometheus + Grafana + Loki; Sentry (PII scrubbing on) | Standard, self-hostable | [Target]; demo: structured JSON logs |
| Reverse proxy | Caddy (demo) / cloud LB + NGINX ingress (target) | Auto TLS, SSE-friendly | [Demo] / [Target] |
| Containers | Docker, Docker Compose | One command demo | [Demo] |
| Orchestration | Kubernetes (managed) + Helm, or a managed container platform | Horizontal scaling | [Target] |
| IaC | Terraform | Reproducible environments | [Target] |
| Secrets / keys | Cloud KMS (envelope encryption) + secret manager | Token encryption, key rotation | [Target]; demo: local Fernet key from env |
| CI/CD | GitHub Actions | Lint, type-check, test, build, scan, deploy | [Demo]: lint + tests |
| Desktop app | Tauri (tray app, background sampling without an open tab) | Real-world usage pattern | [Target] |

### Monorepo layout

```
/
├── apps/
│   ├── web/                 # React SPA + sensing worker
│   └── api/                 # FastAPI + Arq tasks (one Python package: desktwin)
├── packages/
│   ├── api-types/           # generated from OpenAPI
│   └── corpus/              # guideline passages (YAML) + loader
├── infra/
│   ├── postgres/init/       # roles + extensions (first start)
│   ├── caddy/Caddyfile
│   └── terraform/           # [Target]
├── evals/                   # question templates, expected-value SQL, rubric
├── docs/
├── .github/workflows/
├── .env.example
├── LICENSE  README.md  CONTRIBUTING.md  SECURITY.md  CHANGELOG.md
```

---

## 6. Key runtime flows (summary)

Full sequence diagrams are in [design.md](design.md).

1. **Sensing → ingest:** worker builds a `MinuteMetric` each minute → Dexie outbox → `POST /telemetry/minutes` (batch, idempotent) → Postgres → debounced `episodes.detect`.
2. **Nudge loop:** local trigger → `POST /nudges/evaluate` → Redis lock → receptivity rules → bandit (may pick the `none` control) → Ember phrasing (schema, guideline-bound) → `nudges` row → publish `nudge.delivered` to all devices → deferred `compute_outcome` → bandit update.
3. **Agent:** `POST /agent/conversations/{id}/messages` → Ember route → Sol tool loop over the semantic layer → `AgentAnswer` → grounding check (regenerate once on failure) → stream to client; calendar writes become `agent_actions` that the user must confirm.
4. **Team view:** org admin → `GET /orgs/{org_id}/aggregates` → k ≥ 5 filter → no individual or pulse data.

---

## 7. Redis usage

| Use | Keys / mechanism | Failure behaviour |
|---|---|---|
| Job queue | Arq (`arq:*`), separate DB, `noeviction` | Jobs delayed; cron re-enqueues on restart |
| Rate limiting | `dt:rl:*` sliding windows (Lua script, atomic) | Fail open for `api`, fail closed for `llm` (protects spend) |
| Pub/sub fan-out | `user:{user_id}:events` + `dt:events:{user_id}` stream for replay | Clients fall back to polling `GET /nudges` every 60 s |
| Idempotency | `dt:idem:*` (24 h) | Postgres unique constraints still prevent duplicate rows |
| Caching | `dt:cache:metric:*` (60 s), `dt:cache:bandit:*` (1 h) | Read through to Postgres |
| Locks / cooldowns | `dt:nudge:lock|cooldown|daily|dismiss_streak:*` | Cooldown falls back to a `nudges` table query |

---

## 8. Scalability

- **API and worker are stateless**; scale horizontally behind the load balancer. SSE connections are spread across replicas, and Redis pub/sub delivers each event to whichever replica holds the connection.
- **Ingest:** about 1 row per user-minute. 100k concurrent users ≈ 1,700 rows/s, well within a single Timescale primary with batched inserts (`COPY` or multi-row `INSERT ... ON CONFLICT`).
- **Storage:** about 200 bytes per minute row → 8 h/day × 22 days ≈ 2 MB per user-month before compression; Timescale compression after 7 days (typically 10x+).
- **Read path:** dashboards read `v_metrics_hourly` (hourly `time_bucket` view; a worker-maintained rollup table at scale, since TimescaleDB continuous aggregates do not support RLS hypertables); the agent's queries hit the same views; the 60 s metric cache absorbs repeats.
- **Vectors:** HNSW per table; partition by `user_id` hash if a single table exceeds roughly 50M rows.
- **LLM:** per-user rate limits + daily budget; nudges use the cheap model; nightly insights batch off-peak.

## 9. Reliability and fallbacks

| Dependency fails | Behaviour |
|---|---|
| Network / API down | Sensing and local triggers continue; nudges use on-device templates; outbox retries with backoff |
| OpenRouter model down or slow | `models` fallback array; nudge falls back to the guideline's `approved_instruction` template after 3 s |
| Calendar provider down | Agent states it cannot read the calendar; break booking disabled; receptivity ignores meetings |
| Redis down | See §7 |
| Camera blocked or bad light | Pulse hidden (SQI gate); posture uses face-only features; demo can switch the source to a recorded MP4 |

## 10. Observability **[Target]** (demo: JSON logs with `request_id`)

- **Traces:** OpenTelemetry spans for HTTP, DB, Redis, LLM (model, tokens, latency, fallback used), with no prompt content in traces by default.
- **Metrics:** RED per endpoint; ingest lag; nudge decision latency; grounding failure rate; LLM cost per user; SSE connections.
- **LLM tracing:** Langfuse with user ids hashed; prompts and outputs retained 14 days.
- **Alerts:** API 5xx > 1% for 5 min, ingest lag > 5 min, grounding failure > 5%, LLM spend > daily budget.

## 11. Environments

| Env | Purpose | Data |
|---|---|---|
| `local` | Docker Compose on a laptop; also the hackathon demo | Seeded synthetic personas only |
| `staging` [Target] | Pre-prod, same topology as prod | Synthetic |
| `prod` [Target] | EU/Turkey region (see KVKK data residency in [security-privacy.md](security-privacy.md#data-residency)) | Real, encrypted |

## 12. Architecture decisions

See [docs/adr](adr/README.md). Key ones: backend required (0001), Postgres as source of truth (0002), on-device physical-only sensing (0003), model routing (0004), SSE (0005), Redis ephemeral (0006).
