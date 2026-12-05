# Testing strategy

The bar differs by phase. **Hackathon:** the tests that protect the live demo and the claims we make on stage. **Pilot/production:** the full pyramid below.

---

## 1. Test pyramid

| Layer | Tooling | Scope | Hackathon | Pilot bar |
|---|---|---|---|---|
| Unit (TS) | Vitest | `posture.ts`, `blink.ts`, `rppg/pos.ts`, `aggregate.ts`, trigger rules | POS on a synthetic sine (1.2 Hz → 72 bpm ± 1); blink hysteresis | ≥ 80% lines in `sensing/` |
| Unit (Python) | pytest | bandit, receptivity rules, grounding check, metric registry → SQL | Grounding check cases; bandit update; receptivity rules | ≥ 80% lines in `nudges/`, `agent/`, `semantic/` |
| Integration | pytest + testcontainers (Postgres+Timescale, Redis) | API endpoints against real DB, RLS, Redis keys | Ingest + metrics query + nudge evaluate happy paths | All endpoints in [api.md](api.md) |
| Contract | `openapi-typescript` diff in CI | Generated types match OpenAPI | — | Fails CI on drift |
| E2E | Playwright (Chromium, fake camera via `--use-file-for-fake-video-capture`) | Calibrate → slouch clip → nudge card; ask → answer with chips | One smoke test with the recorded clip | Core user journeys US-1..US-8 |
| LLM evals | `/evals` suites ([ai.md](ai.md#evaluation)) | Numeric accuracy, rubric, router, nudge tone | Run once, freeze numbers for the deck | Nightly; release gates |
| Performance | k6 (API), Chrome perf panel (client) | Ingest throughput, decision latency, CPU | Demo laptop CPU check | NFRs in [architecture.md](architecture.md#1-goals-and-constraints) |
| Security | gitleaks, pip-audit, pnpm audit, Trivy, ZAP baseline | Secrets, deps, images, headers | gitleaks | All, in CI |

## 2. Must-have tests (write these even in the hackathon)

1. **POS correctness:** a synthetic RGB trace with a 1.2 Hz component + noise → 72 ± 2 bpm and SQI above threshold; pure noise → `pulse_valid = false`.
2. **Grounding check:**
   - answer with a number not in any tool result → fail;
   - percentage expressed as 0.41 vs 41 → pass;
   - recommendation without a citation → fail;
   - banned term in `answer_text` → fail;
   - Turkish decimal comma ("41,5") → parsed correctly.
3. **RLS isolation:** connected as `app_rw` and as `agent_ro` (never the owner role) with `app.user_id` = A, every user table and every `v_*` view returns zero rows of user B; with `app.user_id` unset, they return zero rows and no error; `agent_ro` cannot read `metrics_hourly` directly.
4. **Consent enforcement:** ingest with `pulse_bpm` and no `sensing_health` consent → 403.
5. **Receptivity:** in a meeting → `suppress(in_meeting)`; within cooldown → `suppress(cooldown)`; 9th nudge of the day → `suppress(daily_cap)`.
6. **Bandit:** after 50 simulated pulls where arm X succeeds at 0.7 and arm Y at 0.3, X's posterior mean > Y's and X is chosen > 60% of the time; `none` stays ≈ 15%.
7. **k-anonymity:** org aggregate with 4 consenting users → cell omitted / 422.

## 3. Compliance checks {#compliance-checks}

A CI job fails the build if banned terms appear in prompts, UI strings, nudge templates or API field names. Allowed: a **path allowlist** (files that must contain the words, such as the agent prompt that forbids them, the grounding checker's term list, and guideline passages that quote sources) plus lines carrying an inline `compliance-allow` marker, and the `self_reported_stress` field.

```bash
# scripts/check-banned-terms.sh
set -euo pipefail
hits=$(rg -n -i \
  --glob '!docs/**' --glob '!**/*.test.*' \
  --glob '!apps/api/desktwin/agent/prompts/**' \
  --glob '!apps/api/desktwin/agent/grounding.py' \
  --glob '!packages/corpus/**' \
  -e '\bstress(ed)?\b' -e '\bburnout\b' -e '\bmood\b' -e '\bemotion' \
  -e 'tükenmişlik' -e '\bduygu' -e 'ruh hali' -e '\bstres\b' \
  apps/ packages/ | rg -v 'self_reported_stress|compliance-allow' || true)
if [ -n "$hits" ]; then echo "$hits"; echo "Banned terms found (see docs/testing.md#compliance-checks)"; exit 1; fi
```

Allowlisted files are still reviewed in PRs: the prompt may only use these words to forbid them, and corpus passages may only use them when quoting a source verbatim.

Also checked in CI:
- No endpoint or schema accepts image/video payloads (OpenAPI scan for `format: binary` outside `/me/export` downloads).
- The sensing worker has no `fetch`/`XMLHttpRequest`/`WebSocket` usage (lint rule `no-restricted-globals` in `apps/web/src/sensing/**`).

## 4. Test data
- `seed.py` generates two synthetic personas × 14 days (minute rows, meetings, nudges with outcomes) with fixed random seeds. Persona "Elif" responds best to `microbreak_walk`, persona "Murat" to `eye_20_20_20` (gap ≥ 0.2).
- No real user data in any test or fixture. Recorded video clips used for E2E are of consenting team members and never committed if they show a face; use `git lfs` in a private bucket or generate a synthetic clip.

## 5. CI pipeline (GitHub Actions)

| Job | Runs | Blocks merge |
|---|---|---|
| `lint` | ruff, mypy (strict on `desktwin/`), eslint, tsc `--noEmit`, prettier check | Yes |
| `test-py` | pytest with testcontainers | Yes |
| `test-web` | vitest | Yes |
| `compliance` | banned terms, worker network lint, OpenAPI image scan | Yes |
| `security` | gitleaks, pip-audit, pnpm audit (high+), Trivy on images | Yes (high/critical) |
| `e2e` | Playwright smoke with fake camera | Pilot: yes; hackathon: advisory |
| `evals-nightly` | `agent_numeric` (sample of 10), `router` | Alerts only |
