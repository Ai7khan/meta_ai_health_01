# LLM Selection and Routing via OpenRouter for an Agentic Health/Wellbeing Web App (Muse Glimmer's place in it)

Research date: 2026-12-05. All prices and scores were read on that date unless noted otherwise. Labels used below: "AA-verified" means measured independently by Artificial Analysis (AA); "Meta claim" means vendor-reported; "aggregator" means a third-party tracker. Fetches went through a summarising tool, so check exact numbers on the live pages before you put them on a slide.

## 1. What is Muse Glimmer (benchmarks, speed, price, context, availability), and is there a Muse Image model?

### Takeaway
Muse Glimmer is Meta's open-weights 30B dense multimodal model. It was released 2026-08-10 under Apache 2.0 and built for local, always-on agents. Its tool use and vision are strong for its size. It hallucinates heavily, and it sits far below frontier models on the current AA v5 index. Meta does not serve it through its own API, but OpenRouter offers it through DeepInfra and Together at about $0.30/$1.20 per 1M tokens. Muse Image does exist: it is Meta's image-generation model, at $0.01/image on the Meta Model API. Image generation is not core to this app.

### Cited Findings
**Identity and specs**
- Meta's first open-weights release since Llama 4 (16 months later). 30B-parameter dense model with a ~1.8B vision encoder. Apache 2.0, which AA calls Meta's most permissive licence so far (earlier releases used the Llama License). AA article dated 2026-08-10. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- Context window 128K plus extension. Hybrid attention (3 sliding-window layers per global layer), with a KV cache of ~1.8 GB at 128K. Weights are ~60 GB in BF16 or ~18 GB in 4-bit. Runs at full context on one H100, or 4-bit on an RTX 5090 or a high-spec MacBook. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- AA's model page lists 131k context and a knowledge cutoff of 2026-01-04. — [AA model page](https://artificialanalysis.ai/models/muse-glimmer)
- Meta positions it for "always-on local agents": reliable tool calling, state that persists across restarts, and self-managed memory over sessions lasting hours. Meta says it was distilled from Muse Spark. — [Meta dev page](https://dev.meta.ai/models/muse-glimmer/); distillation detail via search summary of [developer.meta.com](https://developer.meta.com/ai/models/muse-glimmer/)
- Accepts text and images, with native tool calling and separate reasoning output. Trained on data from 100+ languages (NVIDIA listing, as summarised by search). — [NVIDIA build](https://build.nvidia.com/meta/muse-glimmer-30b/modelcard)

**AA-verified benchmarks**
- Article (2026-08-10, the index version current then, v4.x): Intelligence Index **35** (high reasoning). GDPval-AA v2 953 Elo (human baseline 1,000). AA-Omniscience -33 with an **82% hallucination rate**. Tau3-Banking **24%**. Terminal-Bench v2.1 52%. MMMU-Pro (vision) **74%**. Openness Index 44. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- Peers in that article: Gemma 4 31B (Reasoning) scored 30. Kimi K2.5 scored 36 with roughly 33x more parameters. Qwen3.6 27B scored 38 (49% hallucination, Tau3 17%, Terminal-Bench 61%). Llama 4 Maverick scored 14. Muse Spark 1.2 (xhigh) scored 57. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- Strengths per AA: high intelligence for its size, permissive open weights, and a Tau3-Banking result that beats Qwen3.6 27B (17%) and Gemini 3.5 Flash-Lite (18%). Weaknesses: agentic knowledge work (GDPval) trails its peers, the hallucination rate is high, and Terminal-Bench trails Qwen3.6. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- **The current model page (index v5) shows Intelligence Index 6**, ranked #12 of 17 among open-weights models of 4B–40B, against a median of 11. Other figures there: output speed **95 tok/s**, TTFT **13.3 s** (median 7.84 s), $0.15 per index task, and 4.6 min per task. Evals: GPQA 83.5%, AA-LCR 83.3%, MMMU-Pro 74%, HLE 22.0%, τ³-Banking 23.5%, Terminal-Bench 2.1 51.7%, AA-Omniscience non-hallucination 16.43%, AutomationBench-AA 6.8%. — [AA model page](https://artificialanalysis.ai/models/muse-glimmer)
- CONFLICT and its likely explanation: index v5 (2026-10-27) swapped in harder, mostly private benchmarks: FrontierCode 2.0, Terminal-Bench-Science, HLE-Diamond, and AA-Omniscience v1.1 at 15% weight. It removed AA-LCR and SciCode, which were among Glimmer's best results. So 35 (August, v4.x) and 6 (v5) sit on different scales. The v5 article does not say whether scores were rescaled. — [AA v5 article](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
- AA pricing: $0.30 input / $1.20 output per 1M tokens, $0.21 blended, 87% cache discount. Providers listed: DeepInfra, Modular, Together AI. The page also says "No publicly available API", which contradicts its own provider list and is left unexplained. — [AA model page](https://artificialanalysis.ai/models/muse-glimmer)

**Meta-claimed benchmarks** (Glimmer high vs Gemma4-31B vs Qwen3.6-27B thinking)
- MCP Atlas 75.5 / 54.2 / 62.5. DeepSearch QA 74.6 / 61.7 / 71.1. SWE-Bench Verified 76.0 / 66.6 / 77.2. SWE-Bench Pro 51.2 / 36.9 / 50.2. OSWorld-Verified 65.9 / 58.5 / 75.6. CharXiv Reasoning 78.8 / 77.7 / 78.4. ScreenSpot Pro 75.4 / 75.9 / 76.1. AIME 2026 94.7 / 89.2 / 94.1. GPQA 83.5 / 85.7 / 84.2. AA-LCR 80.0 / 68.3 / 73.3. Safety: AgentDojo attack success 28.4% with utility 94.2. — [Meta dev page](https://dev.meta.ai/models/muse-glimmer/)

**Availability**
- At release, Meta did not serve Glimmer through its own API. Weights are on Hugging Face. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- Meta's page lists Hugging Face (transformers, llama.cpp, vLLM), Ollama, Unsloth, LM Studio, Fireworks, Together AI, and **OpenRouter**. — [Meta dev page](https://dev.meta.ai/models/muse-glimmer/)
- OpenRouter slug `meta/muse-glimmer-30b`. DeepInfra charges $0.30/$1.20, Together $0.35/$1.50 (a second Together entry shows $0.4375/$1.875), and one more provider is listed. Supported parameters include `tools`, `tool_choice`, `response_format`, `reasoning`, `reasoning_effort`, `seed`, and `logprobs`. A `:batch` variant also exists. — [OpenRouter model page](https://openrouter.ai/meta/muse-glimmer-30b); [batch variant](https://openrouter.ai/meta/muse-glimmer-30b:batch)

**Muse Image and the rest of the family**
- Muse Image is Meta Superintelligence Labs' first image-generation model. It was announced 2026-07-07, alongside a preview of Muse Video. It is a "reasoning" image model: paired with Muse Spark, it plans layout, can ground on web search, and blends visual references. — [Meta AI blog](https://ai.meta.com/blog/introducing-muse-image-muse-video-msl/) (via search summary)
- Developers have had access on the **Meta Model API** since 2026-08-25, at $0.01/image. OpenRouter also lists it (`meta/muse-image`). Meta's internal benchmarks place it behind GPT Image 2 on overall quality and ahead of Nano Banana 2 on editing. No standardised third-party table exists. — [DataCamp](https://www.datacamp.com/blog/meta-muse-image); [OpenRouter](https://openrouter.ai/meta/muse-image?view=api)
- Meta's model list also names Muse Wonder, Muse Spark 1.1/1.2/1.3, **Muse Ember**, Muse Spark Open, Muse Voice Transcribe, and SAM 3.1. — [Meta dev page](https://dev.meta.ai/models/muse-glimmer/)

### Inferences
- Glimmer is a reasonable choice for a narrow, schema-constrained, grounded task that uses tools or vision. It should never produce free-form health facts, given the 82% hallucination rate on AA-Omniscience.
- A TTFT of about 13 s at high reasoning is too slow for real-time nudges. If Glimmer is used in a live path, lower `reasoning_effort` or run it asynchronously.
- The strongest privacy story for a health app is that the weights are open, so the same model can run locally (Ollama or LM Studio) and webcam-derived data never has to leave the device.
- Muse Image could produce motivational or illustrative visuals at $0.01 each. It is optional and has no wellbeing-specific value.

### Gaps
- No AA per-provider throughput or latency for Glimmer on OpenRouter. The provider page was not fetched.
- I found no explicit Glimmer context length or modality list on OpenRouter. The fetched page only covered text chat.
- No Turkish-specific eval for Glimmer.
- The AA v5 article does not mention Glimmer, so the move from 35 to 6 is inferred from the methodology change rather than stated by AA.

## 2. Current top models (AA leaderboards and OpenRouter, Dec 2026): intelligence, tool use, structured output, speed, price

### Takeaway
On AA's current leaderboard, the top models are Claude Fable 5.2 (65), GPT-6.2 Astra (62), Gemini 4 Neon (62), Gemini 4 Carbon (60), and Claude Opus 5.5 (59). On price-performance, GPT-6.2 Sol (57, about $1/task) leads among frontier models. Among Meta models, **Muse Ember** (index 36 at $0.14/task, $0.10/$0.50 per 1M on OpenRouter, 1M context, multimodal) is the best cheap model, and it is clearly stronger than Glimmer for an API-served app.

### Cited Findings
**AA leaderboard snapshot.** The page carries no date, only "© 2026". Columns are index, cost per index task, and TTFT:
- Claude Fable 5.2 Max: 65, $26.54, 213 s. GPT-6.2 Astra Max: 62, $4.00. Gemini 4 Neon Xhigh: 62, $6.44, 60 s. Gemini 4 Carbon High: 60. Claude Opus 5.5 Max: 59, $10.04. **GPT-6.2 Sol Max: 57, $1.01, 131 s.** Claude Sonnet 5.5 Max: 55. Gemini 4 Hydrogen Xhigh: 54, $3.16, 44 s. GPT-6.1 Terra Max: 51, $0.96. Muse Wonder Full Max: 50. MiniMax-M4: 47. Kimi K3.1 Pro: 47. Muse Wonder Max: 44, $6.95. Qwen4 Max: 43. — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- Cheap with decent intelligence: **Muse Ember Max, 36 at $0.14/task, TTFT 6.87 s** (the fastest Meta model with a reasonable score). DeepSeek V4.1 Flash Max: 32 at $0.60. MiMo-V2.6-Pro: 30 at $0.26. — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- Fastest by time per task: GPT-6 Luna (low and non-reasoning), GPT-6.1 Terra (low), Gemini 3.5 Flash-Lite. — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- Meta models: Muse Spark Open Xhigh 25. Muse Glimmer High 6 at $0.15/task, 131k context. Llama 4 Scout and Maverick and Llama 3.3 70B have no current index score (TTFT about 1.1–1.6 s). — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- The v5 article (2026-10-27) gives slightly different figures: Claude Opus 5.5 58, GPT-6 Astra 57, GPT-6.1 Sol 55, Kimi K3.1 Pro 46 (top open weights), Claude Haiku 5.5 (max) 36, and DeepSeek V4.1 Flash and GLM-5.3 32. The leaderboard has had newer releases since. — [AA v5](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)

**Tool-use evals**
- AA dropped τ³-Banking from the index in v4.3 (Sept 2026) and replaced it with AutomationBench-AA. v4.1 had already removed IFBench. — [search summary of AA index articles](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v4-2); [aiweekly](https://aiweekly.co/alerts/artificial-analysis-ships-index-v43-adds-automationbench-aa)
- Tau3-Banking scores still available: Glimmer 24%, Qwen3.6 27B 17%, Gemini 3.5 Flash-Lite 18% (Aug 2026). — [AA article](https://artificialanalysis.ai/articles/muse-glimmer)
- Meta's own claim gives Glimmer MCP Atlas 75.5. — [Meta dev page](https://dev.meta.ai/models/muse-glimmer/)

**OpenRouter prices** (per 1M input/output tokens)
- `meta/muse-ember`: $0.10/$0.50. Providers are Google Vertex and Meta. Accepts `tools`, `tool_choice`, `response_format`, `reasoning`, and `reasoning_effort`. No EU in-region routing. — [OpenRouter](https://openrouter.ai/meta/muse-ember)
- Muse Ember was released 2026-11-09. Context 1,048,576 tokens. Inputs: text, image, video, PDF, and audio. Cache reads $0.004/M. — aggregator/llms.txt via search: [OpenRouter llms.txt](https://openrouter.ai/meta/muse-ember/llms.txt), [computeprices](https://computeprices.com/providers/openrouter/models/muse-ember)
- GPT-6 Luna: $0.10/$0.50. — [OpenRouter compare](https://openrouter.ai/compare/google/gemini-3.7-flash/openai/gpt-6-luna); [Requesty](https://www.requesty.ai/models/compare/google--gemini-3.5-flash/openai--gpt-6-luna). Version naming varies across pages (GPT-5.6 Luna is listed at $0.20/$1.20).
- Gemini 3.5 Flash: $1.50/$9, 1M context. — [OpenRouter](https://openrouter.ai/models/google/gemini-3.5-flash)
- GPT-6.2 Sol: $2/$10 standard, $1/$5 batch (aggregator, updated 2026-11-18). — [computeprices](https://computeprices.com/providers/openrouter/models/gpt-6-2-sol); [pricepertoken](https://pricepertoken.com/pricing-page/model/openai-gpt-6.2-sol)
- Claude Haiku 4.5: $1/$5. I found no OpenRouter price for Haiku 5.5. — [OpenRouter](https://openrouter.ai/anthropic/claude-haiku-4-5/pricing)

### Inferences
- If organisers prefer Meta, Muse Ember is the Meta model to build on: cheap, multimodal, structured outputs, and an index score six times Glimmer's on v5. Glimmer then fits as the "open-weights / local" showcase.
- GPT-6.2 Sol gives near-frontier reasoning at about 1/10 to 1/25 of the cost per task of Claude Fable or Opus, which makes it the sensible "strong" tier for a hackathon budget.

### Gaps
- I found no current, broad tool-calling leaderboard (BFCL or τ-bench) covering every candidate. AA no longer indexes τ³.
- I could not get exact output tok/s for Ember, Luna, or Sol. The AA leaderboard reported time per task, not tok/s.
- GPT-6.2 Sol pricing comes from aggregators. I did not fetch it from OpenRouter's own page.

## 3. OpenRouter features relevant to this app (structured outputs, tools, routing, fallbacks, caching, web search, privacy/ZDR)

### Takeaway
OpenRouter provides everything this app needs. Use `response_format: json_schema` with `strict: true` plus `provider.require_parameters: true`. Use a `models` array for fallbacks and `provider.zdr: true` or `data_collection: "deny"` for health data. Caveats: strict schema enforcement depends on the provider, ZDR does not cover the web-search plugin, and Google Vertex endpoints have required Safety Retention since 2026-10-18. That last point affects Muse Ember, which is served partly by Vertex.

### Cited Findings
- **Structured outputs:** Chat Completions takes `response_format: {type: "json_schema", json_schema: {name, strict: true, schema}}`. The Responses API uses `text.format`. Support varies per model and per endpoint. Set `require_parameters: true` so requests only route to supporting endpoints. Streaming returns partial JSON. The **Response Healing** plugin repairs imperfect JSON on non-streaming json_schema requests. Strictness depends on the provider: some treat the schema only as a hint. — [OR structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)
- **Provider routing parameters** (`provider` object): `order`, `allow_fallbacks` (default true), `require_parameters`, `data_collection` ("allow" or "deny"), `zdr`, `only`, `ignore`, `sort` ("price", "throughput", or "latency"), `quantizations`, `max_price`, `preferred_min_throughput`, and `preferred_max_latency` (soft preferences that never block a request). The `:nitro` suffix sorts by throughput and `:floor` sorts by price. By default OpenRouter weighs price, throughput, latency, reliability, and **tool-call quality**, and keeps a conversation on the same provider while its prompt cache is warm. — [OR provider selection](https://openrouter.ai/docs/guides/routing/provider-selection)
- **Model fallbacks:** pass a `models` array to try models in order. `sort.partition: "none"` ranks endpoints across all listed models. — [OR provider selection](https://openrouter.ai/docs/guides/routing/provider-selection)
- **ZDR:** set `provider.zdr: true` per request, or enforce it account-wide or per model group in the [privacy settings](https://openrouter.ai/settings/privacy). The list of ZDR endpoints is at `https://openrouter.ai/api/v1/endpoints/zdr`. OpenRouter does not routinely retain prompts. Starting 2026-10-27 it screens all traffic for CSAM, and flagged content may be kept for review. Implicit in-memory prompt caching is allowed under ZDR. **ZDR does not cover plugins such as web search**, and the Firecrawl engine is rejected when ZDR is enforced. Google Vertex has required Safety Retention since 2026-10-18 unless you bring your own key with a ZDR declaration. Endpoints without a clear policy are assumed to retain and train on data. — [OR ZDR](https://openrouter.ai/docs/guides/features/zdr)
- **Prompt caching** exists as a priced feature. Examples: Glimmer has an 87% cache discount on AA, and Ember cache reads cost $0.004/M. — [AA model page](https://artificialanalysis.ai/models/muse-glimmer); [OR Ember llms.txt](https://openrouter.ai/meta/muse-ember/llms.txt)
- **Web search** is billed at $2.50 per 1K calls on the Ember listing. — [OR Ember llms.txt](https://openrouter.ai/meta/muse-ember/llms.txt) (via search summary)
- **Errors:** 429 means rate limited (retry with backoff). Upstream 502 failures are not billed. — [OR Ember](https://openrouter.ai/meta/muse-ember)

### Inferences
- For health data, send `provider: {zdr: true, require_parameters: true}` on every call. Before the demo, confirm each chosen model still has at least one ZDR endpoint. If Ember has no ZDR endpoint because of Vertex Safety Retention and an unclear Meta policy, fall back to a ZDR-compliant model or send only de-identified aggregates.
- Keep web search off for any call that carries user data.
- Validate the JSON in application code (for example with zod) even when using `strict` mode, because enforcement differs by provider.

### Gaps
- I did not check free-tier (`:free`) rate limits or credit-based limits. The docs page was not fetched.
- I did not confirm ZDR status for specific endpoints (Muse Ember/Meta, DeepInfra Glimmer, OpenAI). Query `/api/v1/endpoints/zdr` before going live.
- I did not verify per-model tool-calling flags beyond the parameter lists on the pages I fetched.

## 4. Turkish language quality of candidate models

### Takeaway
I found no direct Turkish benchmark for Muse Glimmer, Muse Ember, GPT-6.x, or Gemini 4. Turkish-specific benchmarks exist (TurkBench, CETVEL, TR-MMLU), so the team should run a short Turkish test of its own.

### Cited Findings
- Glimmer was trained on data from 100+ languages, according to the NVIDIA listing as summarised by search. This is a capability claim, not a Turkish eval. — [NVIDIA build](https://build.nvidia.com/meta/muse-glimmer-30b/modelcard)
- TurkBench (arXiv, Jan 2026; ACL SIGTURK 2026) has 8,151 samples across 21 subtasks and a Hugging Face leaderboard at huggingface.co/turkbench. — [arXiv](https://arxiv.org/html/2601.07020v2); [ACL](https://aclanthology.org/2026.sigturk-1.12)
- CETVEL (EACL 2026) evaluates 33 open models of 1B–70B on Turkish understanding, generation, and culture. — [ACL preview](https://preview.aclanthology.org/ingest-eacl/2026.eacl-long.46.pdf)
- TR-MMLU is built from Turkish exam content. — [arXiv](https://arxiv.org/html/2501.00593v2)

### Inferences
- Large frontier models (GPT-6.x, Gemini 4, Claude) are generally strong in Turkish. That is an expectation, not verified here. For a 30B model like Glimmer, test Turkish nudge quality before relying on it. Watch for grammar, register (sen vs siz), and unnatural phrasing.
- Low-cost check: 20 Turkish nudge prompts per model, rated blind by a native speaker on the team.

### Gaps
- I did not open the TurkBench leaderboard, so it is unknown whether it includes the Muse models or GPT-6.x.

## 5. Suggested routing plan (which model for which task)

### Takeaway
Use three tiers. (a) Muse Ember, with GPT-6 Luna as fallback, for real-time nudges and per-frame or per-session JSON. (b) GPT-6.2 Sol for weekly insights and multi-step agent reasoning. (c) Muse Glimmer for one bounded, schema-validated task that shows Meta's open-weights model and a local or privacy story. Do every numeric computation in code, never in the LLM.

### Cited Findings (basis for the plan)
- Ember: $0.10/$0.50, AA index 36, $0.14/task, TTFT 6.87 s (max effort), multimodal, `response_format` and `tools` supported. — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models); [OR Ember](https://openrouter.ai/meta/muse-ember)
- GPT-6 Luna: $0.10/$0.50, among the fastest by time per task on AA. — [OR compare](https://openrouter.ai/compare/google/gemini-3.7-flash/openai/gpt-6-luna); [AA leaderboard](https://artificialanalysis.ai/leaderboards/models)
- GPT-6.2 Sol: index 57, $1.01/task, $2/$10 per 1M. — [AA leaderboard](https://artificialanalysis.ai/leaderboards/models); [computeprices](https://computeprices.com/providers/openrouter/models/gpt-6-2-sol)
- Glimmer: Tau3 24% (best in its class in Aug 2026), MMMU-Pro 74%, 82% hallucination, TTFT 13.3 s, $0.30/$1.20, open weights that run locally. — [AA article](https://artificialanalysis.ai/articles/muse-glimmer); [AA model page](https://artificialanalysis.ai/models/muse-glimmer)

### Proposed routing table (inference)
| Task | Primary | Fallback (`models` array) | Settings |
|---|---|---|---|
| Real-time nudge text (TR/EN, 1–2 sentences, JSON `{message, tone, category}`) | `meta/muse-ember` (low `reasoning_effort`) | `openai/gpt-6-luna` | `response_format` json_schema strict, `provider.zdr: true`, `require_parameters: true`, `sort: "latency"` |
| Weekly insight report and agent planning (tool calls over aggregated metrics: posture, blink rate, breaks, screen time) | `openai/gpt-6.2-sol` | Gemini 4 Hydrogen or another frontier model on a ZDR endpoint | tools plus json_schema. Pass precomputed stats, not raw series |
| Muse Glimmer showcase task: e.g. a structured "break suggestion" tool-calling agent, or a vision classifier on a single user-consented frame ("is the user at the desk / slouching?") returning strict JSON | `meta/muse-glimmer-30b` via DeepInfra, or locally via Ollama for the privacy demo | `meta/muse-ember` | low or medium reasoning, strict schema, validated in code. Never free-text health claims |
| Optional visuals (badges, weekly cover image) | `meta/muse-image` ($0.01/image, Meta Model API or OpenRouter) | — | no user data in prompts |

Numeric reasoning rule: compute averages, trends, and thresholds in TypeScript or Python. The LLM only explains the precomputed numbers and picks the next action. This sidesteps weak model arithmetic and hallucination, which matters most for Glimmer.

### Inferences
- Rough cost: 1,000 nudges at about 300 input and 60 output tokens on Ember comes to about $0.06. Weekly insights on Sol at about 5k in and 1.5k out come to about $0.025 per user per week. Budget is not a constraint.
- Pitch line: "Meta Muse Ember drives live coaching, and Meta Muse Glimmer runs the open-weights, on-device-capable agent." Both choices are honest about their trade-offs.

### Gaps
- I did not test any end-to-end latency on OpenRouter.
- Ember's ZDR eligibility is unknown. Its providers are Google Vertex, which requires Safety Retention, and Meta, whose policy I did not check. This could force Luna as primary if strict ZDR is required.
