# TruthDose

**Check a health claim before you share it, and learn why it is wrong.**

Track: **Health Education & Misinformation**, Hack The Cure 2026 (solo entry by Udipta Patgiri).

Live app: https://udworld5-svg.github.io/truthdose/ · Code: https://github.com/udworld5-svg/truthdose · Video: `submission/truthdose-demo.mp4`

> Educational tool, not medical advice. For personal health decisions, talk to a qualified doctor. TruthDose never tells you to stop or change prescribed medicine and never names a drug dose.

## The problem

Teenagers and their families in India get a flood of health advice on WhatsApp, YouTube and Instagram: "drink this and diabetes is gone", miracle immunity boosters, cow urine cures, detox teas, "doctors don't want you to know". The people who receive these messages are often the least able to check them, and sharing one can delay real treatment. Fact-checking sites need internet, reading level and time. Most families have none of the three at the moment a forward arrives.

## What TruthDose does

- **Check a claim** in one tap. A real on-device classifier (TF-IDF + logistic regression, trained in the browser's own JavaScript) plus 11 red-flag rules give a clear verdict (Misleading / Needs evidence / Generally supported), a confidence score, the claim type, each red flag named and explained with the exact words that triggered it, a short "What is actually true" note and a safe next step ("Do not stop or change your diabetes medicine. Talk to your doctor.").
- **Stop the forward.** A big "Do not forward this message" warning with reasons, and a calm, respectful **safe reply** the user can copy and send to the relative who forwarded the claim.
- **Learn the red flags.** 11 lessons (one per red flag, 3 examples each) and a scored 11-question practice quiz with instant explanations and a daily streak.
- **See your progress.** A local dashboard shows claims checked, verdicts by type, the red flags you meet most, lessons read, best quiz score and streak.
- **Works offline, free, no account.** It is a PWA: after the first load a service worker serves everything from the cache. No backend, no API keys, no tracking, no external requests.

## Tech

Plain HTML, CSS and ES modules (no framework, no build step); a service worker and web manifest for offline/installable use; pure-JavaScript TF-IDF + multinomial logistic regression (weights exported to `model/classifier.json`); regex red-flag rules with negation and debunking guards; `localStorage` for the dashboard; `node:test` for 25 unit tests; Playwright for 12 end-to-end tests (including offline reload); Playwright + ffmpeg for screenshots and the demo video.

## Dataset and measured accuracy (honest limits)

- **126 labelled claims** in `data/claims.json`, written by hand: 90 train / 36 held-out, 9 claim types, 3 labels (misleading / needs evidence / supported), 11 red flags.
- On the **36 held-out claims never seen in training**:
  - **Classifier alone: 80.6%** accuracy. Per class (precision / recall / F1): misleading 0.71 / 1.00 / 0.83; needs evidence 1.00 / 0.40 / 0.57; supported 1.00 / 0.89 / 0.94.
  - **Full system (rules + classifier): 36/36.**
  - Claim type: 97.2% (35/36). Red-flag detection: precision 1.000, recall 0.981, F1 0.991.
- 5-fold cross-validation on train: 75.6%.
- **Limits:** 126 claims by one student is small. The full system's perfect held-out score mostly shows that the rules and my labels agree; it is not real-world accuracy. The classifier alone (80.6%) is the better guide to generalisation, and "needs evidence" is its weak class. The rules read English text only, not images, audio or other languages. A bigger, doctor-reviewed dataset of real forwards is needed before claiming real-world accuracy.

## Run it

```bash
npm run serve          # http://127.0.0.1:4173/index.html
npm run train          # retrain model/classifier.json (optional)
npm run eval           # print the evaluation report (optional)
npm install && npm run test:unit && npx playwright install chromium && npm run test:e2e
npm run shots          # regenerate screenshots
npm run video          # regenerate the demo video
```

## Tests

25 unit tests (dataset, tokenizer, classifier, red-flag rules, negation guards, verdict logic, type detection, safety checks on every truth note, reply, storage/streak, accuracy report) and 12 Playwright tests (check flows, safe reply copy, learn lessons, full quiz, dashboard, reset, offline reload and offline check, no external requests). All pass.

## AI-assistant disclosure

Built with **Freebuff**, an AI coding assistant, as a pair programmer. Freebuff helped write code, rules, the hand-made dataset, tests, scripts and docs. The participant reviewed, ran and checked everything; all numbers come from the repo's own scripts. No paid services, API keys or paid AI APIs are used in the project, and the app makes no external network calls.
