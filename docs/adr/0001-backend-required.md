# 0001. A server backend is required

Date: 2026-12-05 · Status: Accepted

## Context
Earlier advice was to run everything in the browser (no Python backend) to make "0 bytes leave the device" literally true. Three requirements make that impossible for a real product:

1. **LLM API keys** (OpenRouter) cannot ship to the browser. Any key in client code is public.
2. **Calendar OAuth refresh tokens** (Google, Microsoft) must be stored server-side, encrypted.
3. **Team aggregates with k-anonymity** need a trusted party that sees many users' rows and releases only cells with at least k users.

## Decision
Run a backend (FastAPI + Arq workers) with Postgres and Redis. **Video, frames, landmarks and RGB traces still never leave the device.** The wire carries only minute-level aggregates (see [data-model.md](../data-model.md#minute_metrics)).

## Consequences
- The privacy claim changes from "nothing leaves the device" to **"no video or images leave the device; only minute-level physical metrics, with your consent"**. The UI privacy panel must say exactly this.
- Minute metrics include a pulse estimate, which is health data (KVKK special category, GDPR Art. 9). We need explicit consent, encryption and retention limits ([security-privacy.md](../security-privacy.md)).
- One more deployable: acceptable, Docker Compose covers the demo.

## Alternatives considered
- **Browser-only with a user-supplied API key:** unusable for non-technical users and impossible for B2B.
- **Serverless proxy only for the LLM:** still needs token storage and aggregation, so it ends up as a backend anyway.
