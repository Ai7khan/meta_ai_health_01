# Differentiation, Business Model and Regulation for a Webcam-Only, On-Device Workplace Wellbeing App (Meta & YTU Startup House Hackathon, Case A2)

Research date: 2026-12-05. About 20 tool calls. Many figures come from search snippets or summaries rather than full-text reads; these are flagged where relevant.

## (a) What makes an AI product defensible versus an "AI wrapper"? (Investor views 2025-2026)

### Takeaway
Investors broadly agree that a thin "LLM API + UI" layer is not defensible. Defensibility comes from proprietary data loops, ownership of the workflow, deep integration, and measurable outcomes. A webcam app that runs the sensing on the device (posture, blinks, rPPG), keeps a longitudinal personal baseline, and acts in the user's workflow (calendar) fits these criteria much better than a chat coach.

### Cited Findings
- a16z (Casado and Wang podcast, May 2025) discusses "the myth of the GPT wrapper," using fast-growing apps like Cursor as examples. Only the episode description was seen. — [a16z](https://a16z.com/podcast/where-value-will-accrue-in-ai-martin-casado-sarah-wang)
- a16z, "Why AI Moats Still Matter (And How They've Changed)" (Rampell and Haber, Dec 2025), and David Haber's essay "Context is King" (Aug 2025) argue that AI-native differentiation comes from context, workflow, and data. Only descriptions were seen. — [a16z podcast](https://a16z.com/podcast/why-ai-moats-still-matter-and-how-theyve-changed/); [a16z Context is King](https://a16z.com/context-is-king/)
- Insight Partners (Nov 2025): a chat window tuned by prompt engineers "might get you early adoption, but not defensibility." — [Insight Partners](https://www.insightpartners.com/?p=25778)
- CRV: application-layer tools built on commoditized models saw the sharpest correction in 2025. — [CRV](https://www.crv.com/content/ai-applications)
- Forgepoint Capital: the core of a wrapper's defensibility is accruing and using proprietary data that foundation models cannot replicate. — [Forgepoint](https://forgepointcap.com/perspectives/margin-of-safety-17-wrappers-vs-foundational-models/)
- Hatchworks names three moat layers: data, behavioral, and workflow, with brand as an accelerant. — [Hatchworks](https://hatchworks.com/blog/gen-ai/ai-wrapper-product-strategy/)
- NFX argues that vertical, domain-specific products replace generic wrappers. — [NFX](https://nfx.com/post/ai-wrapper-dead-verticalization-startups)
- Counterview (SignalFire): optimize for "permanence," meaning whether this layer of the stack will still exist in 10 years, rather than for moats. — [SignalFire](https://www.signalfire.com/blog/why-ai-startups-should-optimize-for-permanence-not-moats)

### Inferences
- How the app maps onto the moat types:
  - **Sensing moat.** Physiological signals that do not exist in any LLM come from the webcam: posture angles, blink rate, rPPG heart rate and HRV proxy. The LLM consumes structured features and never sees raw video. This is the clearest answer to "is it a wrapper?"
  - **Data loop.** A per-user longitudinal baseline (for example, "your blink rate drops 40% in back-to-back meetings") gets better with use. Aggregate, opt-in, anonymized pattern data (meeting load vs. physiological strain) is a dataset no competitor owns.
  - **Workflow moat.** Calendar integration lets the agent act. It can schedule a micro-break in a real calendar gap, suggest declining or shortening meetings, and time eye breaks to the end of calls, instead of interrupting at random like EyeLeo or Stretchly.
  - **Outcome moat.** Before/after metrics such as break adherence, blink-rate recovery, posture-time-in-range, and self-reported eye strain (CVS-Q) are what employers and insurers pay for.
- For the pitch, show the LLM using tool calls (calendar read/write), structured output (JSON coaching plan validated against a schema), and retrieval over the user's own metric history and an evidence base (for example, the 20-20-20 rule and ergonomics guidance). That shows "depth of AI use" beyond a prompt.

### Gaps
- Full text of the a16z essays and podcasts was not read, only descriptions. Specific quotes are not verified.
- No Sequoia or YC primary essay on wrappers was retrieved.

## (b) Competitive landscape: features, pricing, gaps

### Takeaway
The market is split into silos. Posture apps, eye-break timers, camera-vitals SDKs, and corporate mental-health subscriptions each solve one slice. None found combines webcam posture, blink, and pulse sensing with calendar context and an agentic coach, on-device. Camera-vitals vendors sell B2B SDKs (often per-scan and spot-check), not continuous desk wellbeing.

### Cited Findings
**Posture (webcam or sensor):**
- SitApp: free up to 60 min/day on Mac, with Pro in-app prices of $3.99, $34.99, and $89.99 (tier terms unclear). Capterra lists a free plan. — [Mac App Store](https://apps.apple.com/us/app/sitapp-posture-reminder/id6768987893?mt=12); [Capterra](https://www.capterra.com/p/10049908/SitApp/)
- Upright (uprightpose.com) desktop webcam app was "completely free during beta." The page may be outdated. — [Upright](https://www.uprightpose.com/?p=2290)
- Other "Upright"-named apps: UpRight Posture Coach (AirPods motion sensors) at $24.99/yr or $4.99/week. Upright Posture Tracker (iPhone) at $9.99/month, $39.99/yr, or $119.99 lifetime. — [App Store](https://apps.apple.com/app/id6747097271); [App Store](https://apps.apple.com/app/id6747356283)
- Zen Posture (webcam, Mac) at $9.99/yr. PostureNet is free with in-app purchases. MacPosture uses the webcam for sit/stand detection. — [Zen Posture](https://apps.apple.com/us/app/id1640808820?l=en-us); [PostureNet](https://apps.apple.com/us/app/posturenet/id1574005886?l=en); [MacPosture](https://apps.apple.com/us/app/hlth/id1503879351?mt=12&uo=4)

**Camera vitals / rPPG:**
- Binah.ai: B2B SDK (iOS native, Android API 29+, 3 GB RAM minimum), spot and continuous checks, licensed "per measurement or per device." No public rates. Launched a corporate-wellness product (Fierce Healthcare). — [Binah SDK datasheet May 2025](https://www.binah.ai/wp-content/uploads/2023/12/Binah_ai_SDK_Datasheet_MAY_2025.pdf); [Fierce Healthcare](https://www.fiercehealthcare.com/tech/ai-health-startup-captures-vital-signs-via-phone-cameras-launches-new-corporate-wellness)
- NuraLogix (Anura): an FDA 510(k) record K253650 references the "Anura Mobile Core SDK" using transdermal optical imaging. This came from a search summary and should be verified in the PDF. — [FDA K253650](https://www.accessdata.fda.gov/cdrh_docs/pdf25/K253650.pdf)
- VitalLens (Rouast Labs): Python and JS SDK with webcam stream support. Free API key on registration, with paid API plans (VitalLens 2.0 included). Classic rPPG methods (G, CHROM, POS) run without a key but are less accurate. Consumer iOS app also exists. — [PyPI vitallens](https://pypi.org/project/vitallens/); [Rouast blog via scour](https://scour.ing/p/https://www.rouast.com/blog/articles/introducing-vitallens-2-0); [App Store](https://apps.apple.com/us/app/vitallens-heart-rate-monitor/id6472757649)
- Shen.ai offers camera vitals with a 30-day free trial pricing page. Competitors listed alongside FaceHeart include Mindset Medical and Shen AI. — [Shen.ai pricing](https://shen.ai:443/pricing); [CB Insights](https://www.cbinsights.com/company/faceheart/alternatives-competitors)
- Circadify publishes an open-source rPPG-Web repo, which suggests the browser-based approach is feasible. — [GitHub circadify/rPPG-Web](https://github.com/circadify/rPPG-Web)

**Corporate mental wellbeing:**
- Headspace for Work: $12-36 per employee/year for 100+ employees, and $12-20 at 1,000+ (Vendr). Headspace's own small-business plan lists $69.99 per employee/year, dropping to $45. — [Vendr](https://www.vendr.com/marketplace/headspace); [Headspace small business](https://organizations.headspace.com/small-business)
- Calm Business: only an unverified third-party estimate of $5-9/employee/yr, which is internally inconsistent. — [AI Made For](https://www.aimadefor.com/blog/best-meditation-app-for-business-2026/)

### Inferences
- Gap 1: Eye-break apps (EyeLeo, Time Out, Stretchly) are timer-based and do not measure blinks. Posture apps do not measure eyes or pulse. Mental-health apps measure nothing physiological. A single passive webcam that fuses these signals is the differentiator.
- Gap 2: Nobody found uses calendar context. Breaks are timed blindly and do not respect meetings.
- Gap 3: Camera-vitals vendors are SDKs or clinical spot-checks, not consumer or employee products for continuous desk use. They are potential suppliers, not direct competitors.
- Consumer price anchors are roughly $10-40/yr for posture apps. B2B mental-health anchors are roughly $12-36 per employee/yr, rising to $45-70 for small businesses.
- Microsoft Viva Insights is the main "work-pattern wellbeing" incumbent (calendar and email analytics, no sensing). Position it as complementary: "Viva knows your calendar, we know your body."

### Gaps
- No direct data retrieved for EyeLeo, Time Out, Stretchly (known to be free/donation-based or low-cost, unverified here), Posture Pal, "Nekkid" (not found, may not exist), Welltory, Oura/Whoop corporate, or Microsoft Viva Insights pricing.
- No public list prices for Binah, NuraLogix, or VitalLens paid tiers.

## (c) Market size, problem prevalence, and business model

### Takeaway
The global corporate wellness market is about USD 55-75B in 2025, depending on the research firm. The problem is large: roughly two-thirds of computer users report CVS symptoms, MSDs are the EU's most common work-related health problem, and about 40% of employees report daily stress. B2B2C (employer, insurer, or Turkish OHS provider pays; employee owns the data) with a free individual tier is the most credible model.

### Cited Findings
**Market size:**
- Grand View Research puts global corporate wellness at about USD 55.1B in 2025, with North America at 39.0% share. The earlier report gave USD 53.54B in 2024, projecting USD 63.90B by 2030 (3.01% CAGR). A secondary listing gives USD 70.1B by 2033 (3.1% CAGR). — [Grand View Research](https://grandviewresearch.com/industry-analysis/corporate-wellness-market); [GII listing](https://www.gii.tw/report/grvi2040869-corporate-wellness-market-size-share-trends.html)
- Other 2025 estimates vary by scope: Fortune Business Insights USD 68.41B, IMARC USD 75.0B, Mordor USD 66.31B. — [Fortune BI](https://www.fortunebusinessinsights.com/106931); [IMARC](https://www.imarcgroup.com/corporate-wellness-market); [Mordor](https://www.mordorintelligence.com/industry-reports/corporate-wellness-market)

**Problem prevalence:**
- Computer vision syndrome pooled prevalence is 66% (95% CI 59-74; 45 studies; Scientific Reports 2023), ranging from 12% in Japan to 97% in Pakistan. — [Sci Rep 2023 / PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9888747/)
- During COVID, CVS pooled prevalence was 74% (18 studies, n=10,337; BMC Public Health 2024). — [BMC Public Health 2024](https://link.springer.com/10.1186/s12889-024-17636-5)
- Digital eye strain/asthenopia pooled prevalence is 51% overall and 77% among computer workers (JOGH 2026). — [JOGH 2026](https://jogh.org/2026/jogh-16-04053)
- EU-OSHA: work-related MSDs "remain the most common work-related health problem in the EU," with high costs to enterprises and society. Prolonged sitting has increased in office work, with limited practical prevention advice available. Telework raises MSD and mental-health risk. — [EU-OSHA MSD report](https://osha.europa.eu/en/publications/work-related-musculoskeletal-disorders-prevalence-costs-and-demographics-eu); [EU-OSHA MSD research](https://osha.europa.eu/en/themes/musculoskeletal-disorders/research-work-related-msds)
- Gallup State of the Global Workplace 2026 (2025 data): global engagement fell to 20% (peak 23% in 2022). Manager engagement fell from 27% to 22%. Lost productivity is about $10T, roughly 9% of global GDP. About 40% of employees reported a lot of stress the previous day. The 2025 report gave a different cost figure, which was not reconciled. — [Gallup press release 2026](https://www.gallup.com/file/workplace/712607/SOGW_Global-Press-Release-2026-04.pdf); [Korea Herald](https://www.koreaherald.com/article/10712646); [GCN](https://gcn.com/global-worker-engagement-hitsfive-year/22018/)
- Remote/hybrid work: the share of EU employees working from home at least sometimes rose from 8% (2015) to 22% (2024) (Eurofound). A stricter Eurostat-based 2025 figure is 8.9% working primarily from home. — [Eurofound](https://www.eurofound.europa.eu/default/surveys-and-data/data-catalogue/share-of-employees-in-hybrid-work-arrangements-by-gender-and-age-eu-2024); [Voronoi/Eurostat](https://www.voronoiapp.com/maps/-What-percentage-of-employed-Europeans-work-from-home-9501/)

### Inferences
- Business model options:
  1. **B2C freemium.** A free on-device core (posture and blink alerts) plus Pro (pulse, coaching agent, calendar) at about $3-5/month. Anchored by posture apps at $10-40/yr. Hard to scale; good for the funnel.
  2. **B2B2C via employers (preferred).** About $2-4 per seat per month (roughly $24-48/yr), sitting between Headspace for Work ($12-36/yr) and small-business mental-health plans ($45-70/yr). Justified by measurable physical and eye-strain outcomes, not only meditation content.
  3. **Channel via Turkish OHS (İSG) providers / OSGBs.** They deliver legally mandated workplace health services. The app becomes a digital tool for display-screen-equipment risk assessment and training (see (d)).
  4. **Insurers / private health plans.** Wellness incentives tied to aggregate engagement.
- A pitch-friendly bottom-up SAM: the number of Turkish white-collar screen workers × seat price. The Turkish figures need sourcing (see Gaps).

### Gaps
- No reliable Turkey- or EMEA-specific corporate wellness market size was found.
- No Turkey remote/hybrid worker count was found (Eurostat lfsa_ehomp should include Turkey; not queried).
- No euro/lira cost figure for office-worker MSDs was retrieved. The EU-OSHA report holds figures, but they were not extracted.
- WHO ICD-11 burnout (QD85, "occupational phenomenon," not a medical condition, 2019) is from general knowledge and was not fetched in this session. Verify at https://www.who.int/news/item/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases

## (d) Privacy and regulatory constraints (Turkey / EU) and anti-surveillance framing

### Takeaway
The biggest legal risk is the EU AI Act's ban on emotion inference in the workplace. Fatigue and physical states (posture, blinks, heart rate) are outside it, but the Commission guidelines explicitly say "stress or burnout detection" for general well-being does not get the medical exception. So the product must not claim to infer stress, emotions, or burnout from the face. Under KVKK and GDPR, heart-rate and health-derived data are special-category, which favors on-device processing, explicit consent, and employee-owned data. Wellness-only claims keep the product outside medical-device regulation.

### Cited Findings
**EU AI Act Art. 5(1)(f):**
- The ban covers AI systems "to infer emotions of a natural person" in the workplace and education, based on biometric data, with exceptions for medical or safety reasons. The Art. 3(39) definition covers "identifying or inferring emotions or intentions... on the basis of their biometric data." — [FPF, 24 Mar 2026](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/)
- "Physical states, such as pain or fatigue, are not included in this definition." Fatigue detection for pilots and drivers to prevent accidents is explicitly excluded. — [FPF](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/)
- The Commission Guidelines say the medical exception "does not extend to general well-being monitoring, such as stress or burnout detection." Therapeutic uses should only apply to CE-marked medical devices. Safety is limited to protecting life and health. Mood detection's status is "unclear." — [FPF](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/)
- Detection of physical states and readily apparent expressions, gestures, or movements does not qualify as emotion recognition, unless used to infer emotions. The ban applies to deployers (employers) as well as providers. "Workplace" includes any physical or virtual space where work is performed, so home offices are included. — [CMS](https://cms.law/en/gbr/legal-updates/eu-commission-issues-guidelines-on-prohibited-ai-practices-part-ii); [Wolters Kluwer](https://legalblogs.wolterskluwer.com/global-workplace-law-and-policy/the-prohibition-of-ai-emotion-recognition-technologies-in-the-workplace-under-the-ai-act/); [FPF](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/)
- Bundesnetzagentur example of a prohibited use: call-centre webcams tracking employees' emotions such as anger. — [Bundesnetzagentur](https://www.bundesnetzagentur.de/EN/Areas/Digitalisation/AI/08_ProhibitedPractices/start.html)
- The Commission guidelines are non-binding. The CJEU has final interpretation. — [search summary of CMS/Lewis Silkin](https://www.lewissilkin.com/insights/2025/02/17/understanding-the-eu-ai-acts-prohibited-practices-key-workplace-and-advertising-102k011)

**KVKK (Turkey, Law 6698):**
- Law 7499 (12 Mar 2024, in force 1 Jun 2024) rewrote Art. 6 on special-category data. Health data no longer has its own separate regime. All special categories (including health and biometric) share expanded legal bases: explicit consent, explicitly provided by law, factual impossibility, made public by the data subject, establishment/exercise/protection of a right, and confidentiality obligation. — [KVKK guidance](https://www.kvkk.gov.tr/Icerik/8184/Ozel-Nitelikli-Kisisel-Verilerin-Islenmesine-Iliskin-Rehber); [KVKK special-category conditions](https://www.kvkk.gov.tr/Icerik/8364/Ozel-Nitelikli-Kisisel-Verilerin-Islenme-Sartlari); [Erdem & Erdem](https://www.erdem-erdem.av.tr/bilgi-bankasi/kisisel-verilerin-korunmasi-kanununda-degisiklik)
- The list of special categories is closed and cannot be extended by analogy. The KVKK Board treated fingerprint processing for class attendance as Art. 6 biometric processing. The KVKK published a handbook on special-category processing in June 2025. — [KVKK guidance](https://www.kvkk.gov.tr/Icerik/8184/Ozel-Nitelikli-Kisisel-Verilerin-Islenmesine-Iliskin-Rehber); [Medikal Akademi](https://www.medikalakademi.com.tr/?p=218216)

**Turkish OHS law (6331) and display-screen regulation:**
- The Regulation on Health and Safety Measures for Work with Display Screen Equipment (RG 16 Apr 2013, No. 28620, under Law 6331) covers all workplaces with screen work. It requires training on correct posture, the habit of short eye rests, rest breaks, and exercises. Eye exams happen before starting work, at intervals set by the workplace physician based on risk assessment, and when visual problems arise. Art. 7 requires the employer to plan daily work to reduce screen workload. — [Alomaliye text](https://www.alomaliye.com/2013/04/16/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik/); [Adalet Bakanlığı PDF](https://rayp.adalet.gov.tr/resimler/275/dosya/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik04-12-202510-37-am.pdf)

**Medical device boundary (EU MDR):**
- MDCG 2019-11 (Rev. 1, June 2025): whether software is a medical device depends mainly on the manufacturer's intended purpose. Rev. 1 sharpens intended-purpose wording, clarifies Rule 11, and adds guidance on disease-prevention software. — [EC MDCG 2019-11](https://health.ec.europa.eu/document/download/b45335c5-1679-4c71-a91c-fc7a4d37f12b_en); [NSF summary](https://www.nsf.org/au/en/life-science-news/mdcg-2019-11-rev-1-important-updates-for-medical-device-software-mdsw-manufacturers); [OpenRegulatory](https://openregulatory.com/mdcg/mdcg-2019-11)

### Inferences
- **AI Act-safe feature framing.** Detect and report physical and behavioral signals only: posture angle, blink rate, screen time, heart rate, and break adherence. Do not label any facial or physiological signal as "stress," "emotion," "mood," or "burnout." Burnout and stress context should come from self-report check-ins and calendar load, not from face or biometric inference. The "fatigue" exclusion exists, but its clearest example is safety-critical; general office "eye fatigue" framed as a physical state is probably defensible, though not certain.
- Whether a voluntary, employee-installed, on-device app escapes Art. 5(1)(f) is not addressed by the sources found. Consent does not appear to be an exception. Do not rely on consent; rely on not inferring emotions.
- **KVKK/GDPR.** Heart rate and health-derived metrics are health data (special category under KVKK Art. 6 and GDPR Art. 9). On-device processing with no raw video leaving the device, explicit consent, and the employee as controller of their own data minimize exposure. Employer consent is problematic because of the power imbalance (general GDPR doctrine, not fetched here), which is one more reason the employer should receive only aggregates.
- **Anti-surveillance design pattern:** (1) raw video never stored or transmitted; (2) employee-owned personal dashboard; (3) employer sees only team aggregates above a k-anonymity threshold (for example, k≥5-10 people) on non-sensitive metrics (break adherence, average screen-break compliance), never individual heart rate; (4) opt-in, revocable, no performance-management use, written into the contract; (5) open-source the on-device pipeline to build trust.
- **İSG positioning.** The 2013 display-screen regulation already requires posture and eye-rest training and break planning. The app can be pitched as a compliance-support tool for OSGBs and workplace physicians. This is a strong local go-to-market angle.
- **MDR.** Use wellness claims ("helps you take better breaks," "posture awareness"), not diagnostic or preventive-disease claims ("detects CVS," "prevents MSDs," "detects arrhythmia"). Display pulse as a wellness estimate.

### Gaps
- The final Commission Guidelines text (C(2025) 884, published Feb 2025) and the AI Act Art. 99 penalty level (up to EUR 35M or 7% of turnover for Art. 5 breaches) were not fetched. Verify on eur-lex.
- Turkey has no AI Act equivalent in force as far as this research found (not searched). A Turkish AI bill status should be checked.
- KVKK's position on rPPG or facial video specifically was not found.
- Whether Turkish medical device regulation (TİTCK, aligned with EU MDR) treats rPPG wellness apps differently was not checked.
- The minimum break durations in the Turkish display-screen regulation were not confirmed.

## (e) What hackathon juries reward, and wrapper pitfalls

### Takeaway
Judges reward a working live demo (with a recorded backup), clear innovation beyond "wrapping an API," technical depth integrating several systems, real data, and a clear pitch of impact and viability. For this case, demo the camera sensing live, show the agent taking a real calendar action, and show a measurable before/after.

### Cited Findings
- "A working demo, live... beats a more ambitious project shown as slides almost every time." Other authors warn about live-demo failure, and one guide says to record the demo video twice as a backup. — [DEV: what judges actually score](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l); [Reskilll](https://blogs.reskilll.com/what-hackathon-judges-look-for-complete-judging-criteria-breakdown-2026/); [Devfolio guide](https://guide.devfolio.co/docs/guide/participating-in-hackathons/judging-1)
- Typical weights from one source: innovation 20-25%, technical implementation 20-25%, demo/presentation 15-20%. "Just wrapping an API without adding value" scores low on innovation. The source rewards integrating frontend, backend, AI, and an external API, and using real rather than placeholder data. — [Reskilll 2026](https://blogs.reskilll.com/what-hackathon-judges-look-for-complete-judging-criteria-breakdown-2026/)
- Organizers set their own criteria, and the official rubric takes priority. — [Devfolio](https://guide.devfolio.co/docs/guide/participating-in-hackathons/judging-1)
- Five common judging criteria are listed by Eventornado. — [Eventornado](https://eventornado.com/blog/how-to-judge-a-hackathon-5-criteria-to-pick-winners)

### Inferences
- Suggested 3-minute demo arc:
  1. Live webcam: posture slump gets detected, and blink rate drops during a "focus" task (shown on screen).
  2. Pulse estimate is shown with a "wellness estimate" label.
  3. The agent reads today's calendar, sees back-to-back meetings, and books a 5-minute break in a real gap via tool call.
  4. A structured JSON coaching plan is rendered as a UI card.
  5. A privacy panel shows that no video left the device and what an employer would see (k-anonymous team aggregate only).
  6. A 1-slide business case: problem prevalence, B2B2C seat price, and the İSG channel.
- Pitfalls to avoid: a chat-only interface, unvalidated medical claims, stress/emotion labels (AI Act), unclear data ownership, and no measured outcome.
- "Meta" angle: on-device open models (for example, Llama-family small models) fit the on-device privacy story. Speculative; check the hackathon's partner-technology expectations.

### Gaps
- The official Meta & YTU Startup House judging rubric for case A2 was not found or searched. Check the provided technical brief (the .docx in the repo root).
- The JetBrains "notes from the judging table" (June 2026) returned HTTP 403 and was not read.
