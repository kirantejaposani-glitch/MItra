// Optional Sarvam AI connection for Indian-language speech.
// If SARVAM_API_KEY is not set, the app still works: the browser does
// speech-to-text and text-to-speech itself, and these endpoints answer
// "key not set" so the front end knows to fall back.

const SARVAM_URL = 'https://api.sarvam.ai';
const STT_MODEL = process.env.SARVAM_STT_MODEL || 'saaras:v3';
const TTS_MODEL = process.env.SARVAM_TTS_MODEL || 'bulbul:v3';

function hasKey() {
  return Boolean(process.env.SARVAM_API_KEY);
}

async function speechToText(audioBuffer, mimeType, languageCode) {
  if (!hasKey()) return { ok: false, reason: 'key not set' };
  const form = new FormData();
  const blob = new Blob([audioBuffer], { type: mimeType || 'audio/webm' });
  form.append('file', blob, 'speech.webm');
  form.append('model', STT_MODEL);
  form.append('language_code', languageCode || 'unknown');
  const res = await fetch(`${SARVAM_URL}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY },
    body: form
  });
  if (!res.ok) return { ok: false, reason: `sarvam stt error ${res.status}` };
  const data = await res.json();
  return { ok: true, text: data.transcript || '', language: data.language_code || languageCode };
}

async function textToSpeech(text, languageCode) {
  if (!hasKey()) return { ok: false, reason: 'key not set' };
  const res = await fetch(`${SARVAM_URL}/text-to-speech`, {
    method: 'POST',
    headers: {
      'api-subscription-key': process.env.SARVAM_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text, target_language_code: languageCode || 'te-IN', model: TTS_MODEL })
  });
  if (!res.ok) return { ok: false, reason: `sarvam tts error ${res.status}` };
  const data = await res.json();
  const audio = Array.isArray(data.audios) ? data.audios.join('') : null;
  if (!audio) return { ok: false, reason: 'no audio returned' };
  return { ok: true, audioBase64: audio };
}

module.exports = { hasKey, speechToText, textToSpeech };
