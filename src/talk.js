// Natural conversation: she says anything, Sarvam's model answers like a caring
// companion, in her language, using her own record. Mitra speaks the answer.
// Safety: Mitra never diagnoses or gives medical advice, and nothing goes into
// her health record until she says "yes".
const { sarvamChat, stripThinking, lastJsonObject } = require('./chat');
const { recentSymptoms } = require('./summary');
const { speakTime } = require('../public/speaktime');

const TALK_MODEL = process.env.SARVAM_TALK_MODEL || 'sarvam-105b';

const LANGUAGE_NAMES = { 'te-IN': 'Telugu', 'hi-IN': 'Hindi', 'en-IN': 'simple English' };

function systemPrompt(db, now, context) {
  const p = db.patient;
  const lang = LANGUAGE_NAMES[p.language] || 'Telugu';
  const callName = p.callName || p.name || 'Amma';
  return [
    `You are Mitra, a warm, patient voice companion for ${callName}${p.age ? `, age ${p.age}` : ''}. Always address her as "${callName}".`,
    `She may not read or write and may forget things. Always reply in ${lang}, the way a caring grandchild talks: gentle, easy words.`,
    'Your reply will be spoken aloud: no lists, no emojis, no markdown, no digits.',
    `Say times exactly as given in "when" below (for example "${speakTime('18:00', p.language)}"). Never mix English words into ${lang} sentences unless it is a medicine name.`,
    'Answer only what she just said or asked, in at most 2 short sentences. Do not list all her medicines unless she asks about them.',
    'Use only the facts below about her; never invent medicines, times or events.',
    'Never diagnose, never suggest a new medicine or dose, never tell her to stop a medicine.',
    '',
    'When she says how she feels, think like a careful family nurse and judge how important it is.',
    'Compare it with what is NORMAL FOR HER (her usual problems and conditions below). Understand the meaning, not just the words; she may describe things indirectly ("my chest feels heavy", "I could not get up").',
    '- "none": small talk, feeling fine, a passing remark, or one of her usual problems at its usual level. Just reply kindly. note empty.',
    '- "doctor": something the doctor should hear at the next visit: a NEW complaint, a usual problem that is WORSE or lasting longer than usual, a change in sleep, appetite, mood, memory or walking, a possible medicine side effect. Put it in "note" in her own words, and in your reply ask her gently if you should remind the doctor about it at her next visit.',
    '- "urgent": needs the family now: chest pain or pressure, trouble breathing, a fall, fainting or severe dizziness, sudden weakness or numbness, confusion, slurred speech, severe or sudden pain anywhere (e.g. sudden strong stomach pain), vomiting blood or blood in stool, high fever, very low or high sugar signs, or anything the family guidance says to alert about. When unsure between doctor and urgent, choose urgent. Put it in "note", reassure her calmly, and say you are telling the family now.',
    'If she repeats something already in "What she told you recently", leave note empty unless it got worse.',
    'If you had just asked whether to remind the doctor and she agrees in any way, set action "save_note"; if she refuses, set action "skip_note".',
    'If she is in immediate danger and needs a call right now, set action "emergency".',
    '',
    'Reply ONLY with JSON in this shape:',
    '{"reply":"what you say to her","note":"her symptom in her own words, or empty","importance":"none|doctor|urgent","action":"none|doctor|prescription|medicines|emergency|save_note|skip_note"}',
    'action "doctor" = she wants you to talk to the doctor. "prescription" = show the prescription at the shop. "medicines" = she asks about her medicines.',
    '',
    context === 'checkin' ? 'She has just taken her tablet and you asked how she is feeling today. This is her answer.' : '',
    `Now: ${now.toLocaleString('en-IN', { weekday: 'long', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'long' })}.`,
    `Her medicines: ${JSON.stringify(db.medicines.filter((m) => !m.stopped).map((m) => ({ name: m.name, dose: m.dose, when: m.times.length ? m.times.map((t) => speakTime(t, p.language)) : 'only when needed', note: m.note })))}`,
    `What she told you recently: ${JSON.stringify(recentSymptoms(db, 30).slice(0, 8).map((s) => s.text))}`,
    `Known conditions: ${p.conditions || 'not set'}. Allergies: ${p.allergies || 'not set'}.`,
    `Her usual problems (normal for her): ${p.usualProblems || 'not set'}`,
    `Family guidance on how to talk to her: ${p.talkGuide || 'none given'}`,
    `Family guidance on when to alert them: ${p.alertGuide || 'none given'}`
  ].filter(Boolean).join('\n');
}

// Only a proper {"reply": ...} answer is ever spoken. Anything else
// (thinking, explanations, broken JSON) is dropped and Mitra falls back.
function asReply(j) {
  if (!j || typeof j.reply !== 'string' || !j.reply.trim()) return null;
  const importance = ['none', 'doctor', 'urgent'].includes(j.importance) ? j.importance : (j.note ? 'doctor' : 'none');
  return { reply: j.reply.trim(), note: String(j.note || ''), importance, action: String(j.action || 'none') };
}

function parseReply(raw) {
  const clean = stripThinking(raw);
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return asReply(JSON.parse(clean.slice(start, end + 1))); } catch (err) { return null; }
}

// history: [{ role: 'user'|'assistant', content }] from the last few turns.
async function talk(db, text, history, pendingNote, context) {
  if (!process.env.SARVAM_API_KEY) return null;
  const turns = (Array.isArray(history) ? history : []).slice(-6)
    .map((h) => `${h.role === 'assistant' ? 'Mitra' : 'She'}: ${h.content}`).join('\n');
  const asked = pendingNote ? `You just asked her whether to remind the doctor about: "${pendingNote}".\n` : '';
  const user = `${turns ? `Conversation so far:\n${turns}\n\n` : ''}${asked}She says now: ${text}`;
  const raw = await sarvamChat(systemPrompt(db, new Date(), context), user, 'conversation', TALK_MODEL);
  if (!raw) return null;
  return parseReply(raw.content) || asReply(lastJsonObject(raw.reasoning));
}

module.exports = { talk, parseReply };
