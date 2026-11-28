// "Talk with Mitra" on the family page: hold the button and answer Mitra's questions.
// Mitra replies by voice in your language and fills in the profile as you go.
const FamilyTalk = (() => {
  const $id = (id) => document.getElementById(id);
  const FILLERS = {
    'en-IN': ['Got it…', 'Okay…', 'Hmm, one moment…'],
    'te-IN': ['సరే…', 'అర్థమైంది…', 'ఆఁ, ఒక్క నిమిషం…'],
    'hi-IN': ['ठीक है…', 'समझ गया…', 'हाँ, एक मिनट…']
  };
  const FIRST = "Hi! I will set up Mitra for her. You can talk in English, Telugu or Hindi. First, what is her name, and how should I call her?";
  let history = [];
  let replyLang = 'en-IN';
  let started = false;
  let busy = false; // thinking or speaking: the mic waits

  function setBusy(on) {
    busy = on;
    $id('talkMic').classList.toggle('busy', on);
    $id('talkState').textContent = on ? 'Mitra is thinking…' : 'Hold to answer';
  }

  function log(who, text) {
    const p = document.createElement('p');
    p.className = who === 'mitra' ? 'talk-mitra' : 'talk-you';
    p.textContent = `${who === 'mitra' ? 'Mitra' : 'You'}: ${text}`;
    $id('talkLog').appendChild(p);
    p.scrollIntoView({ block: 'nearest' });
  }

  async function say(text, lang) {
    log('mitra', text);
    await Voice.speak(text, lang);
  }

  let pressedAt = 0;
  let pressMs = 0;

  async function onText(text) {
    $id('talkMic').classList.remove('listening');
    // A quick tap (under half a second) is not an answer: ignore it quietly.
    if (pressMs < 500) { $id('talkState').textContent = 'Hold to answer'; return; }
    setBusy(true);
    try { await turn(text); } finally { setBusy(false); }
  }

  async function turn(text) {
    if (!text) return say(replyLang === 'te-IN' ? 'వినిపించలేదు, మళ్ళీ చెప్పండి.' : replyLang === 'hi-IN' ? 'सुनाई नहीं दिया, फिर से बोलिए.' : 'Sorry, I could not hear that. Please say it again.', replyLang);
    log('you', text);
    const fillers = FILLERS[replyLang] || FILLERS['en-IN'];
    let holding = null;
    const timer = setTimeout(() => { holding = Voice.speak(fillers[Math.floor(Math.random() * fillers.length)], replyLang); }, 1200);
    const res = await fetch('/api/family/interview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, history })
    }).catch(() => null);
    clearTimeout(timer);
    if (holding) await holding;
    const out = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) return say(out.error || 'Sorry, something went wrong. Please say it again.', 'en-IN');
    history.push({ role: 'user', content: text }, { role: 'assistant', content: out.reply });
    history = history.slice(-12);
    replyLang = out.replyLanguage || replyLang;
    if (out.medicinesAdded && out.medicinesAdded.length) {
      log('mitra', `(Saved medicines: ${out.medicinesAdded.map((m) => `${m.name} ${m.dose} at ${m.times.join(', ')}`).join('; ')})`);
    }
    await say(out.reply, replyLang);
    if (window.reloadFamilyPage) window.reloadFamilyPage();
  }

  async function setup() {
    const config = await fetch('/api/config').then((r) => r.json()).catch(() => ({}));
    if (!config.sarvam) {
      $id('talkBox').innerHTML = '<p class="muted">Talking with Mitra needs the Sarvam key. You can still use the form below.</p>';
      return;
    }
    Voice.setup({ sarvam: true, onText, language: 'unknown' });
    const mic = $id('talkMic');
    let recording = false;
    mic.addEventListener('pointerdown', async (e) => {
      e.preventDefault();
      if (busy) return;
      if (!started) {
        started = true;
        setBusy(true);
        await say(FIRST, 'en-IN');
        history.push({ role: 'assistant', content: FIRST });
        setBusy(false);
        return;
      }
      Voice.stopSpeaking();
      recording = true;
      pressedAt = Date.now();
      mic.classList.add('listening');
      $id('talkState').textContent = 'Listening… let go when done';
      Voice.start();
    });
    const stop = (e) => {
      e.preventDefault();
      if (!recording) return;
      recording = false;
      pressMs = Date.now() - pressedAt;
      Voice.stop();
    };
    mic.addEventListener('pointerup', stop);
    mic.addEventListener('pointerleave', stop);
  }

  return { setup };
})();
