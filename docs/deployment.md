# Deployment and operations

**[Demo]** = Docker Compose on one laptop (the hackathon demo and local dev). **[Target]** = staging/production.

---

## 1. Local / demo (Docker Compose) [Demo]

### Prerequisites
Docker Desktop (or Docker Engine + Compose v2), Node 22 LTS + pnpm (for web dev outside Docker), Python 3.12 + uv (for API dev outside Docker), a Chromium-based browser, an OpenRouter API key.

### Run
```bash
git clone <repo-url> && cd desktwin
cp .env.example .env            # fill OPENROUTER_API_KEY, optionally Google OAuth creds
docker compose up -d --build
docker compose exec api python -m desktwin.scripts.migrate   # runs Alembic as desktwin_owner
docker compose exec api python -m desktwin.scripts.seed --allow-unreviewed  # 2 personas × 14 days + corpus (flag: local only, until passages are reviewed)
# browse to http://localhost — Caddy serves the SPA and proxies /api.
# The camera works on http://localhost; TLS (https) is only needed when demoing from another host name.
```

### Services
| Service | Image | Ports | Notes |
|---|---|---|---|
| `caddy` | `caddy:2` | 80 (443 optional) | Optional local TLS (only needed for camera access on a non-localhost name); proxies `/api/*` to `api`, `flush_interval -1` for SSE |
| `web` | built from `apps/web` (nginx static) | internal | SPA build |
| `api` | built from `apps/api` | 8000 internal | `uvicorn desktwin.main:app --workers 2` |
| `worker` | same image as api | — | `arq desktwin.jobs.WorkerSettings` |
| `postgres` | `timescale/timescaledb-ha:pg16` (includes pgvector) | 127.0.0.1:5433 → 5432 (`POSTGRES_HOST_PORT`) | Volume `pgdata`; roles + extensions created by `infra/postgres/init/01-roles.sh` on first start |
| `redis` | `redis:7-alpine` | 127.0.0.1:6379 | `--maxmemory 256mb --maxmemory-policy noeviction` in demo (queue shares the instance) |

Health checks: `api` → `/api/v1/readyz`; `postgres` → `pg_isready`; `redis` → `redis-cli ping`.

### Demo-day checklist
- [ ] Clean clone → compose up → migrate → seed works on the demo laptop **without** venue Wi-Fi except OpenRouter
- [ ] Phone hotspot ready as backup network
- [ ] `MODEL_*` IDs verified on OpenRouter that morning; ZDR endpoints checked
- [ ] Mock calendar enabled as fallback (`CALENDAR_PROVIDER=mock`)
- [ ] Recorded-source MP4 loaded; backup video in another tab
- [ ] Laptop on power, other apps closed, notifications off, browser zoom set for the projector

## 2. Environment variables {#environment-variables}

See `.env.example` at the repo root. Never commit `.env`.

| Variable | Example | Purpose |
|---|---|---|
| `APP_ENV` | `local` | `local` \| `staging` \| `prod` |
| `APP_BASE_URL` | `http://localhost` | SPA origin (CORS, redirects) |
| `MIGRATIONS_DATABASE_URL` | `postgresql+asyncpg://desktwin_owner:...@postgres:5432/desktwin` | Alembic only (table owner) |
| `DATABASE_URL` | `postgresql+asyncpg://app_rw:...@postgres:5432/desktwin` | API (non-owner, subject to RLS) |
| `WORKER_DATABASE_URL` | `postgresql+asyncpg://worker_rw:...@postgres:5432/desktwin` | Arq worker (cross-user jobs) |
| `DATABASE_URL_AGENT_RO` | `postgresql+asyncpg://agent_ro:...@postgres:5432/desktwin` | Agent `run_sql` role |
| `REDIS_URL` | `redis://redis:6379/0` | Cache, rate limits, pub/sub |
| `ARQ_REDIS_URL` | `redis://redis:6379/1` | Job queue (separate DB) |
| `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` | PEM (Ed25519) | Access tokens |
| `TOKEN_ENCRYPTION_KEY` | Fernet key | **Demo only**: calendar token encryption |
| `KMS_KEY_ID` | `projects/.../cryptoKeys/...` | [Target] envelope encryption |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | | OIDC + Calendar |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | | [Target] OIDC + Graph |
| `CALENDAR_PROVIDER` | `google` | `google` \| `microsoft` \| `mock` |
| `OPENROUTER_API_KEY` | `sk-or-...` | LLM gateway |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | |
| `MODEL_ROUTER` | `meta/muse-ember` | Verified 2026-12-05 (8/8 routing, 1.5 s) |
| `MODEL_AGENT` | `openai/gpt-6.2-sol` | Verify ID |
| `MODEL_AGENT_FALLBACKS` | `anthropic/claude-fable-5.2,meta/muse-ember` | Comma-separated |
| `MODEL_NUDGE` | `meta/muse-ember` | Verify ID + ZDR |
| `MODEL_NUDGE_FALLBACKS` | `openai/gpt-6-luna` | |
| `MODEL_INSIGHT` | `meta/muse-glimmer-30b` | Background job; ~13 s latency is fine there |
| `MODEL_INSIGHT_FALLBACKS` | `openai/gpt-6.2-sol` | |
| `MODEL_JUDGE` | `google/gemini-4-neon` | Evals only |
| `LLM_REQUIRE_ZDR` | `true` | Adds `provider.zdr` to user-data calls |
| `LLM_DAILY_BUDGET_USD` | `20` | Global spend guard |
| `EMBED_SERVICE_URL` | `http://embed:8080` | [Target] |
| `SENTRY_DSN` | | [Target] |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | | [Target] |
| `K_ANONYMITY_MIN` | `5` | Floor for orgs (cannot go lower) |

## 3. Staging / production [Target]

### Topology
- Managed Kubernetes (or a managed container platform) in a Turkey or EU region ([data residency](security-privacy.md#data-residency)).
- Deployments: `web` (static, CDN in front), `api` (HPA on CPU + SSE connections, min 2), `worker` (HPA on queue depth, min 1), `scheduler` (1 replica, leader lock), `embed` (CPU, min 1).
- Managed PostgreSQL with TimescaleDB + pgvector support (or self-managed Timescale on a VM with streaming replica); PITR enabled.
- Managed Redis: two instances (cache/pub-sub with `allkeys-lru`; queue with `noeviction`).
- Ingress: cloud load balancer → NGINX ingress (SSE: `proxy_buffering off`, read timeout 1 h).
- Secrets: cloud secret manager; KMS for envelope encryption.
- IaC: Terraform modules per environment; Helm charts per service.

### CI/CD
1. PR: lint, tests, compliance, security ([testing.md](testing.md#5-ci-pipeline-github-actions)).
2. Merge to `main`: build images (tag = git SHA), push, deploy to **staging**, run migrations (Alembic, expand-then-contract), smoke E2E.
3. Tag `vX.Y.Z`: promote the same images to **prod** with a canary (10% → 100% over 30 min, auto-rollback on 5xx or latency SLO breach).
4. Migrations are backward compatible for one release.

### Backups and DR
| Item | Policy |
|---|---|
| Postgres | PITR 7 days + daily snapshot 30 days, encrypted, cross-zone |
| Restore drill | Monthly to staging |
| Redis | No backup needed (ephemeral by design, [ADR 0006](adr/0006-redis-is-ephemeral.md)) |
| RPO / RTO | 15 min / 4 h |

## 4. Runbook

| Symptom | Check | Action |
|---|---|---|
| Nudges not arriving | `/readyz`; Redis up? SSE connections metric | Restart api pods; clients fall back to polling automatically |
| Agent answers fail | OpenRouter status; fallback usage metric; `upstream_unavailable` rate | Switch `MODEL_AGENT` to a fallback via config; redeploy |
| Grounding failure spike | Langfuse traces for recent failures; prompt version | Roll back the prompt version |
| Ingest lag | Postgres CPU/locks; batch sizes | Scale api; check Timescale compression jobs |
| LLM spend alert | Spend by user | Tighten per-user `llm` limit; check for abuse |
| Calendar sync errors | Provider error codes; token expiry | Refresh tokens; notify the user to reconnect |
| Data breach suspected | — | Follow [security-privacy.md §6](security-privacy.md#6-incident-response) |
