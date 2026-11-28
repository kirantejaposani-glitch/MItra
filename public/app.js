// Mitra patient screen: one button, voice in, voice out.
const $ = (id) => document.getElementById(id);

// What Mitra says, in the patient's language.
const PHRASES = {
  'te-IN': {
    hello: 'నమస్కారం అమ్మా. చెప్పండి, నేను వింటున్నాను.',
    medsHeard: 'మందులు: {x}. సరేనా?',
    medsSaved: 'మందులు సేవ్ చేశాను. సమయానికి గుర్తు చేస్తాను.',
    confirm: 'మీరు చెప్పింది: {x}. సరేనా?',
    saved: 'సేవ్ చేశాను.',
    again: 'సరే, మళ్ళీ చెప్పండి.',
    notHeard: 'వినిపించలేదు. ఫోన్ దగ్గరగా మళ్ళీ చెప్పండి.',
    reminder: 'అమ్మా, {x} వేసుకునే సమయం అయ్యింది. ఈ మాత్ర.',
    doneOk: 'బాగుంది. నమోదు చేశాను. ఇప్పుడు ఎలా ఉంది?',
    showRx: 'డాక్టర్ చీటీ ఇదిగో. షాపు వారికి చూపించండి.',
    noRx: 'ఇంకా చీటీ లేదు.',
    meds: 'మీ మందులు: {x}',
    noMeds: 'ఇంకా మందులు నమోదు కాలేదు.',
    emergency: 'మీ కుటుంబానికి ఫోన్ చేస్తున్నాను.',
    nothingDue: 'ఇప్పుడు వేసుకోవాల్సిన మాత్ర లేదు.',
    missed: 'మాత్ర వేసుకోలేదు. కుటుంబానికి తెలియజేశాను.'
  },
  'hi-IN': {
    hello: 'नमस्ते अम्मा. बोलिए, मैं सुन रहा हूँ.',
    medsHeard: 'दवाइयाँ: {x}. ठीक है?',
    medsSaved: 'दवाइयाँ सेव कर लीं. समय पर याद दिलाऊँगा.',
    confirm: 'आपने कहा: {x}. ठीक है?',
    saved: 'सेव कर लिया.',
    again: 'ठीक है, फिर से बोलिए.',
    notHeard: 'सुनाई नहीं दिया. फ़ोन के पास फिर से बोलिए.',
    reminder: 'अम्मा, {x} लेने का समय हो गया. यह वाली गोली.',
    doneOk: 'बहुत अच्छा. लिख लिया. अब कैसा लग रहा है?',
    showRx: 'यह रहा डॉक्टर का पर्चा. दुकान वाले को दिखाइए.',
    noRx: 'अभी कोई पर्चा नहीं है.',
    meds: 'आपकी दवाइयाँ: {x}',
    noMeds: 'अभी कोई दवा दर्ज नहीं है.',
    emergency: 'आपके परिवार को फ़ोन कर रहा हूँ.',
    nothingDue: 'अभी कोई दवा लेनी नहीं है.',
    missed: 'दवा नहीं ली गई. परिवार को बता दिया.'
  },
  'en-IN': {
    hello: 'Hello Amma. Tell me, I am listening.',
    medsHeard: 'Medicines: {x}. Is that right?',
    medsSaved: 'Medicines saved. I will remind you on time.',
    confirm: 'I heard: {x}. Is that right?',
    saved: 'Saved.',
    again: 'Okay, please say it again.',
    notHeard: 'I could not hear you. Please say it again close to the phone.',
    reminder: 'Amma, it is time to take {x}. This tablet.',
    doneOk: 'Good. Noted. How are you feeling now?',
    showRx: 'Here is the prescription. Please show it at the shop.',
    noRx: 'There is no prescription yet.',
    meds: 'Your medicines: {x}',
    noMeds: 'No medicines added yet.',
    emergency: 'Calling your family.',
    nothingDue: 'No tablet is due right now.',
    missed: 'Tablet not taken. I have told the family.'
  }
};

const state = {
  mode: 'idle',          // idle | confirm | confirmMeds | feeling
  pending: '',           // text waiting for "yes"
  pendingMeds: [],       // medicines waiting for "yes"
  unclearCount: 0,
  failCount: 0,
  record: null,
  today: [],
  reminder: null,        // slot currently being reminded
  reminderShown: {},     // key -> { count, lastAt }
  shareParts: [],
  sarvam: false,
  history: []           // last few conversation turns
};

const REPEAT_MS = 5 * 60 * 1000;
const MAX_REMINDS = 3;

function lang() { return (state.record && state.record.patient.language) || 'te-IN'; }
function say(key, x) {
  const p = PHRASES[lang()] || PHRASES['en-IN'];
  return (p[key] || '').replace('{x}', x || '');
}
function show(el, on) { $(el).classList.toggle('hidden', !on); }
function setStatus(text) { $('status').textContent = text; }

async function api(url, opts) {
  const res = await fetch(url, opts);
  return res.json();
}
const post = (url, body) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

async function speak(text) {
  setStatus(text);
  await Voice.speak(text, lang());
}

// ---------- what she says ----------

async function handleSpeech(text) {
  $('mic').classList.remove('listening');
  $('heard').textContent = text || '';
  if (!text) return onNotHeard();
  state.failCount = 0;
  if (state.mode === 'confirm' || state.mode === 'confirmMeds') return onConfirmAnswer(text);
  if (state.reminder) return onReminderAnswer(text);
  if (state.mode === 'feeling') return askConfirm(text);
  const { intent } = await post('/api/intent', { text });
  if (intent === 'DOCTOR_MODE') return openDoctor();
  if (intent === 'SHOW_PRESCRIPTION') return openPrescription();
  if (intent === 'LIST_MEDICINES' && !state.sarvam) return listMedicines();
  if (intent === 'EMERGENCY') return emergency();
  if (intent === 'DONE') return markLatestDue();
  if (intent === 'MEDICINE') return askMedicines(text);
  if (state.sarvam) return converse(text, intent);
  if (intent === 'GREETING') return speak(say('hello'));
  return askConfirm(text);
}

// ---------- natural conversation (with Sarvam) ----------

function remember(role, content) {
  state.history.push({ role, content });
  state.history = state.history.slice(-8);
}

async function converse(text, intent) {
  setStatus('…');
  $('mic').classList.add('listening');
  const out = await post('/api/talk', { text, history: state.history }).catch(() => ({ ok: false }));
  $('mic').classList.remove('listening');
  if (!out.ok) return fallbackReply(text, intent);
  remember('user', text);
  remember('assistant', out.reply);
  if (out.action === 'emergency') return emergency();
  if (out.action === 'doctor') return openDoctor();
  if (out.action === 'prescription') return openPrescription();
  if (out.note) return askToSaveNote(out.note, out.reply);
  await speak(out.reply);
}

// Mitra has already asked "shall I note it?" in its own words; save after "yes".
async function askToSaveNote(note, reply) {
  state.mode = 'confirm';
  state.pending = note;
  state.unclearCount = 0;
  $('confirmText').textContent = note;
  show('confirmOverlay', true);
  await speak(reply);
}

async function fallbackReply(text, intent) {
  if (intent === 'GREETING') return speak(say('hello'));
  if (intent === 'LIST_MEDICINES') return listMedicines();
  return askConfirm(text);
}

async function onNotHeard() {
  state.failCount += 1;
  await speak(say('notHeard'));
  if (state.failCount >= 2) setStatus(say('notHeard') + ' ⌨');
}

// Nothing is saved until she says yes.
async function askConfirm(text) {
  state.mode = 'confirm';
  state.pending = text;
  state.unclearCount = 0;
  $('confirmText').textContent = text;
  show('confirmOverlay', true);
  await speak(say('confirm', text));
}

async function onConfirmAnswer(text) {
  const { answer } = await post('/api/yesno', { text });
  if (answer === 'yes') return confirmYes();
  if (answer === 'no') return confirmNo();
  if (state.sarvam && state.mode === 'confirm') {
    state.mode = 'idle';
    show('confirmOverlay', false);
    return converse(text, 'NOTE');
  }
  state.unclearCount += 1;
  if (state.unclearCount >= 2) return confirmNo();
  if (state.mode === 'confirmMeds') return speak(say('medsHeard', spokenMeds()));
  await speak(say('confirm', state.pending));
}

// Spoken prescription: work out the schedule, read it back, save after "yes".
// Times are spoken the way people say them: "ఉదయం 8 గంటలకు", not "08:00".
const PARTS_OF_DAY = {
  'te-IN': { morning: 'ఉదయం', afternoon: 'మధ్యాహ్నం', evening: 'సాయంత్రం', night: 'రాత్రి', at: 'గంటలకు', days: 'రోజులు' },
  'hi-IN': { morning: 'सुबह', afternoon: 'दोपहर', evening: 'शाम', night: 'रात', at: 'बजे', days: 'दिन' },
  'en-IN': { morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night', at: "o'clock", days: 'days' }
};

function spokenTime(t) {
  const words = PARTS_OF_DAY[lang()] || PARTS_OF_DAY['en-IN'];
  const [h, m] = t.split(':').map(Number);
  const part = h < 12 ? words.morning : h < 16 ? words.afternoon : h < 20 ? words.evening : words.night;
  const hour12 = h % 12 || 12;
  const mins = m === 30 ? '½' : m ? `:${String(m).padStart(2, '0')}` : '';
  return `${part} ${hour12}${mins} ${words.at}`;
}

function describeMedicine(m, spoken) {
  const words = PARTS_OF_DAY[lang()] || PARTS_OF_DAY['en-IN'];
  const times = spoken ? m.times.map(spokenTime).join(', ') : m.times.join(', ');
  const days = m.days ? `${m.days} ${spoken ? words.days : 'days'}` : '';
  return [m.name, m.dose, times, days].filter(Boolean).join(', ');
}

const spokenMeds = () => state.pendingMeds.map((m) => describeMedicine(m, true)).join('. ');

async function askMedicines(text) {
  setStatus('…');
  const out = await post('/api/medicines/from-speech', { text });
  if (!out.medicines || !out.medicines.length) return askConfirm(text);
  state.mode = 'confirmMeds';
  state.pendingMeds = out.medicines;
  state.unclearCount = 0;
  $('confirmText').textContent = out.medicines.map((m) => describeMedicine(m, false)).join('. ');
  show('confirmOverlay', true);
  await speak(say('medsHeard', spokenMeds()));
}

async function saveMedicines() {
  for (const m of state.pendingMeds) {
    await post('/api/medicines', { ...m, times: m.times.join(', '), addedBy: 'voice' });
  }
  state.mode = 'idle';
  state.pendingMeds = [];
  show('confirmOverlay', false);
  await refreshToday();
  await speak(say('medsSaved'));
}

async function confirmYes() {
  if (state.mode === 'confirmMeds') return saveMedicines();
  await post('/api/symptoms', { text: state.pending });
  state.mode = 'idle';
  state.pending = '';
  show('confirmOverlay', false);
  await speak(say('saved'));
}

async function confirmNo() {
  state.mode = 'idle';
  state.pending = '';
  state.pendingMeds = [];
  show('confirmOverlay', false);
  await speak(say('again'));
}

// ---------- doctor ----------

async function openDoctor() {
  setStatus('…');
  $('mic').classList.add('listening');
  const share = await post('/api/share');
  $('mic').classList.remove('listening');
  $('doctorQr').src = share.qr;
  $('doctorLink').href = share.url;
  $('doctorSummary').textContent = share.spoken;
  $('doctorExpiry').textContent = `Valid until ${new Date(share.expiresAt).toLocaleTimeString()}`;
  state.shareParts = share.parts;
  show('doctorOverlay', true);
  await speakParts(share.parts);
}

// Mitra's sentences in English, her own words in her language.
async function speakParts(parts) {
  for (const part of parts || []) {
    await Voice.speak(part.text, part.lang);
  }
}

// ---------- medical shop ----------

async function openPrescription() {
  await loadRecord();
  const rx = state.record.documents.find((d) => d.kind === 'prescription');
  $('rxPhoto').src = rx ? rx.file : '';
  $('rxPhoto').classList.toggle('hidden', !rx);
  $('rxEmpty').textContent = rx ? '' : say('noRx');
  renderPharmacistPhotos();
  show('rxOverlay', true);
  await speak(rx ? say('showRx') : say('noRx'));
}

// The pharmacist takes one photo of each medicine so Mitra can show the right tablet later.
function renderPharmacistPhotos() {
  const box = $('rxMeds');
  box.innerHTML = '';
  state.record.medicines.forEach((m) => {
    const label = document.createElement('label');
    label.className = 'pharma-row';
    label.innerHTML = `<span>${m.name} ${m.dose || ''}</span>
      ${m.photo ? `<img src="${m.photo}" alt="">` : '<em>📷 Photo of this tablet</em>'}
      <input type="file" accept="image/*" capture="environment" hidden>`;
    label.querySelector('input').addEventListener('change', (e) => uploadMedicinePhoto(m.id, e.target.files[0]));
    box.appendChild(label);
  });
}

async function uploadMedicinePhoto(id, file) {
  if (!file) return;
  const form = new FormData();
  form.append('photo', file);
  await fetch(`/api/medicines/${id}/photo`, { method: 'POST', body: form });
  await loadRecord();
  renderPharmacistPhotos();
  refreshToday();
}

// ---------- medicines and reminders ----------

async function listMedicines() {
  await loadRecord();
  const meds = state.record.medicines;
  if (!meds.length) return speak(say('noMeds'));
  const list = meds.map((m) => `${m.name}, ${m.times.join(', ')}`).join('. ');
  await speak(say('meds', list));
}

function slotKey(s) { return `${s.medicineId}|${s.time}`; }
function nowHHMM() { return new Date().toTimeString().slice(0, 5); }
function todayStr() { return new Date().toLocaleDateString('en-CA'); }

async function refreshToday() {
  const data = await api(`/api/today?date=${todayStr()}`);
  state.today = data.slots;
  renderToday();
  checkReminders();
}

function renderToday() {
  const box = $('today');
  box.innerHTML = '';
  state.today.forEach((s) => {
    const card = document.createElement('button');
    card.className = `card ${s.status}`;
    card.innerHTML = `${s.photo ? `<img src="${s.photo}" alt="">` : '<span class="pill">💊</span>'}
      <b>${s.time}</b><span>${s.name}</span><i>${s.status === 'taken' ? '✓' : ''}</i>`;
    card.addEventListener('click', () => speak(`${s.time}. ${s.name} ${s.dose || ''}`));
    box.appendChild(card);
  });
}

// Only ring for doses from the last 3 hours; older ones just stay on the cards.
const LATE_LIMIT_MIN = 180;

function minutesLate(time) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() - (h * 60 + m);
}

function checkReminders() {
  if (state.reminder || state.mode === 'confirm' || state.mode === 'confirmMeds') return;
  const due = state.today.find((s) => s.status === 'due' && minutesLate(s.time) >= 0 && minutesLate(s.time) <= LATE_LIMIT_MIN && shouldRemind(s));
  if (due) startReminder(due);
}

function shouldRemind(slot) {
  const info = state.reminderShown[slotKey(slot)];
  if (!info) return true;
  return Date.now() - info.lastAt >= REPEAT_MS;
}

async function startReminder(slot) {
  const key = slotKey(slot);
  const info = state.reminderShown[key] || { count: 0, lastAt: 0 };
  if (info.count >= MAX_REMINDS) return markMissed(slot);
  state.reminderShown[key] = { count: info.count + 1, lastAt: Date.now() };
  state.reminder = slot;
  $('reminderPhoto').src = slot.photo || '';
  $('reminderPhoto').classList.toggle('hidden', !slot.photo);
  $('reminderName').textContent = `${slot.name} ${slot.dose || ''}`;
  $('reminderNote').textContent = slot.note || '';
  show('reminderOverlay', true);
  if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
  await speak(say('reminder', slot.name));
}

async function onReminderAnswer(text) {
  const { intent } = await post('/api/intent', { text });
  const { answer } = await post('/api/yesno', { text });
  if (intent === 'DONE' || answer === 'yes') return markTaken();
  await speak(say('reminder', state.reminder.name));
}

async function markTaken() {
  const s = state.reminder;
  await post('/api/doses', { medicineId: s.medicineId, date: todayStr(), time: s.time, status: 'taken' });
  state.reminder = null;
  show('reminderOverlay', false);
  state.mode = 'feeling';
  await refreshToday();
  await speak(say('doneOk'));
}

async function markMissed(slot) {
  await post('/api/doses', { medicineId: slot.medicineId, date: todayStr(), time: slot.time, status: 'missed' });
  await post('/api/alerts', { text: `${state.record.patient.name} did not take ${slot.name} (${slot.time}).` });
  await refreshToday();
  await speak(say('missed'));
}

async function markLatestDue() {
  const due = state.today.filter((s) => s.status === 'due' && s.time <= nowHHMM()).pop();
  if (!due) return speak(say('nothingDue'));
  state.reminder = due;
  return markTaken();
}

// Reminder closed without an answer: it comes back after 5 minutes.
function snoozeReminder() {
  state.reminder = null;
  show('reminderOverlay', false);
}

// ---------- emergency ----------

async function emergency() {
  const phone = state.record.patient.familyPhone || (state.record.patient.emergencyNumbers || [])[0] || '108';
  await speak(say('emergency'));
  window.location.href = `tel:${phone}`;
}

// ---------- setup ----------

async function loadRecord() {
  state.record = await api('/api/record');
  Voice.setLanguage(lang());
  document.documentElement.lang = lang().slice(0, 2);
}

function bindMic() {
  const mic = $('mic');
  const start = (e) => {
    e.preventDefault();
    mic.classList.add('listening');
    Voice.start();
  };
  const stop = (e) => {
    e.preventDefault();
    Voice.stop();
  };
  mic.addEventListener('pointerdown', start);
  mic.addEventListener('pointerup', stop);
  mic.addEventListener('pointerleave', stop);
}

// ---------- hands-free: just say "Mitra" ----------

const HANDS_FREE_KEY = 'mitra-hands-free';

function rememberHandsFree(on) {
  try { localStorage.setItem(HANDS_FREE_KEY, on ? '1' : '0'); } catch (err) { /* storage not available */ }
}

function savedHandsFree() {
  try { return localStorage.getItem(HANDS_FREE_KEY) === '1'; } catch (err) { return false; }
}

function setHandsFree(on) {
  const btn = $('handsFree');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  rememberHandsFree(on);
  if (!on) return Voice.stopHandsFree();
  Voice.startHandsFree({
    // Answers like "yes" or "done" need no wake word while Mitra is waiting for them.
    needAnswer: () => state.mode === 'confirm' || state.mode === 'confirmMeds' || Boolean(state.reminder),
    onArmed: () => { $('mic').classList.add('listening'); setStatus('…'); }
  });
}

function bindHandsFree() {
  const btn = $('handsFree');
  if (!Voice.handsFreeSupported()) return btn.classList.add('hidden');
  btn.onclick = () => setHandsFree(!btn.classList.contains('on'));
  if (savedHandsFree()) setHandsFree(true);
}

function bindButtons() {
  $('confirmYes').onclick = confirmYes;
  $('confirmNo').onclick = confirmNo;
  $('reminderDone').onclick = markTaken;
  $('reminderOverlay').addEventListener('click', (e) => { if (e.target.id === 'reminderOverlay') snoozeReminder(); });
  $('doctorClose').onclick = () => show('doctorOverlay', false);
  $('doctorRepeat').onclick = () => speakParts(state.shareParts);
  $('rxClose').onclick = () => show('rxOverlay', false);
  $('typeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('typeInput').value;
    $('typeInput').value = '';
    handleSpeech(text);
  });
}

async function init() {
  const config = await api('/api/config');
  state.sarvam = Boolean(config.sarvam);
  await loadRecord();
  Voice.setup({ sarvam: config.sarvam, onText: handleSpeech, language: lang() });
  bindMic();
  bindButtons();
  bindHandsFree();
  if (!Voice.supported()) setStatus('Voice not supported in this browser. Use Chrome. ⌨');
  await refreshToday();
  setInterval(refreshToday, 20 * 1000);
}

init();
