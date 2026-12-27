// Shared text helpers. Used by the browser classifier, the training script and tests.

// Small, deterministic stemmer. Enough to match plurals and -ies forms.
export function stem(word) {
  let w = word;
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

export function tokenize(text) {
  const clean = String(text || '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ');
  return clean.split(' ').filter((t) => t.length >= 2).map(stem);
}

// Unigrams plus bigrams. Bigrams catch phrases such as "stop your", "doctors want".
export function featurize(text) {
  const tokens = tokenize(text);
  const out = tokens.slice();
  for (let i = 0; i < tokens.length - 1; i++) out.push(tokens[i] + '_' + tokens[i + 1]);
  return out;
}
