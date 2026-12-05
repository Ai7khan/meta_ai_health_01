# Webcam-based physiological and behavioral sensing for desk workers (browser, ~20 h build)

Scope: rPPG heart rate/HRV, blink and eye strain, frontal-webcam posture, and webcam stress/fatigue/cognitive load. The notes favour 2024-2026 work. Older work is marked [SEMINAL]. Items marked [NOT RE-VERIFIED] are cited from prior knowledge and were not fetched this session, so check them before putting them on a slide.

## Q1. rPPG from laptop webcams: realistic accuracy, robustness work, browser-runnable models, HRV, signal quality

### Takeaway
Unsupervised POS is still the right hackathon default. On a still, well-lit subject it reaches about 1 bpm MAE. With natural motion, phone or webcam compression and darker skin it can exceed 10 bpm. Show BPM only with a quality gate and a "hold still" mode. HRV (RMSSD) from a 30 fps webcam is weak and should be labelled experimental at most. FacePhys (Dec 2025, 3.6 MB, about 9.5 ms per frame, verified in mobile browsers) is the most credible in-browser neural option.

### Cited Findings
**Accuracy of unsupervised methods (POS / CHROM / OMIT)**
- Controlled lab study (CHILL dataset, 45 participants, 2025): POS MAE was 0.50 bpm at low HR in bright light, 0.63 at low HR in the dark, 1.68 at high HR in bright light and 1.52 at high HR in the dark (1.09 overall). CHROM scored 1.76 overall, GREEN 2.60 and ICA 5.38. A dummy baseline scored 10.75. Classical methods (especially POS) beat the deep models trained on public data. Low light barely affected the classical methods. Elevated HR was the most consistent failure mode — [arXiv:2503.11697](https://arxiv.org/html/2503.11697v1)
- Same study: PhysNet and rPPGNet trained on PURE/COHFACE generalized badly (MAE 7.9-18 bpm, worse than the dummy baseline in some cells). TS-CAN and DeepPhys were the most stable deep models (about 1.1-2.8 bpm) — [arXiv:2503.11697](https://arxiv.org/html/2503.11697v1)
- rPPG-Toolbox (NeurIPS 2023) unsupervised table on UBFC-rPPG, as garbled in the search-snippet extraction: POS 12.36, CHROM 13.66, ICA 18.60, LGI 17.08, PBV 17.95, GREEN 21.68 (MAE, bpm). Treat as tentative: the column mapping could not be verified and these may be MMPD values — [arXiv:2210.00716](https://arxiv.org/abs/2210.00716)
- MMPD (mobile-phone video, Fitzpatrick types 3-6, motion and lighting variation): POS had the best average performance and robustness across conditions. For skin types 4, 5 and 6, most methods had MAE above 10 bpm — [arXiv:2302.03840](https://arxiv.org/abs/2302.03840)
- Independent CHROM reproduction on 655 MMPD recordings: MAE 15.26 bpm, RMSE 20.81, MAPE 17.97%, Pearson r 0.08 (essentially no correlation). The rPPG-Toolbox reports CHROM on MMPD at 13.66 ± 0.50. The two sources disagree on the exact figure but agree that it is poor — [arXiv:2608.27392](https://arxiv.org/html/2608.27392)
- OMIT (Face2PPG) cross-dataset: MAE 4.69 on UBFC→PURE but 15.96 on PURE→UBFC. Results are very sensitive to dataset and setup. That paper's MMPD columns look duplicated, so don't use them — [arXiv:2606.23186 (StreamPPG)](https://arxiv.org/pdf/2606.23186)
- Low-quality browser webcam video (20 fps, online-study conditions): the authors question whether rPPG is sensitive enough to detect HR accurately from low-quality videos — [Behavior Research Methods 2024, s13428-024-02398-0](https://link.springer.com/10.3758/s13428-024-02398-0)
- Automotive benchmark (WACV 2025 workshop): compared ICA, POS, CHROM, GREEN, LGI and PBV under driving motion. POS generally beat CHROM. Some table columns were unlabeled in the extraction — [WACVW 2025](https://openaccess.thecvf.com/content/WACV2025W/HAVI/papers/Bouraffa_Deep_Learning-based_rPPG_Models_towards_Automotive_Applications_A_Benchmark_Study_WACVW_2025_paper.pdf)
- [SEMINAL] POS: Wang, den Brinker, Stuijk, de Haan, "Algorithmic Principles of Remote PPG", IEEE TBME 2017 (doi:10.1109/TBME.2016.2609282). CHROM: de Haan & Jeanne, IEEE TBME 2013 (doi:10.1109/TBME.2013.2266196). [NOT RE-VERIFIED]

**2024-2026 robustness work (motion, occlusion, skin tone, generalization)**
- MVRD-Bench (2026): multi-view rPPG under occlusion and movement. The proposed method reports MAE 0.90 and r 0.99 in the movement scenario. ICA/CHROM/POS are included as baselines (their rows were unclear in the extraction) — [arXiv:2603.22826](https://arxiv.org/html/2603.22826)
- Domain generalization is the field's acknowledged open problem: most methods perform well within a dataset and degrade across datasets — [arXiv:2403.06947](https://arxiv.org/html/2403.06947v2)
- SAMA (2026): training-free "consensus ridge tracking" for camera HR, evaluated on five public datasets. It is a candidate drop-in post-processor for unsupervised pipelines (details not fetched) — [arXiv:2611.28185](https://arxiv.org/pdf/2611.28185)
- Adaptive parameter optimization for robust rPPG (2025), details not fetched — [arXiv:2511.21903](https://arxiv.org/pdf/2511.21903)
- Skin-tone fairness: an audit of 100 rPPG studies (npj Digital Medicine, Oct 2025) finds darker skin underrepresented. UBFC-rPPG has about 5% dark-skinned subjects, MMSE-HR about 10% and AFRL 0%. Per that paper's summary of prior work, deep-model MAE rises from 6.0 to 9.5 bpm across the skin-tone range. Neural methods "partially mitigate" the bias, but the gaps remain clinically relevant — [PMC12491395](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12491395/)
- PhysFlow (2024): skin-tone augmentation with conditional normalizing flows reduced HR error on UCLA-rPPG and MMPD, especially for dark skin — [arXiv:2407.21519](https://arxiv.org/html/2407.21519v1)
- Contrast-Phys+: RGB video methods show a larger dark-vs-light RMSE gap than radar on EquiPleth — [arXiv:2309.06924](https://arxiv.org/pdf/2309.06924)
- Contact PPG vs camera rPPG (2026): recoverability is property-specific (HR is recoverable, finer morphology much less so), with Fitzpatrick-associated heterogeneity — [arXiv:2608.27392](https://arxiv.org/html/2608.27392)

**Lightweight neural rPPG runnable in the browser**
- FacePhys (arXiv Dec 2025; NeurIPS 2026 poster; co-author D. McDuff): neural CDE plus state-space-duality model with a 3.6 MB memory footprint for streaming inference. It is trained on frame sequences but runs inference on single frames, with 9.46 ms per-frame latency "verified on real mobile browsers". The authors claim a 49% HR-error reduction versus prior SOTA and "83-99%" gains (the metric was unclear on the abstract page). These are the authors' own claims, not independently replicated. Live demo at facephys.com; the project page says it runs in-browser with no upload — [arXiv:2512.06275](https://arxiv.org/abs/2512.06275); [project page](https://pi.cs.tsinghua.edu.cn/lab/people/YuntaoWang/projects/facephys/); [NeurIPS listing](https://neurips.cc/virtual/2026/poster/150724)
- StreamPPG (2026): low-latency streaming rPPG via privileged learning, a potential alternative — [arXiv:2606.23186](https://arxiv.org/pdf/2606.23186)
- rPPG-Toolbox implements EfficientPhys, PhysMamba, RhythmFormer, FactorizePhys, DeepPhys, PhysNet, TS-CAN, BigSmall, PhysFormer and iBVPNet, plus the unsupervised GREEN, ICA, CHROM, LGI, PBV, POS and OMIT. The README has no ONNX export info, so browser deployment means a custom PyTorch→ONNX→onnxruntime-web conversion — [GitHub ubicomplab/rPPG-Toolbox](https://github.com/ubicomplab/rPPG-Toolbox)
- Older precedent for an in-browser vitals web app (2022) — [arXiv:2208.09916](https://arxiv.org/pdf/2208.09916)

**HRV from 30 fps webcam**
- RMSSD from rPPG vs reference PPG (10 s / 30 s / 60 s recordings): agreement improves with length. Even at 60 s, RMSSD agreement was only r = 0.529 (median bias about −2.28 ms), the weakest of the time-domain metrics. The authors recommend one ≥30 s recording or several averaged 10 s windows — [PeerJ 8342, Finžgar & Podržaj](https://peerj.com/articles/8342.pdf)
- Telemedicine study: RRI and HRV were measured with sufficient accuracy only at frame rates above 30 fps — [PMC8704576](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8704576/)
- Webcam PRV at 30 fps (UBFC-rPPG, 2025): "extracting a reliable pulse rate variability signal from rPPG still remains a challenge" — [arXiv:2508.18787](https://arxiv.org/html/2508.18787v1)

**Signal-quality index**
- [SEMINAL / NOT RE-VERIFIED] The standard rPPG SNR (de Haan & Jeanne 2013, also used in rPPG-Toolbox) is the spectral power in a narrow window around the HR fundamental and its first harmonic, divided by the remaining power in the 0.7-4 Hz band (42-240 bpm), in dB. The toolbox uses about ±6 bpm windows around HR and 2×HR — [CHROM paper doi:10.1109/TBME.2013.2266196](https://doi.org/10.1109/TBME.2013.2266196); [rPPG-Toolbox](https://github.com/ubicomplab/rPPG-Toolbox)

### Inferences
- Browser recipe in priority order:
  1. MediaPipe Face Landmarker gives forehead and both cheek ROIs, excluding eyes and mouth.
  2. Average RGB per ROI per frame, with a 30 fps target and timestamps from `requestVideoFrameCallback`.
  3. Run POS over a sliding window of about 1.6 s (32 frames) with overlap-add, then band-pass 0.7-3.5 Hz.
  4. Run an FFT over a 10-15 s window and take the peak as HR.
  5. Compute SNR as above and only display BPM when SNR exceeds a threshold tuned on your own recordings (no universal threshold was found). Also require low face-landmark motion and stable exposure.
  6. Median-smooth BPM over the last 3-5 estimates.
- Webcam auto-exposure and white balance inject low-frequency drift. The band-pass removes most of it. Optionally try `MediaStreamTrack.applyConstraints({advanced:[{exposureMode:'manual', whiteBalanceMode:'manual'}]})`. Support varies by browser and camera, so treat it as best-effort.
- Expect about 1-3 bpm MAE when the user sits still in decent light and much worse during typing, head turns or talking. Present BPM as a trend/"wellness" signal, never a medical measurement.
- Do not ship RMSSD/stress-from-HRV as a headline feature. If shown, require at least 60 s of still, high-SNR data and label it experimental.
- FacePhys is the only neural option found with explicit in-browser validation. Whether its weights or code are reusable within 20 h is unverified, so use POS as the guaranteed baseline and FacePhys as a stretch.

### Gaps
- A verified, clean rPPG-Toolbox unsupervised table (POS/CHROM/OMIT × UBFC/PURE/MMPD). The PDF was binary-only in fetch and the README table is an image.
- FacePhys dataset-level MAE numbers and licence/weights availability (abstract page gives only relative claims).
- No found study specifically quantifying built-in *laptop* webcam rPPG accuracy under typical typing motion.
- No consensus SNR threshold for "trustworthy" readings.

## Q2. Blink rate, eye strain, computer vision syndrome (CVS)

### Takeaway
Incomplete blinks increasing during screen work is the more consistent finding. Reduced blink *rate* on screens is reported but contested, and cognitive demand may explain much of it. Blink detection is easy in the browser with MediaPipe blendshapes or EAR. Incomplete-blink detection is harder but feasible with a partial-closure threshold.

### Cited Findings
- 25 adults reading on a computer vs hard copy: blink rate 14.9 vs 13.6 /min, not significantly different. Incomplete blinks were 7.02% vs 4.33%, higher on screen. The authors attribute rate changes mainly to cognitive demand — [PubMed 24413278](https://pubmed.ncbi.nlm.nih.gov/24413278/)
- 32 young adults, 2021: blink rate decreased on all displays vs control, and incomplete-blink percentage was higher on computer vs control — [Graefe's Arch Clin Exp Ophthalmol 2021, s00417-021-05490-9](https://link.springer.com/article/10.1007/s00417-021-05490-9)
- Review: VDT use leads to decreased blink rate and more incomplete blinks, which drive tear-film instability, evaporation and hyperosmolarity (dry eye) — [PMC9790652](https://pmc.ncbi.nlm.nih.gov/articles/PMC9790652)
- 2024 RCT in CVS patients: "optimized blinking therapy" improved tear-film stability and discomfort — [PubMed 39185289](https://pubmed.ncbi.nlm.nih.gov/39185289/)
- Blinking instructions raised blink rate to 7.8/min vs 5.2/min in a reference condition — [Aston publications 44152](https://publications.aston.ac.uk/id/eprint/44152/1/1_s2.0_S1367048422001990_main.pdf)
- Conflicting evidence: one study of screen users found no significant between-visit differences in blink rate, NIBUT or tear meniscus height — [PMC12780262](https://pmc.ncbi.nlm.nih.gov/articles/PMC12780262)
- Workplace webcam study (Electronics vol. 14, art. 467): blink rate *increased* with task difficulty, measured with both a generic webcam and a research eye tracker. This contradicts the "concentration reduces blinking" narrative — [Electronics 14:467](https://iris.unitn.it/retrieve/b375b935-6e09-4fde-8503-0a1fb856afec/electronics-14-00467.pdf)
- [SEMINAL / NOT RE-VERIFIED] Tsubota & Nakamori, NEJM 1993, "Dry eyes and video display terminals": the classic figure of about 22 blinks/min relaxed falling to about 7/min at a VDT. It is widely quoted and small-sample.
- MediaPipe Face Landmarker outputs 52 blendshapes, including `eyeBlinkLeft` / `eyeBlinkRight` (scores in [0,1]). Blendshape output is off by default (`outputFaceBlendshapes: true`). Left/Right refer to the subject's face, and a horizontally mirrored input swaps them. No recommended threshold is documented — [MediaPipe Face Landmarker guide](https://ai.google.dev/mediapipe/solutions/vision/face_landmarker)
- [SEMINAL / NOT RE-VERIFIED] Eye Aspect Ratio: Soukupová & Čech, CVWW 2016, "Real-Time Eye Blink Detection using Facial Landmarks". EAR = (|p2−p6|+|p3−p5|)/(2|p1−p4|). A threshold near 0.2 for a few consecutive frames is common practice, though the paper used an SVM on a 13-frame EAR window.
- No published benchmark comparing MediaPipe blendshape blink vs EAR was found (search returned only docs) — [MediaPipe docs](https://ai.google.dev/mediapipe/solutions/vision/face_landmarker)

### Inferences
- Implementation: use `eyeBlinkLeft/Right` averaged. Detect a blink on a rising edge above about 0.5 and a fall below about 0.3 (hysteresis), with a minimum gap of about 100 ms between blinks. Tune on 2-3 team members. As a cross-check, compute EAR from mesh points and normalize per user (e.g., EAR / open-eye baseline median from the first 30 s).
- Incomplete blink: a closure event where the normalized EAR dip reaches only, say, 30-70% of the full-closure depth. This heuristic is unvalidated, so frame it as "partial blinks (beta)".
- Metrics to show: blinks/min over a rolling 60 s window and the % of partial blinks. Use 20-20-20 break nudges, plus a nudge when the rate stays below about 8-10 /min for several minutes. The threshold is a design choice, not a clinical cutoff.
- At 30 fps a blink (about 100-400 ms) spans 3-12 frames, enough for counting but marginal for precise closure-depth measurement. Glasses glare and downward gaze cause false positives. Gate on head pitch and yaw.
- Avoid claiming "you have CVS" or "you are fatigued" from blink rate alone, since the direction of the effect is contested (Q4).

### Gaps
- No 2024-2026 validation of MediaPipe blendshape blink accuracy on a labelled blink dataset.
- No standard webcam definition or threshold for "incomplete blink".

## Q3. Posture from a frontal webcam

### Takeaway
No peer-reviewed paper was found validating forward-head-posture/neck-flexion from a frontal monocular laptop webcam against a reference (goniometer or mocap). Most validated or open-source work uses a side view. A frontal setup can practically measure *relative change from a calibrated baseline*: head pitch, face size (proxy for distance/leaning in), vertical nose-to-shoulder distance (slouch), and shoulder tilt. It cannot separate neck flexion from whole-trunk lean.

### Cited Findings
- No arXiv paper specifically on frontal-webcam FHP with MediaPipe was found. Typical open-source tools use a side-mounted camera and an ear-shoulder angle against vertical, with a per-user calibration baseline — [GitHub Bad_Posture_Detection](https://github.com/Sathwik-11/Bad_Posture_Detection); [GitHub head-Posture](https://github.com/taieb-solimane/head-Posture)
- An open-source frontal Windows app estimates head pitch from the MediaPipe Face Landmarker. It marks frames unusable when yaw is more than 35° from baseline (e.g., looking at a second monitor) and concedes that a frontal 2D webcam cannot separate neck flexion from forward lean and is not clinically accurate. The exact repo is among the search results and was not pinned down — [GitHub PosturePilot](https://github.com/Tech-Nest-Ventures/PosturePilot); [GitHub pixel-posture](https://github.com/bhavitha1917/pixel-posture)
- NeckWatcher (PETRA 2023, academic): MediaPipe Pose on a single integrated webcam tracking neck posture in real time with prolonged-bad-posture alerts. Sitting too close caused face/eye landmarks to be misdetected — [NeckWatcher PDF](https://users.informatik.haw-hamburg.de/~ubicomp/arbeiten/papers/petra23b.pdf)
- Posture Lab pilot (2025): webcam plus head ArUco markers to measure FHP and kyphosis, tested on a manikin only (feasibility, not human validation) — [PMC12170950](https://pmc.ncbi.nlm.nih.gov/articles/PMC12170950/)
- Raspberry Pi + MediaPipe Pose sitting-posture app (2025): detects poor posture "whenever the user's joints are not blocked by the table or limbs". Occlusion of shoulders and arms by the desk is the main failure — [arXiv:2508.11683](https://arxiv.org/abs/2508.11683)
- Secondhand: a 2024 FHP framework using 2D keypoints plus a GCN reported 78.27% accuracy on 2,387 PT-labelled samples (cited inside an ocular head-posture paper; original not located) — [arXiv:2510.05649](https://arxiv.org/pdf/2510.05649)
- Head-posture measurement from face-tracking software has prior validation precedent (Cambridge Face Tracker, ophthalmology context) — [TVST 2017](https://tvst.arvojournals.org/article.aspx?articleid=2565308)
- Notebooks and tablets induce more neck flexion than desktops (laptop users are the high-risk group) — [PMC12170950](https://pmc.ncbi.nlm.nih.gov/articles/PMC12170950/)
- MediaPipe Face Landmarker can output a facial transformation matrix (`outputFacialTransformationMatrixes`), from which pitch/yaw/roll can be decomposed — [MediaPipe guide](https://ai.google.dev/mediapipe/solutions/vision/face_landmarker)
- An unvalidated single-project figure: a ~9° neck-angle threshold between "correct" and "incorrect" — [GitHub posture-dect](https://github.com/Subham-san/posture-dect)

### Inferences
- Frontal-webcam feature set, all relative to a 5-10 s "sit well" calibration snapshot, with alerts only when a deviation holds for more than 30-60 s:
  1. **Head pitch** from the face transformation matrix: Δpitch downward beyond about 10-15° means "head dropping / looking down". Gate out frames with |Δyaw| > 30-35°.
  2. **Face scale**, using inter-ocular distance or iris diameter in px (human iris ≈ 11.7 mm, the basis of MediaPipe's iris-depth approach) [NOT RE-VERIFIED]: distance ∝ 1/scale. A 10-20% increase means leaning toward the screen (forward head or trunk lean). The same signal gives a "too close to screen" eye-strain alert.
  3. **Slouch**: the vertical distance from the nose (or face centre) down to the shoulder midline (MediaPipe Pose landmarks 11/12), normalized by shoulder width. A drop of about 15% or more versus baseline means sinking/slouching.
  4. **Lateral lean / shoulder tilt**: the angle of the line through landmarks 11-12 and the head-roll angle.
- Pose shoulders are frequently near the frame edge or occluded on laptops, so fall back to face-only features when pose visibility is below about 0.5.
- Pitch sign and offset depend on camera tilt (laptop lid angle), so the calibration baseline is essential. Re-calibrate when the lid or chair moves (detect a large persistent baseline shift).
- All thresholds above are design defaults to tune, not validated cutoffs. Pitch the feature as a "posture drift" nudge, not a diagnosis of FHP.

### Gaps
- No frontal-webcam FHP/neck-flexion validation against ground truth was found (2024-2026).
- No published accuracy for MediaPipe head pitch vs IMU/mocap at desk distances was retrieved this session.

## Q4. Stress / fatigue / cognitive load from webcam: what has evidence, what is overclaimed

### Takeaway
Fatigue/drowsiness from eye features (blink duration, closure, PERCLOS-style metrics) has the best cross-person evidence. Cognitive-load and stress classifiers report high accuracy within a dataset but collapse across tasks, people and domains. Single-dataset stress accuracies (e.g., 95%+) are overclaimed for real-world use.

### Cited Findings
- Webcam cognitive-state detection for software developers (Vanderbilt), MediaPipe Face Mesh: fatigue detection from blink and pupil features generalized across people (84% accuracy, leave-one-subject-out). Cognitive-load detection did not transfer across task domains (22-31% accuracy cross-domain) — [Vanderbilt IR](https://ir.vanderbilt.edu/items/6ab19d27-8aa9-4daf-8c1b-5ce835a2c857)
- Cognitive load via webcam keypoints (2026, n = 72, multitasking simulation, OpenPose): higher load increased movement magnitude, fragmented and then reorganized temporal structure, and weakened eye-head coordination. This shows group-level effects, not a per-user classifier — [arXiv:2603.17767](https://arxiv.org/html/2603.17767)
- DeepFace-Attention (IEEE Access 2024): fuses blink, facial action units, head pose and webcam heart rate to estimate attention on the mEBAL2 e-learning dataset. Score-level fusion with global facial features works better as temporal windows grow — [arXiv:2408.05523](https://arxiv.org/abs/2408.05523)
- Blink rate rose with task difficulty in office/manufacturing tasks (webcam and eye tracker) — [Electronics 14:467](https://iris.unitn.it/retrieve/b375b935-6e09-4fde-8503-0a1fb856afec/electronics-14-00467.pdf). Contrast this with the CVS literature, where blink rate falls on screens (Q2). The direction depends on the task.
- rPPG stress detection: a 2024 Sensors paper reports up to 95.83% accuracy on UBFC-Phys. That is a single-dataset result with no cross-dataset test, so it is likely optimistic — [Sensors 24(4):1096 / PMC10892284](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10892284/)
- rPPG models generalize poorly across datasets in general (the field's main open problem) — [arXiv:2403.06947](https://arxiv.org/html/2403.06947v2); elevated HR (as in stress) is precisely the condition where rPPG error rises — [arXiv:2503.11697](https://arxiv.org/html/2503.11697v1)
- HRV (the usual physiological stress marker) is the least reliable rPPG output (RMSSD r ≈ 0.53 at 60 s) — [PeerJ 8342](https://peerj.com/articles/8342.pdf)

### Inferences
- Defensible for a hackathon:
  - a fatigue-trend score from blink rate plus mean blink duration plus % long closures (over 500 ms) plus head-pitch drops, compared against the user's own morning baseline;
  - session duration and break compliance;
  - posture drift.
- Present these as personal trends with nudges, not as "stress level 73%".
- Overclaimed and to avoid: absolute stress or cognitive-load scores from a webcam; emotion recognition from facial expression as a stress proxy; HRV-based stress from 30 fps rPPG; any accuracy number borrowed from single-dataset papers.
- Within-person baselines are the main lever that makes weak signals usable (consistent with the cross-person generalization failures above).

### Gaps
- No 2024-2026 systematic review explicitly addressing overclaiming in camera-based stress detection was found.
- No validated webcam PERCLOS threshold for desk workers (the drowsiness literature is mostly drivers).

## Open-source repos and datasets for quick validation (supporting material)

### Takeaway
rPPG-Toolbox covers datasets, unsupervised baselines and neural models in one place. For a hackathon, the fastest validation is your own recordings against a fingertip pulse oximeter or smartwatch, plus one public clip set if you can get access in time.

### Cited Findings
- rPPG-Toolbox (Python): supports SCAMPS, UBFC-rPPG, PURE, BP4D+, UBFC-Phys, MMPD and iBVP (also lists PhysDrive, SUMS and LADH). It has 7 unsupervised algorithms and 10 neural models, including EfficientPhys, PhysMamba, RhythmFormer and FactorizePhys — [GitHub](https://github.com/ubicomplab/rPPG-Toolbox); [paper arXiv:2210.00716](https://arxiv.org/abs/2210.00716)
- MMPD: mobile video with skin types 3-6 and lighting/motion variation, the best stress test for fairness and motion — [arXiv:2302.03840](https://arxiv.org/abs/2302.03840)
- PhysBench: benchmark framework with a new dataset — [arXiv:2305.04161](https://ar5iv.labs.arxiv.org/html/2305.04161)
- UBFC-rPPG skews light-skinned (about 5% dark-skinned subjects) — [PMC12491395](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12491395/)
- mEBAL2 (blink/attention, e-learning) — [arXiv:2408.05523](https://arxiv.org/abs/2408.05523)
- FacePhys browser demo at facephys.com — [arXiv:2512.06275](https://arxiv.org/abs/2512.06275)

### Inferences
- Most public rPPG datasets need a signed licence request (UBFC-rPPG and PURE commonly do), so access may not arrive within a weekend. Plan to validate with a pulse oximeter instead [NOT RE-VERIFIED for each dataset's current access process].
- Quick sanity protocol: 3 people × (60 s still, 60 s typing, 60 s after 20 squats for elevated HR), comparing BPM against an oximeter or watch and reporting MAE per condition in the demo. This is honest, takes about 30 minutes, and mirrors the CHILL finding that elevated HR is the hard case.

### Gaps
- Current access and licence terms for UBFC-rPPG, PURE and MMPD were not checked this session.
- No ready-made ONNX/TF.js export of rPPG-Toolbox models was found.
