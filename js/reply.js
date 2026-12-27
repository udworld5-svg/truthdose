// Builds the "do not forward" reasons and a respectful safe reply the user can copy.
// Never suggests a dose and never tells anyone to stop prescribed medicine.

const OPENERS = [
  'Thanks for sharing this. I care about you, so I checked it with TruthDose.',
  'Thank you for sending this. I checked it with TruthDose before acting on it.'
];

export function forwardWarning(result) {
  const reasons = [];
  for (const f of result.flags) {
    if (f.id === 'no_source' || f.id === 'personal_story') continue;
    reasons.push(f.name + ': ' + f.explanation);
  }
  if (!reasons.length && result.verdict !== 'supported') {
    reasons.push('This message has no named source, so nobody can check it.');
  }
  if (result.verdict === 'supported') {
    return {
      show: false,
      title: 'This claim has no red flags',
      reasons: ['It matches general health advice. It is still not personal medical advice.']
    };
  }
  return {
    show: true,
    title: 'Do not forward this message',
    reasons
  };
}

export function buildSafeReply(result) {
  const top = result.flags.filter((f) => f.id !== 'no_source').slice(0, 3);
  const lines = [];
  lines.push(OPENERS[result.verdict === 'supported' ? 1 : 0]);
  if (result.verdict === 'misleading') {
    lines.push('It has some strong warning signs, so I am not going to share it.');
  } else if (result.verdict === 'needs_evidence') {
    lines.push('It has some warning signs, so I want to check it before we share it.');
  }
  if (top.length) {
    lines.push('What I found:');
    for (const f of top) lines.push('- ' + f.name + '. ' + f.explanation);
  }
  lines.push('What is actually true: ' + result.truth);
  lines.push('Safe next step: ' + result.nextStep);
  lines.push('Please do not forward it to others until a doctor or a trusted health site confirms it. I am sending this because I care.');
  return lines.join('\n');
}
