// Voice in and voice out.
// With a Sarvam key on the server: record audio and send it to /api/stt,
// speak with /api/tts. Without a key: use the browser's own speech
// recognition and speech synthesis (Chrome supports te-IN and hi-IN).
const Voice = (() => {
  let useSarvam = false;
  let recognition = null;
  let recorder = null;
  let chunks = [];
  let onText = () => {};
  let language = 'te-IN';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function setup(opts) {
    useSarvam = Boolean(opts.sarvam);
    onText = opts.onText;
    language = opts.language || language;
  }

  function setLanguage(lang) { language = lang; }

  function supported() {
    if (useSarvam) return Boolean(navigator.mediaDevices && window.MediaRecorder);
    return Boolean(SR);
  }

  // ----- listening -----
  function startBrowser() {
    recognition = new SR();
    recognition.lang = language;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    let gotResult = false;
    recognition.onresult = (e) => {
      gotResult = true;
      onText(e.results[0][0].transcript || '');
    };
    recognition.onerror = () => { if (!gotResult) onText(''); gotResult = true; };
    recognition.onend = () => { if (!gotResult) onText(''); };
    recognition.start();
  }

  async function startSarvam() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const form = new FormData();
      form.append('audio', blob, 'speech.webm');
      form.append('language', language);
      const res = await fetch('/api/stt', { method: 'POST', body: form }).catch(() => null);
      const data = res ? await res.json().catch(() => ({})) : {};
      onText(data.ok ? data.text : '');
    };
    recorder.start();
  }

  // Button press: pause hands-free listening while the button is used.
  function start() {
    pauseWake();
    const original = onText;
    onText = (text) => {
      onText = original;
      resumeWake();
      original(text);
    };
    if (useSarvam) return startSarvam().catch(() => onText(''));
    if (SR) return startBrowser();
    onText('');
  }

  function stop() {
    if (recorder && recorder.state === 'recording') recorder.stop();
    if (recognition) recognition.stop();
  }

  // ----- speaking -----
  function speakBrowser(text, lang) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) return resolve();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      const voices = speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
      if (match) u.voice = match;
      u.rate = 0.9;
      u.onend = resolve;
      u.onerror = resolve;
      speechSynthesis.speak(u);
    });
  }

  // Only one voice at a time: a new sentence stops the one still playing.
  let current = null;
  function stopSpeaking() {
    if (current) { current.pause(); current = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  // Short phrases that repeat ("one moment", "saved") are kept, so they play instantly next time.
  const cache = {};

  async function speakSarvam(text, lang) {
    const key = `${lang}|${text}`;
    const cached = text.length < 40 ? cache[key] : null;
    const data = cached || await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: lang })
    }).then((r) => r.json());
    if (data.ok && text.length < 40) cache[key] = data;
    if (!data.ok) console.warn('Sarvam voice failed, using browser voice:', data.reason);
    if (!data.ok) return speakBrowser(text, lang);
    stopSpeaking();
    const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
    current = audio;
    return new Promise((resolve) => {
      audio.onended = resolve;
      audio.onerror = resolve;
      audio.onpause = resolve;
      audio.play().catch(resolve);
    });
  }

  // ----- hands-free: wake word "Mitra" -----
  // Listens all the time while the screen is open. When it hears "Mitra",
  // the rest of the sentence (or the next sentence) is treated as a command.
  // While Mitra is speaking, listening pauses so it does not hear itself.
  const WAKE_WORDS = ['mitra', 'mithra', 'meetra', 'mitraa', 'మిత్ర', 'మిత్రా', 'मित्र', 'मित्रा'];
  let wake = { on: false, rec: null, armed: false, needAnswer: () => false, speaking: false };

  function afterWakeWord(text) {
    const lower = text.toLowerCase();
    const word = WAKE_WORDS.find((w) => lower.includes(w));
    if (!word) return null;
    return text.slice(lower.indexOf(word) + word.length).replace(/^[\s,.!?]+/, '');
  }

  function onWakeResult(text) {
    const rest = afterWakeWord(text);
    // Live mode: "Mitra" just opens a live conversation.
    if (rest !== null && wake.onWake) return wake.onWake();
    if (rest !== null && rest.length > 1) return onText(rest);
    if (rest !== null) { wake.armed = true; return wake.onArmed && wake.onArmed(); }
    // No wake word: only act if Mitra just heard "Mitra", or is waiting for an answer.
    if (wake.armed || wake.needAnswer()) {
      wake.armed = false;
      onText(text);
    }
  }

  function wakeListen() {
    if (!wake.on || wake.speaking || !SR) return;
    const rec = new SR();
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      if (r.isFinal) onWakeResult(r[0].transcript || '');
    };
    rec.onend = () => { if (wake.rec === rec) setTimeout(wakeListen, 300); };
    rec.onerror = () => {};
    wake.rec = rec;
    try { rec.start(); } catch (err) { /* already running */ }
  }

  function startHandsFree(opts) {
    wake.on = true;
    wake.needAnswer = opts.needAnswer || (() => false);
    wake.onArmed = opts.onArmed;
    wake.onWake = opts.onWake || null;
    if (!wake.rec) wakeListen();
  }

  function stopHandsFree() {
    wake.on = false;
    const rec = wake.rec;
    wake.rec = null;
    if (rec) rec.stop();
  }

  function pauseWake() {
    wake.speaking = true;
    const rec = wake.rec;
    wake.rec = null;
    if (rec) rec.abort();
  }

  function resumeWake() {
    wake.speaking = false;
    if (wake.on) setTimeout(wakeListen, 400);
  }

  // Fetch a short phrase's voice in advance so it plays with no delay later.
  function prefetch(text, lang) {
    if (!useSarvam || text.length >= 40) return;
    fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, language: lang }) })
      .then((r) => r.json()).then((data) => { if (data.ok) cache[`${lang}|${text}`] = data; }).catch(() => {});
  }

  async function speak(text, lang) {
    const l = lang || language;
    pauseWake();
    if (useSarvam) await speakSarvam(text, l).catch(() => speakBrowser(text, l));
    if (!useSarvam) await speakBrowser(text, l);
    resumeWake();
  }

  return { setup, setLanguage, supported, start, stop, speak, prefetch, stopSpeaking, startHandsFree, stopHandsFree, handsFreeSupported: () => Boolean(SR) };
})();
