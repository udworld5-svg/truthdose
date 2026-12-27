# TruthDose: full Devpost write-up

**Hack The Cure 2026 · Track: Health Education & Misinformation · Solo entry by Udipta Patgiri**

- Live app: https://udworld5-svg.github.io/truthdose/
- Code: https://github.com/udworld5-svg/truthdose
- Demo video: `submission/truthdose-demo.mp4` (1280×720, H.264, large captions on screen, 2:49, 4.5 MB, silent with on-screen text)

> **Medical safety disclaimer.** TruthDose is an educational tool, not medical advice. It cannot diagnose or treat any illness. It never tells anyone to stop, skip or change prescribed medicine, and it never names a drug dose. For personal health decisions, talk to a qualified doctor.

---

## Inspiration

Every week, someone in my family's WhatsApp groups forwards a message like "MIRACLE CURE! Bitter gourd juice cures diabetes in 7 days, stop your insulin". The people who forward it are not foolish. They care, they have no easy way to check it, and the message is written to sound urgent and scientific. In India, health misinformation travels through family groups on WhatsApp, YouTube Shorts and Instagram Reels, and it can be dangerous: a person who stops insulin or chemo because of a forward can get seriously ill.

I am a school student, and I am 13–18. My friends and I see these messages every day. Fact-checking websites are not built for a 55-year-old reading a hurried forward on a phone with slow data. I wanted a tool that sits on the same phone, works without internet, and takes one tap: paste the claim, get a clear verdict, see the red flags, and get something useful to reply to the relative who sent it. And because the track is Health Education, not just detection, I wanted it to teach the red flags so people stop believing the next one.

## What it does

**1. Claim checker.** The user pastes a forwarded message, or taps one of three examples. In under a second the app shows:

- a verdict: **Misleading**, **Needs evidence** or **Generally supported**
- a **confidence score** with a bar, and the **claim type** (diabetes cure, cancer cure, immunity, weight loss, vaccine myth, supplement, home remedy, mental health, nutrition)
- every **red flag found**, named, with the exact words that triggered it, a plain-language explanation and "what to do". There are 11 flags: miracle cure; replaces prescribed medicine; "doctors do not want you to know"; fear and urgency; one personal story as proof; false or vague authority; numbers with no study; unproven ingredient or remedy; huge dose or "detox"; before and after photos; no source.
- a short **"What is actually true"** note and a **safe next step**. For the diabetes example it says: *"No juice, powder, herb or home remedy has been shown to cure diabetes... Do not stop or change your diabetes medicine. Talk to your doctor before you try any new remedy."*

**2. Share-safety warnings.** When the claim is misleading or needs evidence, a big **"Do not forward this message"** box lists the reasons ("Sharing a false health claim can harm someone you love"). Below it, TruthDose writes a **safe reply** the user can copy with one tap: calm, respectful, with the red flags, the truth and the next step. It is written so that a teenager can answer a grandmother or uncle without starting a fight.

**3. Learn mode.** 11 short lessons, one for each red flag, each with how to spot it, 3 examples and what to do. Then a scored 11-question practice quiz: the app shows a message and asks which red flag is in it, gives instant feedback and an explanation, and saves the best score and a daily streak.

**4. Dashboard.** Saved in `localStorage` only: claims checked, verdicts as counts, verdicts by claim type, the red flags seen most, lessons read, quiz attempts, best score, last score and streak. No account and no cloud.

**5. Offline-first.** A service worker caches the whole app, including the trained model, on the first visit. The Playwright test suite proves it: the browser goes offline, reloads, and still checks a claim with the same verdict and red flags. The app makes no external requests at runtime.

## How it was built

It is plain HTML, CSS and JavaScript ES modules with no framework and no build step. That choice was deliberate: it loads fast on cheap phones and slow networks, and it is easy to audit.

**Red-flag rules (`js/redflags.js`).** Eleven explainable rules built from careful regular expressions. They handle negation ("do not stop your medicine" and "not by stopping treatment" are not flagged as replacing medicine), debunking ("there is no cure for cancer from a single food" is not a miracle cure) and sources (a claim that names the WHO, ICMR, a study or a medical journal does not get the "no source" or "numbers with no study" flag). Every match keeps the exact words that triggered it, so the user can see why.

**Trained classifier (`scripts/train.mjs`, `js/classifier.js`).** The brief asked for a real trained classifier running on-device. I trained one in pure JavaScript so there is no Python dependency and the same tokenizer runs in Node and in the browser:

- features: TF-IDF over unigrams and bigrams (1,703 features), sublinear term frequency, L2 normalised
- model: multinomial logistic regression (softmax) with L2 regularisation, trained with Adam (400 epochs)
- the L2 strength was chosen by 5-fold cross-validation **on the train split only**
- two heads share the features: the verdict label (3 classes) and the claim type (9 classes)
- the weights are exported to `model/classifier.json` (small JSON) and loaded by the browser; inference takes milliseconds

**Fusion (`js/verdict.js`).** Rules are weighted: strong flags (miracle cure, replaces medicine, "doctors don't want you to know", fear/urgency) score 2; medium flags (unproven ingredient, detox, before/after, numbers without a study) score 1; weak flags (no source, personal story, vague authority) score 0.5. A score of 2.5 or more is **Misleading**; 1 or more is **Needs evidence**; with no flags the classifier decides between supported and needs evidence. Confidence blends rule strength with the classifier's probability, and the result card tells the user how the decision was made.

**Claim type.** Weighted keyword scores per type, with the type classifier head as fallback. This is rule-first because with 90 training claims the type head alone is weak.

**Truth notes.** For every claim type and verdict there is a hand-written "what is actually true" note and a safe next step. A unit test and the evaluation script check all 27 notes for: the disclaimer, a safe next step pointing to a health professional, no dose pattern (mg, ml, tablets) and no instruction to stop medicine.

**PWA (`sw.js`, `manifest.webmanifest`).** Cache-first service worker with a precache list of every file including the model, a relative scope so it works on GitHub Pages under `/truthdose/`, and a navigation fallback to `index.html`.

**Accessibility.** System fonts only, no external scripts, tap targets of 44–56 px, text labels with every icon, ARIA tablist, `aria-live="polite"` on results and copy status, a progress bar with ARIA values, visible focus rings, high contrast and reduced-motion support.

**Tooling.** Icons are generated by a small Node script with no image library. Screenshots are taken by Playwright at a 390×844 phone viewport at 2×. The demo video is recorded by Playwright in a "studio" page (the real app in a phone frame on the left, large captions on the right) and converted to H.264 MP4 with ffmpeg.

## The dataset and measured accuracy

`data/claims.json` has **126 labelled claims** written by hand for this project. Each has the claim text, the claim type, the gold label, the expected red flags and the split.

| Split | Claims | Misleading | Needs evidence | Supported |
|---|---|---|---|---|
| Train | 90 | 48 | 24 | 18 |
| Held-out test | 36 | 17 | 10 | 9 |

There are 9 claim types (diabetes cure, cancer cure, immunity, weight loss, vaccine myth, supplement, home remedy, mental health, nutrition) and every type has a train and a held-out portion. The held-out split is never used for training or for choosing settings; it is only scored by `scripts/evaluate.mjs`.

### Results on the 36 held-out claims (never seen in training)

| System | Accuracy | Misleading (P / R / F1) | Needs evidence (P / R / F1) | Supported (P / R / F1) |
|---|---|---|---|---|
| Classifier alone | **80.6%** (29/36) | 0.71 / 1.00 / 0.83 | 1.00 / 0.40 / 0.57 | 1.00 / 0.89 / 0.94 |
| Full system (rules + classifier) | **100%** (36/36) | 1.00 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 | 1.00 / 1.00 / 1.00 |

- Claim type detection: **97.2%** (35/36).
- Red-flag detection against the expected flags: precision **1.000**, recall **0.981**, F1 **0.991**; exact flag-set match **35/36**.
- Classifier alone on training data: 100% (seen data). **5-fold cross-validation on train: 75.6%**.
- On the train split, for reference: classifier alone 100%, full system 100%, type 97.8%, red-flag F1 0.965, exact flag-set match 76/90.

All numbers come from `npm run eval` and are stored in `model/eval-report.json`.

### Limits, stated honestly

- **126 claims is small, and one student wrote them all.** These are not real-world accuracy figures.
- **80.6% is the honest generalisation number** for the classifier alone (75.6% in cross-validation). Its weak class is "needs evidence": recall 0.40, because it often calls those claims misleading.
- **The full system's 36/36** mostly shows that my rules and my labels agree. The rules were developed on the train split and scored once on the held-out split, but the rules and the labels share one author, so a high score is expected. It must not be read as "100% accurate on real WhatsApp messages".
- **The held-out claims use new wording but the same author's style**, so some overlap remains.
- **English text only.** No images, audio, video, emojis or Indian languages yet. Sarcasm and careful wording can fool the rules.
- **The truth notes are short general statements** based on widely accepted public health guidance (WHO, ICMR, NHS, FSSAI). They are not personalised and do not replace a doctor.
- What would change this: a larger dataset reviewed by doctors and health educators, plus real forwarded messages shared with consent, scored by an independent held-out set.

## Medical safety

- Never tells a user to stop or change prescribed treatment; truth notes say the opposite.
- Never names a drug dose, and automated checks in the test suite and evaluation script fail if a dose or an unsafe instruction slips into a truth note.
- Always points to a doctor, health worker, counsellor, oncologist or dietitian for personal decisions.
- The disclaimer "Educational tool, not medical advice" is in the app footer, on every result card, in the README, in the video and in both write-ups.

## How AI assistants were used

Freebuff, an AI coding assistant, was used as a pair programmer throughout the build: writing and editing code, proposing the red-flag rules, drafting the 126-claim dataset, the lessons, the truth notes, the tests, the training/evaluation scripts, the screenshot and video scripts, and drafting these write-ups. All AI-written work was reviewed and run by me: I ran the training and evaluation scripts, ran all unit and end-to-end tests, and ran the app in a browser both online and offline. The numbers in this write-up are the output of the repo's own scripts, not AI claims.

No paid services, API keys, paid AI APIs or third-party models are used. The app has no backend and makes no external network calls at runtime. The classifier is trained locally by `scripts/train.mjs` with no pretrained weights. The dataset is original and synthetic; the public health facts in the truth notes follow general guidance from the WHO, ICMR, NHS and FSSAI.

## What is tested

- **25 unit tests (`npm run test:unit`)**: dataset size/schema/split coverage; tokenizer and featurizer; classifier probability normalisation, determinism and held-out accuracy; every red-flag rule fires on a clear example; clean and debunking sentences set off no rules; negated instructions are not flagged as replacing medicine; verdict logic for misleading / needs evidence / supported, with and without the classifier; claim type detection for each topic; all 27 truth notes for safety; safe reply and forward warning; storage, dashboard stats and streak logic (same day, next day, gap); and that the reported held-out accuracy matches a fresh run.
- **12 Playwright end-to-end tests (`npm run test:e2e`)**: misleading, needs-evidence and supported check flows; short-input error; example chips; the "do not forward" warning; copying the safe reply to the clipboard; lessons with 3 examples and "read" tracking; completing the full 11-question quiz with the score saved after reload; the dashboard after checks and a quiz; clearing local data; **going offline, reloading, and checking a claim offline**; and confirming the app makes no external requests.

All 25 unit tests and all 12 end-to-end tests pass.

## What I learned

- A rule-based checker and a small trained classifier are good at different things. The rules are transparent and catch the classic tricks; the classifier generalises to new wording but is weakest on the "in between" claims. Combining them and showing *how* the decision was made was the key design idea.
- Writing honest labels is hard. Several claims sat between "misleading" and "needs evidence", and I had to make the decision rule and the labels agree clearly.
- Small datasets overfit quickly. Cross-validation on train (75.6%) was much lower than training accuracy (100%), and that gap is the most useful thing the evaluation taught me.
- Safety has to be tested, not just written. Putting the "no dose, never stop medicine" check into the test suite stopped a few wordings from slipping in.
- Designing for the moment of a WhatsApp forward (one tap, no account, offline, a respectful reply) mattered as much as the model.

## What is next

1. Grow to 1,000+ claims with teachers, doctors and health educators, and add a truly independent held-out set of real forwards given with consent.
2. Add Hindi and Assamese, and on-device OCR for screenshots of forwards.
3. Show the classifier's top contributing words in a "why this verdict" panel.
4. Link each truth note to an offline WHO/ICMR/NHS source title.
5. Run a school workshop and measure whether Learn mode improves red-flag spotting.

## Links

- Live app: https://udworld5-svg.github.io/truthdose/
- Code: https://github.com/udworld5-svg/truthdose
- Video: `submission/truthdose-demo.mp4`
- Screenshots: `submission/shots/01-check-claim.png` to `05-dashboard.png`
