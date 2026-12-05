# DeskTwin: Competitive Landscape (December 2026)

Research date: 2026-12-05. This builds on `research_notes/Webcam wellbeing hackathon research/differentiation_business.md` and fills its gaps (eye-break apps, Viva pricing, Oura/Whoop, Calm, FDA-cleared camera vitals, Turkish players, ergonomics software, platform threats).

**Evidence tags** used throughout:
- **[P]** page fetched and read in this session
- **[S]** search snippet, store listing snapshot or secondary aggregator (not read in full)
- **[C]** sources conflict
- **[?]** not found / unverified

Most price figures are [S]. App-store prices vary by region and date. Treat every price as "as listed at the source on the access date", not as a quote.

---

## 1. Executive summary: where the white space is

- **Every part of DeskTwin exists somewhere; the combination does not.** Webcam posture with personal calibration (SitApp, Posturion), meeting-aware break timing (LookAway), calendar break booking (Viva Insights, Reclaim), on-device camera pulse (FaceHeart, Shen SDK) are all shipped products. No one found combines **continuous, passive, browser-only sensing of posture + blinks + pulse** with **sensing-triggered actions** and **per-user measurement of whether the intervention worked**. The moat has to be that closed loop and the intervention-outcome dataset it produces, not any single feature.
- **Camera-vitals vendors are suppliers and benchmarks, not rivals.** They sell 30-60 s spot-scan SDKs (Binah, Shen.ai, NuraLogix, FaceHeart, Presage, VitalLens). At least three hold FDA 510(k) clearances: FaceHeart K223622 for pulse, and NuraLogix K253650 and Presage K254169 (both June 2026) for pulse and breathing rate. They have regulatory validation DeskTwin lacks. Two of them (Binah, Shen.ai) market "stress" outputs to employers, which is exposure under the EU AI Act Art. 5(1)(f) guidelines. That gives DeskTwin a compliance-by-design story it can tell to EU/TR buyers.
- **Break-reminder apps are cheap or free and timer-driven.** Stretchly, Workrave and BreakTimer are free and open source. Time Out runs about $15/yr and LookAway $14.99/yr. They prove demand but anchor B2C willingness-to-pay low. DeskTwin should not compete as a better timer.
- **Employer wellbeing budgets go to mental-health content and EAPs.** Headspace runs about $12-70/employee/yr; Calm about $70/seat/yr self-serve; Wellhub, Spring Health and Lyra sell at PEPM. **No one in that tier offers physical desk-work sensing.** DeskTwin at $2-4/seat/month sits inside the existing price band and adds an objective outcome metric.
- **Turkey has a legal hook nobody digitizes.** The 2013 display-screen regulation (under Law 6331) already obliges employers to assess screen-work risks, train on posture and eye rest, and plan periodic breaks. Turkish wellbeing players (Meditopia, Wellbees, Heltia) are content/counselling platforms. OSGB/İSG software (SAFQOR, Logo eLogo İSG) is paperwork and compliance tracking. Neither does sensing. The OSGB channel is the clearest local wedge.

---

## 2. Landscape map

| Category | Examples | What they own | What they lack (vs DeskTwin) |
|---|---|---|---|
| A. Webcam / sensor posture apps | SitApp, Zen, Posturion, SlouchSniper, NeckCure, Dorso, Upright GO (hardware), Posture Pal (AirPods) | Single-signal posture nudges, often on-device | Eyes, pulse, calendar, outcome learning, employer layer |
| B. Break / eye-rest timers | Stretchly, Workrave, BreakTimer, EyeLeo, Time Out, LookAway, Apple Screen Distance | Habit of breaks, low price, meeting-aware pausing (LookAway) | Any physiological measurement; whether a break helped |
| C. Camera-vitals SDKs | NuraLogix Anura, Binah.ai, Shen.ai, FaceHeart, Presage SmartSpectra, VitalLens, Lifelight, Circadify | Validated rPPG, clearances (FDA/CE) | Continuous desk use, product UX, posture/eyes, actions |
| D. Wellbeing / EAP / benefits | Headspace, Calm, Unmind, Spring Health, Lyra, Wellhub, Personify Health, Oura/WHOOP for business, Welltory, Viva Insights | Employer budget, content, clinical networks, distribution | Objective desk-work signals; most measure nothing physical (wearables need hardware) |
| E. Calendar / focus AI | Reclaim.ai (Dropbox), Motion, Clockwise (shut down), Google Focus time | Autonomous scheduling of focus/breaks | No body signal; breaks are rule-based |
| F. Ergonomics / OHS software | VelocityEHS Office Ergonomics, Cority, Humanscale ergoIQ, TuMeke, Soter, Kinetic, EU-OSHA OiRA, Turkish İSG software | Employer compliance workflow, assessments, EHS buyer | Continuous measurement at the desk; employee-facing coaching |

---

## 3. Feature comparison matrix

Legend: **Y** yes, **N** no (positively stated or clearly out of scope), **?** not found, **P** partial. "Webcam/no-HW" means it works with only the laptop camera and no extra device. Price is the cheapest paid tier found, with its tag.

| Product | Webcam / no-HW | Posture | Eyes (blink / strain) | Pulse / vitals | Calendar context | Takes actions | Personalization / learning | On-device privacy | Employer analytics | Price (tag) |
|---|---|---|---|---|---|---|---|---|---|---|
| **DeskTwin (plan)** | Y (browser) | Y (vs calibration) | Y (blink rate) | Y (rPPG, gated) | Y | Y (books breaks) | Y (per-user bandit on measured recovery) | Y | Y (k>=5 aggregates only) | $2-4/seat/mo planned |
| SitApp | Y | Y | N | N | ? | N (nudges) | P ("personal AI model") | Y | ? | Free 60 min/day; $3.99/mo, $89.99 lifetime [S][C] |
| Zen Posture | Y (desktop), AirPods (iOS) | Y | N | N | N | N | ? | Y (claims local) | ? | $9.99/yr to $119.99/yr listed [S][C] |
| Posturion / SlouchSniper / NeckCure / Dorso (long tail) | Y | Y | N | N | N | P (dim/blur screen) | P (calibration) | Y | N | Posturion $9.99/mo; Dorso free (MIT) [S] |
| Upright GO 2 | N (wearable) | Y | N | N | N | N (vibration) | ? | N/A | ? | ~$70-90 device [S][C] |
| Posture Pal | N (AirPods) | Y (head) | N | N | N | N | ? | ? | N | Pro $9.99-19.99 or $24.99/yr [S][C] |
| Stretchly | N (no camera) | N | P (timer) | N | N | P (break screens) | N | Y (local) | N | Free, open source [S] |
| Workrave | N | N | P (timer) | N | N | P | N | Y | N | Free, open source [S] |
| BreakTimer | N | N | P (timer) | N | N | P | N | Y | N | Free, GPL-3.0 [S] |
| EyeLeo | N | N | P (timer) | N | N | P | N | ? | N | Not verified [?] |
| Time Out (Dejal) | N | N | P (micro-breaks) | N | N | P | N | Y | N | $14.99/12-mo supporter [S] |
| LookAway | ? (camera use not confirmed) | P (reminders) | ? ("blink rate" reminders) | N | P (pauses in meetings) | P | ? | Y (claims local) | N | $14.99/yr; $49.99 lifetime [S] |
| Apple Screen Distance | N (TrueDepth iPhone/iPad only; Mac does not alert) | N | P (distance only) | N | N | N | N | Y | N | Free (OS feature) [S] |
| NuraLogix Anura SDK | Y (spot scan) | N | N | Y (FDA: pulse, breathing) | N | N | N | ? | ? | Not public [?] |
| Binah.ai | Y (spot scan) | N | N | Y (+ "stress level", wellness score) | N | N | N | ? | P (Binah Team) | Per measurement/device, no list price [S] |
| Shen.ai | Y (spot scan) | N | N | Y (30+ "markers", CE IIa claim) | N | N | N | Y (SDK claims on-device) | P (corporate wellness) | ~€0.10/scan + €750/mo Core [S][C] |
| FaceHeart | Y | N | N | Y (FDA: pulse; RR) | N | N | N | Y (on-device) | ? | Not public [?] |
| Presage SmartSpectra | Y | N | N | Y (FDA: pulse, breathing) | N | N | N | P (server only for key auth, per devs) | N | Not found [?] |
| VitalLens API | Y | N | N | Y (HR, RR, HRV) | N | N | N | N? (appears cloud) | N | Free 40 scans/mo; $19/mo Developer [P] |
| Welltory | N (finger on phone camera) | N | N | Y (HRV) | ? | N | P | ? | ? | $79.99-119.99/yr [S][C] |
| Microsoft Viva Insights | N (no sensing) | N | N | N | Y | Y (auto-books breaks, buffers) | P | N/A (cloud M365) | Y (org analytics) | $6/user/mo (Workplace Analytics + Feedback), $12 Suite [S] |
| Headspace for Work | N | N | N | N | N | N | P | N/A | ? | $12-36/emp/yr (Vendr); $45-69.99 small biz [S][C] |
| Calm Business | N | N | N | N | N | N | P | N/A | ? | $70/seat/yr (5-300 seats) [S] |
| Oura / WHOOP for business | N (ring / band) | N | N | Y (wearable) | ? | N | Y | N (cloud) | Y (opt-in group insights) | Quote; consumer Oura $5.99/mo, WHOOP from $199/yr [S] |
| Reclaim.ai | N | N | N | N | Y | Y (Habits, buffers) | P | N/A | ? | $10/seat/mo annual [S][C] |
| Motion | N | N | N | N | Y | Y | P | N/A | ? | ~$19-29/seat/mo [S][C] |
| VelocityEHS Office Ergonomics | N (questionnaire) | P (self-assessment) | N | N | N | N | N | N/A | Y | Quote [?] |
| TuMeke | P (phone video of task) | Y (risk scoring) | N | N | N | N | N | ? | Y | Quote [S] |
| Meditopia / Wellbees / Heltia (TR) | N | N | N | N | N | N | P | N/A | ? | Quote [S] |

Note on employer analytics: Headspace, Calm, the Turkish wellbeing row and Reclaim almost certainly offer some admin or engagement reporting. This session did not verify it, so those cells are "?".

What the matrix shows: only DeskTwin fills the Posture + Eyes + Pulse + Calendar + Actions + Learning columns at once. Each of those columns also has at least one strong incumbent.

---

## 4. Competitor profiles

### A. Posture

- **SitApp.** A webcam posture monitor that runs in the background and nudges on slouch. The App Store says no visual data leaves the Mac and lists a "personal AI model that learns your posture" ([App Store](https://apps.apple.com/us/app/sitapp-posture-reminder/id6768987893?mt=12)) [S].
  - Platform is disputed: "Only for Mac" (App Store) vs Mac/Windows/Linux (Capterra) [C].
  - Free up to 60 min/day. Pro $3.99/mo, $89.99 lifetime ([GetApp](https://www.getapp.com/all-software/a/sitapp/)) [S].
  - Product Hunt desktop launch on 31 Mar 2026 ([PH](https://www.producthunt.com/products/sitapp/launches/sitapp-desktop-ai-posture-coach)).
  - Weakness: posture only, no eyes or pulse, no employer offer found.
- **Zen (PostureHealth Inc.).** YC-backed, $3.5M pre-seed in 2022 ([TechCrunch](https://techcrunch.com/2022/04/29/zen-pre-seed-posture-correction/)).
  - Started as an on-device desktop webcam app, then moved to AirPods motion sensing on iOS.
  - Listed prices range from $9.99/yr to $119.99/yr by region and snapshot ([App Store](https://apps.apple.com/us/app/id1640808820?l=en-us)) [S][C].
  - Weakness (inference): adding AirPods sensing may signal that users resist an always-on camera. That is a risk DeskTwin must design for.
- **Long-tail webcam apps (2025-26).**
  - Posturion: Mac, calibrates to neutral, $9.99/mo ([App Store](https://apps.apple.com/us/app/posturion/id6761686652)) [S].
  - SlouchSniper: Mac, Setapp, dims the screen ([Setapp](https://setapp.com/apps/slouchsniper)) [S].
  - NeckCure: Windows, 100% on-device ([Indie Hackers](https://www.indiehackers.com/product/neckcure)) [S].
  - Dorso: open source, MIT ([GitHub](https://github.com/tldev/dorso)) [S].
  - Users keep objecting to the always-on webcam: "the app needs the webcam on all the time. That's a hard no from me" ([Product Hunt](https://www.producthunt.com/products/fix-posture?page=2)) [S].
  - All are single-platform native apps, which makes them easy to clone and commoditized.
- **Upright GO 2 (Upright Technologies, Tel Aviv).** Back-worn vibration trainer, about $70-90 at retail ([Walmart](https://walmart.com/c/brand/upright); [iClarified](https://www.iclarified.com/i3888/upright-go-2-posture-trainer-and-corrector)) [S][C]. The original GO is no longer sold new at Best Buy ([Best Buy](https://www.bestbuy.com/product/upright-go-posture-trainer-white/J3Q57T3YTC)) [S]. Weakness: hardware friction and wearing compliance.
- **Posture Pal.** Uses AirPods motion sensors for head and neck posture. Free with IAP. Pro is listed at $9.99 or $19.99, annual at $24.99 ([App Store](https://apps.apple.com/us/app/-/id1590316152)) [S][C]. Weakness: needs AirPods and Apple devices, and only tracks head angle.
- **"Nekkid" and "Posturely".** "Nekkid" turned up no results; it may not exist [?]. "Posturely" apps are iPhone-on-a-stand or simple timers, not webcam ([App Store](https://apps.apple.com/app/id6783193470)) [S].

### B. Break and eye-rest

- **Stretchly.** Free, open source (BSD-2-Clause), cross-platform break reminder ([AlternativeTo](https://alternativeto.net/software/stretchly/); [ecosyste.ms](https://repos.ecosyste.ms/hosts/GitHub/repositories/hovancik%2Fstretchly?sha=v1.1.0)) [S].
- **Workrave.** Free, open source; micro-breaks, rest breaks and usage stats ([AlternativeTo](https://alternativeto.net/software/workrave/)) [S].
- **BreakTimer.** Free, GPL-3.0, Win/Mac/Linux. Resets the countdown when you are idle. Last confirmed release v1.2.0 (2022), so it may be stale ([GitHub](https://www.github.com/tom-james-watson/breaktimer-app); [MajorGeeks](https://www.majorgeeks.com/files/details/breaktimer.html)) [S].
- **EyeLeo.** Windows eye-break reminder ([AlternativeTo](https://alternativeto.net/software/eyeleo/)) [S]. Price and license not verified: the official site failed with a certificate error [?].
- **Time Out (Dejal).** Mac; normal breaks plus micro-breaks. Free with supporter IAP: $3.99/3 mo, $14.99/12 mo ([App Store](https://apps.apple.com/us/app/time-out-free/id402592703)) [S].
- **LookAway.** The closest timer competitor. It pauses automatically during meetings, videos and screen recording, processes locally, and offers "separate reminders" for posture, blink rate and screen overtime. Camera-based sensing is **not confirmed** [?]. Free with IAP: $4.99/mo, $14.99/yr, $49.99 lifetime ([App Store](https://apps.apple.com/app/id6747192301)) [S]. Weakness: guesses at strain from time and context instead of measuring it.
- **Apple Screen Distance.** Opt-in Screen Time feature. It uses the TrueDepth camera to warn when an iPhone/iPad is held closer than about 30 cm. On Mac the setting only applies to linked iPhone/iPad and the Mac gives no alerts ([Apple Support](https://support.apple.com/guide/mac-help/mchle20721bd/mac); [Apple](https://support.apple.com/en-me/105007)) [S]. It shows Apple is willing to ship camera-based eye-health nudges.

### C. Camera vitals (suppliers / benchmarks)

- **NuraLogix (Anura).** FDA 510(k) K253650 was granted on 11 Jun 2026 and announced on 16 Jun 2026. It clears the Anura Mobile Core SDK for **spot** pulse and breathing rate in adults "relaxed, still and seated upright", from a 30 s face video, on phones, tablets and **laptops** ([NuraLogix](https://nuralogix.ai/nuralogix-anura-mobile-core-sdk-receives-fda-510k-clearance-for-contactless-measurement-of-heart-pulse-rate-and-breathing-respiration-rate/); [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K253650)) [S]. Pricing not public [?]. **Stronger than DeskTwin** on validated pulse in exactly the desk posture DeskTwin targets. It is a candidate supplier if DeskTwin's own rPPG underperforms.
- **Binah.ai (Israel).** B2B SDK licensed "per measurement or per device" ([datasheet May 2025](https://www.binah.ai/wp-content/uploads/2023/12/Binah_ai_SDK_Datasheet_MAY_2025.pdf)) [S].
  - Total funding is reported anywhere from $13.65M to ~$47.7M [C] ([Globes](https://en.globes.co.il/en/article-israeli-health-monitoring-co-binahai-raises-135m-1001331954)).
  - Markets an HRV-based **"stress level"** (Baevsky index) and a composite "Wellness Score" ([Binah health indicators](https://binah.ai/health-indicators)) [S].
  - Launched "Binah Team" for employee wellbeing ([Calcalist](https://www.calcalistech.com/ctech/articles/0,7340,L-3891533,00.html)) [S].
- **Shen.ai (MX Labs).** Lists ~€0.10/scan plus a platform fee, with the Core tier at €750/mo; another listing says €900 [C] ([Shen pricing](https://shen.ai/es/pricing); [Slashdot](https://slashdot.org/software/p/Shen-AI/)) [S].
  - Claims CE Class IIa and on-device SDK processing ([Shen SDK](https://shen.ai/sdk)) [S].
  - The corporate-wellness page says workday scans can "identify rising stress levels" and lists BP, BMI, HR, HRV, vascular age and breathing rate ([Shen corporate wellness](https://shen.ai/corporate-wellness)) [P].
- **FaceHeart (Taiwan).** FDA K223622 for pulse (50-180 bpm, ±3 bpm), plus a later clearance for respiratory rate. On-device, runs on laptops. About $44.7M raised per CB Insights ([FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPMN/pmn.cfm?ID=K223622); [CB Insights](https://www.cbinsights.com/company/faceheart)) [S].
- **Presage SmartSpectra.** FDA K254169 (18 Jun 2026) for pulse and breathing rate. SDKs for Android, iOS, C++ and Node. Ran a 2026 developer challenge, which seeds webcam wellness apps ([FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K254169); [DEV](https://dev.to/caleb_akomaye/mochi-a-daily-pause-for-stillness-cbc)) [S].
- **VitalLens (Rouast Labs).** Developer-friendly ([Rouast API](https://www.rouast.com/api/)) [P]:
  - Free: 20K frames/mo (~40 scans, HR+RR).
  - Developer: $19/mo (VitalLens 2.0 with HRV).
  - Business: $199/mo.
  - Inference appears to run in the cloud on downsampled frames, which conflicts with DeskTwin's on-device stance. Classic POS/CHROM methods run locally without a key ([PyPI](https://pypi.org/project/vitallens/)) [S].
- **Lifelight (xim, UK).** CE Class IIa under EU MDR; indicative BP, pulse and respiration. Assessed by NICE ([NICE MIB213](https://www.nice.org.uk/advice/mib213/chapter/The-technology)) [S]. No FDA clearance found [?].
- **Circadify.** Pre-seed/seed, ~$150K, 2-10 staff. Open-source web SDK that needs an API key ([Caplight](https://www.caplight.com/company/circadify); [GitHub](https://github.com/circadify/rPPG-Web)) [S]. Shows browser rPPG is commodity.
- **Welltory.** Measures HRV with a finger on the phone camera and flash, not the face. Free tier allows 1 measurement/day. Premium $119.99/yr or $299.99 lifetime (US listing) ([Welltory help](https://help.welltory.com/articles/4007331); [App Store](https://apps.apple.com/us/app/welltory-health-heart-rate/id1074367771)) [S][C]. It has been listed as "Welltory: Stress & Heart Rate" ([Adapty paywall library](https://adapty.io/paywall-library/welltory/)) [S]. That is a B2C positioning DeskTwin cannot copy in the workplace.

### D. Wellbeing, EAP, benefits

- **Microsoft Viva Insights.** The most important adjacent incumbent.
  - **Personal insights** are private to the employee; neither the manager nor the admin can see them ([Microsoft](https://support.microsoft.com/en-us/viva-insights)) [S].
  - **It already books time:** it finds calendar gaps and books breaks, lunch and learning time, adds pre/post-meeting buffers, and runs a "virtual commute" wind-down in Teams ([time management](https://support.microsoft.com/en-us/viva/insights/time-management-features-in-viva-insights); [virtual commute](https://support.microsoft.com/en-US/viva/insights/virtual-commute-in-viva-insights)) [S].
  - Pricing: "starting from" US $6/user/mo (Workplace Analytics & Employee Feedback) and $12 Viva Suite, annual ([Microsoft Viva pricing](https://www.microsoft.com/en-us/microsoft-viva/pricing)) [S]. Some features are included in M365/Copilot plans.
  - Weakness: no body signal. It times breaks by calendar alone.
- **Headspace for Work.** $12-36/employee/yr at 100+ seats, $12-20 at 1,000+ ([Vendr](https://www.vendr.com/marketplace/headspace)). The small-business page shows $69.99 to $45 ([Headspace](https://organizations.headspace.com/small-business)) [S][C].
- **Calm Business.** Self-serve $70/seat/yr for 5-300 seats; custom quote above that ([Calm](https://health.calm.com/?p=19136); [Front Desk Review](https://frontdeskreview.com/software/meditation-apps/calm.md)) [S]. This replaces the earlier unverified $5-9 estimate.
- **Unmind.** Quote-only; third-party figures unreliable ([Spill](https://www.spill.chat/eap-review/unmind)) [?].
- **Spring Health / Lyra.** Clinical mental-health EAP replacements sold at PEPM; rates not public.
  - Spring: $3.3B valuation (Jul 2024), acquiring Alma, close expected Q2 2026 ([Fierce Healthcare](https://www.fiercehealthcare.com/health-tech/spring-health-buy-alma-move-boost-position-mental-health-market)) [S].
  - Lyra: valuation reported at $4.6-5.9B [C].
  - Buyers report "point-solution fatigue" ([BHB](https://bhbusiness.com/2026/01/29/what-the-spring-health-alma-deal-means-for-the-future-of-digital-health-dealmaking/)) [S]. That is a sales headwind for any new wellbeing point solution, DeskTwin included.
- **Wellhub (ex-Gympass).** Fitness/wellness benefits network. Employer fees from ~$0.50/emp/mo (G2) to $2-5 (Blue365) [C]. Valuation ~$2.4-3.3B [C] ([G2](https://www.g2.com/products/wellhub/pricing); [Wikipedia](https://en.wikipedia.org/wiki/Wellhub)) [S].
- **Personify Health (Virgin Pulse + HealthComp, 2024).** Claims "over 30 million" members across US employers ([Fierce Healthcare](https://www.fiercehealthcare.com/digital-health/personify-health-launches-updated-wellbeing-platform-experience-2-new-capabilities)) [S]. US-centric; integration partner rather than rival.
- **Oura for Business / WHOOP Unite.** Wearable-based programs with opt-in group dashboards, quote-based ([Oura](https://ouraring.com/business); [Fitt/WHOOP Unite](https://www.fittechglobal.com/fit-tech-news/Whoop-takes-on-employee-burnout-with-wellness-platform-Whoop-Unite/349626)) [S]. WHOOP bulk orders need a minimum of 50 ([WHOOP](https://www.whoop.com/corporate-gifting)) [S].
  - Consumer baselines: Oura £5.99/mo (Jul 2026), WHOOP One from ~$199/yr ([Vitality](https://www.vitality.co.uk/business/health-insurance/small-business-alt/oura); [Sacra](https://sacra.com/c/whoop/)) [S].
  - **Stronger than DeskTwin** on 24/7 physiology (sleep, HRV). Weaker on desk-specific signals and on cost (hardware).
- **Yerbo (burnout survey).** Free Burnout Index still listed, but Tracxn marks the company "deadpooled" [C] ([Tracxn](https://tracxn.com/d/companies/yerbo/__Mw3AiAOFAYC1HO5t7DZzNfQxPT_cr97hAhoWkd4DvXU)) [S]. Shows that survey-only burnout tools struggle.

### E. Calendar and focus AI

- **Reclaim.ai.** Acquired by Dropbox in **Aug 2024** (not 2026). At the time: 22 staff, 43K companies, 320K users ([TechCrunch](https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai)) [S]. Features include Habits, Focus Time and Buffer Time. Pricing: Lite free; Starter $10, Business $15/seat/mo annual ([Reclaim pricing](https://reclaim.ai/pricing); [Morgen](https://www.morgen.so/blog-posts/reclaim-pricing)) [S][C].
- **Clockwise.** Shut down on **27 Mar 2026**. The team reportedly moved to Salesforce [S, single source] ([Reclaim blog](https://reclaim.ai/blog/clockwise-shutdown-news)). This shows standalone calendar AI is hard to sustain and tends to get absorbed into a platform.
- **Motion.** AI calendar plus tasks, ~$19-29/seat/mo depending on billing and date ([Toolradar, checked 17 Nov 2026](https://toolradar.com/tools/motion?alert=motion); [Capterra](https://www.capterra.com/p/214264/Motion/pricing)) [S][C].
- **Google Calendar Focus time.** Blocks time, mutes chat and auto-declines meetings, work accounts only. Not a break reminder ([Google](https://support.google.com/calendar/answer/11190973)) [S].
- **Zoom.** "Take Back Lunch" campaign with AI Companion 3.0, Mar 2026 ([Zoom IR](https://investors.zoom.us/news-releases/news-release-details/zoom-ai-companion-30-empowers-workers-reclaim-time-backed-new)). The ML break-scheduling idea is a **patent filing only** ([Daily Upside](https://www.thedailyupside.com/technology/artificial-intelligence/zooms-work-life-balancer-adds-to-ai-powered-productivity-tool-race/)) [S].

### F. Ergonomics / OHS software

- **VelocityEHS Office Ergonomics (ex-Humantech).** Online training plus a <10 min self-assessment in 13 languages. Gives instant recommendations and manager reports on action plans and equipment ([UPenn](https://ehrs.upenn.edu/health-safety/ergonomics/computer-ergonomics/humantech-office-ergonomics); [VelocityEHS](https://www.ehs.com/wp-content/uploads/2024/07/VelocityEHS_Capability-Sheet_Office-Ergonomics.pdf)) [S]. Quote-based [?].
- **Cority Office Ergonomics Essentials.** Remote and in-office workstation assessment, standalone or in CorityOne ([Safety+Health](https://www.safetyandhealthmagazine.com/articles/23562-office-ergonomics-software)) [S].
- **Humanscale ergoIQ Home.** Cloud needs-assessment for WFH staff ([Humanscale](https://www.humanscale.com/products/consulting/ergoIQ-Home)) [S].
- **TuMeke.** Computer-vision ergonomic risk scoring from phone video, industrial and office. $10M Series A led by Intel Capital. Quote-based, with facility or user licensing ([Intel Capital](https://www.intelcapital.com/tumeke-raises-10m-in-series-a-funding-led-by-intel-capital/); [G2](https://www.g2.com/products/tumeke/pricing)) [S].
- **Soter Analytics (SoterCoach) / Kinetic (Reflex).** Industrial wearables for lifting and bending, not desks ([SoterCoach](https://apps.apple.com/us/app/sotercoach/id1517618280); [Kinetic/R/GA](https://ventures.rga.com/press/portfolio/kinetic-raises-4-5m-reduce-workplace-injuries-industrial-workforce)) [S].
- **EU-OSHA OiRA Office tool.** Free online risk assessment covering workstation ergonomics, lighting and psychosocial risk ([EU-OSHA](https://osha.europa.eu/en/highlights/your-office-safe-and-healthy-ask-oira)) [S]. Its EU legal basis is Directive 90/270/EEC, which requires screen work to be "periodically interrupted by breaks or changes of activity" ([EU-OSHA](https://osha.europa.eu/en/legislation/directives/5)) [S].
- "Ergonomics Plus" and "ErgoCentric" office tools were not found in searches [?].
- Pattern: this whole category does **point-in-time** assessment (questionnaire, video). DeskTwin is **continuous** measurement. It could be sold *into* these platforms as a data source.

---

## 5. Turkey: landscape and channel

**Legal hook (Law 6331 + 2013 display-screen regulation, RG 16.04.2013 No. 28620)** ([text, fetched](https://www.alomaliye.com/2013/04/16/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik/) [P]; [Adalet Bakanlığı PDF](https://rayp.adalet.gov.tr/resimler/275/dosya/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik04-12-202510-37-am.pdf)):

| Article | Obligation | DeskTwin fit |
|---|---|---|
| Madde 5 | The employer assesses risks from screen equipment in the workplace risk assessment and removes or minimizes them, at no cost to workers | Aggregate posture-time-in-range and break-adherence as evidence for the risk assessment |
| Madde 6 | Training before starting work and on major changes, covering correct posture, eye protection, breaks and exercises | In-the-moment micro-training (posture reset, 20-20-20) with completion logs |
| Madde 7 | Plan work so operators **periodically take breaks or rotate tasks** | Calendar-aware break booking. **The regulation sets no "X minutes per hour" rule.** Do not claim one. |
| Madde 9 | Eye exams before screen work, at intervals the workplace physician sets from the risk assessment, and when vision problems appear | Blink/eye-strain trend as a *non-diagnostic* prompt for "consider your scheduled eye exam" |

**Channel: OSGBs (Ortak Sağlık Güvenlik Birimi).** These are the outsourced providers of legally required workplace physicians and safety specialists.
- Roughly **2,570 authorized OSGBs** (end-2024) and about **145K professionals serving ~773K workplaces** (Oct 2025), per Scrap.io citing BirGün and the Ministry ([Scrap.io](https://scrap.io/tr/osgb-firmalari-listesi)) [S]. Not official figures.
- Authorization and contracts run through the Ministry's **İSG-KATİP** system ([ÇSGB OSGB guide](https://csgb.gov.tr/Media/fquimfj1/osgb-başvuru-rehberi-16-09-2024-v2.pdf)) [S].
- OSGBs need differentiation and digital evidence of service delivery. A white-label "ekranlı araç risk modülü" gives them both.

**Local competitors**
- **İSG/OSGB software.** These are document and compliance tools, not sensing.
  - SAFQOR: Premium 5,000 TRY/mo ([GetApp](https://www.getapp.com/all-software/a/safqor/)) [S].
  - Logo eLogo İSG: on-prem or cloud, used by OSGBs ([Logo brochure](https://cdn.logo.com.tr/files/logocomtr/Uploads/Documents/logo-elogo-isg-tanitim-brosuru-tr.pdf)) [S].
  - Pius ([Pius](https://piussoftware.com/en/project/isg-osgb-yazilimi)) [S].
  - These are **integration partners**: DeskTwin aggregates could feed their risk-assessment records.
- **Corporate wellbeing / EAP.**
  - **Meditopia for Work**: EAP with clinical psychologists, a Wellness Pass gym network, annual contracts, custom pricing ([Meditopia](https://meditopia.com/tr/forwork); [plans](https://meditopia.com/tr/plans)) [S].
  - **Wellbees**: B2B SaaS. $2.2M seed in 2022 led by 212; 250K+ employees at 100+ companies per Ekonomist ([Webrazzi](https://webrazzi.com/2022/05/11/yeni-nesil-calisan-esenligi-platformu-wellbees-2-2-milyon-dolar-yatirim-aldi); [Ekonomist](https://www.ekonomist.com.tr/makale/saglikta-yeni-yatirim-alani-kurumsal-wellbeing-70648)) [S].
  - **Heltia** (ex-Salus): online psychologists, dietitians and physiotherapists. $4.7M seed in Nov 2023 ([CB Insights](https://www.cbinsights.com/company/salus-3); [Northzone](https://www.northzone.com/portfolio/heltia)) [S]. Ekonomist cites $8.5M total [C].
  - **Wellopia** and **Evital** are also mentioned ([Ekonomist](https://www.ekonomist.com.tr/makale/saglikta-yeni-yatirim-alani-kurumsal-wellbeing-70648)) [S].
  - Budget signal: 29% of Turkish firms plan to raise wellbeing budgets above inflation (Aon 2025, via Ekonomist) [S].
- "Hisset" turned up no results [?].

**Open design decision (unresolved).** OSGB workplace physicians may expect **individual-level** data; that is how occupational medicine works. This conflicts with "employer sees only k>=5 aggregates." One option: the employer/HR sees aggregates only, while the işyeri hekimi gets individual summaries only with a **separate, revocable explicit consent** under KVKK Art. 6, never raw vitals by default. This needs legal review before any OSGB pilot.

---

## 6. How DeskTwin is different, and where it is not

**Be honest about commodity parts.** Webcam posture, break timers, calendar break booking, on-device processing and personal calibration all exist (see matrix). A pitch that claims any of these alone as unique will be taken apart in Q&A.

**Defensible differentiators**
1. **Closed-loop measurement.** Every intervention is scored by the webcam signal that follows it: posture back in range, blink rate recovered, pulse settled versus matched no-prompt moments. Timers (Stretchly, LookAway), calendar AIs (Viva, Reclaim) and content apps (Headspace, Calm) **cannot tell whether a break worked**.
2. **Data moat: per-user baselines × intervention-outcome pairs.** A per-user contextual bandit generates a dataset nobody else collects: which micro-intervention works for which person in which calendar context. Pooled, opt-in and anonymized, this becomes priors for new users (faster cold start) and outcome evidence for employers. It compounds with use and is not in any foundation model.
3. **Three signals, one camera, zero install.** Browser-only (MediaPipe, WebGPU/WASM) and cross-platform. Competitors are single-signal and single-OS (Mac-only Posturion/SitApp, Windows-only NeckCure) or need hardware (Upright, AirPods, Oura, WHOOP). Zero install also lowers IT procurement friction in B2B.
4. **Continuous and passive, not spot-check.** Vitals SDKs need a deliberate 30-60 s still scan. DeskTwin gates pulse on signal quality and uses it as one input to a desk-work loop, not as a medical reading.
5. **Sensing-triggered, calendar-placed actions.** Viva and Reclaim book breaks by rules. LookAway avoids meetings. DeskTwin books *when the body signal says so* and *where the calendar allows*, and explains why with metrics cited from the user's own data and a guideline corpus.
6. **Compliance by design (EU AI Act Art. 5(1)(f), KVKK/GDPR).** Physical signals only; no emotion, stress or burnout inference from face or pulse. The Commission guidelines say the medical exception "does not extend to general well-being monitoring, such as stress or burnout detection" ([FPF](https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/)). Vendors marketing face-scan "stress" to employers (Binah's stress level, Shen.ai's "rising stress levels") carry **regulatory exposure** in EU workplaces. The guidelines are non-binding, so this is a risk for them, not a settled violation. DeskTwin can say it is "built for the EU workplace from day one" without disparaging anyone.
7. **Employee-owned data, k>=5 employer aggregates.** Viva has the same privacy posture for personal insights. Most wellbeing platforms report engagement only. DeskTwin adds an objective physical metric under the same privacy rules.

**Where competitors are stronger**
- **Validated vitals:** NuraLogix, Presage and FaceHeart hold FDA clearances; Shen and Lifelight claim CE IIa. DeskTwin's pulse is an uncleared wellness estimate and must say so.
- **Distribution:** Viva comes bundled with M365 and already books breaks. Headspace, Calm and Wellhub own HR budget lines and procurement relationships.
- **Content and clinical depth:** EAPs (Spring, Lyra, Meditopia, Heltia) offer therapists. DeskTwin should refer, not replace.
- **24/7 physiology:** Oura and WHOOP cover sleep and recovery; DeskTwin sees only desk hours.
- **Trust in always-on cameras:** posture apps report users refusing an always-on webcam, and Zen pivoted to AirPods. That is a real adoption risk. Mitigations: visible on-device indicator, scheduled sensing windows, open-source pipeline.
- **Accuracy limits:** webcam pose with the desk hiding the shoulders, and rPPG under motion and low light, are weaker than wearables.

---

## 7. Threats: who could copy fastest, and the response

| Threat | What they already have | Likelihood / speed | DeskTwin response |
|---|---|---|---|
| **Microsoft (Viva + Windows Copilot+)** | Viva auto-books breaks and buffers. Windows Studio Effects already runs camera AI on the NPU (eye contact, blur) ([Windows Central](https://www.windowscentral.com/microsoft/windows-11/microsoft-is-finally-fixing-my-biggest-pet-peeve-with-cameras-and-studio-effects-on-windows-11-copilot-pcs)) [S]. *Inference:* they have every piece. No posture or eye-wellbeing feature found as of 2026 [?]. | Highest. Main brake: Microsoft's own caution about camera monitoring at work. | Integrate rather than fight: Teams/Outlook add-in, Viva as a data partner ("Viva knows your calendar; DeskTwin knows your body"). Own the outcome dataset and TR/EU OHS compliance, which Microsoft will not localize. |
| **Apple** | Screen Distance (TrueDepth, iPhone/iPad), AirPods head-motion APIs used by Posture Pal and Zen | Medium. Apple ships consumer features, not employer programs. | Cross-platform browser product. Apple does not do employer aggregates or Turkish OHS. |
| **Zoom** | Camera already on during meetings; "Take Back Lunch"; break-scheduling patent filing only | Medium-low | Meeting-platform-agnostic; senses between meetings too. |
| **Google** | Calendar Focus time, Workspace wellbeing messaging | Low-medium | Google Calendar integration as a channel. |
| **Vitals SDK vendors moving downstream** (Binah Team, Shen corporate) | Validated rPPG, corporate-wellness sales motion | Medium | They are spot-scan and stress-framed. DeskTwin is continuous, physical-only, and closed-loop. They could also be suppliers. |
| **LookAway / SitApp adding signals** | Local processing, meeting awareness, paying users | Medium; small teams move fast | No employer layer, no OHS channel, single-OS. Speed to B2B pilots matters most. |
| **OSGB software vendors** adding a "screen-work module" | OSGB customer base | Low (no CV capability) | Partner and white-label first. |

---

## 8. Positioning and pricing

**Positioning statement.** For desk workers and the employers and OSGBs responsible for their health, DeskTwin is a zero-install, on-device webcam coach. It measures posture drift, blink rate and pulse against each person's own baseline, books the right micro-break into the calendar, and learns which break actually works for that person. Timers guess and wellbeing apps measure nothing physical. DeskTwin closes the loop, and does so within EU AI Act and KVKK limits: physical signals only, employee-owned data, anonymous team aggregates for employers.

**Pricing benchmarks**

| Product | Price | Unit | Date / tag | Source |
|---|---|---|---|---|
| Stretchly / Workrave / BreakTimer | Free | - | 2026 [S] | [AlternativeTo](https://alternativeto.net/software/stretchly/) |
| Time Out | $14.99 | per user / 12 mo | listing ©2024 [S] | [App Store](https://apps.apple.com/us/app/time-out-free/id402592703) |
| LookAway | $14.99 / $49.99 | yr / lifetime | 2026 [S] | [App Store](https://apps.apple.com/app/id6747192301) |
| SitApp | $3.99 / $89.99 | mo / lifetime | 2026 [S][C] | [GetApp](https://www.getapp.com/all-software/a/sitapp/) |
| Posturion | $9.99 | mo | 2026 [S] | [App Store](https://apps.apple.com/us/app/posturion/id6761686652) |
| Welltory Premium | $119.99 | yr | 2026 [S][C] | [App Store](https://apps.apple.com/us/app/welltory-health-heart-rate/id1074367771) |
| VitalLens API | $0 / $19 / $199 | mo | Dec 2026 [P] | [Rouast](https://www.rouast.com/api/) |
| Shen.ai SDK | ~€0.10/scan + €750 (or €900) | mo | 2026 [S][C] | [Shen](https://shen.ai/es/pricing) |
| Viva Insights (Workplace Analytics & Feedback) | from $6 | user / mo, annual | 2026 [S] | [Microsoft](https://www.microsoft.com/en-us/microsoft-viva/pricing) |
| Viva Suite | from $12 | user / mo, annual | 2026 [S] | [Microsoft](https://www.microsoft.com/en-us/microsoft-viva/pricing) |
| Headspace for Work | $12-36 (100+), $45-69.99 (small biz) | employee / yr | 2026 [S][C] | [Vendr](https://www.vendr.com/marketplace/headspace); [Headspace](https://organizations.headspace.com/small-business) |
| Calm Business | $70 | seat / yr (5-300) | 2026 [S] | [Calm](https://health.calm.com/?p=19136) |
| Wellhub | ~$0.50-5 | employee / mo (employer fee) | 2026 [S][C] | [G2](https://www.g2.com/products/wellhub/pricing); [Blue365](https://blue365deals.com/gympass-employers) |
| Reclaim.ai | $10 / $15 | seat / mo, annual | 2026 [S][C] | [Reclaim](https://reclaim.ai/pricing) |
| Motion | ~$19-29 | seat / mo | Nov 2026 [S][C] | [Toolradar](https://toolradar.com/tools/motion?alert=motion) |
| SAFQOR (TR İSG software) | 5,000 TRY | mo (Premium) | 2026 [S] | [GetApp](https://www.getapp.com/all-software/a/safqor/) |
| **DeskTwin (proposed)** | Free individual; **$2-4** (~$24-48/yr) | seat / mo, employer | plan | - |

Reading: $2-4/seat/month sits **below Viva Suite ($12) and Calm ($70/yr ≈ $5.8/mo)**, overlaps Headspace's enterprise band, and is far below hardware programs. A TRY-priced OSGB add-on should be modeled separately. OSGB contract pricing norms (per employee vs per workplace, by hazard class) were not found [?] and need pilot discovery.

---

## 9. Sources (all accessed 2026-12-05)

Posture: <https://apps.apple.com/us/app/sitapp-posture-reminder/id6768987893?mt=12> · <https://www.getapp.com/all-software/a/sitapp/> · <https://www.capterra.com/p/10049908/SitApp/> · <https://www.producthunt.com/products/sitapp/launches/sitapp-desktop-ai-posture-coach> · <https://techcrunch.com/2022/04/29/zen-pre-seed-posture-correction/> · <https://apps.apple.com/us/app/id1640808820?l=en-us> · <https://apps.apple.com/us/app/posturion/id6761686652> · <https://setapp.com/apps/slouchsniper> · <https://www.indiehackers.com/product/neckcure> · <https://github.com/tldev/dorso> · <https://www.producthunt.com/products/fix-posture?page=2> · <https://walmart.com/c/brand/upright> · <https://www.iclarified.com/i3888/upright-go-2-posture-trainer-and-corrector> · <https://www.bestbuy.com/product/upright-go-posture-trainer-white/J3Q57T3YTC> · <https://apps.apple.com/us/app/-/id1590316152> · <https://apps.apple.com/app/id6783193470>

Breaks / eyes: <https://alternativeto.net/software/stretchly/> · <https://repos.ecosyste.ms/hosts/GitHub/repositories/hovancik%2Fstretchly?sha=v1.1.0> · <https://alternativeto.net/software/workrave/> · <https://alternativeto.net/software/eyeleo/> · <https://www.github.com/tom-james-watson/breaktimer-app> · <https://www.majorgeeks.com/files/details/breaktimer.html> · <https://apps.apple.com/us/app/time-out-free/id402592703> · <https://apps.apple.com/app/id6747192301> · <https://support.apple.com/en-me/105007> · <https://support.apple.com/guide/mac-help/mchle20721bd/mac>

Camera vitals: <https://nuralogix.ai/nuralogix-anura-mobile-core-sdk-receives-fda-510k-clearance-for-contactless-measurement-of-heart-pulse-rate-and-breathing-respiration-rate/> · <https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K253650> · <https://www.binah.ai/wp-content/uploads/2023/12/Binah_ai_SDK_Datasheet_MAY_2025.pdf> · <https://binah.ai/health-indicators> · <https://en.globes.co.il/en/article-israeli-health-monitoring-co-binahai-raises-135m-1001331954> · <https://www.calcalistech.com/ctech/articles/0,7340,L-3891533,00.html> · <https://shen.ai/es/pricing> · <https://slashdot.org/software/p/Shen-AI/> · <https://shen.ai/sdk> · <https://shen.ai/corporate-wellness> · <https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPMN/pmn.cfm?ID=K223622> · <https://www.cbinsights.com/company/faceheart> · <https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K254169> · <https://dev.to/caleb_akomaye/mochi-a-daily-pause-for-stillness-cbc> · <https://www.rouast.com/api/> · <https://pypi.org/project/vitallens/> · <https://www.nice.org.uk/advice/mib213/chapter/The-technology> · <https://www.caplight.com/company/circadify> · <https://github.com/circadify/rPPG-Web> · <https://help.welltory.com/articles/4007331> · <https://apps.apple.com/us/app/welltory-health-heart-rate/id1074367771>

Wellbeing / EAP: <https://www.microsoft.com/en-us/microsoft-viva/pricing> · <https://support.microsoft.com/en-us/viva-insights> · <https://support.microsoft.com/en-us/viva/insights/time-management-features-in-viva-insights> · <https://support.microsoft.com/en-US/viva/insights/virtual-commute-in-viva-insights> · <https://www.vendr.com/marketplace/headspace> · <https://organizations.headspace.com/small-business> · <https://health.calm.com/?p=19136> · <https://frontdeskreview.com/software/meditation-apps/calm.md> · <https://www.spill.chat/eap-review/unmind> · <https://www.fiercehealthcare.com/health-tech/spring-health-buy-alma-move-boost-position-mental-health-market> · <https://bhbusiness.com/2026/01/29/what-the-spring-health-alma-deal-means-for-the-future-of-digital-health-dealmaking/> · <https://www.g2.com/products/wellhub/pricing> · <https://blue365deals.com/gympass-employers> · <https://en.wikipedia.org/wiki/Wellhub> · <https://www.fiercehealthcare.com/digital-health/personify-health-launches-updated-wellbeing-platform-experience-2-new-capabilities> · <https://ouraring.com/business> · <https://www.vitality.co.uk/business/health-insurance/small-business-alt/oura> · <https://www.fittechglobal.com/fit-tech-news/Whoop-takes-on-employee-burnout-with-wellness-platform-Whoop-Unite/349626> · <https://www.whoop.com/corporate-gifting> · <https://sacra.com/c/whoop/> · <https://tracxn.com/d/companies/yerbo/__Mw3AiAOFAYC1HO5t7DZzNfQxPT_cr97hAhoWkd4DvXU>

Calendar AI: <https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai> · <https://reclaim.ai/pricing> · <https://www.morgen.so/blog-posts/reclaim-pricing> · <https://reclaim.ai/blog/clockwise-shutdown-news> · <https://toolradar.com/tools/motion?alert=motion> · <https://www.capterra.com/p/214264/Motion/pricing> · <https://support.google.com/calendar/answer/11190973> · <https://investors.zoom.us/news-releases/news-release-details/zoom-ai-companion-30-empowers-workers-reclaim-time-backed-new> · <https://www.thedailyupside.com/technology/artificial-intelligence/zooms-work-life-balancer-adds-to-ai-powered-productivity-tool-race/> · <https://www.windowscentral.com/microsoft/windows-11/microsoft-is-finally-fixing-my-biggest-pet-peeve-with-cameras-and-studio-effects-on-windows-11-copilot-pcs>

Ergonomics / OHS: <https://ehrs.upenn.edu/health-safety/ergonomics/computer-ergonomics/humantech-office-ergonomics> · <https://www.ehs.com/wp-content/uploads/2024/07/VelocityEHS_Capability-Sheet_Office-Ergonomics.pdf> · <https://www.safetyandhealthmagazine.com/articles/23562-office-ergonomics-software> · <https://www.humanscale.com/products/consulting/ergoIQ-Home> · <https://www.intelcapital.com/tumeke-raises-10m-in-series-a-funding-led-by-intel-capital/> · <https://www.g2.com/products/tumeke/pricing> · <https://apps.apple.com/us/app/sotercoach/id1517618280> · <https://ventures.rga.com/press/portfolio/kinetic-raises-4-5m-reduce-workplace-injuries-industrial-workforce> · <https://osha.europa.eu/en/highlights/your-office-safe-and-healthy-ask-oira> · <https://osha.europa.eu/en/legislation/directives/5>

Turkey: <https://www.alomaliye.com/2013/04/16/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik/> · <https://rayp.adalet.gov.tr/resimler/275/dosya/ekranli-araclarla-calismalarda-saglik-ve-guvenlik-onlemleri-hakkinda-yonetmelik04-12-202510-37-am.pdf> · <https://scrap.io/tr/osgb-firmalari-listesi> · <https://csgb.gov.tr/Media/fquimfj1/osgb-başvuru-rehberi-16-09-2024-v2.pdf> · <https://www.getapp.com/all-software/a/safqor/> · <https://cdn.logo.com.tr/files/logocomtr/Uploads/Documents/logo-elogo-isg-tanitim-brosuru-tr.pdf> · <https://piussoftware.com/en/project/isg-osgb-yazilimi> · <https://meditopia.com/tr/forwork> · <https://meditopia.com/tr/plans> · <https://webrazzi.com/2022/05/11/yeni-nesil-calisan-esenligi-platformu-wellbees-2-2-milyon-dolar-yatirim-aldi> · <https://www.ekonomist.com.tr/makale/saglikta-yeni-yatirim-alani-kurumsal-wellbeing-70648> · <https://www.cbinsights.com/company/salus-3> · <https://www.northzone.com/portfolio/heltia>

Regulation (from prior notes): <https://fpf.org/blog/red-lines-under-eu-ai-act-unpacking-the-prohibition-of-emotion-recognition-in-the-workplace-and-education-institutions/> · <https://www.kvkk.gov.tr/Icerik/8364/Ozel-Nitelikli-Kisisel-Verilerin-Islenme-Sartlari>

**Known gaps:**
- EyeLeo price/license.
- NuraLogix, FaceHeart and Presage SDK pricing.
- Official 2025-26 OSGB count.
- Unmind, Spring and Lyra PEPM.
- OSGB per-workplace pricing norms.
- Whether Microsoft or Apple have unannounced desk-wellbeing camera features.
- "Nekkid", "Hisset", "Ergonomics Plus" and "ErgoCentric" were not found.
