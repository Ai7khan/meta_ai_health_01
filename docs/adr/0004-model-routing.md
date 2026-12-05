# 0004. Model routing

Date: 2026-12-05 · Status: Accepted

## Context
The hackathon brief prefers Meta's Muse Glimmer "wherever possible" but allows other models "where your use case requires". On Artificial Analysis, Glimmer scores below its class median (index 6 vs 11 on v5), with an 82% hallucination rate on AA-Omniscience and about 13 s to first token. A health agent that must not invent numbers needs a stronger model.

## Decision
All calls go through OpenRouter with model IDs in config ([deployment.md](../deployment.md#environment-variables)).

| Role | Model (verify IDs on OpenRouter) | Why |
|---|---|---|
| Agent (tool calling, analysis, answers) | `openai/gpt-6.2-sol` | Strong reasoning at about $1/task |
| Router / scope guard | `meta/muse-ember` | 8/8 on the routing test at 1.5 s median |
| Nudge wording | `meta/muse-ember` → fallback `openai/gpt-6-luna` | Fast, cheap, tools + structured output |
| Daily insight (background) | `meta/muse-glimmer-30b` → fallback `openai/gpt-6.2-sol` | Latency irrelevant; grounding check removes unbacked numbers |
| LLM-as-judge (evals) | `google/gemini-4-neon` or `anthropic/claude-fable-5.2` | Different family from the agent, so no self-grading |
| Embeddings, reranking | Self-hosted EmbeddingGemma-300m, bge-reranker-v2-m3 | Health-derived captions stay on our servers |
| Deck visuals | `meta/muse-image` | Recommended by the brief; no user data |

Details: [ai.md](../ai.md).

### Revision 2026-12-05 14:30 (smoke test)
The first version put Glimmer on the router. Measured: Glimmer routed 8/8 correctly but with **12.9 s median / 19 s max latency**, which would stall every agent question. Ember routed 8/8 at 1.5 s. The router moved to Ember, and Glimmer moved to the daily insight background job. All five IDs exist on OpenRouter with zero-data-retention endpoints. Both Meta models always reason; they need `reasoning.effort = low` and `max_tokens` ≥ 1500.

## Consequences
- Meta models have real, visible roles (router, nudges, daily insight, visuals) without a slow model on any interactive path.
- Every call carrying user data sets `provider: {zdr: true, require_parameters: true}`. If a model has no zero-data-retention endpoint, it receives only de-identified aggregates or is swapped.

## Alternatives considered
- **Glimmer as the core agent:** rejected on benchmark evidence and latency.
- **One model for everything:** simpler, but costlier for nudges and self-grading in evals.
