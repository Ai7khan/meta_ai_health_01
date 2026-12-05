# JITAIs, Contextual Bandits, N-of-1 Personalization and LLM Nudges for a Webcam Desk-Wellbeing App

Scope: evidence and an implementable recipe for deciding WHEN and WHICH micro-intervention to deliver (posture correction, 20-20-20 eye break, microbreak/walk, paced breathing), learning per user what works, and scoring each delivery from webcam signals (posture angle, blink rate, rPPG pulse recovery) in the minutes after it. "[Seminal]" marks pre-2023 work.

## 1. JITAI framework components, receptivity/burden, and notification fatigue numbers

### Takeaway
The Nahum-Shani JITAI framework has six elements: distal outcome, proximal outcomes, decision points, intervention options, tailoring variables, decision rules. Receptivity is best treated as a tailoring variable that can return "send nothing / postpone". Hard numbers on notification fatigue are scarce. The best ones are a rule of thumb of about 3-6 prompts/day, response falling from 63.6% to 37.5% by the 6th prompt in one study, and walking-suggestion effects in HeartSteps fading over 6 weeks.

### Cited Findings
- [Seminal] JITAI = 6 elements: distal outcome, proximal outcomes, decision points, intervention options, tailoring variables, decision rules. Decision points are times when an intervention decision must be made. Tailoring variables are person information used to individualize. Decision rules link the two — Nahum-Shani et al., Ann Behav Med 2018;52(6):446 [PMC5364076](https://pmc.ncbi.nlm.nih.gov/articles/PMC5364076), [OUP](https://academic.oup.com/abm/article/52/6/446/4733473)
- [Seminal] Receptivity = "the conditions in which the person can receive, process, and use the support provided". It can be modeled as a tailoring variable, and the decision rule may then postpone or deliver nothing — [PMC5364076](https://pmc.ncbi.nlm.nih.gov/articles/PMC5364076); also discussed in [Mishra et al., arXiv 2011.08302](https://arxiv.org/abs/2011.08302)
- A tailoring variable is more than a measurement. It includes the measured variables, assessment times, decision times and cutoffs. Design questions: which variables, when to measure, when to use them for decisions — Nahum-Shani & Dziak, [PMC7968352](https://pmc.ncbi.nlm.nih.gov/articles/PMC7968352)
- [Seminal] Detecting receptivity: ML receptivity models produced "up to a 40% improvement in receptivity compared to the control model". The adaptive model's engagement rose about 1.56 percentage points/day, while the control's overall response rate fell over the study (p=0.043) — Mishra et al. 2021, [arXiv 2011.08302](https://arxiv.org/abs/2011.08302), [HTML](https://arxiv.org/html/2011.08302)
- Burden guideline: users may not respond to more than 4-5 surveys/day of about 10 items, and about 3-6 prompts/day was suggested as acceptable. This comes from a single smoking-cessation JITAI paper, not a standard — [PLOS ONE 2026, smoking JITAI ML](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0349028)
- Response decay with repetition: 63.6% response to the first prompt fell to 37.5% by the sixth (reflection prompts, not a JITAI) — [arXiv 2112.10833](https://arxiv.org/pdf/2112.10833)
- One prompt/day JITAIs keep high response: 81% daily response over 14 days in a conversational JITAI for older adults [PMC12303554](https://pmc.ncbi.nlm.nih.gov/articles/PMC12303554). Response was 86.6% (291/336) in a sensor-augmented follow-up [JMIR Form Res 2026 e105520](https://formative.jmir.org/2026/1/e105520)
- [Seminal] Habituation in HeartSteps: a walking suggestion first increased 30-min steps by 66% (167 steps, p<.01), but the effect diminished over 6 weeks. The average across the study was +24% (59 steps, p=.02) for walking suggestions and +14% (p=.06) for any suggestion. Anti-sedentary suggestions showed no detectable effect — Klasnja et al., Ann Behav Med 2019, [PMC6401341](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341), [PubMed 30192907](https://pubmed.ncbi.nlm.nih.gov/30192907/)

### Inferences
- Mapping to the app:
  - Distal outcome: less end-of-day eye strain, neck discomfort and fatigue.
  - Proximal outcome: a webcam-measured change in the 2-5 min after delivery. Examples: neck-flexion angle back toward the user's baseline, blink rate recovering toward 15-20/min, HR falling or rPPG-HRV rising after breathing.
  - Decision points: every 5 min of continuous presence, or event-triggered (posture deviation sustained for >60 s, blink rate below a threshold, 20 min of continuous screen gaze).
  - Tailoring variables: time since last prompt, the current deviation signal, time of day, typing/meeting activity (receptivity).
  - Options: 4 interventions + "do nothing".
- Burden guardrails to hard-code: max about 4-6 prompts/hour-block and a daily cap (for example 12), a minimum gap of about 15-20 min, no prompts during detected calls or fast typing, and an automatic back-off after 2 consecutive dismissals. The numbers are design choices extrapolated from the 3-6/day figures above, which come from more intrusive phone prompts. Desktop micro-prompts can likely tolerate more, but this is unverified.
- Keep "no prompt" as a randomized arm with nonzero probability. It is the control that makes the per-user effect estimate causal (MRT logic).

### Gaps
- No desk-worker-specific study quantifying notification fatigue for desktop break reminders was found. Künzler et al. 2019 (receptivity in a physical-activity JITAI) was not retrieved in this pass.

## 2. HeartSteps and MRTs; bandit algorithms; simplest cold-start algorithm

### Takeaway
HeartSteps V1 was a micro-randomized trial (MRT): up to 5 decision points/day, with fixed randomization probabilities 0.3/0.3/0.4. HeartSteps V2 and later used Bayesian linear-regression Thompson sampling with a prior learned from pilot data, plus pooling variants (IntelligentPooling, a mixed-effects TS). For a hackathon, the simplest workable choice is per-user Thompson sampling over the 4 arms, with Beta or Normal priors set from population or seed data (empirical-Bayes "pooling lite"), probability clipping, and a "no prompt" arm.

### Cited Findings
- [Seminal] HeartSteps V1 MRT: 6 weeks, n=44. At each of up to 5 decision points/day, it randomized a walking suggestion (p=.30), an anti-sedentary suggestion (p=.30) or no suggestion (p=.40). Proximal outcome: 30-min step count — [PMC6401341](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341)
- A 2024 time-varying reanalysis of HeartSteps V1 used 37 participants and models how the effect changes across the study — [arXiv 2410.15049](https://arxiv.org/pdf/2410.15049)
- MRT design and analysis reference — [arXiv 2107.03544](https://arxiv.org/pdf/2107.03544); [arXiv 2005.05880](https://arxiv.org/pdf/2005.05880)
- [Seminal] HeartSteps V2 RL: decided 5x/day whether to send a tailored suggestion. It used a generalization of contextual linear Thompson sampling with Bayesian linear regression on the reward, a prior initialized from pilot data, and ran separately per user. It was evaluated in a simulator built from V1 data — Liao et al., [arXiv 1909.03539](https://arxiv.org/pdf/1909.03539), [PMC8439432](https://pmc.ncbi.nlm.nih.gov/articles/PMC8439432)
- [Seminal] IntelligentPooling: TS contextual bandit with mixed-effects weights. It adaptively interpolates between fully pooled and fully personalized learning based on how similar users are — Tomkins et al., Machine Learning 2021, [arXiv 2008.01571](https://arxiv.org/pdf/2008.01571), [PMC8494236](https://pmc.ncbi.nlm.nih.gov/articles/PMC8494236), [Springer](https://link.springer.com/10.1007/s10994-021-05995-8)
- [Seminal] Action-Centered Contextual Bandits model only the treatment effect relative to "no action", which is robust to a non-stationary baseline. On HeartSteps-based simulation they report about 3.9% step gain vs about 1.6% for standard TS over a non-adaptive baseline — Greenewald et al., [arXiv 1711.03596](https://arxiv.org/pdf/1711.03596)
- "Did we personalize?": a resampling method that re-runs the RL algorithm on resimulated trajectories, used to test whether apparent per-user personalization exceeds what algorithm randomness alone would produce. Applied to HeartSteps; code is public — Ghosh et al., Machine Learning 113:3961-3997 (2024), [arXiv 2304.05365](https://arxiv.org/abs/2304.05365), [Springer](https://link.springer.com/article/10.1007/s10994-024-06526-x), [GitHub](https://github.com/changon/resampling_heartsteps)
- Real-world example: the Song et al. trial used a Bayesian linear contextual bandit with TS. Context was self-efficacy, social influence and regulatory focus; there were 4 message-type arms and a 1-5 acceptance reward — [arXiv 2506.07275](https://arxiv.org/html/2506.07275)

### Inferences — implementable recipe (a few hours, Python or TS)
1. **Reward (proximal outcome)**: for intervention a delivered at t, compute a standardized improvement r = (metric_post - metric_pre) / user_baseline_sd for that intervention's target metric. Post window: about 2-5 min. Pre window: about 2 min.
   - posture: neck-flexion or head-forward angle
   - eye: blink rate
   - breathing: HR drop or RMSSD rise from rPPG
   - microbreak: composite of HR, posture and blink

   Binarize as success = r > 0.5 SD (Beta-Bernoulli), or keep r continuous with a Normal model. Subtract the same pre/post change measured at matched "no prompt" decision points (an action-centered difference). This stops natural drift from being credited to the intervention.
2. **WHEN (gating rule, not learned)**: deliver only if (a) a tailoring signal crosses its threshold, (b) the user is receptive (no call or fast typing detected), and (c) the burden caps allow it. Learning WHEN is the hard part, and the literature handles it with priors and caps, not raw exploration.
3. **WHICH (learned)**: per-user Beta(α_a, β_a) for each arm a.
   - Prior = population mean scaled to a pseudo-count n0≈4-6, which is empirical-Bayes "pooling lite" in the spirit of IntelligentPooling. With 2 data points the prior dominates, and after about 10-15 deliveries per arm the user's own data dominates.
   - Optionally restrict to arms relevant to the current trigger (posture deviation → posture or microbreak; low blinks → eye or microbreak) and run TS within that subset. That makes it a contextual bandit with a trivial context, by masking.
   - Clip selection probabilities to [0.1, 0.9], as HeartSteps-style designs do, so every arm keeps being explored and effects stay estimable.
4. **Update**: α_a += success, β_a += 1 - success. Optionally discount old evidence (multiply α and β by 0.98 per day) to track habituation, which HeartSteps showed is real.
5. **Self-check**: simulate 3 synthetic users with different true best arms. Assert that the posterior-mean argmax matches the truth after N≈40 deliveries in most runs.

Sketch (Python):
```python
import random
ARMS = ["posture","eye_20_20_20","microbreak","breathing"]
def init(pop_rate, n0=5):  # pop_rate: dict arm->population success rate
    return {a: [pop_rate[a]*n0, (1-pop_rate[a])*n0] for a in ARMS}
def choose(post, allowed):
    s = {a: random.betavariate(*post[a]) for a in allowed}
    return max(s, key=s.get)
def update(post, a, success, decay=1.0):
    for k in post: post[k] = [post[k][0]*decay, post[k][1]*decay]
    post[a][0] += success; post[a][1] += 1-success
```
Probability clipping can be added by sampling uniformly over allowed arms with probability ε=0.1.

### Gaps
- No published HeartSteps V2 or V3 final efficacy numbers for the RL algorithm vs a fixed policy were retrieved. Tomkins et al. evaluated IntelligentPooling largely in simulation and pilot data.
- No study was found applying bandits to desk-worker break or posture prompts specifically.

## 3. LLMs combined with bandits/RL for health messaging (2024-2026)

### Takeaway
The emerging pattern is to let the bandit choose the intervention type and the LLM write the wording, or to use the LLM as a prior or filter for the bandit. In the one real-user trial found (Song et al., n=54 active), LLM-written messages raised perceived acceptance by about 1 point on a 1-5 scale. The bandit layer added no measurable gain on top of the LLM (cMABxLLM 3.79 vs LLM-only 3.79, n.s.). All other LLM+bandit results are simulation-only or very small.

### Cited Findings
- **Song et al. 2025, "Tailored Behavior-Change Messaging for Physical Activity: Integrating Contextual Bandits and LLMs"** [arXiv 2506.07275](https://arxiv.org/html/2506.07275)
  - Design: Bayesian linear TS over 4 types (self-monitoring, gain-frame, loss-frame, social comparison); GPT-4 Turbo writes the text; daily micro-randomization across 5 models; 93 enrolled, 54 active; 941 rated messages.
  - Acceptance (1-5): RCT 2.62, cMAB-only 2.76, LLM-only 3.79, LLM+history 3.89, cMABxLLM 3.79. Templates were about 1 point lower than LLM-only (p<0.001). cMABxLLM vs LLM-only: -0.20, p=0.117.
  - By type: gain-framed best (3.74), loss-framed worst (2.93).
  - Limitations: message length confound (templates shorter); motivation outcome (BREQ-3) not significant; step counts not analyzed.
- **Karine & Marlin, LLM+TS**: an LLM decides to send or withhold, filtering the TS action. In a simulated step-count environment every evaluated LLM improved on standard TS. The follow-up (LLM4TS) has the LLM judge TS actions against participant-described text states; MLHC 2025 (PMLR 298). Simulation only — [arXiv 2501.06980](https://arxiv.org/html/2501.06980v1); [arXiv 2507.03871](https://arxiv.org/html/2507.03871v1); [PMLR v298](https://proceedings.mlr.press/v298/karine25a.html)
- **Alamdari, Cao & Wilson, "Jump Starting Bandits with LLM-Generated Prior Knowledge" (CBLI)**: the LLM generates synthetic preference/reward data to pretrain a contextual bandit, cutting early regret. A secondary source reports a 14-20% reduction in early regret on a conjoint survey, not verified in the original — EMNLP 2024, [arXiv 2406.19317](https://arxiv.org/abs/2406.19317). A 2026 follow-up examines when the LLM prior helps vs hurts (misaligned priors) — [arXiv 2604.02527](https://arxiv.org/html/2604.02527v1)
- **GAMBITTS (Brooks et al. 2025)**: treats the LLM as a stochastic treatment generator, with a TS variant accounting for variability in generated content. Reports lower regret in simulated physical-activity interventions. Known only via the Song et al. related-work section; not independently verified — [arXiv 2506.07275 related work](https://arxiv.org/html/2506.07275)
- **HealthGuru (sleep)**: an LLM chatbot plus a contextual MAB recommending sleep activities from wearable data. In an 8-week study (n=16) it improved sleep duration and activity scores vs a baseline chatbot — [arXiv 2502.13920](https://arxiv.org/abs/2502.13920)
- **Co-Pilot for Health**: AI-optimized daily nudges, +6.17% steps and +7.61% MVPA vs no-nudge control. The algorithm details in the abstract do not clearly specify a bandit — [arXiv 2401.10816](https://arxiv.org/abs/2401.10816)

### Inferences
- For the app, use the bandit for WHICH intervention and the LLM only to phrase a short gain-framed prompt with fixed content constraints, for example "Look 20 ft away for 20 s". The evidence says the LLM's value is acceptability of wording, not choosing the intervention. Gain framing was best on average and loss framing worst.
- The LLM as prior (CBLI-style) fits the cold start. At onboarding, ask the user 2 questions, have the LLM output prior success rates per arm, and convert them to Beta pseudo-counts with a small n0 (2-3) so wrong priors wash out quickly. The 2026 "false start" paper warns that misaligned priors can hurt.
- An LLM gate (Karine & Marlin style) can veto prompts using text context, such as the calendar title "Client call". This is optional and simulation-backed only.

### Gaps
- No real-user RCT shows that LLM+bandit beats a bandit with good templates on behavioral (not perceived) outcomes.
- GAMBITTS primary text and arXiv ID were not retrieved.

## 4. Evidence for the four micro-interventions (desk workers)

### Takeaway
All four have small-to-moderate, mostly short-term evidence:
- microbreaks: d≈0.35 for vigor and fatigue; no overall performance effect
- 20-20-20: symptom relief in a small uncontrolled webcam-based trial; challenged by another study
- posture biofeedback: mixed; the best older RCT found no unique biofeedback benefit
- slow paced breathing: reliable short-term cardiovascular change (SBP SMD -0.45); marginal stress effect

This is good enough to motivate the arms, and the uncertainty is itself a reason for per-user learning.

### Cited Findings
- **Microbreaks**: meta-analysis of 22 samples, N=2335. Vigor d=.36 (k=9, n=913, p<.001); fatigue d=.35 (k=9, n=803, p<.001); performance d=.16 n.s. (k=15). Performance effects appeared only for less cognitively demanding tasks; longer breaks gave larger performance effects — Albulescu et al., PLOS ONE 2022;17(8):e0272460, [PMC9432722](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432722/), [PubMed 36044424](https://pubmed.ncbi.nlm.nih.gov/36044424/)
- **Breaks and MSDs (Cochrane)**: supplementary breaks may reduce neck, shoulder and upper-limb discomfort in data-entry workers (2 studies; very-low to low certainty). 14/15 trials were at high risk of bias — Hoe et al. 2018, [Cochrane CD008570](https://www.cochrane.org/CD008570), [PMC6517177](https://pmc.ncbi.nlm.nih.gov/articles/PMC6517177)
- **20-20-20**: 29 symptomatic computer users; software used the webcam to track breaks, gaze and blinks and sent reminders for 2 weeks. Digital eye strain and dry-eye symptoms decreased (p≤0.045) but returned 1 week after stopping. No change in tear-film or ocular-surface signs. No control group — Talens-Estarelles et al., Cont Lens Anterior Eye 2023, [PubMed 35963776](https://pubmed.ncbi.nlm.nih.gov/35963776/), [Aston PDF](https://publications.aston.ac.uk/id/eprint/44152/1/1_s2.0_S1367048422001990_main.pdf). Contradicted: a 30-subject tablet-reading study found 20-s scheduled breaks did not support use as a therapy for digital eye strain — Johnson & Rosenfield, Optom Vis Sci 2023, "20-20-20 Rule: Are These Numbers Justified?" [BVS/MEDLINE 36473088](https://pesquisa.bvsalud.org/ses/resource/pt/mdl-36473088)
- **Posture biofeedback**:
  - [Seminal] RCT, 188 control-room operators: audible and vibration biofeedback improved posture and reduced MSD symptoms and fatigue (Bazazan et al. 2019).
  - [Seminal] RCT, 66 computer workers: biofeedback added no unique benefit over ergonomic training (Levanon et al. 2012).
  - Small within-subject study: wearable biofeedback reduced neck flexion (p<0.001) during typing. [MDPI IJERPH 18(10):5430](https://www.mdpi.com/1660-4601/18/10/5430)
  - Recent preprint (PostureClip, screen darkens on poor posture, 4 weeks): improved posture angle (p<0.001). [arXiv 2605.25664](https://arxiv.org/html/2605.25664)
  - Summary source for the RCTs: [Cambridge core-reader](https://www.cambridge.org/core/product/A07FD001A901BFC941DEE593112D61AD/core-reader)
  - Ongoing RCTs: [NCT07757932](https://clinicaltrials.gov/study/NCT07757932), [NCT06455774](https://clinicaltrials.gov/study/NCT06455774)
- **Slow paced breathing**: meta-analysis, 31 studies, n=1133. Immediate SBP reduction SMD -0.45 [-0.86, -0.04]. Stress/negative emotion SMD -0.51 [-1.06, 0.03], p=0.06 (marginal). Long-term benefit unclear — Shao, Man & Lee, Mindfulness 2024, [doi:10.1007/s12671-023-02294-2](https://link.springer.com/article/10.1007/s12671-023-02294-2)
- **Breathwork (any type)**: 12 RCTs, n=785; self-reported stress g=-0.35 [-0.55, -0.14] — Fincham et al., Sci Rep 2023, [PMC9828383](https://pmc.ncbi.nlm.nih.gov/articles/PMC9828383/). Rationale for about 6 breaths/min (0.1 Hz resonance) is discussed there.
- **HRV biofeedback**: [Seminal] 58 studies; small-to-moderate effect favoring HRVB, larger vs inactive than active controls. Largest effects for anxiety, depression, anger and performance — Lehrer et al. 2020, [doi:10.1007/s10484-020-09466-z](https://link.springer.com/doi/10.1007/s10484-020-09466-z), [PubMed 32385728](https://pubmed.ncbi.nlm.nih.gov/32385728/). Depression meta-analysis g=0.38 (14 RCTs) — [PMC7988005](https://pmc.ncbi.nlm.nih.gov/articles/PMC7988005/)

### Inferences
- Talens-Estarelles et al. used webcam-based break and blink tracking, a direct precedent for measuring the eye arm by webcam.
- Expected acute signals for reward design:
  - breathing: an HR drop within 1-3 min is the most reliably detectable proximal effect (cardiovascular effects are the robust part of the evidence)
  - posture: an angle change appears immediately but may decay within minutes, so measure the 5-min sustained average, not the instant snap-back
  - blinks: should rise during and right after an eye break
- Effects decay when prompts stop (20-20-20) and habituate over weeks (HeartSteps). Discounting old evidence in the bandit is justified.

### Gaps
- Exact pooled HRV effect for 6/min breathing (Shao et al. full text) and the Lehrer pooled effect size were not extracted.
- No study validates rPPG-measured HR or HRV recovery as a proximal outcome for breathing prompts at a desk.

## 5. LLM-personalized persuasive framing: evidence and risks

### Takeaway
LLM-personalized messages are measurably more persuasive:
- Matz et al. 2024, N=1,788: tailored beat non-tailored.
- Salvi et al. 2025, N=900: personalized GPT-4 had +81.2% odds of shifting agreement vs humans.

This argues for strong guardrails in a health nudge app: transparent, autonomy-supporting gain framing, no exploitation of inferred traits, and user control.

### Cited Findings
- ChatGPT messages tailored to psychological profiles (personality, ideology, moral foundations) were more persuasive than non-personalized ones across 4 studies (7 sub-studies, N=1,788), even with a single-sentence profile prompt — Matz et al., Sci Rep 2024, [doi:10.1038/s41598-024-53755-0](https://www.nature.com/articles/s41598-024-53755-0.pdf), [PMC10897294](https://pmc.ncbi.nlm.nih.gov/articles/PMC10897294)
- GPT-4 with basic sociodemographic personalization was more persuasive than humans in 64.4% of unequal pairs: +81.2% relative odds [+26.0%, +160.7%], N=900. Without personalization the advantage was non-significant (preprint p=0.31) — Salvi et al., Nature Human Behaviour 9:1645-1653 (2025), [doi:10.1038/s41562-025-02194-6](https://ideas.repec.org/a/nat/nathum/v9y2025i8d10.1038_s41562-025-02194-6.html), [arXiv 2403.14380](https://arxiv.org/pdf/2403.14380)
- Mixed evidence: later work reports personality-tailored LLM persuasion is inconsistent across contexts — [Frontiers in Psychiatry 2026](https://www.frontiersin.org/articles/10.3389/fpsyt.2026.1756792/full)
- In health messaging, gain framing scored best and loss framing worst on acceptance — [arXiv 2506.07275](https://arxiv.org/html/2506.07275)

### Inferences
- Risks for this app:
  - Manipulation: personalization power without the user's awareness.
  - Over-reliance: users outsource bodily awareness to prompts, consistent with the 20-20-20 benefit vanishing after reminders stopped ([PubMed 35963776](https://pubmed.ncbi.nlm.nih.gov/35963776/)).
  - Privacy: webcam-derived physiology.
  - Hallucinated health claims in LLM text.
- Mitigations:
  - LLM limited to rephrasing an approved instruction (no new health claims).
  - Gain or neutral framing only, no guilt or loss framing.
  - A "why am I seeing this?" line showing the signal and the arm's learned score.
  - User can disable arms and set caps.
  - All video processed on-device; store only derived scalars.
  - A fading schedule to build habits rather than dependency.

### Gaps
- No study was found specifically on over-reliance or dependency from LLM-generated health nudges. The over-reliance point is an inference.

## 6. Showing "the system learned what works for you" credibly in a 5-minute demo

### Takeaway
Use seeded synthetic users with known ground-truth best arms and show three things:
1. Per-arm posterior curves converging, with the selection share shifting to the user's best arm.
2. A side-by-side of two seeded personas who end up with different best arms (personalization, not just a global winner).
3. A within-user effect estimate vs the "no prompt" control at randomized decision points.

Optionally add a resampling or permutation check in the spirit of "Did we personalize?" to show the difference is not algorithm noise.

### Cited Findings
- The resampling methodology checks whether personalization exceeds what algorithm stochasticity alone would produce, by re-running the RL algorithm on resimulated trajectories — [arXiv 2304.05365](https://arxiv.org/abs/2304.05365), code [GitHub](https://github.com/changon/resampling_heartsteps)
- MRT logic: randomizing including "no intervention" at each decision point gives causal proximal-effect estimates. HeartSteps' early-vs-late effect curve (66% → fading) is the type of plot reviewers recognize — [PMC6401341](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341); [arXiv 2107.03544](https://arxiv.org/pdf/2107.03544)
- Pooled vs personalized trade-off (IntelligentPooling) shows why a population prior plus per-user posterior is the standard framing — [arXiv 2008.01571](https://arxiv.org/pdf/2008.01571)

### Inferences — demo script
1. **Seed** (backend JSON): 2 personas with 10 simulated workdays each, about 8 decision points/day.
   - Persona A, "eye-strain": true success p = eye 0.65, breathing 0.35, posture 0.30, microbreak 0.40.
   - Persona B, "stressed sloucher": p = breathing 0.60, posture 0.55, eye 0.25, microbreak 0.40.
   - Include about 20% "no prompt" decision points with a baseline success p of 0.15 to model natural recovery.
   - Generate the webcam deltas (blink delta, angle delta, HR delta) from these probabilities plus noise, so the reward pipeline is the real one.
2. **Live replay** (about 60 s): stream the seeded history through the actual TS code at 50x speed. Show Beta posterior bands (mean ± 90% CI) per arm narrowing, and a stacked bar of arm selection share by day.
3. **Personalization contrast**: A and B start from the same population prior and end with different top arms. Show a "Your best: 20-20-20 (+0.9 SD blink recovery vs no-prompt)" card.
4. **Honesty check**: run 200 permutations shuffling the arm labels within each persona and show that the observed gap between the best arm and the next is outside the permutation distribution. Report deliveries-to-confidence (for example about 30-40 per persona).
5. **Live moment**: trigger one real prompt on stage, for example slouch → posture prompt. Show the real webcam metric pre/post and the single Beta update, so the posterior visibly moves.
6. **Burden panel**: prompts/day vs cap, dismissal back-off, and the "no prompt" share. Say plainly that the seeded data is synthetic and how many deliveries a real user needs.
- Convergence is credible only if arm gaps are about ≥0.2 in success probability. With smaller gaps a TS with Beta(5·p0, 5·(1-p0)) priors needs far more than 10 days of data. Choose seed gaps honestly and state them.

### Gaps
- No published hackathon-scale or desk-app demonstration protocol was found. The demo design above is inference built on the MRT, TS and resampling literature.
