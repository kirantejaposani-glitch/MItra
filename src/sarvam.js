// Optional Sarvam AI connection for Indian-language speech.
// If SARVAM_API_KEY is not set, the app still works: the browser does
// speech-to-text and text-to-speech itself, and these endpoints answer
// "key not set" so the front end knows to fall back.

const SARVAM_URL = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const STT_MODEL = process.env.SARVAM_STT_MODEL || 'saaras:v3';
const TTS_MODEL = process.env.SARVAM_TTS_MODEL || 'bulbul:v3';
// A warm, clear voice; change with SARVAM_TTS_SPEAKER.
const TTS_SPEAKER = process.env.SARVAM_TTS_SPEAKER || 'priya';

// Show Sarvam's own error message in the server window, so problems are easy to see.
async function failed(what, res) {
  const body = await res.text().catch(() => '');
  console.error(`Sarvam ${what} failed (${res.status}): ${body.slice(0, 300)}`);
  return { ok: false, reason: `sarvam error ${res.status}` };
}

// No internet or Sarvam down: log it and let the app fall back, never crash.
function offline(what, err) {
  console.error(`Sarvam ${what} not reachable: ${err.message}`);
  return null;
}

function hasKey() {
  return Boolean(process.env.SARVAM_API_KEY);
}

async function speechToText(audioBuffer, mimeType, languageCode) {
  if (!hasKey()) return { ok: false, reason: 'key not set' };
  const t0 = Date.now();
  const form = new FormData();
  const blob = new Blob([audioBuffer], { type: mimeType || 'audio/webm' });
  form.append('file', blob, 'speech.webm');
  form.append('model', STT_MODEL);
  form.append('language_code', languageCode || 'unknown');
  const res = await fetch(`${SARVAM_URL}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY },
    body: form
  }).catch((err) => offline('listening', err));
  if (!res) return { ok: false, reason: 'sarvam not reachable' };
  if (!res.ok) return failed('listening (speech-to-text)', res);
  const data = await res.json();
  console.log(`⏱ listening (Sarvam speech-to-text): ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  return { ok: true, text: data.transcript || '', language: data.language_code || languageCode };
}

async function textToSpeech(text, languageCode) {
  if (!hasKey()) return { ok: false, reason: 'key not set' };
  const t0 = Date.now();
  const res = await fetch(`${SARVAM_URL}/text-to-speech`, {
    method: 'POST',
    headers: {
      'api-subscription-key': process.env.SARVAM_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text, target_language_code: languageCode || 'te-IN', model: TTS_MODEL, speaker: TTS_SPEAKER }),
    // Never keep her waiting: after 8 s the browser's own voice speaks instead.
    signal: AbortSignal.timeout(Number(process.env.TTS_TIMEOUT_MS || 8000))
  }).catch((err) => offline('voice', err));
  if (!res) return { ok: false, reason: 'sarvam not reachable' };
  if (!res.ok) return failed('voice (text-to-speech)', res);
  const data = await res.json();
  const audio = Array.isArray(data.audios) ? data.audios.join('') : null;
  if (!audio) return { ok: false, reason: 'no audio returned' };
  console.log(`⏱ speaking (Sarvam voice, ${text.length} letters): ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  return { ok: true, audioBase64: audio };
}

module.exports = { hasKey, speechToText, textToSpeech };
