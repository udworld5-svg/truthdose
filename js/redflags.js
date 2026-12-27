// Red-flag rules for health claims. Pure functions, no DOM, safe in browser and Node.

export const RED_FLAG_ORDER = [
  'miracle_cure',
  'replaces_medicine',
  'doctors_dont_want',
  'fear_urgency',
  'personal_story',
  'false_authority',
  'numbers_no_study',
  'unproven_ingredient',
  'huge_dose_detox',
  'before_after',
  'no_source'
];

export const RED_FLAGS = {
  miracle_cure: {
    name: 'Miracle cure',
    explanation: 'It promises a quick, complete or magical cure. Real diseases rarely have one simple cure.',
    whatToDo: 'Be very careful. No single food, juice or herb cures cancer or diabetes.'
  },
  replaces_medicine: {
    name: 'Replaces prescribed medicine',
    explanation: 'It tells you to stop, skip or replace medicine or treatment. This can be very dangerous.',
    whatToDo: 'Never stop or change prescribed medicine on your own. Talk to your doctor first.'
  },
  doctors_dont_want: {
    name: '"Doctors do not want you to know"',
    explanation: 'It says doctors, hospitals or companies hide the truth. Real health advice does not need a secret.',
    whatToDo: 'Ask why a claim needs a secret to be true. Check it with a doctor or a trusted health site.'
  },
  fear_urgency: {
    name: 'Fear and urgency',
    explanation: 'It scares you and pushes you to act or share fast, before you can think or check.',
    whatToDo: 'Slow down. Do not share a message just because it says "urgent" or "share now".'
  },
  personal_story: {
    name: 'One personal story as proof',
    explanation: 'One person\'s story is not proof. People can get better for other reasons.',
    whatToDo: 'Ask for a study or a doctor\'s explanation, not just one story.'
  },
  false_authority: {
    name: 'False or vague authority',
    explanation: 'It names a vague "doctor", "scientist" or social media post instead of a real, checkable source.',
    whatToDo: 'Look for the person\'s name, hospital or a published study.'
  },
  numbers_no_study: {
    name: 'Numbers with no study',
    explanation: 'It uses big numbers, percentages or "100% natural" but shows no study or source.',
    whatToDo: 'Treat numbers without a study as advertising, not evidence.'
  },
  unproven_ingredient: {
    name: 'Unproven ingredient or remedy',
    explanation: 'It claims a home ingredient or supplement treats a serious disease without good evidence.',
    whatToDo: 'Check with a doctor before using it as a treatment.'
  },
  huge_dose_detox: {
    name: 'Huge dose or "detox"',
    explanation: 'It talks about detox, flushing toxins or very large amounts of food or water. The body already cleans itself.',
    whatToDo: 'Do not follow extreme diets or huge doses. Ask a doctor what is safe for you.'
  },
  before_after: {
    name: 'Before and after photos',
    explanation: 'Photos can be edited, staged or caused by other changes. They are not proof.',
    whatToDo: 'Do not trust a product because of photos alone.'
  },
  no_source: {
    name: 'No source',
    explanation: 'It makes a health claim but does not say who proved it. There is no study, doctor group or health body named.',
    whatToDo: 'Ask: who says this? If there is no answer, do not share it.'
  }
};

// ------------------------- helpers -------------------------

const NEGATION = /\b(no|not|never|doesn'?t|does not|don'?t|do not|cannot|can'?t|isn'?t|is not|aren'?t|are not|without|myth|fake|false|wrong)\b/i;

const DEBUNK = /\b((is|are) (a |an )?(myth|hoax|fake|false)|myth|no evidence|not proven|no cure|warns? against|does not (help|work|cure|prevent)|do not (help|work|cure|prevent)|isn'?t (a )?cure|is not (a )?cure|false claim|debunk)\b/i;

const SOURCE = /\b(who|icmr|cdc|nhs|nih|fssai|unicef|mohfw|aiims|study|studies|research|researchers|clinical trials?|journal|journals|published|review|survey|guidelines|doctors (say|recommend|advise)|health workers recommend|health experts at|approved)\b/i;

const CLAIM_CUE = /\b(cure|cures|cured|treat|treats|prevent|prevents|boost|boosts|detox|remedy|kills|weight|kg|fat|lose|melts|burns|protects|removes|reverses|controls|lower|lowers|reduce|reduces|immune|immunity|therapy|supplement|capsule|capsules|tea|juice|drink|eat|eating|apply|rub|vaccine|vaccines|medicine|medicines|tablets|insulin|chemo|health|disease|diseases|cancer|diabetes|virus|viruses|flu|cold|colds|pain|stress|depression|anxiety|fever|cough|burn|wound|sugar|heart|skin|sleep|mood|thyroid|infection|arthritis|asthma|pneumonia|dengue|worms|anaemia|insomnia|allergies|autism|infertility|blood|pressure)\b/i;

function negatedBefore(text, index, window = 32) {
  const before = text.slice(Math.max(0, index - window), index);
  return NEGATION.test(before);
}

function anyMatch(regexes, text, useNegation) {
  for (const re of regexes) {
    const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = rx.exec(text)) !== null) {
      if (!useNegation || !negatedBefore(text, m.index)) return m[0];
      if (m.index === rx.lastIndex) rx.lastIndex++;
    }
  }
  return null;
}

// ------------------------- rule patterns -------------------------

const MIRACLE = [
  /\b(miracle|magical|wonder (cure|drug|remedy|treatment)|secret cure|instant cure|permanent cure)\b/i,
  /\bcures? (all|any|every|both) (diseases?|illness|illnesses|problems?|viruses|virus)\b/i,
  /\bcures? (diabetes|cancer|thyroid|asthma|arthritis|covid|corona|depression|anxiety|stress|insomnia|obesity|anaemia|anemia|bp|blood pressure)\b/i,
  /\bcure[sd]? [a-z]+ permanently\b/i,
  /\bcured? (my |her |his |their |the )?(breast |lung |blood |colon |skin |mouth )?cancer\b/i,
  /\b(diabetes|cancer|disease|diseases|thyroid|asthma|arthritis|depression|anxiety|obesity) (can|could|will|would) be (cured|reversed)\b/i,
  /\breverses? (my |his |her |their |the )?(diabetes|cancer|disease|thyroid|obesity)\b/i,
  /\breversed (my |his |her |their |the )?(diabetes|cancer|disease|thyroid|obesity)\b/i,
  /\bkills? (cancer|cancer cells|tumou?rs?|viruses|virus|germs|covid)\b/i,
  /\bremoves? (cancer|cancer cells|tumou?rs?|diseases?)\b/i,
  /\bcompletely cured\b/i
];

const REPLACES = [
  /\bstopp?(ed|ing|s)? (taking )?(my |your |his |her |their |all |the )?((mental health|diabetes|cancer|blood pressure|sleeping|anxiety|heart) )?(medicine|medicines|tablets|pills|insulin|medication|medications|treatment|chemo|chemotherapy|antidepressants|vaccines?)\b/i,
  /\bthrow away (your |all |the )?(medicine|medicines|tablets|pills|insulin)\b/i,
  /\bno need (for|of) (any )?(medicine|medicines|tablets|pills|insulin|chemo|chemotherapy|dialysis|surgery|hospital|doctor)\b/i,
  /\bno (medicine|medicines|tablets|insulin|chemo|chemotherapy|dialysis|surgery|hospital|doctor|treatment) (is |are )?(needed|required|necessary)\b/i,
  /\b(instead of|rather than) (any )?(medicine|medicines|tablets|insulin|chemo|chemotherapy|vaccines?|surgery|therapy)\b/i,
  /\breplaces? (your |all |the )?(medicine|medicines|tablets|pills|insulin|chemo|antidepressants|psychiatric pills|psychiatric medicines|psychiatric medication|therapy|exercise)\b/i,
  /\byou (do not|don'?t) need (them|it|medicine|medicines|tablets|insulin|chemo|therapy|the doctor)\b/i,
  /\bskip (the |your |all )?(vaccine|vaccines|vaccination|medicine|medicines|tablets|treatment)\b/i,
  /\bstopp?(ed|ing)? (going to )?(his|her|my|the) (counsellor|counselor|therapist|therapy|doctor|treatment)\b/i
];

const DOCTORS_HIDE = [
  /\b(doctors?|hospitals?|pharma|pharmaceutical|drug companies|big pharma|companies|government|psychiatrists|psychologists|therapists)\b[^.!?]{0,45}\b(don'?t want|do not want|does not want|doesn'?t want|hate|hide|hides|hiding|will not tell|won'?t tell|never tell|are afraid|kept secret|secret|suppress(ed)?|banned)\b/i,
  /\bdoctors? (hate|are hiding)\b/i,
  /\b(doctors?|psychiatrists|psychologists|therapists) (are|is) (a )?(scam|fraud|useless|fake|waste)\b/i
];

const FEAR = [
  /\b(act now|hurry|urgent(ly)?|limited time|limited stock|order now|only today|last chance|only \d+ (days?|hours?) left|only \d+ (packs?|bottles?|pieces?|seats?|kits?) left)\b/i,
  /\bbefore (it(?:'s| is) (too late|deleted|banned|removed|gone)|it gets (deleted|banned|removed)|(they|the government) (ban|delete|remove)s?)\b/i,
  /\bshare (this|it)?\b[^.!?]{0,25}\b(immediately|now|before|with everyone|with all|to all|to every)\b/i,
  /\bshare with everyone\b/i,
  /\bforward (this|it)?\b[^.!?]{0,25}\b(to all|to every|now|immediately)\b/i,
  /\b(do this (today|now|immediately)|don'?t ignore|wake up|deadly|killing|kills you|you will (die|get cancer)|dying|silent killer)\b/i,
  /\b(is|are) (a |pure )?(slow |silent )?poison\b/i,
  /\bturns? into (a )?poison\b/i
];

const STORY = [
  /\bmy (mother|father|mom|dad|mummy|papa|aunt|uncle|grandmother|grandfather|grandma|grandpa|dadi|nani|friend|cousin|neighbour|neighbor|colleague|classmate|roommate|brother|sister|husband|wife|son|daughter|child|baby|kid|father-in-law|mother-in-law)\b/i
];

const AUTHORITY = [
  /\b(scientists|experts|researchers|nutritionists|dietitians|dieticians|youtubers?|influencers?|babas?|godmen|godman|astrologers?)\b[^.!?]{0,40}\b(says?|said|claims?|claimed|confirms?|confirmed|reveals?|revealed|proved|proves|discovered|found|shows?|showed)\b/i,
  /\ba (famous |well-known |top |renowned )?(doctor|specialist|scientist|expert|nutritionist|dietician|baba|godman|ayurvedic doctor|surgeon|cardiologist)\b[^.!?]{0,35}\b(says?|said|claims?|claimed|confirms?|reveals?|proved|proves|discovered|recommends?|advises?|agrees?)\b/i,
  /\b(viral|forwarded) (message|video|post|audio|forward|whatsapp)\b/i,
  /\b(whatsapp|facebook|instagram|youtube|tiktok|telegram)\b[^.!?]{0,25}\b(forward|message|video|post|reel|story|group|says?|claims?|shows?)\b/i
];

const NUMBERS = [
  /\bkills? \d{1,3}\s?%|\b\d{1,3}\s?% (of )?(cancer cells|viruses|germs|bacteria|people|patients|users|cases|children|adults|women|men|cells)\b/i,
  /\b(reduces?|lowers?|cuts?|reverses?) (it|the risk|risk|tumou?r|tumor|sugar|cancer|weight|hba1c|cholesterol) by \d{1,3}\s?%/i,
  /\b(lose|lost|melts?|burn(s|ed)?) \d{1,3}\s?kg\b/i,
  /\b(lose|lost) \d{1,3}\s?kg in \d+\b/i,
  /\b(burn(s|ed)?|melts?) \d{1,3}[ -]?(calories|calorie)\b/i,
  /\b[6-9] out of (10|ten)\b/i,
  /\b100\s?% (natural|safe|pure|herbal|organic|effective|healing|proof|cure)\b/i,
  /\b\d[\d,]* times (stronger|more effective|better|faster)\b/i
];

const DETOX = [
  /\b(detox|detoxify|detoxifies|detoxing|detoxic|detoxification|body cleanse|colon cleanse|parasite cleanse|master cleanse|heavy metal detox)\b/i,
  /\b(flush(es|ed|ing)?|removes?|removal of|wash(es|ed|ing)? away|cleans(e|es|ing)?|clean out)\b[^.!?]{0,25}\b(toxins?|heavy metals?|negative energy|impurities)\b/i,
  /\bdrink (at least )?([3-9]|1[0-9]|three|four|five|ten|twelve) (litres?|liters?|glasses) of (water|juice|ginger)\b/i,
  /\bdrink (a glass of )?(your own |own )?urine\b/i,
  /\b(urine therapy|alkaline water|alkaline diet)\b/i,
  /\b(huge dose|mega ?dose|double (your|the) dose|overdose)\b/i
];

const BEFORE_AFTER = [
  /\bbefore (and|&|-) ?after\b/i,
  /\b(before|after) (photos?|pics?|pictures?|images?)\b/i,
  /\b(see|look at) (my|these|his|her|the) (photos?|pics?|pictures?|results?)\b/i,
  /\b(before-after)\b/i
];

const INGREDIENTS = /\b(cow urine|gaumutra|gomutra|cow dung|your own urine|urine|papaya (leaf|seeds?)|giloy|colloidal silver|miracle mineral solution|chlorine dioxide|hydrogen peroxide|apricot seeds?|vitamin b17|laetrile|sea moss|soursop|graviola|baking soda|turmeric|haldi|neem|garlic|onion|bitter gourd|karela|jamun|lime water|nimbu|lemon water|lemon|honey|cinnamon|methi|fenugreek|aloe vera|wheatgrass|magnet(ic)? water|toothpaste|homeopathy|raw milk|goat milk|black seed|kalonji|ajwa|tulsi|jeera|cumin water|okra|lady finger|ashwagandha|jaggery|kadha|kada|apple cider vinegar|carrot juice|detox (water|tea|drink|juice)|slimming tea|fat burner|detox powder|miracle herb|holy ash|vibhuti|weed|cannabis|bhanga|ash from)\b/i;

const CLAIM_VERB = /\b(cure[sd]?|cured|kills?|treats?|treated|prevents?|prevented|heals?|healed|reverses?|reversed|controls?|reduces?|reduced|lowers?|lowered|boosts?|boosted|improves?|melts?|melted|burns?|burned|lose|loses|lost|flushes?|removes?|removed|protects?|protected|stops?|stopped|keeps? [a-z ]{0,12}away|supports? (blood )?sugar|supports? thyroid|is a (cure|remedy)|remedy for|cures? (diabetes|cancer|thyroid|asthma|arthritis|depression|anxiety|stress|insomnia|anaemia|anemia)|for (cancer|diabetes|dengue|covid|joint pain|skin)|made (her|him|his|my) (lose|cured)|vanished|disappeared|stronger than (chemo|chemotherapy|medicine|tablets)|stopp?(ed|ing)? (his|her|my|their) (mental health )?(medicine|medicines|tablets|pills)|replaces?|removes? (warts?|pimples?))\b/i;

// ------------------------- detector -------------------------

function hasIngredientClaim(text) {
  const rx = new RegExp(INGREDIENTS.source, 'gi');
  let m;
  while ((m = rx.exec(text)) !== null) {
    const start = Math.max(0, m.index - 70);
    const end = Math.min(text.length, m.index + m[0].length + 70);
    const window = text.slice(start, end);
    // Split the window at strong sentence breaks so we do not join unrelated sentences.
    const parts = window.split(/[.!?]/);
    const local = parts.find((p) => p.toLowerCase().includes(m[0].toLowerCase())) || window;
    if (CLAIM_VERB.test(local)) return m[0];
  }
  return null;
}

export function detectRedFlags(text) {
  const t = String(text || '').trim();
  const found = [];
  if (!t) return found;
  const debunk = DEBUNK.test(t);
  const hasSource = SOURCE.test(t);

  const add = (id, evidence) => {
    if (evidence && !found.some((f) => f.id === id)) found.push({ id, evidence: String(evidence).trim() });
  };

  add('miracle_cure', debunk ? null : anyMatch(MIRACLE, t, true));
  add('replaces_medicine', debunk ? null : anyMatch(REPLACES, t, true));
  add('doctors_dont_want', anyMatch(DOCTORS_HIDE, t, false));
  add('fear_urgency', anyMatch(FEAR, t, false));
  add('personal_story', anyMatch(STORY, t, false));
  if (!hasSource) add('false_authority', anyMatch(AUTHORITY, t, false));
  if (!hasSource && !debunk) add('numbers_no_study', anyMatch(NUMBERS, t, false));
  if (!debunk) add('unproven_ingredient', hasIngredientClaim(t));
  if (!debunk) add('huge_dose_detox', anyMatch(DETOX, t, false));
  add('before_after', anyMatch(BEFORE_AFTER, t, false));
  if (!hasSource && !debunk && CLAIM_CUE.test(t)) add('no_source', 'no named source');

  found.sort((a, b) => RED_FLAG_ORDER.indexOf(a.id) - RED_FLAG_ORDER.indexOf(b.id));
  return found.map((f) => ({ ...f, ...RED_FLAGS[f.id] }));
}

export const RULES_META = { SOURCE, DEBUNK };
