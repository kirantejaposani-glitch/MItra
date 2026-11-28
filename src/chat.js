// One place to call Sarvam's chat model (used for prescriptions, conversation and the doctor summary).
// Returns { content, reasoning } or null if there is no key or the call fails.
// "content" is the final answer. "reasoning" is the model's private thinking:
// it is NEVER spoken or shown; callers may only look in it for a final JSON block.
const CHAT_URL = `${process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai'}/v1/chat/completions`;
const CHAT_MODEL = process.env.SARVAM_CHAT_MODEL || 'sarvam-105b';

let reasoningEffortSupported = true;

function stripThinking(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<think>[\s\S]*$/g, '').trim();
}

function requestBody(model, system, user) {
  const body = {
    model: model || CHAT_MODEL,
    temperature: 0,
    max_tokens: 4000,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
  };
  // Keep the model's thinking short, so the answer comes faster and is not cut off.
  if (reasoningEffortSupported) body.reasoning_effort = 'low';
  return body;
}

async function post(body, label) {
  return fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).catch((err) => { console.error(`Sarvam chat (${label}) not reachable: ${err.message}`); return null; });
}

async function sarvamChat(system, user, label, model) {
  if (!process.env.SARVAM_API_KEY) return null;
  const t0 = Date.now();
  let res = await post(requestBody(model, system, user), label);
  // If this model does not accept reasoning_effort, try once more without it.
  if (res && res.status === 400 && reasoningEffortSupported) {
    const text = await res.text().catch(() => '');
    if (/reasoning/i.test(text)) {
      reasoningEffortSupported = false;
      res = await post(requestBody(model, system, user), label);
    }
  }
  if (!res) return null;
  if (!res.ok) {
    console.error(`Sarvam chat (${label}) failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
    return null;
  }
  const data = await res.json();
  const message = (data && data.choices && data.choices[0] && data.choices[0].message) || {};
  const content = stripThinking(message.content);
  const reasoning = String(message.reasoning_content || '');
  console.log(`⏱ thinking (Sarvam ${model || CHAT_MODEL}, ${label}): ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!content) console.error(`Sarvam chat (${label}) gave no final answer (only thinking).`);
  return { content, reasoning };
}

// The last {...} block in a text, used to rescue a JSON answer that ended up in the thinking.
function lastJsonObject(text) {
  const t = String(text || '');
  const end = t.lastIndexOf('}');
  if (end < 0) return null;
  for (let start = t.lastIndexOf('{', end); start >= 0; start = t.lastIndexOf('{', start - 1)) {
    try { return JSON.parse(t.slice(start, end + 1)); } catch (err) { /* keep looking further back */ }
  }
  return null;
}

module.exports = { sarvamChat, stripThinking, lastJsonObject };
