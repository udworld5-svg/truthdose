// Unit tests for TruthDose. Run with: npm run test:unit (node --test tests/unit.test.mjs)

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClassifier } from '../js/classifier.js';
import { detectRedFlags, RED_FLAGS, RED_FLAG_ORDER } from '../js/redflags.js';
import { decideVerdict, detectType, truthNote, TYPE_NAMES, VERDICTS } from '../js/verdict.js';
import { LESSONS } from '../js/learn-data.js';
import { buildQuiz, scoreQuiz } from '../js/learn.js';
import { forwardWarning, buildSafeReply } from '../js/reply.js';
import { createStore, STORAGE_KEY, emptyState } from '../js/storage.js';
import { tokenize, featurize } from '../js/text.js';

const claims = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url), 'utf8'));
const model = JSON.parse(readFileSync(new URL('../model/classifier.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../model/eval-report.json', import.meta.url), 'utf8'));
const classifier = createClassifier(model);
const train = claims.filter((c) => c.split === 'train');
const heldout = claims.filter((c) => c.split === 'test');
const LABELS = ['misleading', 'needs_evidence', 'supported'];
const TYPES = Object.keys(TYPE_NAMES);

function analyze(text) {
  const flags = detectRedFlags(text);
  const type = detectType(text, classifier);
  const d = decideVerdict(text, flags, classifier);
  return { text, flags, type, ...d, ...truthNote(type, d.verdict) };
}

// ------------------------- dataset -------------------------
test('dataset has at least 120 labelled claims with a real held-out split', () => {
  assert.ok(claims.length >= 120, `only ${claims.length} claims`);
  assert.ok(heldout.length >= 30, `held-out set too small: ${heldout.length}`);
  assert.ok(train.length >= 80);
  assert.equal(heldout.length + train.length, claims.length);
  assert.equal(new Set(claims.map((c) => c.id)).size, claims.length, 'ids must be unique');
  for (const c of claims) {
    assert.ok(c.text && c.text.length > 15, c.id + ' text too short');
    assert.ok(TYPES.includes(c.type), c.id + ' bad type ' + c.type);
    assert.ok(LABELS.includes(c.label), c.id + ' bad label ' + c.label);
    assert.ok(Array.isArray(c.flags), c.id + ' flags missing');
    for (const f of c.flags) assert.ok(RED_FLAG_ORDER.includes(f), c.id + ' unknown flag ' + f);
    assert.ok(['train', 'test'].includes(c.split));
    if (c.label === 'supported') assert.equal(c.flags.length, 0, c.id + ' supported claims must have no red flags');
    if (c.label !== 'supported') assert.ok(c.flags.length > 0, c.id + ' misleading/needs claims need expected flags');
  }
});

test('dataset covers every claim type and label in both splits', () => {
  for (const t of TYPES) {
    assert.ok(train.some((c) => c.type === t), 'train missing type ' + t);
    assert.ok(heldout.some((c) => c.type === t), 'held-out missing type ' + t);
  }
  for (const l of LABELS) {
    assert.ok(train.some((c) => c.label === l), 'train missing label ' + l);
    assert.ok(heldout.some((c) => c.label === l), 'held-out missing label ' + l);
  }
});

// ------------------------- classifier -------------------------
test('tokenizer and featurizer are stable', () => {
  assert.deepEqual(tokenize('Vaccines cause autism!'), ['vaccine', 'cause', 'autism']);
  const f = featurize('miracle cure');
  assert.deepEqual(f, ['miracle', 'cure', 'miracle_cure']);
});

test('classifier returns probabilities that sum to 1', () => {
  const p = classifier.predict('Drink this detox tea and lose 10 kg in 7 days!');
  const sum = Object.values(p.probs).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 0.01, 'probabilities should sum to 1, got ' + sum);
  assert.ok(LABELS.includes(p.label));
});

test('classifier is deterministic and generalises on the held-out set', () => {
  let correct = 0;
  for (const c of heldout) {
    const a = classifier.predict(c.text);
    const b = classifier.predict(c.text);
    assert.deepEqual(a, b);
    if (a.label === c.label) correct++;
  }
  const acc = correct / heldout.length;
  assert.ok(acc >= 0.7, `classifier alone held-out accuracy too low: ${acc.toFixed(3)}`);
});

test('classifier type head returns a known type', () => {
  const p = classifier.predictType('Some text about a detox tea');
  assert.ok(p && TYPES.includes(p.type));
});

// ------------------------- red-flag rules -------------------------
test('all 11 red flags exist with plain-language text', () => {
  assert.equal(RED_FLAG_ORDER.length, 11);
  for (const id of RED_FLAG_ORDER) {
    const f = RED_FLAGS[id];
    assert.ok(f && f.name && f.explanation && f.whatToDo, 'missing text for ' + id);
  }
});

test('each red flag is detected in a clear example', () => {
  const cases = {
    miracle_cure: 'This powder is a miracle cure for diabetes!',
    replaces_medicine: 'Stop your insulin tablets now and drink this juice.',
    doctors_dont_want: 'Doctors don\'t want you to know this secret remedy.',
    fear_urgency: 'URGENT! Share this with everyone before it is deleted!',
    personal_story: 'My uncle says this leaf cured him in a week.',
    false_authority: 'A doctor on YouTube says this is true.',
    numbers_no_study: 'Lose 10 kg in 7 days with this tea, 9 out of 10 users agree!',
    unproven_ingredient: 'Drink cow urine every morning to cure cancer.',
    huge_dose_detox: 'This detox tea flushes out toxins from your body.',
    before_after: 'See my before and after photos of the results!',
    no_source: 'Karela juice lowers blood sugar in one month.'
  };
  for (const [id, text] of Object.entries(cases)) {
    const ids = detectRedFlags(text).map((f) => f.id);
    assert.ok(ids.includes(id), `expected ${id} in [${ids.join(', ')}] for: ${text}`);
  }
});

test('supported and debunking sentences do not set off rules', () => {
  const clean = [
    'The WHO says vaccines are tested in clinical trials before approval.',
    'Doctors recommend sleep, exercise and vaccines to lower the risk of infection.',
    'There is no cure for cancer from a single food, say doctors at AIIMS.',
    'A 2023 study in a medical journal found that metformin lowers blood sugar.'
  ];
  for (const t of clean) assert.deepEqual(detectRedFlags(t).map((f) => f.id), [], 'unexpected flag for: ' + t);
});

test('negated instructions are not flagged as replacing medicine', () => {
  const ids = detectRedFlags('The WHO states that diabetes is managed with medicine, not by stopping treatment.').map((f) => f.id);
  assert.ok(!ids.includes('replaces_medicine'));
  const ids2 = detectRedFlags('Never stop your medicine without talking to your doctor.').map((f) => f.id);
  assert.ok(!ids2.includes('replaces_medicine'));
});

// ------------------------- verdict logic -------------------------
test('verdict logic returns the right verdict for clear cases', () => {
  assert.equal(analyze('MIRACLE CURE! Bitter gourd juice cures diabetes in 7 days. Stop your insulin tablets now!').verdict, 'misleading');
  assert.equal(analyze('My neighbour says tulsi leaves control his blood sugar. He has no proof.').verdict, 'needs_evidence');
  assert.equal(analyze('Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.').verdict, 'supported');
});

test('verdict includes confidence, type and a safe truth note', () => {
  const r = analyze('Stop your chemo and drink carrot juice, it cures cancer in 40 days!');
  assert.equal(r.verdict, 'misleading');
  assert.ok(r.confidence >= 50 && r.confidence <= 97, 'confidence out of range: ' + r.confidence);
  assert.equal(r.type, 'cancer_cure');
  assert.ok(r.truth.length > 20 && r.nextStep.length > 20);
  assert.match(r.disclaimer, /not medical advice/i);
});

test('works even without a classifier (rules only)', () => {
  const d = decideVerdict('Miracle cure! Stop your tablets, this tea cures diabetes.', detectRedFlags('Miracle cure! Stop your tablets, this tea cures diabetes.'), null);
  assert.equal(d.verdict, 'misleading');
  assert.equal(d.model, null);
});

test('claim type detection picks the right type for each lesson topic', () => {
  const cases = {
    diabetes_cure: 'Karela juice cures diabetes fast.',
    cancer_cure: 'Turmeric removes cancer from the body.',
    immunity: 'This kadha protects you from every virus.',
    weight_loss: 'This detox tea helps you lose 10 kg fast.',
    vaccine_myth: 'Vaccines cause autism, a doctor on YouTube says.',
    supplement: 'These collagen capsules make skin younger.',
    home_remedy: 'Apply toothpaste on a burn to cure it.',
    mental_health: 'This herb cures depression and anxiety.',
    nutrition: 'Eating raw garlic every morning cures everything.'
  };
  for (const [type, text] of Object.entries(cases)) assert.equal(detectType(text, classifier), type, text);
});

test('every type and verdict has a truth note, with no dose and no unsafe advice', () => {
  const dose = /\b\d+\s?(mg|ml|milligrams?|tablets?|capsules?|iu)\b/i;
  const unsafe = /\bstop (taking )?(your |all )?(medicine|medicines|tablets|insulin|chemo|antidepressants|treatment)\b/i;
  const negative = /(do not|don'?t|never|not)\s+(stop|skip|change)\b/i;
  for (const t of TYPES) {
    for (const v of LABELS) {
      const n = truthNote(t, v);
      const all = n.truth + ' ' + n.nextStep;
      assert.ok(n.truth && n.nextStep, `missing note for ${t}/${v}`);
      assert.match(n.disclaimer, /educational tool, not medical advice/i);
      assert.ok(!dose.test(all), `dose found in ${t}/${v}`);
      const m = all.match(unsafe);
      assert.ok(!m || negative.test(all.slice(Math.max(0, m.index - 15), m.index + 4)), `unsafe wording in ${t}/${v}`);
      assert.match(n.nextStep, /doctor|health worker|counsellor|oncologist|dietitian|emergency/i, `no safe next step for ${t}/${v}`);
    }
  }
});

// ------------------------- measured accuracy (from the eval script) -------------------------
test('full system accuracy and per-class results on the held-out set are reported and high', () => {
  assert.equal(report.test.n, heldout.length);
  assert.equal(report.dataset.train, train.length);
  // Keep these thresholds honest and tied to the measured report.
  assert.ok(report.test.classifierAlone.accuracy >= 0.7, 'classifier alone accuracy dropped: ' + report.test.classifierAlone.accuracy);
  assert.ok(report.test.fullSystem.accuracy >= 0.9, 'full system accuracy dropped: ' + report.test.fullSystem.accuracy);
  for (const c of LABELS) {
    assert.ok(report.test.fullSystem.perClass[c].support > 0, 'missing support for ' + c);
    assert.ok(report.test.fullSystem.perClass[c].f1 >= 0.8, `low f1 for ${c}`);
  }
  assert.ok(report.test.redFlags.f1 >= 0.85, 'red-flag f1 dropped: ' + report.test.redFlags.f1);
  assert.ok(report.test.typeDetection.accuracy >= 0.85, 'type accuracy dropped: ' + report.test.typeDetection.accuracy);
  assert.equal(report.safetyIssues, 0);
});

test('evaluation metrics match a fresh run on the held-out set', () => {
  let correct = 0;
  for (const c of heldout) {
    const flags = detectRedFlags(c.text);
    if (decideVerdict(c.text, flags, classifier).verdict === c.label) correct++;
  }
  assert.equal(Number((correct / heldout.length).toFixed(3)), report.test.fullSystem.accuracy);
});

// ------------------------- learn mode -------------------------
test('learn mode has 11 lessons with 3 examples each', () => {
  assert.equal(LESSONS.length, 11);
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, 11);
  for (const l of LESSONS) {
    assert.ok(RED_FLAG_ORDER.includes(l.id), 'lesson id must be a red flag: ' + l.id);
    assert.ok(l.name && l.explanation && l.whatToDo && l.tagline);
    assert.ok(Array.isArray(l.howToSpot) && l.howToSpot.length >= 2);
    assert.equal(l.examples.length, 3, l.id + ' must have 3 examples');
    for (const ex of l.examples) assert.ok(ex.text.length > 15 && ex.why.length > 10);
  }
});

test('quiz has one valid question per lesson and scores answers correctly', () => {
  const quiz = buildQuiz();
  assert.equal(quiz.length, 11);
  for (const q of quiz) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    assert.equal(q.options.filter((o) => o === q.answer).length, 1);
    assert.ok(q.message.length > 10 && q.explanation.length > 10);
  }
  const allRight = scoreQuiz(quiz, quiz.map((q) => q.answer));
  assert.equal(allRight.score, 11);
  assert.equal(allRight.percent, 100);
  const allWrong = scoreQuiz(quiz, quiz.map((q) => q.options.find((o) => o !== q.answer)));
  assert.equal(allWrong.score, 0);
  const none = scoreQuiz(quiz, []);
  assert.equal(none.score, 0);
  assert.equal(scoreQuiz(quiz, [quiz[0].answer]).score, 1);
});

// ------------------------- safe reply -------------------------
test('safe reply is respectful, gives the truth and the next step', () => {
  const r = analyze('Stop your insulin tablets now! Karela juice is a miracle cure for diabetes.');
  const reply = buildSafeReply(r);
  assert.match(reply, /TruthDose/);
  assert.match(reply, /Do not stop|Do not change|do not stop/i);
  assert.match(reply, /doctor/i);
  assert.ok(reply.length > 150);
  assert.ok(!/\b\d+\s?(mg|ml|tablets)\b/.test(reply), 'reply must not contain a dose');
  assert.ok(!/stop your (insulin|medicine|tablets)/i.test(reply.replace(/do not /gi, '')), 'reply must not tell anyone to stop medicine');
});

test('forward warning lists reasons for misleading claims and is hidden for supported ones', () => {
  const bad = analyze('MIRACLE CURE! Stop your insulin tablets now, share before they ban this!');
  const w = forwardWarning(bad);
  assert.equal(w.show, true);
  assert.match(w.title, /Do not forward/);
  assert.ok(w.reasons.length >= 2);
  const good = analyze('Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.');
  assert.equal(forwardWarning(good).show, false);
});

// ------------------------- storage / dashboard -------------------------
function fakeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => m
  };
}

test('store records checks and builds dashboard stats', () => {
  const st = createStore(fakeStorage());
  assert.deepEqual(st.stats().totalChecks, 0);
  const bad = analyze('MIRACLE CURE! Bitter gourd juice cures diabetes in 7 days. Stop your insulin tablets now!');
  const good = analyze('Doctors recommend that people with type 1 diabetes take insulin every day, as prescribed.');
  st.recordCheck(bad);
  st.recordCheck(good);
  const s = st.stats();
  assert.equal(s.totalChecks, 2);
  assert.equal(s.byVerdict.misleading, 1);
  assert.equal(s.byVerdict.supported, 1);
  assert.equal(s.byType.diabetes_cure.total, 2);
  assert.ok(s.topFlags.length >= 3);
  assert.equal(s.topFlags[0].id, 'miracle_cure');
  assert.equal(s.recent.length, 2);
  assert.equal(s.recent[0].verdict, 'supported');
});

test('quiz streak grows on consecutive days, holds same day, resets after a gap', () => {
  const st = createStore(fakeStorage());
  st.recordQuiz(6, 11, new Date('2026-12-20T10:00:00Z'));
  assert.equal(st.load().quiz.streak, 1);
  st.recordQuiz(8, 11, new Date('2026-12-20T18:00:00Z'));
  assert.equal(st.load().quiz.streak, 1, 'same day keeps the streak');
  assert.equal(st.load().quiz.best.score, 8);
  st.recordQuiz(7, 11, new Date('2026-12-21T09:00:00Z'));
  assert.equal(st.load().quiz.streak, 2, 'next day grows the streak');
  st.recordQuiz(9, 11, new Date('2026-12-24T09:00:00Z'));
  assert.equal(st.load().quiz.streak, 1, 'gap resets the streak');
  assert.equal(st.load().quiz.attempts, 4);
  assert.equal(st.load().quiz.best.score, 9);
  assert.equal(st.load().quiz.last.score, 9);
});

test('lessons read, reset and corrupt storage are handled', () => {
  const fs = fakeStorage();
  const st = createStore(fs);
  st.markLessonRead('miracle_cure');
  st.markLessonRead('miracle_cure');
  st.markLessonRead('no_source');
  assert.equal(st.stats().lessonsRead, 2);
  st.reset();
  assert.equal(st.stats().totalChecks, 0);
  assert.equal(st.stats().lessonsRead, 0);
  fs.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(st.load(), emptyState());
});

test('saved state is plain JSON in one localStorage key', () => {
  const fs = fakeStorage();
  const st = createStore(fs);
  st.recordCheck(analyze('Doctors recommend sleep, exercise and vaccines to lower the risk of infection.'));
  assert.equal(fs.dump().size, 1);
  const saved = JSON.parse(fs.getItem(STORAGE_KEY));
  assert.equal(saved.checks.length, 1);
  assert.equal(saved.version, 1);
});
