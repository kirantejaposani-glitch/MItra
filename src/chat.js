// One place to call Sarvam's chat model (used for prescriptions and the doctor summary).
// Returns the reply text, or null if there is no key or the call fails.
const CHAT_URL = `${process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai'}/v1/chat/completions`;
const CHAT_MODEL = process.env.SARVAM_CHAT_MODEL || 'sarvam-105b';

function stripThinking(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

async function sarvamChat(system, user, label, model) {
  if (!process.env.SARVAM_API_KEY) return null;
  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || CHAT_MODEL,
      temperature: 0,
      max_tokens: 4000,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
    })
  }).catch((err) => { console.error(`Sarvam chat (${label}) not reachable: ${err.message}`); return null; });
  if (!res) return null;
  if (!res.ok) {
    console.error(`Sarvam chat (${label}) failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
    return null;
  }
  const data = await res.json();
  const message = (data && data.choices && data.choices[0] && data.choices[0].message) || {};
  // The answer is normally in "content"; reasoning models may leave it in "reasoning_content".
  return stripThinking(message.content) || stripThinking(message.reasoning_content) || null;
}

module.exports = { sarvamChat, stripThinking };
