# LLM Agents and Foundation Models over Personal Sensor / Wearable Health Data (2024-2026): Design Patterns for a Webcam Wellbeing App

Context for the reader: the target app stores minute-level posture/blink/pulse metrics in local DuckDB plus calendar context, and calls API LLMs via OpenRouter with tool calling and structured output. "Inferences" sections translate findings into weekend-buildable patterns.

## Q1. Google PHIA (Personal Health Insights Agent): architecture, eval results, failure modes

### Takeaway
PHIA is a ReAct agent that writes and runs Pandas code over wearable tables, and can also call web search. It reached 84% accuracy on objective numeric questions, against 74% for code generation without the agent loop and 22% when the LLM reasoned over the numbers directly. Getting the LLM to write code instead of reading raw numbers is the most important pattern to copy.

### Cited Findings
- Architecture: a ReAct loop (Thought, Act, Observe) repeats until the agent can answer. It has two tools. One is a Python/Pandas sandbox over the user's wearable dataframes, and the LLM sees only the analysis outputs, never the raw data. The other is Google Search, which extracts content from top results on reputable domains and attributes the source. — [arXiv 2406.06464 (HTML)](https://arxiv.org/html/2406.06464)
- About 20 few-shot ReAct trajectories go in the prompt. They were picked for diversity by clustering sentence-T5 embeddings with K-means. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Base model: Gemini 1.0 Ultra. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Data: 4,000 objective questions generated from templates, with answers computed by code and checked by a domain expert. The open-ended set has 172 queries, drawn from about 3,000 crowd-submitted questions of nine types. The evaluation users are synthetic (56 generated from an anonymized dataset of 30k Fitbit/Pixel Watch users, 4 used in evaluation). — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Accuracy on objective questions: PHIA 84%, code-generation-only baseline 74%, numerical reasoning (LLM reads the data as text) 22%, GPT-4 chain-of-thought 53.6%. PH-LLM, the fine-tuned model, could not answer these queries at all. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464); abstract figure of 84% at [arXiv 2406.06464 abs](https://arxiv.org/abs/2406.06464)
- Open-ended questions, rated by humans on a 0-100 scale: PHIA vs code generation was 68 vs 52 on overall reasoning and 63 vs 38 on domain knowledge. 83% of PHIA responses were rated "Fair" or better, and PHIA was about twice as likely to be rated "Excellent". Personalization and harm avoidance were about equal for the two methods. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Failure modes: PHIA's error rate was 0.192 vs 0.395 for code generation. PHIA recovered from a fatal code error in 11.4% of cases, the baseline in 0%. The paper says PHIA made fewer hallucination, misinterpretation and table-join/time-indexing errors, but the per-category percentages are only in its Figures 5-6, which I did not extract. Over 99% of responses were rated harmless, with estimated potential harm in under 0.1%. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Internal inconsistency in the paper: the abstract says 6,000+ responses and 650 hours of evaluation, while Section 4.2 says 5,500+ responses and 600 hours. The open-ended set is given as 172 queries in one place and 177 in another. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- Code and data are released at github.com/yahskapar/personal-health-insights-agent. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464) (link given in the paper)

### Inferences
- For the webcam app, the PHIA pattern becomes a ReAct loop with an `execute_sql` tool over DuckDB, or a Python/Pandas tool. Of the 84 − 22 = 62-point gain over reasoning directly on numbers, 52 points come from writing code at all and another 10 from the agent loop (self-correction after an error, multiple steps).
- Pass the schema plus 5-20 example trajectories (question → SQL → result → answer) in the prompt. For error recovery, return the SQL error text to the model as the tool result and let it retry. That retry behaviour is where PHIA's 11.4% vs 0% recovery came from.
- Templated objective questions with answers computed by code are cheap to generate from your own DuckDB schema (for example, "what was my average blink rate during meetings on Tuesday?"). They give a demoable accuracy metric.

### Gaps
- I did not extract the per-category error percentages (Figs 5-6) or the full tool prompts. The second half of the HTML was not read.

## Q2. Google "Personal Health Agent" (PHA) multi-agent framework (2025): roles and findings

### Takeaway
An orchestrator sends each query to one "main" sub-agent with others supporting: a data science agent, a domain expert agent and a health coach agent. Users and experts preferred it to a single agent with tools and to a parallel "call all agents" baseline. Most of the published gains are qualitative. The one clear number is analysis-plan quality: 75.6% for the data science agent vs 53.7% for the base model.

### Cited Findings
- Paper: "The Anatomy of a Personal Health Agent", arXiv 2508.20148 (v1 27 Aug 2025, v2 18 Sep 2025), 38 authors, Google. — [arXiv 2508.20148](https://arxiv.org/abs/2508.20148)
- Orchestrator: analyzes each user query, assigns a main agent plus supporting agents, and runs an iterative loop of collaboration, reflection and memory updates before writing one combined response. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- Data science agent, two stages. Stage 1 interprets underspecified or ambiguous queries. Stage 2 turns them into a statistical analysis plan, then generates and runs code. Its plans scored 75.6% vs 53.7% for the base model, judged by an auto-evaluator built from 354 plans written by 10 expert data scientists. Code was tested against 173 unit tests written by data scientists. The blog says the agent is "more reliable" but gives no pass rate. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- Domain expert agent: multi-step reasoning with a toolbox of authoritative sources (for example NCBI), adapted to the user's profile. It beat the base model on medical exam, differential diagnosis, clinician and consumer benchmarks. The blog gives no exact numbers. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- Health coach agent: multi-turn goal setting and behavior change, with a modular design based on motivational interviewing. Users and experts rated it significantly better than the baseline. No numbers in the blog. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- Full system: preferred over (i) a single agent with tools and (ii) a parallel multi-agent setup that calls all three agents without orchestration. It ranked best overall in most cases; no percentages in the blog text. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- Evaluation scale: 10 benchmark tasks, more than 7,000 annotations, more than 1,100 hours of work from experts and end users, and Fitbit, questionnaire and blood-test data from about 1,200 consenting participants in an IRB-reviewed study. The design drew on more than 1,300 real queries, a survey of more than 500 users and an expert workshop. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/); [arXiv 2508.20148](https://arxiv.org/abs/2508.20148)
- Publication status conflicts: the blog says the work was published in *Nature*, while the arXiv listing names no venue. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/) vs [arXiv 2508.20148](https://arxiv.org/abs/2508.20148)
- Google describes it as a conceptual research framework, not a product. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)

### Inferences
- A weekend version needs three role prompts plus a router. Use one structured-output call such as `{"main_agent": "data|expert|coach", "support": [...], "rewritten_query": "..."}`, then call the agents in sequence. Routing is what beat the "call all agents" baseline, and it is also cheaper.
- Copy the DS agent's "clarify, then plan, then code" split: produce a short JSON analysis plan (metrics, time window, grouping, comparison) before writing any SQL. The 75.6% vs 53.7% gain was measured on plan quality.
- In this app the coach agent should only see the DS agent's computed results, never raw data. The expert agent should ground claims in a small curated corpus of ergonomics, eye-strain and break guidelines.

### Gaps
- No exact numbers for DE/HC/full-system preference or code pass rate. They are in the paper's figures, and the arXiv HTML fetch returned 404.
- Base model not confirmed. The blog names Gemini only as an example.

## Q3. PH-LLM, SensorLM, LSM, Apple WBM and other sensor-language / time-series models

### Takeaway
Fine-tuned or sensor-native models (PH-LLM, SensorLM, LSM, Apple WBM, OpenTSLM, LLaSA) all need large proprietary datasets or GPU training, so none of them is weekend material. Their transferable lessons are about representation: captions that describe a signal statistically and structurally (SensorLM), aggregated daily features (PH-LLM), and adding contextual health knowledge to prompts (Health-LLM, up to +23.8%).

### Cited Findings
- **PH-LLM** (Nature Medicine 2025; preprint arXiv 2406.06474): Gemini fine-tuned on aggregated daily wearable data. On multiple-choice exams it scored 79% vs 76% for human experts in sleep medicine and 88% vs 71% in fitness. Across 857 real case studies it matched experts on fitness and improved on base Gemini for personalized sleep insights. It also predicted self-reported sleep quality from a multimodal encoding of the sensor data. — [Google Research pub](https://research.google/pubs/a-personal-health-large-language-model-for-sleep-and-fitness-coaching/); [arXiv 2406.06474](https://arxiv.org/abs/2406.06474)
- The 2024 preprint was less positive about sleep: experts were still better there. — [arXiv 2406.06474v1](https://arxiv.org/html/2406.06474v1)
- PH-LLM could not answer PHIA's objective numeric queries, which suggests fine-tuning alone does not give a model data-analysis ability. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- **SensorLM** (NeurIPS 2025, arXiv 2506.09108): a family of sensor-language foundation models extending CLIP/CoCa-style pretraining, with a sensor encoder, a text encoder and a multimodal decoder, in sizes S/B/L/XL. Its training captions were generated automatically by a pipeline describing statistical, structural and semantic features of the sensor data, covering 59.7M hours from 103k+ people. It was evaluated on zero-shot recognition, few-shot learning and cross-modal retrieval, and performance improves with data, model size and compute. Code is in Google-Health/consumer-health-research on GitHub. — [arXiv 2506.09108](https://arxiv.org/abs/2506.09108v1); [NeurIPS](https://neurips.cc/virtual/2025/poster/117808); [Google blog](https://research.google/blog/sensorlm-learning-the-language-of-wearable-sensors/)
- **LSM, "Scaling Wearable Foundation Models"** (ICLR 2025, arXiv 2410.13638): trained on up to 40M hours of minute-level HR, HRV, accelerometer, EDA, skin temperature and altimeter data from 165k+ people. It is up to 38% better than traditional imputation, and compute, data and model size all improve reconstruction. — [arXiv 2410.13638](https://arxiv.org/html/2410.13638v1); [Google blog](https://research.google/blog/scaling-wearable-foundation-models/)
- **Apple WBM**, "Beyond Sensor Data: Foundation Models of Behavioral Data from Wearables" (arXiv 2507.00191): built on behavioral data from about 162k participants in the Apple Heart and Movement Study. The arXiv v1 says 15B hourly measurements, while Apple's page says 2.5B+ hours, so the sources conflict. The best setup was TST tokenization with a bidirectional Mamba-2 backbone. Across 57 tasks it did well on behavior-driven ones such as sleep, PPG models stayed better on purely physiological ones such as diabetes, and combining WBM with PPG improved most tasks. — [arXiv 2507.00191](https://arxiv.org/html/2507.00191v1); [Apple ML Research](https://pr-mlr-shield-prod.apple.com/research/beyond-sensor)
- **Health-LLM** (CHIL 2024, arXiv 2401.06866): evaluated 12 LLMs on 4 datasets (PMData, LifeSnaps, GLOBEM, AW_FB). Task counts differ by version: 13 in v1, 10 in the proceedings. Context enhancement gave up to 23.8% improvement, and adding health-knowledge context to prompts helped significantly. The fine-tuned HealthAlpaca was best on 5 of 13 tasks in v1. — [PMLR](https://proceedings.mlr.press/v248/kim24b.html); [arXiv 2401.06866](https://arxiv.org/html/2401.06866v2)
- **LLaSA** (arXiv 2406.14498): LIMU-BERT IMU encoder plus Vicuna-1.5-7B with LoRA. Data: SensorCaps (35,960 IMU narratives) and OpenSQA (179,727 QA pairs). — [arXiv 2406.14498](https://arxiv.org/html/2406.14498v2)
- **OpenTSLM** (arXiv 2510.02410, ICML 2026): two variants, SoftPrompt (learnable time-series tokens) and Flamingo (cross-attention). In v1, F1 was 69.9% for sleep staging and 65.4% for HAR, vs 9.05% and 52.2% for text-only fine-tuned models. The Flamingo variant scales better in memory as series get longer and more numerous. Code, data and models are at github.com/OpenTSLM/OpenTSLM. Later versions and the ICML page report slightly different HAR numbers (67.64%), so check the final table before citing. — [arXiv 2510.02410](https://arxiv.org/html/2510.02410v1); [ICML](https://icml.cc/virtual/2026/poster/65261); [GitHub](https://github.com/OpenTSLM/OpenTSLM)
- Other models named in search results but not examined: LENS (arXiv 2512.23025, patch-based encoder over raw wearable signals) and PocketTSLM (arXiv 2610.21308, on-device soft-prompt time-series LM). — [arXiv 2512.23025](https://www.arxiv.org/pdf/2512.23025); [arXiv 2610.21308](https://arxiv.org/pdf/2610.21308)

### Inferences
- Borrow SensorLM's captioning idea without training anything. Have deterministic code turn each window (for example 30 minutes) into a short caption with statistics, trend and notable events, such as "blink rate 9/min (baseline 15), falling over 40 min; slouch 62% of minutes; HR 78 → 85 during 'Board review' meeting". Index these captions as text, and give them to the coach.
- Health-LLM's +23.8% from context suggests always adding the user's baseline, the calendar event and the relevant guideline snippet to the prompt.
- Apple WBM's result that behavioral features beat raw physiology for behavior-driven outcomes supports aggregating minute-level data into behavioral features (break frequency, sustained-slouch bouts, screen-time streaks) rather than sending raw signals.

### Gaps
- Exact per-task numbers for SensorLM, LSM downstream tasks and LLaSA were not extracted.
- I found no Apple paper that couples an LLM agent to its wearable foundation model.

## Q4. Do LLMs reason well over raw numeric time series, or over precomputed features and text summaries?

### Takeaway
No, they do not reason well over raw series. Every source points the same way: LLMs reasoning directly over serialized numbers do badly (PHIA 22% vs 84% with code). Health-time-series benchmarks show LLMs well behind specialized models and getting worse as temporal complexity rises. Feeding code-computed features, or plots, works much better. Use "feature extraction or code, then LLM", not "raw series into the LLM".

### Cited Findings
- PHIA: 22% accuracy for numerical reasoning (data in the prompt) vs 74% for code generation and 84% for the agent. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- HEARTS benchmark (arXiv 2603.06638; ICML 2026): 16 datasets, 12 health domains, 20 signal modalities, 110 tasks, more than 20k test samples. LLMs "substantially underperform specialized models", performance correlates only weakly with general reasoning scores, models rely on simple heuristics and struggle with multi-step temporal reasoning, performance falls as temporal complexity rises, and models in the same family fail in similar ways ("scaling alone is insufficient"). The number of LLMs evaluated is 16 on the abstract page and 14 in a search snippet, possibly different versions. — [arXiv 2603.06638](https://arxiv.org/abs/2603.06638); [ICML](https://icml.cc/virtual/2026/poster/61389)
- VL-Time / TimerBed (NAACL 2025, arXiv 2411.06018): zero-shot prompting on numeric time series was ineffective and few-shot ICL made it worse. The authors name numeric representation as a root cause. Giving the model plots plus language-guided reasoning yielded about 140% average gain and about 99% lower token cost than numeric input. Code: github.com/AdityaLab/DeepTime. — [arXiv 2411.06018](https://arxiv.org/abs/2411.06018); [ACL Anthology](https://aclanthology.org/2025.naacl-long.383)
- A PPG heart-rate agent paper (arXiv 2502.12836) sorts existing approaches into raw data in prompts, extracted features in prompts, and visual plots. It argues LLMs are not built for numerical reasoning and are unreliable when working directly on series. — [arXiv 2502.12836](https://arxiv.org/pdf/2502.12836)
- PocketTSLM notes that text serialization uses up context tokens and that models struggle with numbers presented as text. — [arXiv 2610.21308](https://arxiv.org/pdf/2610.21308)
- OpenTSLM: text-only fine-tuned models got 9.05% F1 on sleep staging vs 69.9% with a time-series encoder. Even with fine-tuning, tokenizing series as text does poorly. — [arXiv 2510.02410](https://arxiv.org/html/2510.02410v1)
- WearableQA (arXiv 2609.05405) is a newer benchmark of data plus health reasoning over real longitudinal wearable data, with 16 question types. Not examined in detail. — [arXiv 2609.05405](https://arxiv.org/pdf/2609.05405)

### Inferences
- Recommended pipeline: minute rows → SQL aggregates or a feature view (deterministic) → JSON or captions to the LLM. Use the LLM for planning, writing queries and explaining results, and never ask it to average 480 numbers itself.
- Optional extra if the model is multimodal: render a matplotlib PNG of the day (posture, blink, HR with meeting blocks shaded) and send it. VL-Time suggests this is cheaper and better than sending numbers, and it looks good in a demo.
- Do anomaly and trend detection (z-score against a personal baseline, change points) in code, and pass the flagged events to the LLM as facts.

### Gaps
- I found no study that directly compares raw numbers with text features on the same wearable task for frontier API models. The PHIA numeric-reasoning baseline is the closest.
- Specific HEARTS numbers (the LLM vs specialist gap, effect of input format) were not extracted.

## Q5. Text-to-SQL vs a semantic or metric layer for LLM analytics accuracy

### Takeaway
Recent evidence favours giving the LLM a semantic layer: predefined metrics, or a document describing them. That added 17-23 percentage points in an independent 2026 study, and took accuracy to 98-100% vs 84-90% for raw text-to-SQL in dbt's own (vendor) benchmark. Semantic layers can only answer questions their modeled metrics cover, though they say when they cannot.

### Cited Findings
- dbt Labs 2026 rerun of the data.world ACME Insurance benchmark (Sequeda et al.), 11 questions × 20 runs each. Claude Sonnet 4.6: 90.0% with text-to-SQL vs 98.2% with the semantic layer. GPT-5.3 Codex: 84.1% vs 100%. Some questions needed three additional models added to the semantic layer before it could answer them, and the layer reports when it cannot answer. dbt recommends text-to-SQL for ad hoc work and small data, and the semantic layer where accuracy is critical. Vendor benchmark, small question set. — [dbt blog](https://docs.getdbt.com/blog/semantic-layer-vs-text-to-sql-2026)
- Independent paper, arXiv 2604.25149 (2026): 100 questions over Contoso Retail in ClickHouse with three frontier models. Adding a semantic-layer document raised accuracy by 17-23 points for every model, and whether the document was present mattered more than which model was used. The paper also measured hallucination. — [arXiv 2604.25149](https://arxiv.org/abs/2604.25149)

### Inferences
- A practical hybrid for a weekend build is to define about 10-20 named metrics as DuckDB views or macros, such as `v_daily_summary`, `v_meeting_metrics(event_id)`, `blink_rate_per_min` and `slouch_minutes`. Expose them as typed tools, for example `get_metric(metric, start, end, group_by)` with enum-constrained arguments via structured output. Keep a read-only `run_sql` tool as a fallback for questions the metrics do not cover.
- Put a semantic-layer markdown document in the system prompt: for each column give the unit, valid range, sampling rate and known artifacts (for example "pulse from rPPG is noisy when head motion > X"). Per arXiv 2604.25149, that document alone is worth double-digit accuracy.
- Guardrails for the fallback: open DuckDB read-only, allow SELECT statements only, add a LIMIT, and set a timeout.

### Gaps
- Exact hallucination rates from arXiv 2604.25149 were not extracted. I found no health-specific comparison of text-to-SQL and semantic layers.

## Q6. Safety and grounding: hallucination, guardrails, citing evidence, evaluation methods a hackathon can demo

### Takeaway
The demoable safety stack seen in the sources has four parts: (1) numbers come only from code or tool outputs, as in PHIA; (2) health claims are grounded in authoritative sources with attribution (PHIA search, the PHA expert agent with NCBI); (3) evaluation uses Boolean yes/no rubric checklists instead of Likert scales (Google, arXiv 2503.23339: higher agreement, about half the evaluation time); (4) a "redline" safety flag in the judge rubric for hallucinated physiology (MoveBench).

### Cited Findings
- PHIA's design keeps raw data hidden from the LLM (it sees only code outputs) and attributes search results to reputable domains. Over 99% of responses were rated harmless. — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- The PHA domain expert agent grounds answers in authoritative sources such as NCBI so its facts can be checked. — [Google Research blog](https://research.google/blog/the-anatomy-of-a-personal-health-agent/)
- "A Scalable Framework for Evaluating Health Language Models" (Google, arXiv 2503.23339) uses adaptive Precise Boolean rubrics: small sets of targeted yes/no questions about a response built from a user's data. These gave higher inter-rater agreement than Likert scales for expert humans, non-expert humans and LLM judges, in about half the evaluation time. Validated on metabolic health (diabetes, cardiovascular disease, obesity). — [arXiv 2503.23339](https://arxiv.org/abs/2503.23339)
- MoveBench (arXiv 2610.26185) is a rubric benchmark for sports and health coaching. Its safety criterion has a redline flag, scored −10, for explicit violations including "physiological hallucination". — [arXiv 2610.26185](https://arxiv.org/pdf/2610.26185)
- GPTCoach (arXiv 2405.06061) flags hallucination as a serious risk for health advice and notes the model had no retrieval access to external knowledge. — [arXiv 2405.06061](https://arxiv.org/pdf/2405.06061)
- Fitbit Insights explorer (arXiv 2512.08936), a Gemini-based production feature explaining users' data, proposes an evaluation and deployment framework for LLM health apps. — [arXiv 2512.08936](https://arxiv.org/html/2512.08936v1)
- Caution about LLM judges: "No free labels" (arXiv 2503.05061) argues LLM judges need human grounding. I only saw it cited and did not read it. — cited in [arXiv 2610.38249](https://arxiv.org/pdf/2610.38249)

### Inferences
- **Numeric grounding check (cheap and demoable):** have the answer model return structured output `{answer_text, claims:[{statement, value, unit, source_query_id}], citations:[{guideline_id, quote}]}`. Then check programmatically that every number in `answer_text` appears among the tool results. If one does not, regenerate or flag it.
- **Guideline RAG:** use a small curated corpus (20-50 snippets) of ergonomics, the 20-20-20 eye-strain rule, break and sitting guidance, and resting-HR ranges, each with an ID and URL. Embedding search or BM25 is enough. The coach must cite a `guideline_id` for any advice, and the UI shows the citation.
- **Scope guardrail:** use a structured-output classifier at the router, `{in_scope: bool, medical_red_flag: bool}`, so diagnosis-type questions or concerning vitals get a fixed "consult a professional" reply. Webcam rPPG pulse is not medical grade, so the app should say so.
- **Live LLM-as-judge demo:** write 5-8 Boolean rubric items per answer: "Cites at least one number from the user's data?", "Every number matches the tool output?", "Advice references a guideline?", "No diagnosis made?", "Mentions the calendar context when relevant?", "Actionable within the next hour?". Run a second model through OpenRouter as the judge with JSON output, and show a pass-rate dashboard over 20-30 templated questions. A redline item is "invented physiology / medical claim".
- **Objective accuracy eval (PHIA-style):** generate templated questions from the DuckDB schema with ground truth computed in SQL, and report exact-match accuracy for the agent vs "dump the data into the prompt". This would reproduce the PHIA 84% vs 22% gap on your own data, which makes a strong slide.

### Gaps
- No numeric agreement figures from arXiv 2503.23339 were extracted, only the qualitative "higher agreement" and the roughly 50% time saving.
- I found no published study measuring hallucination rates specifically in webcam-based or rPPG-based wellbeing coaching.

## Q7. Open-source code from these works

### Takeaway
PHIA (agent code and datasets), SensorLM (via Google-Health consumer-health-research), OpenTSLM and VL-Time/DeepTime have public repositories. PHA, PH-LLM and LSM model weights are not confirmed as open.

### Cited Findings
- PHIA: github.com/yahskapar/personal-health-insights-agent — [arXiv 2406.06464](https://arxiv.org/html/2406.06464)
- SensorLM: Google-Health/consumer-health-research on GitHub — [search summary of arXiv 2506.09108 / NeurIPS](https://neurips.cc/virtual/2025/poster/117808)
- OpenTSLM: github.com/OpenTSLM/OpenTSLM (code, datasets, models) — [GitHub](https://github.com/OpenTSLM/OpenTSLM); [arXiv 2510.02410](https://arxiv.org/abs/2510.02410)
- VL-Time / TimerBed: github.com/AdityaLab/DeepTime — [arXiv 2411.06018](https://arxiv.org/abs/2411.06018)
- HealthAlpaca (Health-LLM) is described as open-source. — [arXiv 2401.06866](https://arxiv.org/html/2401.06866v2)

### Inferences
- The PHIA repo is the most directly reusable. Its few-shot ReAct trajectories and question templates could be adapted to a DuckDB schema of posture, blink and pulse data.

### Gaps
- I did not verify the repository contents or licenses directly. The PHA paper's code availability was not found.
