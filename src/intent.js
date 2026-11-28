// Works out what the user wants from what they said.
// Rule based on purpose: it runs with no API key, in Telugu, Hindi,
// English and the mixed speech people actually use ("doctor tho matladu").
// Each rule is a flat list of keywords; the first rule that matches wins.

const RULES = [
  {
    intent: 'EMERGENCY',
    words: ['emergency', 'help me', 'ambulance', 'bachao', 'బచావ్', 'కాపాడండి', 'సహాయం', 'ఎమర్జెన్సీ',
      'मदद', 'बचाओ', 'एम्बुलेंस']
  },
  {
    intent: 'UNDO',
    words: ['delete that', 'remove that', 'that is wrong', "that's wrong", 'అది తప్పు', 'అది తీసేయ్', 'అది తీసేయి',
      'తీసేయ్', 'తీసేయండి', 'అది కాదు', 'हटा दो', 'मिटा दो', 'वो गलत है', 'गलत है']
  },
  {
    intent: 'DOCTOR_MODE',
    words: ['talk to the doctor', 'talk to doctor', 'tell the doctor', 'doctor tho', 'doctor ki cheppu',
      'డాక్టర్ తో', 'డాక్టర్‌తో', 'డాక్టర్ గారికి', 'doctor se baat', 'डॉक्टर से बात', 'डॉक्टर को बताओ',
      'doctor ko batao']
  },
  {
    intent: 'SHOW_PRESCRIPTION',
    words: ['prescription', 'medical shop', 'pharmacy', 'chit', 'చీటీ', 'ప్రిస్క్రిప్షన్', 'మందుల షాప్',
      'మెడికల్ షాప్', 'पर्चा', 'पर्ची', 'दवा की दुकान', 'मेडिकल']
  },
  {
    intent: 'LIST_MEDICINES',
    words: ['what did the doctor say', 'my medicines', 'which tablet', 'which medicine', 'what medicine',
      'when should i take', 'when to take', 'ఎప్పుడు వేసుకోవాలి', 'ఎప్పుడు వేసుకోవాల', 'कब लेनी', 'कब लेना',
      'మందులు ఏంటి', 'ఏ మాత్ర', 'ఏ మందు', 'డాక్టర్ ఏం చెప్పారు', 'कौन सी दवा', 'मेरी दवाइयाँ',
      'डॉक्टर ने क्या कहा']
  },
  {
    intent: 'GREETING',
    words: [],
    exact: true
  },
  {
    intent: 'DONE',
    words: ['done', 'taken', 'i took', 'took it', 'అయ్యింది', 'వేసుకున్నా', 'వేసుకున్నాను', 'తీసుకున్నా',
      'हो गया', 'ले ली', 'खा ली', 'ले लिया']
  }
];

const GREETING_WORDS = ['hello', 'hi', 'hey', 'namaste', 'namaskaram', 'mitra', 'mithra', 'హలో', 'హాయ్', 'నమస్కారం',
  'నమస్తే', 'మిత్ర', 'మిత్రా', 'ఎలా', 'ఉన్నావ్', 'ఉన్నావు', 'नमस्ते', 'हेलो', 'मित्र', 'कैसे', 'हो', 'how', 'are', 'you'];

const YES_WORDS = ['yes', 'yeah', 'ok', 'okay', 'correct', 'right', 'haan', 'ha', 'avunu',
  'అవును', 'సరే', 'ఔను', 'హా', 'हाँ', 'हां', 'जी', 'ठीक'];
const NO_WORDS = ['no', 'wrong', 'not', 'kaadu', 'nahi', 'కాదు', 'వద్దు', 'తప్పు', 'नहीं', 'गलत'];

function normalise(text) {
  return String(text || '').toLowerCase().replace(/[.,!?।]/g, ' ').replace(/\s+/g, ' ').trim();
}

function containsAny(text, words) {
  return words.some((w) => text.includes(w.toLowerCase()));
}

// Whole-word check for short words like "ha" or "no", so "ha" does not match "happy".
function hasWord(text, words) {
  const parts = text.split(' ');
  return words.some((w) => parts.includes(w.toLowerCase()));
}

// A medicine instruction needs both a medicine word and a timing word,
// e.g. "Paracetamol, one tablet after lunch and dinner for 5 days".
const MEDICINE_WORDS = ['tablet', 'tablets', 'capsule', 'syrup', 'mg', 'medicine', 'injection', 'drops',
  'మాత్ర', 'మాత్రలు', 'టాబ్లెట్', 'మందు', 'మందులు', 'सिरप', 'गोली', 'गोलियाँ', 'दवा', 'दवाई', 'टैबलेट'];
const TIMING_WORDS = ['morning', 'afternoon', 'evening', 'night', 'breakfast', 'lunch', 'dinner', 'times a day',
  'every', 'twice', 'once', 'thrice', 'hours', 'days', ' am', ' pm',
  'ఉదయం', 'మధ్యాహ్నం', 'సాయంత్రం', 'రాత్రి', 'రోజులు', 'సార్లు', 'सुबह', 'दोपहर', 'शाम', 'रात', 'दिन', 'बार'];

function looksLikeMedicine(t) {
  return containsAny(t, MEDICINE_WORDS) && containsAny(` ${t}`, TIMING_WORDS);
}

// Greetings and bare yes/no are not health notes ("హలో మిత్ర", "అవును").
function isSmallTalk(t) {
  const words = t.split(' ').filter(Boolean);
  if (words.length <= 2 && (hasWord(t, YES_WORDS) || hasWord(t, NO_WORDS))) return true;
  return words.every((w) => GREETING_WORDS.includes(w));
}

function detectIntent(text) {
  const t = normalise(text);
  if (!t) return { intent: 'EMPTY', text: '' };
  if (isSmallTalk(t)) return { intent: 'GREETING', text: t };
  const rule = RULES.find((r) => r.words.length && containsAny(t, r.words));
  if (rule) return { intent: rule.intent, text: t };
  if (looksLikeMedicine(t)) return { intent: 'MEDICINE', text: String(text).trim() };
  return { intent: 'NOTE', text: String(text).trim() };
}

// Ways people say yes / no that are safe to match inside longer words
// ("అవునండి", "సరేనండి", "రాసి పెట్టు", "हाँ जी", "लिख लो").
const YES_STEMS = ['అవున', 'సరే', 'ఓకే', 'రాసి పెట్టు', 'రాసిపెట్టు', 'రాయి', 'రాసుకో', 'సేవ్', 'నోట్ చేయ', 'పెట్టండి',
  'हाँ', 'हां', 'ठीक', 'सही', 'लिख लो', 'लिख लीजिए', 'सेव', 'save it', 'note it', 'write it', 'yes please'];
const NO_STEMS = ['కాదు', 'వద్దు', 'తప్పు', 'అక్కర్లేదు', 'నహీ', 'नहीं', 'नही', 'मत', 'गलत', "don't", 'do not'];

// Answer to "Is that right?". Returns 'yes', 'no' or 'unclear'.
function detectYesNo(text) {
  const t = normalise(text);
  if (!t) return 'unclear';
  if (hasWord(t, NO_WORDS) || containsAny(t, NO_STEMS)) return 'no';
  if (hasWord(t, YES_WORDS) || containsAny(t, YES_STEMS)) return 'yes';
  return 'unclear';
}

module.exports = { detectIntent, detectYesNo, normalise, isSmallTalk };
