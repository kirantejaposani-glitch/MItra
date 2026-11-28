// Family member describes her by voice; Sarvam's model turns it into the
// family-page fields. Nothing is saved here: the page fills the form and the
// family member checks it and presses Save.
const { sarvamChat, stripThinking, lastJsonObject } = require('./chat');

const FIELDS = ['name', 'callName', 'age', 'language', 'conditions', 'allergies', 'usualProblems',
  'talkGuide', 'alertGuide', 'familyName', 'familyPhone', 'dailyTime'];

const PROMPT = [
  'A family member is describing an elderly person who will use Mitra, a voice health companion.',
  'The description may be in Telugu, Hindi, English or mixed. Turn it into JSON. Include ONLY what was actually said; leave out anything not mentioned.',
  'Fields:',
  '"name": her name. "callName": how Mitra should address her, written in her language script if given (e.g. "ఇందిరమ్మ గారు").',
  '"age": number as text. "language": "te-IN" for Telugu, "hi-IN" for Hindi, "en-IN" for English (the language SHE speaks).',
  '"conditions": medical conditions. "allergies": allergies. "usualProblems": long-standing complaints that are normal for her.',
  '"talkGuide": how to talk to her (tone, what she likes, what worries her). "alertGuide": when the family wants to be alerted.',
  '"familyName" and "familyPhone": the main family member speaking, if they give their name or number.',
  '"dailyTime": time for the daily update as HH:MM 24-hour, if said.',
  '"contacts": list of people to inform: [{"name":"","relation":"","phone":"","urgent":true,"missed":true,"daily":true}] with the alert types they asked for.',
  'Write the guidance fields in clear English. Phone numbers as digits only.',
  'Reply with JSON only.'
].join('\n');

function clean(j) {
  const out = {};
  FIELDS.filter((k) => j[k] !== undefined && j[k] !== null && String(j[k]).trim() !== '').forEach((k) => { out[k] = String(j[k]).trim(); });
  if (out.familyPhone) out.familyPhone = out.familyPhone.replace(/[^\d+]/g, '');
  if (out.language && !['te-IN', 'hi-IN', 'en-IN'].includes(out.language)) delete out.language;
  if (Array.isArray(j.contacts)) out.contacts = j.contacts.filter((c) => c && (c.name || c.phone));
  return out;
}

async function profileFromSpeech(text) {
  const reply = await sarvamChat(PROMPT, text, 'family profile');
  if (!reply) return null;
  const content = stripThinking(reply.content);
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  let j = null;
  if (start >= 0 && end > start) { try { j = JSON.parse(content.slice(start, end + 1)); } catch (err) { j = null; } }
  j = j || lastJsonObject(reply.reasoning);
  return j ? clean(j) : null;
}

module.exports = { profileFromSpeech };
