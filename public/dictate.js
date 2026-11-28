// Dictation for the family and doctor pages: press to start, press again to stop.
// With the Sarvam key: records audio and Sarvam writes it down, detecting the
// language by itself (English, Telugu, Hindi or mixed).
// Without it: the browser's speech recognition, in the language given.
const Dictate = (() => {
  let sarvam = null;

  async function useSarvam() {
    if (sarvam !== null) return sarvam;
    const config = await fetch('/api/config').then((r) => r.json()).catch(() => ({}));
    sarvam = Boolean(config.sarvam) && Boolean(navigator.mediaDevices && window.MediaRecorder);
    return sarvam;
  }

  function append(area, text) {
    if (text) area.value = `${area.value} ${text}`.trim();
  }

  function attach(button, area, fallbackLang) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const idle = button.textContent;
    let stopFn = null;

    async function startSarvam() {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        button.textContent = '… writing';
        const form = new FormData();
        form.append('audio', new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), 'speech.webm');
        form.append('language', 'unknown');
        const out = await fetch('/api/stt', { method: 'POST', body: form }).then((r) => r.json()).catch(() => ({}));
        append(area, out.text);
        button.textContent = idle;
      };
      recorder.start();
      return () => recorder.stop();
    }

    function startBrowser() {
      const rec = new SR();
      rec.lang = typeof fallbackLang === 'function' ? fallbackLang() : (fallbackLang || 'en-IN');
      rec.continuous = true;
      rec.onresult = (e) => {
        const r = e.results[e.results.length - 1];
        if (r.isFinal) append(area, r[0].transcript);
      };
      rec.onend = () => { stopFn = null; button.textContent = idle; };
      rec.start();
      return () => rec.stop();
    }

    if (!SR && !(navigator.mediaDevices && window.MediaRecorder)) button.classList.add('hidden');

    button.onclick = async () => {
      if (stopFn) {
        const stop = stopFn;
        stopFn = null;
        stop();
        return;
      }
      button.textContent = '■ Stop';
      stopFn = (await useSarvam()) ? await startSarvam().catch(() => null) : (SR ? startBrowser() : null);
      if (!stopFn) button.textContent = idle;
    };
  }

  return { attach };
})();
