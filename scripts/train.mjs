// Train the TruthDose text classifiers (verdict label + claim type) with pure JS.
// TF-IDF (unigrams + bigrams) -> multinomial logistic regression, trained with Adam.
// Writes model/classifier.json. Deterministic: same data in, same model out.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { featurize } from '../js/text.js';

const DATA_PATH = new URL('../data/claims.json', import.meta.url);
const OUT_PATH = new URL('../model/classifier.json', import.meta.url);

const claims = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
const train = claims.filter((c) => c.split === 'train');
const test = claims.filter((c) => c.split === 'test');

// ---------- vectorizer ----------
function buildVocab(docs) {
  const df = new Map();
  for (const d of docs) {
    for (const f of new Set(featurize(d))) df.set(f, (df.get(f) || 0) + 1);
  }
  const vocab = [...df.keys()].sort();
  const idf = vocab.map((f) => Math.log((1 + docs.length) / (1 + df.get(f))) + 1);
  return { vocab, idf, index: new Map(vocab.map((t, i) => [t, i])) };
}

function vectorize(text, V) {
  const counts = new Map();
  for (const f of featurize(text)) {
    if (V.index.has(f)) counts.set(f, (counts.get(f) || 0) + 1);
  }
  const vec = new Map();
  let norm = 0;
  for (const [f, c] of counts) {
    const i = V.index.get(f);
    const w = (1 + Math.log(c)) * V.idf[i];
    vec.set(i, w);
    norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [i, w] of vec) vec.set(i, w / norm);
  return vec;
}

// ---------- multinomial logistic regression ----------
function trainLR(docs, labels, classes, V, { lambda = 0.005, epochs = 400, lr = 0.05 } = {}) {
  const dim = V.vocab.length;
  const C = classes.length;
  const cls = new Map(classes.map((c, i) => [c, i]));
  const vectors = docs.map((d) => vectorize(d, V));
  const y = labels.map((l) => cls.get(l));
  const W = Array.from({ length: C }, () => new Float64Array(dim));
  const b = new Float64Array(C);
  // Adam state
  const mW = Array.from({ length: C }, () => new Float64Array(dim));
  const vW = Array.from({ length: C }, () => new Float64Array(dim));
  const mb = new Float64Array(C), vb = new Float64Array(C);
  const beta1 = 0.9, beta2 = 0.999, eps = 1e-8;
  const N = docs.length;
  for (let ep = 1; ep <= epochs; ep++) {
    const gW = Array.from({ length: C }, () => new Float64Array(dim));
    const gb = new Float64Array(C);
    for (let n = 0; n < N; n++) {
      const vec = vectors[n];
      const scores = new Array(C);
      for (let c = 0; c < C; c++) {
        let s = b[c];
        const row = W[c];
        for (const [i, w] of vec) s += row[i] * w;
        scores[c] = s;
      }
      const max = Math.max(...scores);
      const exps = scores.map((s) => Math.exp(s - max));
      const sum = exps.reduce((a, x) => a + x, 0);
      for (let c = 0; c < C; c++) {
        const p = exps[c] / sum;
        const g = (p - (y[n] === c ? 1 : 0)) / N;
        gb[c] += g;
        const grow = gW[c];
        const row = W[c];
        for (const [i, w] of vec) grow[i] += g * w;
      }
    }
    for (let c = 0; c < C; c++) {
      for (let i = 0; i < dim; i++) {
        const grad = gW[c][i] + lambda * W[c][i];
        mW[c][i] = beta1 * mW[c][i] + (1 - beta1) * grad;
        vW[c][i] = beta2 * vW[c][i] + (1 - beta2) * grad * grad;
        const mh = mW[c][i] / (1 - Math.pow(beta1, ep));
        const vh = vW[c][i] / (1 - Math.pow(beta2, ep));
        W[c][i] -= lr * mh / (Math.sqrt(vh) + eps);
      }
      const g = gb[c] + 0; // no penalty on bias
      mb[c] = beta1 * mb[c] + (1 - beta1) * g;
      vb[c] = beta2 * vb[c] + (1 - beta2) * g * g;
      const mh = mb[c] / (1 - Math.pow(beta1, ep));
      const vh = vb[c] / (1 - Math.pow(beta2, ep));
      b[c] -= lr * mh / (Math.sqrt(vh) + eps);
    }
  }
  return { W, b, C };
}

function predictLR(model, classes, text, V) {
  const vec = vectorize(text, V);
  const scores = [];
  for (let c = 0; c < classes.length; c++) {
    let s = model.b[c];
    const row = model.W[c];
    for (const [i, w] of vec) s += row[i] * w;
    scores.push(s);
  }
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, x) => a + x, 0);
  const probs = exps.map((e) => e / sum);
  let best = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
  return { label: classes[best], probs };
}

// ---------- cross-validation to pick lambda (train split only) ----------
const LABELS = ['misleading', 'needs_evidence', 'supported'];
const TYPES = [...new Set(claims.map((c) => c.type))].sort();
const folds = 5;
const lambdas = [0.0005, 0.002, 0.005, 0.01, 0.02];
let best = { lambda: null, acc: -1 };

for (const lambda of lambdas) {
  let correct = 0;
  for (let k = 0; k < folds; k++) {
    const fitDocs = train.filter((_, i) => i % folds !== k);
    const valDocs = train.filter((_, i) => i % folds === k);
    const V = buildVocab(fitDocs.map((c) => c.text));
    const model = trainLR(fitDocs.map((c) => c.text), fitDocs.map((c) => c.label), LABELS, V, { lambda });
    for (const c of valDocs) {
      if (predictLR(model, LABELS, c.text, V).label === c.label) correct++;
    }
  }
  const acc = correct / train.length;
  console.log(`lambda=${lambda} cv_acc=${(acc * 100).toFixed(1)}%`);
  if (acc > best.acc) best = { lambda, acc };
}
console.log(`Chosen lambda: ${best.lambda} (5-fold CV accuracy on train: ${(best.acc * 100).toFixed(1)}%)`);

// ---------- final fit on all train data ----------
const V = buildVocab(train.map((c) => c.text));
const labelModel = trainLR(train.map((c) => c.text), train.map((c) => c.label), LABELS, V, { lambda: best.lambda });
const typeModel = trainLR(train.map((c) => c.text), train.map((c) => c.type), TYPES, V, { lambda: best.lambda });

const round = (x) => Number(x.toFixed(4));
const out = {
  name: 'truthdose-tfidf-logreg',
  version: 1,
  trainedAt: new Date().toISOString().slice(0, 10),
  trainSize: train.length,
  testSize: test.length,
  hyperparams: { lambda: best.lambda, epochs: 400, lr: 0.05, cvFolds: folds, cvAccuracyTrain: round(best.acc) },
  classes: LABELS,
  vocab: V.vocab,
  idf: V.idf.map(round),
  W: labelModel.W.map((row) => Array.from(row, round)),
  b: Array.from(labelModel.b, round),
  typeModel: {
    classes: TYPES,
    W: typeModel.W.map((row) => Array.from(row, round)),
    b: Array.from(typeModel.b, round)
  }
};
mkdirSync(new URL('../model/', import.meta.url), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(out));
console.log(`Wrote model/classifier.json: vocab=${V.vocab.length}, train=${train.length}, test=${test.length}`);
console.log(`Train accuracy (classifier alone, on seen data): ${(train.filter((c) => predictLR(labelModel, LABELS, c.text, V).label === c.label).length / train.length * 100).toFixed(1)}%`);
