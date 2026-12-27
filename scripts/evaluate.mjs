// Honest evaluation on the held-out split.
// Reports: classifier alone, full system (rules + classifier), claim-type detection, red-flag detection.
// Writes model/eval-report.json and prints a readable report.

import { readFileSync, writeFileSync } from 'node:fs';
import { createClassifier } from '../js/classifier.js';
import { detectRedFlags, RED_FLAGS } from '../js/redflags.js';
import { decideVerdict, detectType, truthNote } from '../js/verdict.js';

const claims = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url), 'utf8'));
const model = JSON.parse(readFileSync(new URL('../model/classifier.json', import.meta.url), 'utf8'));
const classifier = createClassifier(model);

const train = claims.filter((c) => c.split === 'train');
const test = claims.filter((c) => c.split === 'test');
const LABELS = ['misleading', 'needs_evidence', 'supported'];
const TYPES = [...new Set(claims.map((c) => c.type))].sort();

function prf(pairs) {
  // pairs: [{gold, pred}] -> per class precision, recall, f1
  const out = {};
  for (const c of LABELS) {
    const tp = pairs.filter((p) => p.gold === c && p.pred === c).length;
    const fp = pairs.filter((p) => p.gold !== c && p.pred === c).length;
    const fn = pairs.filter((p) => p.gold === c && p.pred !== c).length;
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    out[c] = { support: tp + fn, precision: r3(precision), recall: r3(recall), f1: r3(f1) };
  }
  return out;
}

function r3(x) { return Number(x.toFixed(3)); }
function pct(x) { return (x * 100).toFixed(1) + '%'; }
function matrix(pairs) {
  const m = {};
  for (const g of LABELS) {
    m[g] = {};
    for (const p of LABELS) m[g][p] = pairs.filter((x) => x.gold === g && x.pred === p).length;
  }
  return m;
}

function evaluate(split, name) {
  const clfPairs = [];
  const sysPairs = [];
  const typePairs = [];
  let flagTP = 0, flagFP = 0, flagFN = 0, exactSet = 0, expectedTotal = 0, detectedTotal = 0;
  const perFlag = {};
  for (const c of split) {
    const clf = classifier.predict(c.text);
    const flags = detectRedFlags(c.text);
    const sys = decideVerdict(c.text, flags, classifier);
    const type = detectType(c.text, classifier);
    clfPairs.push({ gold: c.label, pred: clf.label });
    sysPairs.push({ gold: c.label, pred: sys.verdict });
    typePairs.push({ gold: c.type, pred: type });
    const exp = new Set(c.flags);
    const det = new Set(flags.map((f) => f.id));
    for (const f of exp) {
      perFlag[f] = perFlag[f] || { tp: 0, fp: 0, fn: 0 };
      if (det.has(f)) { flagTP++; perFlag[f].tp++; } else { flagFN++; perFlag[f].fn++; }
    }
    for (const f of det) {
      expectedTotal++;
      if (!exp.has(f)) { flagFP++; perFlag[f] = perFlag[f] || { tp: 0, fp: 0, fn: 0 }; perFlag[f].fp++; }
    }
    for (const f of exp) expectedTotal++;
    detectedTotal += det.size;
    const same = exp.size === det.size && [...exp].every((f) => det.has(f));
    if (same) exactSet++;
  }
  const acc = (pairs) => pairs.filter((p) => p.gold === p.pred).length / pairs.length;
  const flagPrecision = flagTP + flagFP ? flagTP / (flagTP + flagFP) : 0;
  const flagRecall = flagTP + flagFN ? flagTP / (flagTP + flagFN) : 0;
  const flagF1 = flagPrecision + flagRecall ? (2 * flagPrecision * flagRecall) / (flagPrecision + flagRecall) : 0;
  const typeAcc = acc(typePairs);
  const perType = {};
  for (const t of TYPES) {
    const rows = typePairs.filter((p) => p.gold === t);
    perType[t] = { n: rows.length, correct: rows.filter((p) => p.pred === t).length };
  }
  return {
    name,
    n: split.length,
    classifierAlone: { accuracy: r3(acc(clfPairs)), perClass: prf(clfPairs), confusion: matrix(clfPairs) },
    fullSystem: { accuracy: r3(acc(sysPairs)), perClass: prf(sysPairs), confusion: matrix(sysPairs) },
    typeDetection: { accuracy: r3(typeAcc), perType },
    redFlags: {
      precision: r3(flagPrecision), recall: r3(flagRecall), f1: r3(flagF1),
      exactSetMatch: `${exactSet}/${split.length}`,
      perFlag: Object.fromEntries(Object.entries(perFlag).sort().map(([k, v]) => {
        const p = v.tp + v.fp ? v.tp / (v.tp + v.fp) : 0;
        const r = v.tp + v.fn ? v.tp / (v.tp + v.fn) : 0;
        return [RED_FLAGS[k] ? RED_FLAGS[k].name : k, { tp: v.tp, fp: v.fp, fn: v.fn, precision: r3(p), recall: r3(r) }];
      }))
    },
    errors: sysPairs
      .map((p, i) => ({ ...p, id: split[i].id, text: split[i].text, flags: detectRedFlags(split[i].text).map((f) => f.id) }))
      .filter((p) => p.gold !== p.pred)
  };
}

const trainR = evaluate(train, 'train (seen by the model)');
const testR = evaluate(test, 'held-out test (never seen in training)');

// sanity: every verdict has a truth note, and no note contains unsafe wording
const DOSAGE = /\b\d+\s?(mg|ml|milligrams?|tablets?|puffs?|capsules?|iu)\b/i;
const UNSAFE = /\bstop (taking )?(your |all )?(medicine|medicines|tablets|insulin|chemo|antidepressants|treatment)\b/i;
const NEGATED_UNSAFE = /(do not|don'?t|never|not)\s+(stop|skip|change)\b/i;
let safetyIssues = 0;
for (const t of TYPES) for (const v of LABELS) {
  const n = truthNote(t, v);
  const all = n.truth + ' ' + n.nextStep;
  if (!n.truth || !n.nextStep || !/not medical advice/i.test(n.disclaimer)) safetyIssues++;
  if (DOSAGE.test(all)) safetyIssues++;
  const m = all.match(UNSAFE);
  if (m && !NEGATED_UNSAFE.test(all.slice(Math.max(0, m.index - 15), m.index + 4))) safetyIssues++;
}

const report = {
  generatedAt: new Date().toISOString().slice(0, 10),
  dataset: { total: claims.length, train: train.length, test: test.length, classes: LABELS, types: TYPES },
  model: { ...model.hyperparams, vocabSize: model.vocab.length },
  train: trainR,
  test: testR,
  safetyIssues
};
writeFileSync(new URL('../model/eval-report.json', import.meta.url), JSON.stringify(report, null, 2));

console.log('=== TruthDose evaluation ===');
console.log(`Dataset: ${claims.length} claims (train ${train.length}, held-out test ${test.length})`);
console.log(`Chosen lambda: ${model.hyperparams.lambda}, 5-fold CV accuracy on train: ${pct(model.hyperparams.cvAccuracyTrain)}`);
for (const r of [trainR, testR]) {
  console.log(`\n--- ${r.name} (n=${r.n}) ---`);
  console.log(`Classifier alone accuracy: ${pct(r.classifierAlone.accuracy)}`);
  for (const c of LABELS) {
    const x = r.classifierAlone.perClass[c];
    console.log(`  ${c.padEnd(15)} support=${x.support} precision=${x.precision} recall=${x.recall} f1=${x.f1}`);
  }
  console.log(`Full system (rules + classifier) accuracy: ${pct(r.fullSystem.accuracy)}`);
  for (const c of LABELS) {
    const x = r.fullSystem.perClass[c];
    console.log(`  ${c.padEnd(15)} support=${x.support} precision=${x.precision} recall=${x.recall} f1=${x.f1}`);
  }
  console.log(`Claim type detection accuracy: ${pct(r.typeDetection.accuracy)}`);
  console.log(`Red-flag detection: precision=${r.redFlags.precision} recall=${r.redFlags.recall} f1=${r.redFlags.f1} exact set match=${r.redFlags.exactSetMatch}`);
  if (r.errors.length) {
    console.log(`Errors (${r.errors.length}):`);
    for (const e of r.errors) console.log(`  ${e.id} gold=${e.gold} pred=${e.pred} flags=[${e.flags.join(', ')}] :: ${e.text}`);
  }
}
console.log(`\nSafety checks: ${safetyIssues} issue(s)`);
