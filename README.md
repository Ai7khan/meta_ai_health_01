# DeskTwin

> **A2: Health & Wellbeing** · Meta & YTU Startup House Student Hackathon 2026
> "DeskTwin" is a working name.

**Your webcam already sees how you work. DeskTwin turns that into breaks your body and your calendar agree on, without the video ever leaving your laptop.**

DeskTwin is a web app for people who work at screens all day. It uses only the laptop webcam, processed **on the device**, to notice posture drift, low blinking and long sessions. Then it:

- sends **one well-timed micro-break** (never during meetings), with a "why" line and a cited source;
- **learns which break works for you**, measured by the camera in the minutes afterwards;
- answers questions about your own patterns and **books breaks into your calendar**. Every number in an answer is checked against your data.

**What it doesn't do:** it sends no video or images anywhere. It infers no emotion, stress, mood or burnout from your face (EU AI Act Art. 5(1)(f)). It makes no medical claims; the pulse reading is a wellness estimate.

---

## Quick start

```bash
cp .env.example .env                       # only OPENROUTER_API_KEY is required locally
docker compose up -d --build
docker compose exec api python -m desktwin.scripts.migrate   # runs Alembic as the owner role
docker compose exec api python -m desktwin.scripts.seed --allow-unreviewed   # local only, until corpus passages are reviewed
# then browse to http://localhost (camera works on localhost without TLS), allow the camera, calibrate
```

Local mode derives dev-only JWT and encryption keys automatically. Staging and prod refuse to start without real keys. Port 80 busy? Set `HTTP_PORT=8080` in `.env`.

### Develop with hot reload

```bash
docker compose up -d postgres redis                  # Postgres on localhost:5433, Redis on :6379
cp apps/api/.env.local.example apps/api/.env.local   # localhost URLs for native runs
cd apps/api && uv sync && uv run python -m desktwin.scripts.migrate && uv run uvicorn desktwin.main:app --reload
cd apps/web && pnpm install && pnpm dev               # http://localhost:5173, proxies /api to :8000
```

Details, environment variables and troubleshooting: [docs/deployment.md](docs/deployment.md).

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (video stays here)"]
    CV[MediaPipe + POS rPPG<br/>Web Worker] --> UI[React SPA]
    UI <--> IDB[(IndexedDB outbox)]
  end
  UI -->|minute metrics, REST| API[FastAPI]
  API -->|SSE nudges| UI
  API --> PG[(Postgres<br/>TimescaleDB + pgvector)]
  API --> RD[(Redis)]
  WK[Arq worker] --> PG
  WK --> RD
  API --> OR[OpenRouter]
  API --> CAL[Google Calendar]
```

- **Client:** React + TypeScript + Vite; MediaPipe Face/Pose landmarkers and a POS pulse estimator in a Web Worker; Dexie offline outbox.
- **Backend:** FastAPI (Python 3.12), Arq workers, PostgreSQL 16 with TimescaleDB (time series) and pgvector (similar-episode search), Redis 7 (queue, rate limits, pub/sub, idempotency, caches).
- **Interaction:** REST for client → server, Server-Sent Events for server → client.

Full spec: [docs/architecture.md](docs/architecture.md) · interaction flows: [docs/design.md](docs/design.md) · API: [docs/api.md](docs/api.md) · data model: [docs/data-model.md](docs/data-model.md).

## Model Usage

All LLM calls go through **OpenRouter**, with zero data retention required on calls that carry user data. Numbers are always computed in code (SQL over a semantic layer); models choose tools, explain results, and phrase nudges. A deterministic **grounding check** rejects any answer whose numbers don't match a tool result or whose advice isn't cited.

| Model | Role in the product | Techniques |
|---|---|---|
| **Meta Muse Ember** (`meta/muse-ember`) | (1) Router and scope guard: classifies each question (data / coach / out of scope / red flag) and its language before the agent runs. (2) Writes each nudge in Turkish or English, paraphrasing only an approved, sourced instruction | Structured output (strict JSON schema), retrieval (guideline corpus), template fallback |
| **Meta Muse Glimmer** (`meta/muse-glimmer-30b`) | Writes the daily insight in a background job, from code-computed metrics; every number is checked against its source query | Structured output, grounding check |
| **OpenAI GPT-6.2 Sol** (`openai/gpt-6.2-sol`) | The agent: tool-calling loop over the user's own metrics, similar past episodes, guidelines and free calendar slots; proposes calendar breaks | Tool calling, structured output (`AgentAnswer` with claims linked to query IDs), retrieval |
| **Google Gemini 4 Neon** (`google/gemini-4-neon`) | Judge for evaluations (different model family from the agent) | Boolean rubric scoring, structured output |
| **Meta Muse Image** | Concept visuals for the pitch deck (no user data) | Image generation |
| **MediaPipe Face/Pose Landmarker** (on-device) | Head pose, blink blendshapes, shoulder landmarks | Runs in the browser; no data leaves the device |

Why Glimmer isn't the core agent: it benchmarks below its class median on Artificial Analysis, and in our own test it took 13 s per call (vs 1.5 s for Ember) with equal routing accuracy. So it runs where latency doesn't matter, and a stronger model does the interactive reasoning. The brief allows this "where your use case requires". Model IDs live in `.env` and must be verified on OpenRouter. Full routing, prompts, tools and evals: [docs/ai.md](docs/ai.md).

## Documentation

| Doc | Contents |
|---|---|
| [PRD](docs/PRD.md) | Problem, personas, user stories, metrics, business model |
| [Plan](docs/plan.md) | Hackathon hour-by-hour plan, pilot and production roadmap, pitch flow |
| [Architecture](docs/architecture.md) | C4 diagrams, full tech stack, Redis usage, scaling, reliability |
| [Design](docs/design.md) | Client ↔ backend sequence diagrams, state machines, UX |
| [API](docs/api.md) | REST + SSE contracts and schemas |
| [Data model](docs/data-model.md) | Postgres DDL, Redis keyspace, client storage, retention |
| [AI](docs/ai.md) | Model routing, agent, grounding, retrieval, bandit, evals |
| [Sensing](docs/sensing.md) | On-device posture, blink and pulse algorithms |
| [Security & privacy](docs/security-privacy.md) | EU AI Act, KVKK, GDPR, threat model, DPIA |
| [Testing](docs/testing.md) | Test strategy, compliance checks, CI |
| [Deployment](docs/deployment.md) | Compose, env vars, production topology, runbook |
| [Competitors](docs/competitors.md) | Landscape, feature matrix, differentiation |
| [ADRs](docs/adr/README.md) | Architecture decisions |

## Screenshots

_Added at the end of the hackathon._

## Team

| Name | Role |
|---|---|
| _TBD_ | Backend lead |
| _TBD_ | Frontend + sensing |
| _TBD_ | AI engineer |
| _TBD_ | Product / pitch |

## License

[MIT](LICENSE)
