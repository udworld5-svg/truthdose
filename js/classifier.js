// On-device text classifier: TF-IDF features + multinomial logistic regression.
// The model file is produced by scripts/train.mjs and loaded as plain JSON.

import { featurize } from './text.js';

function softmax(scores) {
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export function vectorize(text, vocabIndex, idf, vocabSize) {
  const feats = featurize(text);
  const counts = new Map();
  for (const f of feats) {
    if (vocabIndex.has(f)) counts.set(f, (counts.get(f) || 0) + 1);
  }
  const vec = new Map();
  let norm = 0;
  for (const [f, c] of counts) {
    const i = vocabIndex.get(f);
    const tf = 1 + Math.log(c);
    const w = tf * idf[i];
    vec.set(i, w);
    norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [i, w] of vec) vec.set(i, w / norm);
  return vec;
}

function scoreHead(vocabIndex, idf, head, text) {
  const vec = vectorize(text, vocabIndex, idf, idf.length);
  const scores = head.b.map((bias, c) => {
    let s = bias;
    const row = head.W[c];
    for (const [i, w] of vec) s += row[i] * w;
    return s;
  });
  return softmax(scores);
}

export function createClassifier(model) {
  if (!model || !Array.isArray(model.classes) || !Array.isArray(model.vocab)) {
    throw new Error('Invalid classifier model');
  }
  const vocabIndex = new Map(model.vocab.map((t, i) => [t, i]));
  const idf = model.idf;
  function predict(text) {
    const probs = scoreHead(vocabIndex, idf, model, text);
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    const out = {};
    model.classes.forEach((c, i) => { out[c] = Number(probs[i].toFixed(4)); });
    return { label: model.classes[best], probs: out };
  }
  const typeModel = model.typeModel || null;
  function predictType(text) {
    if (!typeModel) return null;
    const probs = scoreHead(vocabIndex, idf, typeModel, text);
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    return { type: typeModel.classes[best], prob: Number(probs[best].toFixed(4)) };
  }
  return { predict, predictType };
}

export async function loadClassifier(url = './model/classifier.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load model: ' + res.status);
  const model = await res.json();
  return createClassifier(model);
}
