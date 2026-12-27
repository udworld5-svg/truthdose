// Learn mode content: 11 red-flag lessons, 3 examples each. The quiz is built from these examples.

export const LESSONS = [
  {
    id: 'miracle_cure',
    name: 'Miracle cure',
    tagline: 'If it sounds too good to be true, it usually is.',
    explanation: 'A miracle cure promises to fix a serious disease fast, with one food, juice, herb or product. Real diseases like diabetes and cancer do not have a single magic cure.',
    howToSpot: ['Words like "miracle", "instant cure", "permanent cure"', 'It says it cures cancer, diabetes or "all diseases"', 'It says it works in a few days or weeks'],
    whatToDo: 'Be very careful. No single food or herb cures cancer or diabetes. Ask a doctor.',
    examples: [
      { text: 'MIRACLE CURE! Bitter gourd juice cures diabetes in 7 days.', why: 'It promises a fast cure for a long-term disease.' },
      { text: 'Turmeric removes cancer from the body in 3 weeks.', why: 'No food removes cancer. This is a miracle claim.' },
      { text: 'Drink this juice and your thyroid will be cured forever!', why: 'Words like "cured forever" are a big warning sign.' }
    ]
  },
  {
    id: 'replaces_medicine',
    name: 'Replaces prescribed medicine',
    tagline: 'The most dangerous red flag of all.',
    explanation: 'Some messages tell you to stop, skip or replace your medicine, surgery or vaccines. This can make you very sick. Only your doctor can change your treatment.',
    howToSpot: ['"Stop your tablets", "throw away your medicine"', '"No need for insulin or chemo"', '"This tea replaces exercise or medicine"'],
    whatToDo: 'Never stop or change prescribed medicine on your own. Talk to your doctor.',
    examples: [
      { text: 'Stop your insulin tablets now, this juice will cure you.', why: 'It tells you to stop a prescribed medicine.' },
      { text: 'No need for chemo. This tea kills cancer cells.', why: 'It tells you to skip cancer treatment.' },
      { text: 'You do not need antidepressants, just drink this herbal mix.', why: 'It says you can replace prescribed medicine.' }
    ]
  },
  {
    id: 'doctors_dont_want',
    name: '"Doctors do not want you to know"',
    tagline: 'Real health advice does not need a secret.',
    explanation: 'This trick says doctors, hospitals or companies are hiding a cure from you. Real science shares its results openly, so a claim that needs a secret is a warning sign.',
    howToSpot: ['"Doctors don\'t want you to know this"', '"Big pharma is hiding this cure"', '"The government banned this remedy"'],
    whatToDo: 'Ask why a true remedy would need a secret. Check it with a doctor or a trusted health site.',
    examples: [
      { text: 'Doctors don\'t want you to know this simple remedy.', why: 'It claims doctors are hiding the truth.' },
      { text: 'Big pharma is hiding this cure because it costs pennies.', why: 'It blames companies for hiding a cure.' },
      { text: 'Doctors will not tell you this, but lemon water cures asthma.', why: 'It says doctors hide a cure. Real advice is shared openly.' }
    ]
  },
  {
    id: 'fear_urgency',
    name: 'Fear and urgency',
    tagline: 'When a message makes you panic, slow down.',
    explanation: 'These messages scare you and push you to act or share fast. Panic stops you from checking the facts.',
    howToSpot: ['"URGENT", "Act now", "Only today"', '"Share this with everyone before it is deleted"', '"This food is a poison and kills you"'],
    whatToDo: 'Slow down. Do not share a message just because it says "urgent" or "share now".',
    examples: [
      { text: 'URGENT! Share this with everyone before it is deleted!', why: 'It pushes you to share fast because of fear.' },
      { text: 'Only 3 days left! Order this miracle tea now.', why: 'It uses urgency to make you buy fast.' },
      { text: 'Cow milk is a poison for adults! Switch now or you will get cancer!', why: 'It scares you with a false danger and pushes fast action.' }
    ]
  },
  {
    id: 'personal_story',
    name: 'One personal story as proof',
    tagline: 'One story is not a study.',
    explanation: 'A message may say "my uncle tried it and he is cured". One person can get better for many other reasons. A story is not proof that a treatment works.',
    howToSpot: ['"My uncle", "my friend", "my neighbour"', '"It worked for me, trust me"', '"He is completely fine now"'],
    whatToDo: 'Ask for a study or a doctor\'s explanation, not just one story.',
    examples: [
      { text: 'My uncle stopped his tablets and is completely cured now.', why: 'One person\'s story is used as proof.' },
      { text: 'My neighbour says tulsi leaves control his blood sugar.', why: 'This is one person\'s story with no proof.' },
      { text: 'My friend swears this powder cured her thyroid in a week.', why: 'A friend\'s story is not evidence.' }
    ]
  },
  {
    id: 'false_authority',
    name: 'False or vague authority',
    tagline: 'Who says so? Ask for a name and a source.',
    explanation: 'A message may say "a doctor on YouTube says" or "scientists have found". A vague or unknown person is not a real authority. Real experts have names, hospitals and published work.',
    howToSpot: ['"A doctor on YouTube says"', '"A viral video says", "WhatsApp forward says"', '"A famous doctor" with no name or place'],
    whatToDo: 'Look for the person\'s real name, hospital or a published study.',
    examples: [
      { text: 'A doctor on YouTube proved that vaccines cause autism.', why: 'An unnamed doctor on social media is not proof.' },
      { text: 'A viral message says this oil stops flu viruses.', why: 'A viral message is not an authority.' },
      { text: 'A famous nutritionist says this water burns belly fat.', why: 'A vague "famous" person is not a checkable source.' }
    ]
  },
  {
    id: 'numbers_no_study',
    name: 'Numbers with no study',
    tagline: 'Big numbers are not big proof.',
    explanation: 'Messages use percentages, "9 out of 10 people", "kills 99%" or "100% natural" to look scientific. Without a study or a source, numbers are just advertising.',
    howToSpot: ['"Works for 95% of people"', '"Lose 10 kg in 7 days"', '"100% natural", "100% safe"'],
    whatToDo: 'Treat numbers without a study as advertising, not evidence.',
    examples: [
      { text: 'This powder reduces blood sugar by 95% in 10 days.', why: 'A big number is used but no study is given.' },
      { text: 'Burns 500 calories a day, 9 out of 10 users lost weight!', why: 'Made-up numbers with no study.' },
      { text: 'This tea kills 99% of cancer cells in 3 days.', why: 'A lab dish is not a person. This number has no study behind it.' }
    ]
  },
  {
    id: 'unproven_ingredient',
    name: 'Unproven ingredient or remedy',
    tagline: 'Traditional does not always mean proven.',
    explanation: 'Some ingredients like cow urine, garlic, lemon, turmeric or herbal powders are claimed to treat serious diseases. They may be safe in food, but there is no good evidence they treat diseases.',
    howToSpot: ['A common kitchen item claimed to cure a big disease', '"Apply this on a burn or wound"', '"This herb cures cancer or dengue"'],
    whatToDo: 'Check with a doctor before using any ingredient as a treatment.',
    examples: [
      { text: 'Apply cow dung paste on a burn to cure it in one day.', why: 'An unproven remedy that can cause infection.' },
      { text: 'Eat raw garlic on an empty stomach to cure cancer.', why: 'A kitchen ingredient claimed to cure cancer.' },
      { text: 'Rub garlic on a wart and it will vanish in 3 days.', why: 'An unproven home remedy.' }
    ]
  },
  {
    id: 'huge_dose_detox',
    name: 'Huge dose or "detox"',
    tagline: 'Your body already cleans itself.',
    explanation: 'Messages talk about detox, flushing toxins, or drinking a huge amount of water or juice. Your liver and kidneys already clean your blood. Extreme doses can be harmful.',
    howToSpot: ['"Detox", "flush out toxins", "cleanse"', '"Drink 5 litres of water a day"', '"Take this on an empty stomach every morning" with big amounts'],
    whatToDo: 'Do not follow extreme diets or huge doses. Ask a doctor what is safe for you.',
    examples: [
      { text: 'Drink 5 litres of water daily to flush out toxins.', why: 'A huge dose and a "detox" claim.' },
      { text: 'This detox tea flushes fat and toxins from your body.', why: '"Detox" is not a real medical treatment.' },
      { text: 'Drink a glass of your own urine every morning to detox.', why: 'A dangerous "detox" claim.' }
    ]
  },
  {
    id: 'before_after',
    name: 'Before and after photos',
    tagline: 'Photos can trick your eyes.',
    explanation: 'Photos can be edited, taken in different light, or the change can come from something else. A photo is not scientific proof that a product works.',
    howToSpot: ['"See my before and after photos"', '"Look at these results!"', 'Photos with no dates and no medical reports'],
    whatToDo: 'Do not trust a product because of photos alone.',
    examples: [
      { text: 'See my before and after photos, I lost 15 kg in 20 days!', why: 'Photos are used as proof for a fast weight loss claim.' },
      { text: 'Before and after pictures of my skin after this detox!', why: 'Photos do not prove a product works.' },
      { text: 'Look at his before and after photos, the herbs are magic!', why: 'Photos can be edited or caused by other changes.' }
    ]
  },
  {
    id: 'no_source',
    name: 'No source',
    tagline: 'Ask: who says this?',
    explanation: 'A health claim should say where it comes from, like a study, a hospital or a health body such as the WHO or ICMR. If there is no source at all, you cannot check it.',
    howToSpot: ['No study, hospital or health body is named', '"They say", "people are saying"', 'A forward with no name and no date'],
    whatToDo: 'Ask: who says this? If there is no answer, do not share it.',
    examples: [
      { text: 'A blog says karela juice cures diabetes.', why: 'A blog is not named as a real source.' },
      { text: 'Everyone is saying this herb cures thyroid problems.', why: '"Everyone" is not a source.' },
      { text: 'This oil cures knee pain, many people know it.', why: 'No study, doctor or health body is named.' }
    ]
  }
];

export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
