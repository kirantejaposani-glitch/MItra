// Natural conversation: she says anything, Sarvam's model answers like a caring
// companion, in her language, using her own record. Mitra speaks the answer.
// Safety: Mitra never diagnoses or gives medical advice, and nothing goes into
// her health record until she says "yes".
const { sarvamChat, stripThinking, lastJsonObject } = require('./chat');
const { recentSymptoms } = require('./summary');
const { speakTime } = require('../public/speaktime');

const TALK_MODEL = process.env.SARVAM_TALK_MODEL || 'sarvam-105b';

const LANGUAGE_NAMES = { 'te-IN': 'Telugu', 'hi-IN': 'Hindi', 'en-IN': 'simple English' };

function systemPrompt(db, now) {
  const p = db.patient;
  const lang = LANGUAGE_NAMES[p.language] || 'Telugu';
  return [
    `You are Mitra, a warm, patient voice companion for ${p.name || 'Amma'}${p.age ? `, age ${p.age}` : ''}.`,
    `She may not read or write and may forget things. Always reply in ${lang}, the way a caring grandchild talks: short, gentle, 1 to 3 sentences, easy words.`,
    `Your reply will be spoken aloud, so: no lists, no emojis, no markdown, no digits.`,
    `Say times exactly as given in "when" below (for example "${speakTime('18:00', p.language)}"). Never mix English words into ${lang} sentences unless it is a medicine name.`,
    'You help her remember her health, her medicines and her day. Use only the facts below about her; never invent medicines, times or events.',
    'Never diagnose, never suggest a new medicine or dose, never tell her to stop a medicine. For health worries, gently say you will tell the doctor and her family.',
    'Answer only what she just said or asked, in at most 2 short sentences. Do not list all her medicines unless she asks about them.',
    'If she mentions a NEW symptom or something to remember (pain, how she feels, what the doctor said, money lent, a date), put it in "note" in her own words; it is saved automatically.',
    'Then in your reply say kindly that you have noted it and will tell the doctor at her next visit. Do NOT ask whether to save it.',
    'Do not bring up things she told you before unless she asks. If she repeats something already in "What she told you recently", leave "note" empty.',
    'If she sounds in danger (fell, chest pain, cannot breathe, bleeding), set action to "emergency".',
    '',
    'Reply ONLY with JSON in this shape:',
    '{"reply":"what you say to her","note":"short note to save in her record, in her words, or empty","action":"none|doctor|prescription|medicines|emergency"}',
    'action "doctor" = she wants you to talk to the doctor. "prescription" = show the prescription at the shop. "medicines" = she asks about her medicines. Otherwise "none".',
    '',
    `Now: ${now.toLocaleString('en-IN', { weekday: 'long', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'long' })}.`,
    `Her medicines: ${JSON.stringify(db.medicines.filter((m) => !m.stopped).map((m) => ({ name: m.name, dose: m.dose, when: m.times.map((t) => speakTime(t, p.language)), note: m.note })))}`,
    `What she told you recently: ${JSON.stringify(recentSymptoms(db, 30).slice(0, 8).map((s) => s.text))}`,
    `Family: ${p.familyName || 'not set'}. Known conditions: ${p.conditions || 'not set'}.`
  ].join('\n');
}

// Only a proper {"reply": ...} answer is ever spoken. Anything else
// (thinking, explanations, broken JSON) is dropped and Mitra falls back.
function asReply(j) {
  if (!j || typeof j.reply !== 'string' || !j.reply.trim()) return null;
  return { reply: j.reply.trim(), note: String(j.note || ''), action: String(j.action || 'none') };
}

function parseReply(raw) {
  const clean = stripThinking(raw);
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return asReply(JSON.parse(clean.slice(start, end + 1))); } catch (err) { return null; }
}

// history: [{ role: 'user'|'assistant', content }] from the last few turns.
async function talk(db, text, history, pendingNote) {
  if (!process.env.SARVAM_API_KEY) return null;
  const turns = (Array.isArray(history) ? history : []).slice(-6)
    .map((h) => `${h.role === 'assistant' ? 'Mitra' : 'She'}: ${h.content}`).join('\n');
  const asked = pendingNote ? `You just asked her whether to note: "${pendingNote}".\n` : '';
  const user = `${turns ? `Conversation so far:\n${turns}\n\n` : ''}${asked}She says now: ${text}`;
  const raw = await sarvamChat(systemPrompt(db, new Date()), user, 'conversation', TALK_MODEL);
  if (!raw) return null;
  return parseReply(raw.content) || asReply(lastJsonObject(raw.reasoning));
}

module.exports = { talk, parseReply };
