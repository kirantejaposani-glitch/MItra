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

  function start() {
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

  async function speakSarvam(text, lang) {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: lang })
    });
    const data = await res.json();
    if (!data.ok) return speakBrowser(text, lang);
    const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
    return new Promise((resolve) => {
      audio.onended = resolve;
      audio.onerror = resolve;
      audio.play().catch(resolve);
    });
  }

  function speak(text, lang) {
    const l = lang || language;
    if (useSarvam) return speakSarvam(text, l).catch(() => speakBrowser(text, l));
    return speakBrowser(text, l);
  }

  return { setup, setLanguage, supported, start, stop, speak };
})();
