# Contributing

## Workflow
1. Open or pick a GitHub issue (labels: `P0`/`P1`/`P2`, `area/web`, `area/api`, `area/ai`, `area/sensing`, `area/docs`).
2. Branch from `main`: `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
3. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat(api): add nudge evaluate endpoint`.
4. Open a PR; CI must be green (lint, tests, compliance, security). One review required (hackathon: a quick look from any teammate).
5. Squash merge.

## Local setup
See [docs/deployment.md](docs/deployment.md). Outside Docker:
```bash
# API
cd apps/api && uv sync && uv run uvicorn desktwin.main:app --reload
# Web
cd apps/web && pnpm install && pnpm dev
```

## Code standards
- **Python:** ruff (lint + format), mypy strict on `desktwin/`, Pydantic models for every request, response and LLM schema.
- **TypeScript:** strict mode, eslint, prettier; API types come only from `packages/api-types` (generated, never hand-edited).
- **Docs:** if you change an endpoint, a table or a Redis key, update [api.md](docs/api.md) / [data-model.md](docs/data-model.md) in the same PR. Significant decisions get an ADR in `docs/adr/`.

## Non-negotiables
- No code path sends frames, images, landmarks or RGB traces off the device. The sensing worker may not use network APIs (lint-enforced).
- No emotion, stress, mood or burnout inference or labels from camera, pulse or calendar data. CI checks for banned terms ([docs/testing.md](docs/testing.md#compliance-checks)).
- Every number an LLM shows must come from a tool result; never bypass the grounding check.
- No real personal data in tests, fixtures, screenshots or issues.
- No secrets in the repo; use `.env` (git-ignored).
