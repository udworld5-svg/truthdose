// Verdict logic, claim-type detection and safe "what is actually true" notes.
// Rules + classifier together produce one final verdict with a confidence score.

export const VERDICTS = {
  misleading: { name: 'Misleading', short: 'This claim has strong warning signs.' },
  needs_evidence: { name: 'Needs evidence', short: 'This claim has some warning signs and no good proof.' },
  supported: { name: 'Generally supported', short: 'This matches general health advice. It is still not personal medical advice.' }
};

export const TYPE_NAMES = {
  diabetes_cure: 'Diabetes cure',
  cancer_cure: 'Cancer cure',
  immunity: 'Immunity',
  weight_loss: 'Weight loss',
  vaccine_myth: 'Vaccine myth',
  supplement: 'Supplement',
  home_remedy: 'Home remedy',
  mental_health: 'Mental health',
  nutrition: 'Nutrition'
};

// Each type has weighted keywords. The highest score wins; ties use TYPE_ORDER.
const TYPE_ORDER = ['mental_health', 'immunity', 'nutrition', 'vaccine_myth', 'supplement', 'diabetes_cure', 'weight_loss', 'cancer_cure', 'home_remedy'];
const TYPE_RULES = {
  vaccine_myth: [[/\bvaccin\w*/i, 2], [/\bjab\b/i, 2], [/\bimmunis\w*/i, 1], [/\bautism\b/i, 1], [/\bpolio\b/i, 1], [/\bmeasles\b/i, 1], [/\bhpv\b/i, 1], [/\btetanus\b/i, 1]],
  mental_health: [[/\bdepress\w*/i, 2], [/\banxiety\b/i, 2], [/\banxious\b/i, 1], [/\bstress\w*/i, 2], [/\bmental\b/i, 2], [/\bantidepressant\w*/i, 2], [/\bpsychiatr\w*/i, 2], [/\btherap\w*/i, 1], [/\bcounsel\w*/i, 1], [/\bschizophren\w*/i, 2], [/\binsomnia\b/i, 2], [/\bmood\b/i, 1]],
  supplement: [[/\bsupplement\w*/i, 1], [/\bcapsules?\b/i, 2], [/\bgumm(?:y|ies)\b/i, 2], [/\bcollagen\b/i, 2], [/\bashwagandha\b/i, 2], [/\bprotein powder\b/i, 2], [/\bvitamin\w*/i, 2], [/\bb17\b/i, 2], [/\bsea moss\b/i, 1], [/\bformula\b/i, 1]],
  diabetes_cure: [[/\bdiabet\w*/i, 2], [/\binsulin\b/i, 2], [/\bhba1c\b/i, 2], [/\bblood sugar\b/i, 2], [/\bkarela\b/i, 2], [/\bbitter gourd\b/i, 2], [/\bjamun\b/i, 2], [/\bmethi\b/i, 2], [/\bfenugreek\b/i, 2], [/\bokra\b/i, 2]],
  cancer_cure: [[/\bcancer\b/i, 2], [/\bchemo\w*/i, 2], [/\btumou?rs?\b/i, 2], [/\boncolog\w*/i, 2], [/\bapricot seeds?\b/i, 2], [/\bsoursop\b/i, 2], [/\bgraviola\b/i, 2], [/\blaetrile\b/i, 2]],
  weight_loss: [[/\bweight\b/i, 2], [/\bkg\b/i, 1], [/\bbelly fat\b/i, 2], [/\bfat burner\b/i, 2], [/\bslim(ming)?\b/i, 2], [/\bobes\w*/i, 2], [/\bcalorie\w*/i, 2], [/\b(lose|lost) \d+\s?kg\b/i, 3], [/\bmelts? (belly )?fat\b/i, 2], [/\bburn(ing|s)? (belly )?fat\b/i, 2], [/\b(moderate|physical) activity\b/i, 2]],
  immunity: [[/\bimmunity\b/i, 2], [/\bimmunis\w*/i, 2], [/\bimmuniz\w*/i, 2], [/\bimmune system\b/i, 0], [/\bvirus\w*/i, 2], [/\bviral\b/i, 1], [/\bflu\b/i, 2], [/\bcolds?\b/i, 1], [/\bcorona\w*/i, 2], [/\bcovid\w*/i, 2], [/\binfection\w*/i, 2], [/\bkadha\b/i, 2], [/\bbooster\b/i, 1]],
  home_remedy: [[/\bremed(y|ies)\b/i, 2], [/\bburns?\b/i, 2], [/\bwounds?\b/i, 2], [/\bcough\b/i, 2], [/\bfever\b/i, 2], [/\bsteam\b/i, 2], [/\btoothpaste\b/i, 2], [/\bonion\b/i, 2], [/\bwarts?\b/i, 2], [/\bdengue\b/i, 2], [/\burine\b/i, 2], [/\bholy fire\b/i, 2], [/\bvibhuti\b/i, 2], [/\bhome remedy\b/i, 3], [/\boral rehydration\b/i, 2], [/\bdiarrhoea\b/i, 2]],
  nutrition: [[/\beat(ing)?\b/i, 2], [/\bfoods?\b/i, 2], [/\brice\b/i, 2], [/\bmilk\b/i, 2], [/\bjaggery\b/i, 2], [/\bfruits?\b/i, 1], [/\bvegetables?\b/i, 1], [/\bsuperfood\b/i, 2], [/\bmeal\w*/i, 1], [/\bdiet\b/i, 1], [/\bgrains?\b/i, 1], [/\bheart disease\b/i, 2], [/\banaemi\w*/i, 2], [/\banemi\w*/i, 2], [/\bnutritionist\b/i, 2]]
};

export function detectType(text, classifier = null) {
  let bestType = null;
  let bestScore = 0;
  for (const type of TYPE_ORDER) {
    let score = 0;
    for (const [re, w] of TYPE_RULES[type]) {
      const m = text.match(new RegExp(re.source, 'gi'));
      if (m) score += w * m.length;
    }
    if (score > bestScore) { bestScore = score; bestType = type; }
  }
  if (bestType && bestScore > 0) return bestType;
  if (classifier) {
    try {
      const p = classifier.predictType(text);
      if (p) return p.type;
    } catch (e) { /* ignore */ }
  }
  return 'nutrition';
}

const WEIGHTS = {
  miracle_cure: 2, replaces_medicine: 2, doctors_dont_want: 2, fear_urgency: 2,
  huge_dose_detox: 1, unproven_ingredient: 1, before_after: 1, numbers_no_study: 1,
  no_source: 0.5, personal_story: 0.5, false_authority: 0.5
};

export function flagScore(flags) {
  return flags.reduce((sum, f) => sum + (WEIGHTS[f.id] || 0.5), 0);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Combine red-flag rules and classifier probabilities into one verdict.
export function decideVerdict(text, flags, classifier = null) {
  const score = flagScore(flags);
  const model = classifier ? classifier.predict(text) : null;
  const pMis = model ? model.probs.misleading : 0;
  const pNeed = model ? model.probs.needs_evidence : 0;
  const pSup = model ? model.probs.supported : 0;

  let verdict;
  let reason;
  if (score >= 2.5) {
    verdict = 'misleading';
    reason = 'Strong red flags were found by the on-device rules.';
  } else if (score >= 1) {
    verdict = 'needs_evidence';
    reason = 'Some warning signs were found, but not enough for a "misleading" verdict.';
  } else if (score >= 0.5) {
    if (model && pMis >= 0.75) {
      verdict = 'misleading';
      reason = 'One warning sign was found and the text classifier also sees a misleading pattern.';
    } else {
      verdict = 'needs_evidence';
      reason = 'A small warning sign was found and no clear source was given.';
    }
  } else {
    // No rule matched. Let the classifier decide.
    if (model) {
      if (model.label === 'misleading' && pMis >= 0.6) {
        verdict = 'misleading';
        reason = 'No rule matched, but the text classifier sees a misleading pattern.';
      } else if (model.label === 'needs_evidence' && pNeed >= 0.65) {
        verdict = 'needs_evidence';
        reason = 'No rule matched, and the text classifier is unsure about the evidence.';
      } else {
        verdict = 'supported';
        reason = 'No red flags were found and the text classifier agrees this looks like standard health advice.';
      }
    } else {
      verdict = 'supported';
      reason = 'No red flags were found.';
    }
  }

  // Confidence: rules give a base, the classifier shifts it a little.
  let base;
  if (verdict === 'misleading') base = 0.7 + Math.min(0.2, score * 0.03);
  else if (verdict === 'needs_evidence') base = 0.6 + Math.min(0.15, score * 0.04);
  else base = 0.6;
  const pAgree = verdict === 'misleading' ? pMis : verdict === 'needs_evidence' ? pNeed : pSup;
  const confidence = model ? clamp(0.7 * base + 0.3 * (0.35 + 0.6 * pAgree), 0.35, 0.97) : clamp(base, 0.35, 0.95);

  return {
    verdict,
    verdictName: VERDICTS[verdict].name,
    confidence: Math.round(confidence * 100),
    score,
    reason,
    model: model ? { label: model.label, probs: model.probs } : null
  };
}

// ------------------------- truth notes -------------------------
// Plain-language "what is actually true" plus one safe next step. Never a dose, never "stop your medicine".

const GENERAL_DISCLAIMER = 'TruthDose is an educational tool, not medical advice. For your own health, talk to a qualified doctor.';

const TRUTH = {
  diabetes_cure: {
    misleading: {
      truth: 'No juice, powder, herb or home remedy has been shown to cure diabetes. Diabetes is managed with medicine, food and regular check-ups planned by a doctor.',
      nextStep: 'Do not stop or change your diabetes medicine. Talk to your doctor before you try any new remedy.'
    },
    needs_evidence: {
      truth: 'Some foods may affect blood sugar a little, but no home remedy has been shown to treat diabetes on its own. There is no good study behind this claim.',
      nextStep: 'Ask your doctor before you use this remedy. Keep taking your prescribed medicine.'
    },
    supported: {
      truth: 'This matches standard medical advice: diabetes is managed with prescribed medicine, healthy food and regular check-ups.',
      nextStep: 'For your own treatment plan, talk to your doctor or a diabetes clinic.'
    }
  },
  cancer_cure: {
    misleading: {
      truth: 'No food, juice, herb or supplement has been shown to cure cancer. Claims like this can delay real treatment and cause serious harm.',
      nextStep: 'Do not stop or delay chemotherapy, surgery, radiation or any treatment your cancer doctor advised. Talk to your cancer doctor first.'
    },
    needs_evidence: {
      truth: 'There is no good evidence that this product or remedy treats cancer. Cancer treatment depends on the type and stage of cancer.',
      nextStep: 'Talk to an oncologist before you use anything that claims to treat cancer.'
    },
    supported: {
      truth: 'This matches standard advice: cancer treatment is planned by an oncologist and depends on the type and stage of cancer.',
      nextStep: 'For screening or treatment questions, talk to a doctor or an oncologist.'
    }
  },
  immunity: {
    misleading: {
      truth: 'No single food, drink or supplement protects you from all viruses. Your immune system is supported by sleep, a balanced diet, vaccines and medical care.',
      nextStep: 'Do not rely on this product for protection. Follow your doctor\'s advice on vaccines and treatment.'
    },
    needs_evidence: {
      truth: 'There is no strong evidence that this gives extra protection from infection. A balanced diet, sleep and vaccines help the body fight infections.',
      nextStep: 'Treat this as an unproven tip, not a shield. Ask a doctor if you are at risk.'
    },
    supported: {
      truth: 'This matches general health advice: vaccines, sleep, exercise and a balanced diet help the body fight infections.',
      nextStep: 'Ask a doctor which vaccines and check-ups are right for you.'
    }
  },
  weight_loss: {
    misleading: {
      truth: 'Fast fixes, detox teas and "fat burner" products do not give safe or lasting weight loss. Big weight loss in a few days is mostly water, not fat.',
      nextStep: 'Do not use extreme diets or unapproved products. Talk to a doctor or dietitian about a safe plan for you.'
    },
    needs_evidence: {
      truth: 'Some tips may help a little, but there is no good evidence for fast weight loss from a single food or drink.',
      nextStep: 'Treat this as an unproven tip. Ask a doctor or dietitian for safe, steady advice.'
    },
    supported: {
      truth: 'This matches standard advice: slow, steady weight change with balanced meals and regular activity.',
      nextStep: 'For a plan that fits you, talk to a doctor or dietitian.'
    }
  },
  vaccine_myth: {
    misleading: {
      truth: 'Vaccines are tested for safety and effectiveness before approval. The claim that they cause the serious harm named here is not supported by good evidence.',
      nextStep: 'Do not skip or delay vaccines because of this message. Talk to a doctor or health centre about your questions.'
    },
    needs_evidence: {
      truth: 'A personal story or a social media post is not proof that a vaccine caused harm. Health workers record and study side effects.',
      nextStep: 'If someone had a reaction, tell a doctor. Do not stop vaccines based on this message.'
    },
    supported: {
      truth: 'This matches standard public health advice on vaccines.',
      nextStep: 'Ask a doctor or health centre which vaccines you or your family need.'
    }
  },
  supplement: {
    misleading: {
      truth: 'Supplements do not cure diseases, and they can be harmful or interact with medicines. "100% natural" does not mean safe or proven.',
      nextStep: 'Do not stop your medicine or replace it with a supplement. Ask your doctor before taking it.'
    },
    needs_evidence: {
      truth: 'This supplement claim has no good evidence behind it. A supplement that "supports" a health problem is not the same as treating it.',
      nextStep: 'Show this product to your doctor before you use it, especially if you take any medicine.'
    },
    supported: {
      truth: 'This matches standard advice: some supplements help specific people with a confirmed deficiency or need.',
      nextStep: 'Ask your doctor whether a supplement is right for you, and what amount is safe.'
    }
  },
  home_remedy: {
    misleading: {
      truth: 'This remedy is not proven, and some home remedies cause burns, infections or delay real treatment. Clean water and proper care are safer.',
      nextStep: 'Do not use this on a burn, wound or illness. For care, talk to a doctor or a health worker.'
    },
    needs_evidence: {
      truth: 'This is a traditional tip with no good evidence that it treats the problem. Some home remedies can irritate the skin or cause harm.',
      nextStep: 'Ask a doctor or health worker before you use it, especially on children.'
    },
    supported: {
      truth: 'This matches standard first-aid or medical advice.',
      nextStep: 'For a serious burn, wound or illness, go to a doctor or health centre.'
    }
  },
  mental_health: {
    misleading: {
      truth: 'Depression and anxiety are real health conditions. Herbs, detox products and quick fixes do not cure them, and stopping medicine suddenly can make you feel worse.',
      nextStep: 'Do not stop or change your medicine. Talk to your doctor, counsellor or a mental health professional.'
    },
    needs_evidence: {
      truth: 'This tip may help some people feel calmer, but there is no good evidence that it treats a mental health condition on its own.',
      nextStep: 'If you feel low, anxious or unsafe, talk to a trusted adult, counsellor or doctor. In an emergency, contact local emergency services.'
    },
    supported: {
      truth: 'This matches standard mental health advice: talking therapy and prescribed medicine can help, and care is planned with a professional.',
      nextStep: 'If you are struggling, talk to a trusted adult, counsellor or doctor.'
    }
  },
  nutrition: {
    misleading: {
      truth: 'No single food is a poison or a magic cure. A mix of foods, clean water and normal amounts of salt and sugar is what most people need.',
      nextStep: 'Do not cut out whole food groups or follow extreme diets. Ask a doctor or dietitian for advice that fits you.'
    },
    needs_evidence: {
      truth: 'This food claim has no good evidence behind it. Normal amounts of everyday foods are not dangerous for most people.',
      nextStep: 'Treat this as an unproven tip. Ask a doctor or dietitian if you have a health condition.'
    },
    supported: {
      truth: 'This matches standard nutrition advice: more fruit and vegetables, less sugar, salt and fried food.',
      nextStep: 'For diet advice that fits your health, talk to a doctor or dietitian.'
    }
  }
};

export function truthNote(type, verdict) {
  const byType = TRUTH[type] || TRUTH.nutrition;
  const entry = byType[verdict] || byType.needs_evidence;
  return { truth: entry.truth, nextStep: entry.nextStep, disclaimer: GENERAL_DISCLAIMER };
}

// Full check: used by the browser and by the evaluation script.
export function analyzeClaim(text, classifier = null) {
  return import('./redflags.js').then(({ detectRedFlags }) => {
    const flags = detectRedFlags(text);
    const type = detectType(text, classifier);
    const result = decideVerdict(text, flags, classifier);
    const note = truthNote(type, result.verdict);
    return { text, type, typeName: TYPE_NAMES[type], flags, ...result, ...note };
  });
}
