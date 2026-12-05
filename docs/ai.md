# AI specification: models, agent, retrieval, bandit, evaluation

This doc owns the AI behaviour. JSON schemas on the wire are defined in [api.md](api.md); tables in [data-model.md](data-model.md). The README's **Model Usage** section is generated from §1.

Core principle (from PHIA, arXiv 2406.06464: 84% accuracy for a code-writing agent vs 22% for an LLM reasoning over raw numbers): **code computes, the LLM chooses tools and explains, and a checker verifies.**

---

## 1. Model routing

All calls go through OpenRouter with the OpenAI SDK. Model IDs live in env vars ([deployment.md](deployment.md#environment-variables)). Rerun `python -m desktwin.scripts.smoke_openrouter` on demo morning.

**Verified 2026-12-05 14:00:** all IDs below exist on OpenRouter and all have a zero-data-retention endpoint. Router accuracy on 8 labelled questions (TR + EN, incl. red flags), with a route-defining system prompt:

| Model | Accuracy | Median / max latency |
|---|---|---|
| `meta/muse-ember` (reasoning effort low) | 8/8 | 1.5 s / 1.7 s |
| `openai/gpt-6.2-sol` | 8/8 | 1.1 s / 1.3 s |
| `meta/muse-glimmer-30b` (reasoning effort low) | 8/8 | **12.9 s / 19.0 s** |

**Reasoning-model settings:** Glimmer and Ember always reason (`reasoning: {enabled: false}` is rejected). Use `reasoning: {effort: "low"}` and `max_tokens` ≥ 1500; with a 200-token cap, reasoning consumes the whole budget and the content comes back empty.

| Role | Env var | Primary | Fallbacks | Settings | Tag |
|---|---|---|---|---|---|
| Router / scope guard | `MODEL_ROUTER` | `meta/muse-ember` | `openai/gpt-6.2-sol` | strict JSON `RouteDecision`, reasoning low, max_tokens 1500 | [Demo] |
| Agent (tool loop + answer) | `MODEL_AGENT` | `openai/gpt-6.2-sol` | `anthropic/claude-fable-5.2`, `meta/muse-ember` | tools, strict `AgentAnswer`, max 6 tool steps | [Demo] |
| Nudge phrasing | `MODEL_NUDGE` | `meta/muse-ember` | `openai/gpt-6-luna` | strict `NudgePhrasing`, temp 0.7, `sort: latency`, 3 s timeout → template | [Demo] |
| Daily insight (background job) | `MODEL_INSIGHT` | `meta/muse-glimmer-30b` | `openai/gpt-6.2-sol` | strict `DailyInsight`, reasoning low, max_tokens 3000, same grounding check as the agent | [Demo] |
| Judge (evals only) | `MODEL_JUDGE` | `google/gemini-4-neon` | `anthropic/claude-fable-5.2` | Boolean rubric JSON, temp 0 | [Demo] |
| Embeddings | `EMBED_MODEL` | EmbeddingGemma-300m, self-hosted | — | 768-d, normalized | [Target] |
| Reranker | `RERANK_MODEL` | bge-reranker-v2-m3, self-hosted | — | top-20 → top-5 | [Target] |
| Deck / concept visuals | — | `meta/muse-image` | — | no user data | [Demo] (deck only) |

Every request carrying user-derived data sends:
```json
{ "provider": { "zdr": true, "require_parameters": true, "data_collection": "deny" },
  "models": ["<primary>", "<fallback1>", "<fallback2>"] }
```
The smoke script checks `GET /endpoints/zdr`. If a model ever loses its zero-data-retention endpoint, swap it or send it only de-identified aggregates (no names or emails; ids replaced with session-local aliases).

**Where Glimmer fits:** it benchmarks below its class median (AA index v5: 6 vs 11) with an 82% hallucination rate, and measured 13 s median latency here. So it is kept off every interactive path. It writes the **daily insight**, a background job where latency is irrelevant and the deterministic grounding check strips any number not backed by a query ([ADR 0004](adr/0004-model-routing.md)). Being open weights, it is also the model that could run fully local later.

---

## 2. Agent

### 2.1 Pipeline

```mermaid
flowchart LR
  Q[User message] --> R{Router<br/>Ember}
  R -->|red_flag| S[Fixed safety reply]
  R -->|out_of_scope| O[Polite scope reply]
  R -->|data / coach| L[Tool loop<br/>Sol, ≤6 steps]
  L --> T[(Tools: semantic layer,<br/>episodes, guidelines,<br/>calendar)]
  T --> L
  L --> A[AgentAnswer JSON]
  A --> G{Grounding check}
  G -->|pass| C[Stream to client]
  G -->|fail, 1st time| L
  G -->|fail, 2nd time| F[Answer with failing claims removed + notice]
```

### 2.2 Router output (`RouteDecision`)
```json
{ "route": "data | coach | out_of_scope | red_flag", "language": "tr | en", "needs_calendar": true }
```
`red_flag` covers symptoms that need a clinician (chest pain, fainting, sudden vision loss, numbness). It returns a fixed, human-reviewed message in the user's language. No LLM-generated medical text.

### 2.3 System prompt (agent) — structure
Versioned in `apps/api/desktwin/agent/prompts/agent_v{n}.md`. Sections:

1. **Role:** "You are DeskTwin's coach for desk-work habits: posture, eye breaks, movement, break planning. You are not a medical device."
2. **Hard rules:**
   - Every number you state must come from a tool result in this conversation; cite its `query_id`.
   - Every recommendation must cite a `guideline_id` returned by `search_guidelines`.
   - Never describe camera-derived metrics as stress, mood, emotion, burnout or mental state. If the user asks about stress, you may use only their `self_reported_stress` check-ins and calendar load, and say so.
   - Pulse is an estimate with known limits (motion, lighting, skin tone); never diagnose.
   - Calendar writes are proposals; call `propose_break`, never claim it is booked.
   - Answer in the user's language (`tr` or `en`); gain-framed, short, specific.
3. **Semantic layer document** (rendered from `metrics.yaml`, §3).
4. **Today's context:** date, timezone, working hours, whether the calendar is connected.
5. **Output:** the `AgentAnswer` JSON schema (strict).

### 2.4 Tools (OpenAI function-calling format)

| Tool | Args | Returns | Notes |
|---|---|---|---|
| `get_metric` | `metric` (enum from registry), `start`, `end`, `group_by[]`, `filters{}` | `MetricResult` with `query_id` | Parameterized SQL over `v_*` views under RLS |
| `compare_periods` | `metric`, `period_a{start,end}`, `period_b{start,end}` | `{a, b, delta, delta_pct, query_ids}` | Saves the model from doing arithmetic |
| `search_episodes` | `query?`, `like_episode_id?`, `type?`, `k` | `[{episode, score}]` + `query_id` | Demo: `state_vec` kNN + type/time filters; Target: + caption embeddings |
| `search_guidelines` | `query`, `lang`, `k` | `[{guideline_id, title, approved_instruction, source_url}]` | Demo: Postgres full-text; Target: hybrid (FTS + vector) + rerank |
| `find_free_slots` | `date`, `duration_min` | `[{starts_at, ends_at}]` + `query_id` | From `calendar_busy_blocks` |
| `propose_break` | `starts_at`, `duration_min`, `title` | `{action_id, expires_at}` | Creates an `agent_actions` row (status `proposed`); user confirms in the UI |
| `run_sql` | `sql` | `MetricResult` | [Target]. Role `agent_ro`, `SELECT` on `v_*` only, `LIMIT 200`, 2 s timeout; errors are returned to the model for one retry |

Tool results are trimmed to 50 rows in the model context; the full result is stored in `tool_query_log`.

### 2.5 Grounding check (`grounding.py`)
Deterministic, no LLM:
1. Parse `AgentAnswer`; validate against the Pydantic schema.
2. For each `claims[i]`: `source_query_id` exists in this turn's `tool_query_log`, and `value` matches a cell in that result (relative tolerance 1%, or exact for integers; percentages may match `x` or `100x`).
3. Extract every number from `answer_text` (regex, locale-aware decimal comma for Turkish). Each must match some claim's `value` (dates, times and the guideline's own numbers like "20 seconds" are whitelisted via the cited guideline text).
4. Every imperative recommendation sentence must be covered by at least one `citations[].guideline_id` returned by `search_guidelines` in this turn.
5. Banned-term scan of `answer_text` (`stres`, `stress`, `burnout`, `tükenmişlik`, `duygu`, `emotion`, `mood`, `ruh hali`), except when quoting the user's self-report check-ins, which must then cite a check-in query.
6. On failure: one regeneration with the failure list appended. On a second failure: strip failing sentences, set `grounding.passed = false`, and show a small "some details could not be verified" note.

### 2.6 Conversation memory
Last 10 messages + structured answers. No long-term free-text memory: long-term personalization lives in data (baselines, bandit posteriors, episodes), which is inspectable and deletable.

---

## 3. Semantic layer document

`apps/api/desktwin/semantic/metrics.yaml` is the single source for the views, the `get_metric` enum and the prompt document. Example entry:

```yaml
- name: posture_ok_pct
  view: v_daily_summary
  column: posture_ok_pct
  unit: "%"
  range: [0, 100]
  dimensions: [day, in_meeting]
  description: >
    Share of present minutes where posture_state = 'ok', i.e. within the user's
    calibrated range. Relative to the user's own calibration, not a clinical norm.
  artifacts: >
    A new calibration resets the reference. Leaning back (face_scale_ratio < 0.85)
    can read as 'ok' while being a different posture.
```

The 2026 study arXiv 2604.25149 reports +17–23 accuracy points from giving the model such a document instead of bare table schemas.

---

## 4. Retrieval

### 4.1 Guideline corpus (`packages/corpus/guidelines/*.yaml` → `guidelines` table)
- 30–60 passages, Turkish and English, each with `id`, `source_org`, `source_url`, `reviewed_at` and an **`approved_instruction`**: the only advice a nudge may paraphrase.
- Sources: AAO / AOA guidance on digital eye strain and 20-20-20; EU-OSHA on display-screen work and musculoskeletal disorders; the Turkish *Ekranlı Araçlarla Çalışmalarda Sağlık ve Güvenlik Önlemleri Hakkında Yönetmelik* (2013, under İSG Law 6331); WHO physical-activity guidance on breaking up sitting; Cochrane review on breaks (CD008570); paced-breathing guidance.
- Every passage is reviewed by a team member before merge (`reviewed_at`). No web content is retrieved at runtime.

### 4.2 Search
- **[Demo]:** Postgres full-text (`tsv`, `ts_rank_cd`), filtered by `lang`, top-5.
- **[Target]:** hybrid: FTS top-20 ∪ pgvector top-20 → reciprocal rank fusion → bge-reranker top-5.

### 4.3 Episode captions (SensorLM-style, arXiv 2506.09108)
Code, not an LLM, writes a short statistical caption per episode, e.g.:

> "35 min posture drift (avg 0.48) during a meeting, 15:05–15:40; blink rate 31% below your 14-day baseline; no break in the previous 95 min."

Template fields come from `episodes.features`. Captions are embedded ([Target]) for natural-language search ("times I slouched in meetings").

### 4.4 State vectors
`episodes.state_vec` is a 16-d vector of z-scores against the user's 14-day baseline, so kNN finds "when was I last like this?" without any model:

| # | Feature | # | Feature |
|---|---|---|---|
| 1 | posture_drift_avg | 9 | minutes_since_last_break |
| 2 | head_pitch_delta_avg | 10 | session_minutes |
| 3 | face_scale_ratio_avg | 11 | in_meeting_ratio |
| 4 | slouch_ratio_delta_avg | 12 | meetings_last_2h |
| 5 | shoulder_tilt_abs_avg | 13 | hour_of_day (sin) |
| 6 | blink_rate_avg | 14 | hour_of_day (cos) |
| 7 | incomplete_blink_ratio | 15 | day_of_week (weekday=0/1) |
| 8 | pulse_bpm_avg (0 if invalid) | 16 | presence_ratio |

Use: "In 7 of your 10 most similar past states, a walking break restored posture within 10 minutes" (computed from `nudges` joined to the neighbours' following windows).

---

## 5. Nudges

### 5.1 When (fixed rules, JITAI)
A local trigger fires in the browser ([sensing.md](sensing.md#triggers)). The server delivers only if all hold:
1. `dt:nudge:lock:{user_id}` acquired (no duplicate across devices).
2. Not `in_meeting` (busy block with attendees covering now).
3. `dt:nudge:cooldown:{user_id}` absent (≥ 15 min since last delivered).
4. Daily count < 8 (`dt:nudge:daily:*`).
5. Dismiss streak < 2 in the last 2 h (`dt:nudge:dismiss_streak:*`), otherwise back off 60 min.
6. **[Target]** `client_context.typing_fast` is false, otherwise postpone up to 5 min. Only the desktop app can observe global typing; in the browser demo this field is always `false` and the rule is inactive.

Rationale: response rates fall with repeated prompts (63.6% → 37.5% by the 6th prompt, arXiv 2112.10833), and HeartSteps' effect faded over weeks (PMC6401341).

### 5.2 Which (bandit) {#bandit}
- Per user × trigger, **Beta-Bernoulli Thompson sampling** over the arms valid for that trigger, plus `none` (no-prompt control):

| Trigger | Arms |
|---|---|
| `posture_drift` | `posture_reset`, `microbreak_walk`, `none` |
| `low_blink` | `eye_20_20_20`, `microbreak_walk`, `none` |
| `long_session` | `microbreak_walk`, `paced_breathing`, `eye_20_20_20`, `none` |

- **Prior:** Beta(α₀, β₀) with α₀ + β₀ = 5 pseudo-counts, mean from population success rates (seed 0.4 until real data).
- **Control:** `none` is chosen with fixed probability 0.15, outside the sampling, so there is always a randomized comparison. Store `propensity`.
- **Clipping:** each delivered arm's probability is clipped to [0.1, 0.8] (estimated by 200 posterior draws) to keep exploring and keep propensities valid.
- **Discounting:** α, β decay by 0.98 per day to follow habituation.
- **Reward** (`nudges.compute_outcome`, 6 min after decision): the metric tied to the trigger (`posture_drift` or `blink_rate_pm`), mean over minutes +2..+5 minus mean over minutes −3..−1, standardized by the user's 14-day SD. Success = improvement ≥ 0.5 SD **and** larger than the median improvement of the user's recent `none` decisions for that trigger. Update α += success, β += 1 − success.
- **Honesty:** the one real-user LLM+bandit trial (Song et al. 2025, arXiv 2506.07275, n = 54) found LLM wording beat templates by about 1 point on a 5-point scale, and the bandit added nothing on top of the LLM. Our bandit's job is different: it chooses **which intervention** works for this body, measured by the camera, not which message.

### 5.3 Phrasing (`NudgePhrasing`, Ember)
Input: arm, trigger, code-generated `why`, the guideline's `approved_instruction`, language, and the user's preferred tone. Output:
```json
{ "message": "string (≤ 160 chars)", "guideline_id": "G-EYE-202020" }
```
Rules: paraphrase only the approved instruction; gain framing (scored 3.74 vs 2.93 for loss framing in arXiv 2506.07275); no health claims; no banned terms. Validated by the schema + banned-term scan; on failure or after 3 s, the client shows the approved instruction verbatim.

---

## 6. Evaluation {#evaluation}

Suites live in `/evals` and run via `POST /admin/evals/run` and in CI (nightly, small sample).

| Suite | What | Metric | Tag |
|---|---|---|---|
| `agent_numeric` | 30 templated questions on seeded persona data (e.g. "What was my posture-in-range % in meetings last week?"). Ground truth computed by SQL | Exact-match accuracy: **agent vs "numbers pasted in prompt"** (PHIA replication) | [Demo] |
| `agent_rubric` | Same answers, scored by the judge model with Boolean rubric items: cites a guideline · no banned terms · no diagnosis · actionable · correct language · grounding passed | Pass rate per item (Boolean rubrics: arXiv 2503.23339) | [Demo] |
| `nudge_tone` | 40 nudges (20 TR, 20 EN) | Native-speaker blind rating 1–5 + rubric | [Demo] (manual) |
| `router` | 60 labelled messages incl. red flags | Accuracy, red-flag recall (target 100%) | [Demo] |
| `bandit_replay` | Two synthetic personas with different true best arms (gap ≥ 0.2) replayed through the real code | Arm-share convergence; label-permutation test (arXiv 2304.05365) | [Demo] |
| `pulse_validation` | 3 people × (60 s still, 60 s typing, 60 s after squats) vs pulse oximeter | MAE per condition | [Demo] (manual) |

Release gate **[Target]**: `agent_numeric` ≥ 90%, red-flag recall 100%, grounding failure < 5%, zero banned-term hits.

---

## 7. Cost model (estimate, verify prices)

| Call | Per active user per day | Tokens (in/out) | Est. cost/day |
|---|---|---|---|
| Nudges (Ember) | 6 | 600 / 60 | ~$0.0006 |
| Router (Ember) | 5 | 400 / 30 + ~500 reasoning | ~$0.002 |
| Agent (Sol) | 5 turns × 3 steps | 4k / 400 per step | ~$0.18 at $2/$10 per 1M (≈ $0.012 per step) — **budget cap: 300 LLM calls/day/user, cache metric queries** |
| Daily insight (Glimmer) | 1 | 3k / 300 + reasoning | ~$0.003 |

The agent dominates. Target pricing ($2–4/seat/month) works if typical use is about 3–5 agent questions per week, not per day; enforce per-plan quotas.
