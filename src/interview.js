// "Talk with Mitra" on the family page: Mitra interviews the family member by
// voice, one question at a time, and saves what it hears into her profile.
// Replies in the family member's language: English -> English,
// English + Telugu -> Telugu, English + Hindi -> Hindi.
const { sarvamChat, stripThinking, lastJsonObject } = require('./chat');

const PROFILE_FIELDS = ['name', 'callName', 'language', 'age', 'conditions', 'usualProblems', 'allergies',
  'talkGuide', 'alertGuide', 'familyName', 'familyPhone', 'dailyTime'];

const TOPICS = [
  'her name, and how Mitra should address her (e.g. "Indiramma garu")',
  'which language she speaks (Telugu, Hindi or English) and her age',
  'her medical history in short (conditions like BP, sugar, surgeries)',
  'her usual problems that are normal for her, and what would NOT be normal',
  'any allergies',
  'the medicines she takes now: name, dose and when (or say there are none / will add later)',
  'how to talk to her: what she likes, what worries her',
  'when Mitra should alert the family',
  'whom to alert: name, relation, phone number, and which alerts (urgent, missed tablets, daily update)',
  'what time the daily update should be sent',
  'anything else Mitra should know'
];

function prompt(patient, medicineCount) {
  return [
    'You are Mitra, setting up a voice health companion for an elderly person. You are talking with a FAMILY MEMBER (not the elderly person).',
    'Your job: have a natural, friendly conversation with them while you learn everything below, ONE question at a time. Your reply is spoken aloud: 1-3 short sentences, no lists, no markdown, no emojis.',
    'Talk like a person, not a form: if they greet you or ask how you are, answer that warmly first ("I am good, thank you!"). If they ask a question, answer it. If they go off topic, respond briefly, then gently come back to the next question.',
    'Do not repeat the same question with the same words; if they did not answer it, ask it differently.',
    'LANGUAGE RULE: reply in the language they speak. Only English -> reply in English ("en-IN"). English mixed with Telugu, or Telugu -> reply in Telugu ("te-IN"). English mixed with Hindi, or Hindi -> reply in Hindi ("hi-IN").',
    '',
    'Topics, in this order (skip ones already known):',
    ...TOPICS.map((t, i) => `${i + 1}. ${t}`),
    '',
    `Already known: ${JSON.stringify(patient)}. Medicines already saved: ${medicineCount}.`,
    '',
    'From what they just said, extract anything new into "fields" (only what they actually said):',
    'name, callName (in her language script if given, e.g. "ఇందిరమ్మ గారు"), language ("te-IN"/"hi-IN"/"en-IN" = the language SHE speaks), age, conditions, usualProblems, allergies, talkGuide, alertGuide, familyName, familyPhone (digits), dailyTime ("HH:MM" 24-hour).',
    'Write conditions, usualProblems, allergies, talkGuide and alertGuide in clear English.',
    '"contacts": people to alert, [{"name":"","relation":"","phone":"","urgent":true,"missed":true,"daily":true}].',
    '"medicines": if they described medicines, copy exactly what they said about them as one text; else "".',
    'Briefly acknowledge what you understood, then ask the next missing topic. When everything is covered, give a 1-2 sentence summary, say it is all saved, and set "done": true.',
    '',
    'Reply ONLY with JSON:',
    '{"reply":"","replyLanguage":"en-IN|te-IN|hi-IN","fields":{},"contacts":[],"medicines":"","done":false}'
  ].join('\n');
}

function parse(reply) {
  const content = stripThinking(reply.content);
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  let j = null;
  if (start >= 0 && end > start) { try { j = JSON.parse(content.slice(start, end + 1)); } catch (err) { j = null; } }
  j = j || lastJsonObject(reply.reasoning);
  if (!j || typeof j.reply !== 'string' || !j.reply.trim()) return null;
  const fields = {};
  Object.entries(j.fields || {})
    .filter(([k, v]) => PROFILE_FIELDS.includes(k) && v !== null && String(v).trim() !== '')
    .forEach(([k, v]) => { fields[k] = String(v).trim(); });
  if (fields.language && !['te-IN', 'hi-IN', 'en-IN'].includes(fields.language)) delete fields.language;
  if (fields.familyPhone) fields.familyPhone = fields.familyPhone.replace(/[^\d+]/g, '');
  return {
    reply: j.reply.trim(),
    replyLanguage: ['te-IN', 'hi-IN', 'en-IN'].includes(j.replyLanguage) ? j.replyLanguage : 'en-IN',
    fields,
    contacts: Array.isArray(j.contacts) ? j.contacts.filter((c) => c && (c.name || c.phone)) : [],
    medicines: String(j.medicines || '').trim(),
    done: Boolean(j.done)
  };
}

async function interviewTurn(db, text, history) {
  const p = db.patient;
  const known = {};
  PROFILE_FIELDS.filter((k) => p[k]).forEach((k) => { known[k] = p[k]; });
  known.contacts = (p.contacts || []).map((c) => c.name);
  const turns = (Array.isArray(history) ? history : []).slice(-8)
    .map((h) => `${h.role === 'assistant' ? 'Mitra' : 'Family'}: ${h.content}`).join('\n');
  const user = `${turns ? `Conversation so far:\n${turns}\n\n` : ''}Family member says now: ${text}`;
  const reply = await sarvamChat(prompt(known, db.medicines.filter((m) => !m.stopped).length), user, 'family interview');
  return reply ? parse(reply) : null;
}

module.exports = { interviewTurn };
