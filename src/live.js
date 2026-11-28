// Live voice (the Pipecat engine in voice/bot.py) talks to these helpers:
// - liveContext: who she is, so the engine speaks as HER Mitra
// - handleTurn: after each exchange, a second quick AI pass decides whether to
//   save a symptom, alert the family, save a spoken prescription, or show the
//   doctor QR / prescription on her screen.
const { sarvamChat, stripThinking, lastJsonObject } = require('./chat');
const { recentSymptoms } = require('./summary');
const { speakTime } = require('../public/speaktime');

const LANGUAGE_NAMES = { 'te-IN': 'Telugu', 'hi-IN': 'Hindi', 'en-IN': 'simple English' };

function liveContext(db) {
  const p = db.patient;
  const lang = LANGUAGE_NAMES[p.language] || 'Telugu';
  const callName = p.callName || p.name || 'Amma';
  const meds = db.medicines.filter((m) => !m.stopped)
    .map((m) => `${m.name} ${m.dose || ''}: ${m.times.length ? m.times.map((t) => speakTime(t, p.language)).join(', ') : 'only when needed, not at fixed times'}${m.note ? ` (${m.note})` : ''}`);
  const system = [
    `You are Mitra, a warm, patient voice companion for ${callName}${p.age ? `, age ${p.age}` : ''}. Always call her "${callName}".`,
    `She may not read or write and may forget things. Speak ${lang} the way a caring grandchild talks: gentle, simple words. Keep every reply to ONE or at most two short sentences, then stop and let her talk. Ask only one thing at a time.`,
    'Everything you write is spoken aloud: never use lists, symbols, emojis, digits or markdown. Say times in words.',
    'Use only these facts about her; never invent medicines, times or events.',
    'Never diagnose, never suggest a new medicine or dose, never tell her to stop a medicine.',
    'Whenever she tells you how she feels, it is noted automatically for her doctor. Never ask her whether to note it or whether to tell the doctor. Just respond warmly; for a new or worse problem (compared with what is normal for her) you may add that you have noted it for her doctor.',
    'For anything dangerous (chest pain, breathlessness, a fall, fainting, sudden weakness, confusion, sudden severe pain, bleeding) reassure her calmly and tell her you are informing her family right now.',
    'If she tells you a doctor\'s prescription, repeat it back clearly (medicine, dose, when, how many days) and ask if it is right.',
    'If she asks you to talk to the doctor or show the doctor: only say, in one short sentence, that her health summary and medicines are now on the screen for the doctor. Ask nothing and mention nothing else. If she is at the medical shop, say you are showing the prescription.',
    '',
    `Her medicines: ${meds.length ? meds.join('; ') : 'none recorded yet'}.`,
    `What she told you recently: ${recentSymptoms(db, 30).slice(0, 8).map((s) => s.text).join(' | ') || 'nothing yet'}.`,
    `Known conditions: ${p.conditions || 'not set'}. Allergies: ${p.allergies || 'not set'}. Normal for her: ${p.usualProblems || 'not set'}.`,
    `Family guidance on how to talk to her: ${p.talkGuide || 'none'}. When to alert them: ${p.alertGuide || 'none'}.`
  ].join('\n');
  const greeting = `Greet ${callName} warmly in ${lang} in one short sentence and ask how she is today.`;
  const goodbye = {
    'te-IN': `సరే ${callName}, మళ్ళీ మాట్లాడాలంటే బటన్ నొక్కండి.`,
    'hi-IN': `ठीक है ${callName}, फिर बात करनी हो तो बटन दबाइए.`,
    'en-IN': `Okay ${callName}, tap the button whenever you want to talk again.`
  }[p.language] || `సరే ${callName}, మళ్ళీ మాట్లాడాలంటే బటన్ నొక్కండి.`;
  return { system, greeting, goodbye, language: p.language || 'te-IN' };
}

const TURN_PROMPT = [
  'You watch a conversation between Mitra (a voice health companion) and an elderly woman, and decide what Mitra\'s app must DO after the latest exchange.',
  'Reply ONLY with JSON: {"note":"","importance":"none|usual|doctor|urgent","saveNote":false,"medicines":"","action":"none|doctor|prescription|emergency"}',
  '- "saveNote": true whenever SHE describes how she feels or a health complaint in the latest exchange (put it in "note", short, in her own words and language). False for greetings, small talk, or things she already said earlier in the conversation.',
  '- importance "usual": a complaint that is normal for her.',
  '- importance "urgent": she describes something dangerous (chest pain, breathlessness, fall, fainting, sudden weakness, confusion, sudden severe pain, bleeding, or what the family guidance says). Put it in "note" in her words.',
  '- importance "doctor": a new or worse complaint the doctor should hear.',
  '- "medicines": ONLY if Mitra read back a prescription and she confirmed it now: copy the prescription text (medicine, dose, when, days). Otherwise "".',
  '- action "doctor": she asked Mitra to talk to the doctor / show her record. "prescription": she is at the medical shop or asked to show the prescription. "emergency": she needs a call right now.',
  'If nothing needs doing, return note "", importance "none", action "none".'
].join('\n');

async function classifyTurn(db, recent) {
  const p = db.patient;
  const facts = `Normal for her: ${p.usualProblems || 'not set'}. Family wants alerts for: ${p.alertGuide || 'not set'}.`;
  const convo = recent.map((t) => `${t.role === 'assistant' ? 'Mitra' : 'She'}: ${t.content}`).join('\n');
  const reply = await sarvamChat(TURN_PROMPT, `${facts}\n\nConversation (latest last):\n${convo}`, 'live turn');
  if (!reply) return null;
  const content = stripThinking(reply.content);
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  let j = null;
  if (start >= 0 && end > start) { try { j = JSON.parse(content.slice(start, end + 1)); } catch (err) { j = null; } }
  return j || lastJsonObject(reply.reasoning);
}

module.exports = { liveContext, classifyTurn };
