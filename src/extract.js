// Turns a spoken prescription into medicine schedules.
// "Paracetamol, one tablet after lunch and after dinner, 12 days"
//   -> [{ name: 'Paracetamol', dose: '1 tablet', times: ['13:30','20:30'], days: 12 }]
// With SARVAM_API_KEY: Sarvam's chat model understands Telugu, Hindi,
// English and mixed speech. Without a key: simple rules, which work for
// clear English sentences. Either way Mitra reads it back before saving.
const { parseTimes } = require('./times');

const CHAT_URL = 'https://api.sarvam.ai/v1/chat/completions';
const CHAT_MODEL = process.env.SARVAM_CHAT_MODEL || 'sarvam-105b';

const SYSTEM_PROMPT = [
  'You turn spoken medicine instructions into JSON. The speech may be Telugu, Hindi, English or mixed.',
  'Reply with JSON only, no other text, in this shape:',
  '{"medicines":[{"name":"","dose":"","when":"","days":0,"note":""}]}',
  '"name": the medicine name in English letters.',
  '"dose": e.g. "1 tablet", "500 mg", "2 spoons".',
  '"when": when to take it, in simple English words, e.g. "after breakfast, after dinner", "8 am, 8 pm", "every 8 hours", "2 times a day".',
  '"days": number of days, 0 if not said.',
  '"note": e.g. "after food", "before food", or "".',
  'Only include medicines that were actually said. Never invent a medicine, dose or time.',
  'If no medicine is mentioned, reply {"medicines":[]}.'
].join('\n');

// ---------- with Sarvam ----------

function firstJsonObject(text) {
  const clean = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(clean.slice(start, end + 1)); } catch (err) { return null; }
}

async function extractWithSarvam(text) {
  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: CHAT_MODEL,
      temperature: 0,
      max_tokens: 4000,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: text }]
    })
  });
  if (!res.ok) {
    console.error(`Sarvam chat failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
    return null;
  }
  const data = await res.json();
  const message = (data && data.choices && data.choices[0] && data.choices[0].message) || {};
  // The answer is normally in "content"; reasoning models may leave it in "reasoning_content".
  const parsed = firstJsonObject(message.content) || firstJsonObject(message.reasoning_content);
  if (!parsed || !Array.isArray(parsed.medicines)) {
    console.error(`Sarvam chat gave no medicine list. It replied: ${JSON.stringify(message).slice(0, 400)}`);
    return null;
  }
  console.log(`Sarvam understood: ${JSON.stringify(parsed.medicines)}`);
  return parsed.medicines;
}

// ---------- without a key: simple rules ----------

const FILLER = ['doctor', 'gave', 'given', 'prescribed', 'take', 'takes', 'taking', 'the', 'a', 'an', 'he', 'she',
  'i', 'me', 'her', 'him', 'said', 'to', 'tablet', 'tablets', 'medicine', 'one', 'two', 'and', 'for', 'of', 'please'];
const TIMING_START = /\b(\d+|once|twice|thrice|every|after|before|morning|afternoon|evening|night|lunch|dinner|breakfast|daily|at)\b/;

function guessName(sentence) {
  const head = sentence.toLowerCase().split(TIMING_START)[0] || '';
  const words = head.replace(/[^a-z\s-]/g, ' ').split(/\s+/).filter((w) => w && !FILLER.includes(w));
  const name = words.slice(0, 3).join(' ');
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : '';
}

function guessDose(sentence) {
  const m = sentence.match(/(\d+(?:\.\d+)?|one|two|half)\s*(tablets?|mg|ml|spoons?|capsules?|drops?)/i);
  return m ? `${m[1]} ${m[2]}`.toLowerCase() : '';
}

function guessDays(sentence) {
  const m = sentence.match(/(\d+)\s*(days?|రోజులు|రోజుల|दिन)/i);
  return m ? Number(m[1]) : 0;
}

function guessNote(sentence) {
  if (/before (food|eating|meals?)/i.test(sentence)) return 'before food';
  if (/after (food|eating|meals?)/i.test(sentence)) return 'after food';
  return '';
}

// One medicine per sentence (split on "." ";" or " then ").
function extractWithRules(text) {
  return String(text || '')
    .split(/[.;\n]|\bthen\b|\balso\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => ({ name: guessName(s), dose: guessDose(s), when: s, days: guessDays(s), note: guessNote(s) }))
    .filter((m) => m.name);
}

// ---------- shared ----------

function toSchedule(m) {
  return {
    name: String(m.name || '').trim(),
    dose: String(m.dose || '').trim(),
    times: parseTimes(m.when, m.note),
    days: parseInt(String(m.days || '0'), 10) || 0,
    note: String(m.note || '').trim()
  };
}

async function extractMedicines(text) {
  const useSarvam = Boolean(process.env.SARVAM_API_KEY);
  const fromAi = useSarvam ? await extractWithSarvam(text).catch(() => null) : null;
  const raw = fromAi || extractWithRules(text);
  const medicines = raw.map(toSchedule).filter((m) => m.name && m.times.length);
  return { medicines, source: fromAi ? 'sarvam' : 'rules' };
}

module.exports = { extractMedicines, extractWithRules, firstJsonObject };
