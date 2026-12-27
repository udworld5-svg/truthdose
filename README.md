# TruthDose

**Check a health claim before you share it, and learn why it is wrong.**

TruthDose is a free, offline-first Progressive Web App for teenagers and their families in India who get health tips on WhatsApp, YouTube and Instagram: miracle cures, "drink this and diabetes is gone", fake immunity boosters, dangerous home remedies and supplement hype. Paste a claim and TruthDose gives a clear verdict, the red flags it found, what is actually true, a safe next step, and a calm reply you can send back instead of forwarding the claim.

- **Live app (GitHub Pages):** https://udworld5-svg.github.io/truthdose/
- **Repo:** https://github.com/udworld5-svg/truthdose
- **Hack The Cure track:** Health Education & Misinformation
- **Built by:** Udipta Patgiri (solo), for Hack The Cure (Dec 27, 2026 – Jan 2, 2027)

> **Medical safety:** TruthDose is an educational tool, not medical advice. It cannot diagnose or treat any illness. It never tells you to stop or change prescribed medicine and never names a drug dose. For personal health decisions, talk to a qualified doctor.

---

## What it does

1. **Claim checker.** Paste a forwarded message or a health tip. TruthDose runs 11 red-flag rules and a real trained text classifier (TF-IDF + logistic regression) fully on the device and returns:
   - a verdict: **Misleading**, **Needs evidence** or **Generally supported**
   - a confidence score and the claim type (diabetes cure, cancer cure, immunity, weight loss, vaccine myth, supplement, home remedy, mental health, nutrition)
   - each red flag found, named, quoted and explained in plain words, with "what to do"
   - a short "What is actually true" note and a **safe next step** (for example: "Do not stop or change your diabetes medicine. Talk to your doctor.")
2. **Share-safety warnings.** A big **"Do not forward this message"** box with the reasons, plus a respectful **safe reply** the user can copy and send to the family member who forwarded the claim.
3. **Learn mode.** 11 short lessons, one per red flag, with 3 examples each. A scored practice quiz (11 questions) with instant feedback. Progress and best score are saved locally.
4. **Dashboard.** Claims checked, verdicts as counts, verdicts by claim type, the red flags seen most, lessons read, quiz attempts/best score and a daily quiz streak. Stored only in `localStorage`.
5. **Offline PWA.** A service worker caches the whole app (HTML, CSS, JS, model) on the first visit. After that it works with no internet. No account, no backend, no API keys, no external requests at runtime.

## Quick start

No build step is needed. The app is plain HTML, CSS and ES modules.

```bash
# 1. serve the folder (any static server works)
npm run serve            # python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/index.html
```

```bash
# 2. (optional) retrain the model and re-run the honest evaluation
npm run train            # writes model/classifier.json
npm run eval             # writes model/eval-report.json and prints the report

# 3. tests
npm install
npm run test:unit        # 25 unit tests (node:test)
npx playwright install chromium
npm run test:e2e         # 12 Playwright end-to-end tests

# 4. regenerate submission screenshots and the demo video
npm run shots            # submission/shots/*.png
npm run video            # submission/truthdose-demo.mp4
```

The screenshots and video scripts drive a real Chromium through Playwright. On a machine without Chromium's system libraries (for example a minimal container), install them with `npx playwright install-deps chromium` or provide `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` yourself.

## How it works

```
claim text
   │
   ├──► js/redflags.js     11 regex-based rules with negation and "debunk" guards
   │                         → list of red flags, each with the matched words
   │
   ├──► js/classifier.js   TF-IDF (unigrams + bigrams, 1703 features) → multinomial
   │                         logistic regression (softmax), weights in model/classifier.json
   │                         → probabilities for misleading / needs_evidence / supported
   │
   ├──► js/verdict.js      weighted rule score + classifier agreement → final verdict,
   │                         confidence, claim type (weighted keyword rules, classifier fallback)
   │                         and the "what is actually true" + safe next step for the type
   │
   └──► js/reply.js        "do not forward" reasons + a calm, respectful safe reply
```

**Rule score:** strong flags (miracle cure, replaces prescribed medicine, "doctors do not want you to know", fear/urgency) = 2 points; medium flags (unproven ingredient, detox/huge dose, before/after photos, numbers with no study) = 1; weak flags (no source, one personal story, vague authority) = 0.5.

- score ≥ 2.5 → **Misleading**
- score ≥ 1 → **Needs evidence**
- score 0.5 → needs evidence (or misleading if the classifier is very sure)
- score 0 → the classifier decides between supported and needs evidence

The confidence score blends the rule strength with the classifier probability (70/30). The result card states how the verdict was decided.

**Red flags (11):** miracle cure · replaces prescribed medicine · "doctors do not want you to know" · fear and urgency · one personal story as proof · false or vague authority · numbers with no study · unproven ingredient or remedy · huge dose or "detox" · before and after photos · no source.

**Other modules:** `js/text.js` (tokenizer/stemmer/featurizer shared by browser and training), `js/learn-data.js` and `js/learn.js` (lessons and quiz), `js/storage.js` (localStorage), `app.js` (UI), `sw.js` (offline cache), `manifest.webmanifest`, `scripts/train.mjs`, `scripts/evaluate.mjs`, `scripts/make-icons.mjs`, `scripts/shots.mjs`, `scripts/video.mjs`, `scripts/studio.html`.

**Accessibility:** system fonts only (no external fonts or scripts), large tap targets (44–56 px), text labels next to every icon, ARIA tabs, `aria-live="polite"` results and copy status, progress bar with roles, visible focus rings, high contrast, reduced-motion support.

## Dataset

`data/claims.json` has **126 labelled claims** written by hand for this project:

| Split | Claims | Misleading | Needs evidence | Supported |
|---|---|---|---|---|
| Train | 90 | 48 | 24 | 18 |
| Held-out test | 36 | 17 | 10 | 9 |
| **Total** | **126** | **65** | **34** | **27** |

Each claim has: `id`, `split` (`train`/`test`), `type` (9 types, 14 or 13 claims each), `label`, `flags` (the expected red flags) and `text`. Every claim type appears in both splits (10 train + 4 test per type, except supplement/home_remedy/mental_health which have 10 train + 3–4 test). The held-out split is never used for training or for choosing the model setting; it is only scored by `scripts/evaluate.mjs`.

The model is trained in pure JavaScript (`scripts/train.mjs`): TF-IDF over unigrams + bigrams (1703 features), multinomial logistic regression with L2, Adam optimiser (400 epochs). The L2 strength is chosen by 5-fold cross-validation on the train split only. Two heads share the features: the verdict label (3 classes) and the claim type (9 classes).

## Measured accuracy (and its limits)

Produced by `npm run eval`; full numbers are in `model/eval-report.json`.

**Held-out test set (36 claims, never seen in training):**

| System | Accuracy | Misleading (P / R / F1) | Needs evidence (P / R / F1) | Supported (P / R / F1) |
|---|---|---|---|---|
| Classifier alone (no rules) | **80.6%** (29/36) | 0.71 / 1.00 / 0.83 | 1.00 / 0.40 / 0.57 | 1.00 / 0.89 / 0.94 |
| Full system (rules + classifier) | **100%** (36/36) | 1.00 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 |

- Claim type detection: **97.2%** (35/36).
- Red-flag detection against the expected flags: precision **1.000**, recall **0.981**, F1 **0.991**; exact flag set match **35/36**.
- Classifier alone on training data: 100% (seen data, not a fair score). 5-fold cross-validation on the train split: **75.6%**.

**Train split (seen during training, for reference):** classifier alone 100%, full system 100%, type 97.8%, red-flag F1 0.965, exact flag set 76/90.

### What these numbers mean and do not mean

- The dataset is **small (126 claims) and written by one student**. It is not a clinical or real-world benchmark.
- The **classifier alone** is the honest generalisation number: **80.6%** on the held-out set, with **75.6%** in cross-validation on train. Its weakest class is "needs evidence" (recall 0.40): it often calls those claims misleading.
- The **full system's 100%** on 36 held-out claims mostly shows that the red-flag rules and the hand-written labels agree. The rules were developed and tuned on the **train** split only, then evaluated once on the held-out split, but the rules and the labels come from the same author, so a high number is expected. It should not be read as 100% accuracy on real WhatsApp messages.
- Claim texts in the held-out split use different wording from train, but the same author wrote both, so style overlap remains.
- The rules cover **English text only**. They do not read images, audio, video, emojis or other languages (Hindi, Assamese, Bengali, etc.), and they can be fooled by sarcasm, careful wording or a real source quoted in a fake message.
- The "what is actually true" notes are short general statements written from widely accepted public health advice (WHO, ICMR, NHS, FSSAI guidance). They are not personalised and do not replace a doctor.
- A larger dataset reviewed by doctors and health educators, plus real forwarded messages with consent, is needed before any claim of real-world accuracy.

## Tests

| Suite | Command | Count | What it covers |
|---|---|---|---|
| Unit (`node:test`) | `npm run test:unit` | **25** | dataset schema and split, tokenizer, classifier probabilities/determinism/accuracy, every red-flag rule, negation guards, verdict logic, type detection, safe truth notes (no dose, no "stop your medicine"), safe reply, forward warning, storage/dashboard stats and streak logic, measured accuracy matches the evaluation report |
| End-to-end (Playwright, Chromium, 390×844) | `npm run test:e2e` | **12** | misleading / needs-evidence / supported check flows, short-input error, example chips, do-not-forward warning, copy safe reply (clipboard), lesson accordion with 3 examples, full 11-question quiz with saved score, dashboard after checks + quiz, reset local data, **offline reload and offline claim check** through the service worker, and a check that no external request is made |

All 25 unit tests and all 12 end-to-end tests pass.

## Medical safety rules baked into the code and content

- Never tells a user to stop, skip or change prescribed treatment; truth notes say the opposite ("Do not stop or change your diabetes medicine").
- Never names a drug dose. The unit tests and the evaluation script fail if a dose pattern or an unsafe "stop your medicine" instruction appears in a truth note.
- Always points to a doctor, health worker, counsellor, oncologist or dietitian for personal decisions.
- The disclaimer "Educational tool, not medical advice" appears in the app footer, on every result card, in the README, in the video and on both submission write-ups.

## AI-assistant disclosure

TruthDose was built during Hack The Cure by Udipta Patgiri (solo) with **Freebuff**, an AI coding assistant, used as a pair programmer. Freebuff helped write the code, the red-flag rules, the hand-made dataset, the tests, the training/evaluation scripts, the screenshots script, the demo video script and these write-ups. All AI-written work was reviewed, run and checked by the participant: the tests were executed, the evaluation numbers come from the repo's own scripts, and the app was run in a browser online and offline.

- No paid services, API keys or paid AI APIs are used. The app makes **no network calls at runtime** other than loading its own files.
- The classifier is trained locally by `scripts/train.mjs` (pure JavaScript); no third-party model or pretrained weights are used.
- Public health facts in the truth notes follow general guidance from the WHO, ICMR, NHS and FSSAI. The claim dataset is original and synthetic; it is not copied from any source.

## Project structure

```
index.html, app.js, styles.css, sw.js, manifest.webmanifest, icons/
js/            text, redflags, classifier, verdict, learn-data, learn, reply, storage
data/          claims.json (126 labelled claims)
model/         classifier.json (trained model), eval-report.json (evaluation output)
scripts/       train.mjs, evaluate.mjs, make-icons.mjs, shots.mjs, video.mjs, studio.html
tests/         unit.test.mjs, e2e/truthdose.spec.mjs
submission/    truthdose-demo.mp4, shots/01..05.png, desc.json, writeup.md, description.md
```

## What is next

1. Grow the dataset to 1,000+ claims with help from teachers, doctors and health educators, and add a second held-out set of real forwarded messages (with consent).
2. Add Hindi and Assamese language support and on-device OCR for screenshots of forwards.
3. Add a "why this verdict" explainer that shows the classifier's top words.
4. Add offline sources for each truth note (WHO/ICMR/NHS page titles) so users can check further.
5. Test with teenagers in a school workshop and measure whether Learn mode improves red-flag spotting.

## License

MIT (see `LICENSE`).
