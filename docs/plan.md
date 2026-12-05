# Delivery plan

Three phases: **Phase 0 (hackathon, now → Dec 6 13:00)**, **Phase 1 (pilot, 8 weeks)**, **Phase 2 (production, months 3–9)**. Phase 0 is concrete and hour-by-hour; the rest is milestone-level.

Scope sources: [PRD.md](PRD.md) (what and why) · [architecture.md](architecture.md) ([Demo] vs [Target] tags) · [ai.md](ai.md) · [sensing.md](sensing.md).

---

## Phase 0: Hackathon (Sat Dec 5 14:00 → Sun Dec 6 13:00)

### 0.1 Fixed deadlines (from the organisers' brief)
| When | What |
|---|---|
| Sat 20:00–21:00 | **Checkpoint #2**: the P0 flow must run end to end |
| Sun 10:00–13:00 | Final checkpoint |
| **Sun 13:00** | **Submission**: public GitHub repo (open-source licence, README with **Model Usage** section), 8–15 slide deck (cover says "A2: Health & Wellbeing") |
| Sun 14:00–17:00 | 5-min pitch + 5-min Q&A, **live demo required** (screenshots/mockups don't count) |

### 0.2 Roles (adapt to team size)
| Role | Owns |
|---|---|
| **A: Backend lead** | Compose stack, Postgres schema + seed, ingest, semantic layer, nudge API, bandit, Arq jobs |
| **B: Frontend + sensing** | SPA, sensing worker (MediaPipe, posture, blink, POS), calibration, dashboard, nudge card |
| **C: AI engineer** | OpenRouter client, router + agent loop + tools, grounding check, guideline corpus, evals |
| **D: Product / pitch** | Deck, market numbers, competitor slide ([competitors.md](competitors.md)), demo script, README, oximeter validation, backup video, Muse Image visuals |

With 3 people, D's work is split between A and C after 08:00 Sunday.

### 0.3 Definition of done for the demo
1. Calibrate on camera → slouch → posture trigger → a nudge card appears with a "why" line and a guideline source, worded by Ember.
2. Blink rate and pulse estimate shown live; pulse hidden when quality is low.
3. Ask: "Why was my afternoon rough, and fix tomorrow?" → visible tool trace → answer with claim chips and a citation → "Book 13:30 break?" → confirm → event appears in a real (or mock) calendar.
4. "What works for you" panel: bandit replay of two synthetic personas converging to different interventions (labelled synthetic).
5. Eval panel: agent vs numbers-in-prompt accuracy on seeded data; judge pass rate.
6. Privacy panel: minute rows sent today, 0 images.
7. `docker compose up` starts everything from a clean clone; README explains it.

### 0.4 Hour-by-hour

| Time | A: Backend | B: Frontend + sensing | C: AI | D: Product / pitch |
|---|---|---|---|---|
| **Sat 14:00–15:00** | ✅ Done before 14:00: monorepo skeleton, `compose.yaml` (api, worker, postgres `timescaledb-ha`, redis, web, caddy), DB roles, Alembic baseline, CI. Use the hour to start the schema migration early | Vite + React + Tailwind + shadcn scaffold; camera permission; worker boilerplate. **First test: focus another app for 3 min — does the frame loop keep running?** If not, plan the Document Picture-in-Picture window ([design.md §11.1](design.md#111-background-operation-the-main-v1-constraint)) | OpenRouter smoke test: Sol tool call + strict JSON, Glimmer router JSON, Ember latency, `/endpoints/zdr` check; record results | Public repo, MIT LICENSE, README skeleton; deck outline in brief's order; mentorship questions list |
| **15:00–17:00** | Migrations for `users, devices, calibrations, minute_metrics, nudges, bandit_arms, guidelines, agent_*, checkins, calendar_*`; `POST /telemetry/minutes`; dev login | MediaPipe Face + Pose in worker; head pitch, face scale, blink detector; overlay canvas | Guideline corpus: 30 passages (TR+EN) with `approved_instruction`; loader; FTS search | **14:30–18:00 mentorship**: validate pitch + business model; collect market sources |
| **17:00–19:00** | `seed.py`: 14 days × 2 personas of synthetic minute rows, meetings, nudges; semantic views `v_*` + `metrics.yaml`; `POST /metrics/query` | Calibration flow; posture drift + `posture_state`; minute aggregation; Dexie outbox → ingest | Agent loop (Sol) with `get_metric`, `compare_periods`, `search_guidelines`; `AgentAnswer` schema; SSE stream endpoint | Competitor slide from `docs/competitors.md`; problem + market slides |
| **19:00–20:00** | `POST /nudges/evaluate`: receptivity rules + Redis keys + bandit + Ember phrasing + template fallback; SSE `/events` | Local triggers → evaluate → nudge card; Today dashboard tiles | Grounding check (numbers, citations, banned terms) + one regeneration; router (Glimmer) + red-flag reply | Demo script v1; start Muse Image visuals |
| **20:00–21:00** | **Checkpoint #2: P0 flow end to end** (calibrate → slouch → nudge; ask → grounded answer) | ← | ← | Present at checkpoint; note feedback |
| **21:00–00:30** | `nudges.compute_outcome` Arq job + bandit update; `/nudges/stats`; Google Calendar adapter + mock ICS adapter; `find_free_slots`, `propose_break`, `/agent/actions/{id}/confirm` | POS rPPG + SQI gate + pulse tile; agent chat UI with tool trace, claim chips, action confirm | Evals: 30 templated questions, SQL ground truth, agent vs numbers-in-prompt runner; judge Boolean rubric | Business model + pricing slide; architecture slide (from architecture.md) |
| **00:30–03:00** | `episodes.detect` (posture_drift episodes) + `state_vec` + `search_episodes` | Trends page (14-day charts, meeting vs non-meeting); privacy panel; consent screen | Bandit replay script for 2 personas → "What works for you" data; nudge tone prompt tuning TR/EN | Sleep |
| **03:00–07:00** | Sleep (A and B alternate: one awake for bugs until 05:00) | Sleep | Sleep | **06:00** back: README Model Usage section, run instructions |
| **07:00–09:00** | Bug bash, error handling, fallbacks (model timeout → template; calendar fail → mock) | Polish: i18n TR/EN, empty states, loading states, accessibility pass | Run evals, freeze numbers for the deck; check banned-term grep on prompts + UI strings | Pulse validation with oximeter (3 people × 3 conditions) → MAE table |
| **09:00–10:00** | Clean-clone test: `git clone` → `docker compose up` → seed → demo | Recorded-source MP4 (good light, consented) and source switch | P2 if green: day-chart image → multimodal question; Glimmer local via Ollama | Deck full draft; rehearsal #1 |
| **10:00–11:00** | Final fixes only | Final fixes only | Final fixes only | Rehearsal #2 with live demo |
| **11:00** | **Code freeze** | | | |
| **11:00–12:30** | README screenshots, architecture diagram | Record **backup demo video** (full flow, 3 min) | Model Usage table matches running config; **README feature bullets match what actually runs** (any cut lines that fired, e.g. mock calendar, hold-still pulse, skipped evals, are stated) | Rehearsal #3, timing to 5:00; Q&A prep (incl. "do I have to keep a window open?") |
| **12:30–12:45** | **Submit**: repo public, deck uploaded, links checked from another account | | | |

### 0.5 Cut lines (in this order if behind)
1. 3D avatar, Ollama local Glimmer, day-chart vision question (P2): drop first.
2. `episodes` + `search_episodes`: drop; agent still works on metrics.
3. Real Google OAuth: use dev login + mock calendar (keep the confirm flow).
4. Pulse: show only in a "hold still" measure mode; remove from live tiles.
5. Never cut: grounding check, tool trace UI, consent + privacy panel, eval number, backup video.

### 0.6 Risk register (hackathon)
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Venue light breaks pulse | High | Medium | SQI gate hides it; recorded-source switch; validation table shows honest limits |
| Venue Wi-Fi blocks OAuth or is slow | Medium | High | Mock calendar adapter; phone hotspot; dev login |
| OpenRouter model slow or down | Medium | High | `models` fallback array; template nudges; cached eval results |
| Ember has no ZDR endpoint | Medium | Low | Swap to Luna or send de-identified aggregates only |
| MediaPipe pose fails (desk hides shoulders) | Medium | Medium | Face-only drift terms; position laptop for the demo |
| Laptop overheats / stutters | Medium | High | Pose at 5 fps, no 3D during demo, close other apps, power plugged in |
| Scope creep | High | High | Cut lines above; checkpoint gate at 20:00 |
| Jury asks "is this stress detection?" | High | Medium | Prepared answer: physical only by design (EU AI Act Art. 5(1)(f)) |

### 0.7 Five-minute pitch flow
| Time | Beat | On screen |
|---|---|---|
| 0:00–0:30 | Problem: two in three screen workers have eye-strain symptoms; musculoskeletal disorders are the EU's top work-related health problem; today's tools are blind timers or "emotion AI" now banned at EU workplaces | Cover "A2: Health & Wellbeing", one stat |
| 0:30–1:45 | **Live sensing**: calibrate, slouch, nudge fires with "why" + source; blink + pulse with quality badge; privacy panel "0 images sent" | Live app |
| 1:45–3:00 | **Agent with real tools**: question → tool trace → claim chips → citation → book break → calendar shows it | Live app |
| 3:00–3:40 | **Not a wrapper**: eval number (agent vs numbers-in-prompt), judge pass rate, "What works for you" bandit replay | Live app / eval panel |
| 3:40–4:30 | Business: B2B2C seats ($2–4/mo), OSGB channel under the 2013 display-screen regulation, AI-Act-safe design, competitor grid | 2 slides |
| 4:30–5:00 | Close: "Your webcam already sees how you work. We turn that into breaks your body and your calendar agree on, without the video ever leaving your laptop." | Closing slide |

Q&A prep: pulse accuracy (own MAE table + limits), surveillance concern (employee-owned data, k ≥ 5 aggregates, no emotion inference), why not Glimmer as core (benchmarks; it routes, Sol reasons, as the brief allows), why the bandit (causal against a randomized no-prompt control), how you make money, what's next.

---

## Phase 1: Pilot (8 weeks after the hackathon)

| Week | Milestone | Exit criteria |
|---|---|---|
| 1–2 | Harden Phase 0: tests to the [testing.md](testing.md) bar, CI, staging env, real OAuth (Google + Microsoft), KMS envelope encryption | CI green; security checklist items 1–10 done |
| 2–3 | Legal: DPIA, KVKK VERBİS check, privacy notice (aydınlatma metni), consent texts reviewed by counsel; wellness-claims review vs MDR | Signed-off documents |
| 3–4 | Tauri desktop tray app (background sampling, duty cycle 20 s every 3 min option) | Runs a full workday under 10% CPU |
| 4–8 | **Pilot with 1–2 employers via an OSGB**, 30–60 users | Weekly active ≥ 60%; nudge acceptance ≥ 35%; posture-in-range +10 pts vs week 1; NPS ≥ 30 |
| 6–8 | Embeddings + reranker service, Langfuse, Grafana dashboards | Retrieval eval recall@5 ≥ 0.9 |

## Phase 2: Production (months 3–9)

- Multi-tenant org admin, SSO (SAML/OIDC), billing (per-seat, Stripe/iyzico), invoicing in TRY/EUR.
- Kubernetes + Terraform in a Turkey or EU region per KVKK transfer rules; backups, PITR, DR drills.
- SOC 2 / ISO 27001 readiness; penetration test.
- OSGB partner portal (aggregates across client companies, compliance reports for the display-screen regulation).
- Research track: validated posture model with side-camera ground truth; FacePhys evaluation; outcome study with an academic partner (YTU).
- Integrations: Slack/Teams status (auto-suppress nudges in calls), Microsoft Viva/Google Workspace add-ons.

---

## Tracking
- Issues: GitHub Issues with labels `P0`, `P1`, `P2`, `area/*`.
- Branches: `main` protected; short-lived `feat/*` branches; squash merge (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
- During the hackathon: commit to `main` directly only if the whole team agrees; otherwise PRs with one quick review.
