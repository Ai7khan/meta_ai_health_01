# Architecture Decision Records

Each ADR records one decision, the context that forced it, and its consequences. Status values: `Proposed`, `Accepted`, `Superseded by NNNN`.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-backend-required.md) | A server backend is required (reverses "browser-only") | Accepted |
| [0002](0002-postgres-source-of-truth.md) | Postgres (TimescaleDB + pgvector) is the source of truth; DuckDB dropped | Accepted |
| [0003](0003-on-device-physical-only-sensing.md) | On-device sensing, physical signals only, no emotion inference | Accepted |
| [0004](0004-model-routing.md) | Model routing: strong model for the agent, Muse Glimmer for bounded tasks | Accepted |
| [0005](0005-sse-for-server-push.md) | SSE for server→client push, REST for client→server | Accepted |
| [0006](0006-redis-is-ephemeral.md) | Redis holds only ephemeral state | Accepted |

Template for new ADRs:

```markdown
# NNNN. Title
Date: YYYY-MM-DD · Status: Proposed
## Context
## Decision
## Consequences
## Alternatives considered
```
