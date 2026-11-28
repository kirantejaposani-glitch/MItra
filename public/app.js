// Mitra patient screen: one button, voice in, voice out.
const $ = (id) => document.getElementById(id);

// What Mitra says, in the patient's language.
const PHRASES = {
  'te-IN': {
    allDone: 'ఈరోజు మందులు అన్నీ అయిపోయాయి',
    nextLabel: 'తర్వాత',
    liveOn: 'మాట్లాడండి, నేను వింటున్నాను. ముగించాలంటే మళ్ళీ నొక్కండి.',
    liveOff: 'సరే, తర్వాత మాట్లాడుకుందాం.',
    hold: 'ఆఁ, ఒక్క నిమిషం.',
    undone: 'సరే, అది తీసేశాను.',
    nothingToUndo: 'తీసేయడానికి ఏమీ లేదు.',
    hello: 'నమస్కారం {name}. చెప్పండి, నేను వింటున్నాను.',
    medsHeard: 'మందులు: {x}. సరేనా?',
    medsSaved: 'మందులు సేవ్ చేశాను. సమయానికి గుర్తు చేస్తాను.',
    confirm: 'మీరు చెప్పింది: {x}. సరేనా?',
    saved: 'సేవ్ చేశాను.',
    again: 'సరే, మళ్ళీ చెప్పండి.',
    notHeard: 'వినిపించలేదు. ఫోన్ దగ్గరగా మళ్ళీ చెప్పండి.',
    reminder: '{name}, {x} వేసుకునే సమయం అయ్యింది. ఈ మాత్ర.',
    doneOk: 'బాగుంది {name}. ఈ రోజు మీ ఆరోగ్యం ఎలా ఉంది?',
    okay: 'సరే {name}.',
    remindDoctor: 'సరే {name}, డాక్టర్ గారి దగ్గరికి వెళ్ళినప్పుడు ఇది గుర్తు చేస్తాను.',
    familyTold: 'మీ కుటుంబానికి తెలియజేస్తున్నాను.',
    showRx: 'డాక్టర్ చీటీ ఇదిగో. షాపు వారికి చూపించండి.',
    noRx: 'ఇంకా చీటీ లేదు.',
    meds: 'మీ మందులు: {x}',
    noMeds: 'ఇంకా మందులు నమోదు కాలేదు.',
    emergency: 'మీ కుటుంబానికి ఫోన్ చేస్తున్నాను.',
    nothingDue: 'ఇప్పుడు వేసుకోవాల్సిన మాత్ర లేదు.',
    missed: 'మాత్ర వేసుకోలేదు. కుటుంబానికి తెలియజేశాను.'
  },
  'hi-IN': {
    allDone: 'आज की सारी दवाइयाँ हो गईं',
    nextLabel: 'इसके बाद',
    liveOn: 'बोलिए, मैं सुन रहा हूँ. खत्म करने के लिए फिर दबाइए.',
    liveOff: 'ठीक है, बाद में बात करते हैं.',
    hold: 'हाँ, एक मिनट.',
    undone: 'ठीक है, वो हटा दिया.',
    nothingToUndo: 'हटाने के लिए कुछ नहीं है.',
    hello: 'नमस्ते {name}. बोलिए, मैं सुन रहा हूँ.',
    medsHeard: 'दवाइयाँ: {x}. ठीक है?',
    medsSaved: 'दवाइयाँ सेव कर लीं. समय पर याद दिलाऊँगा.',
    confirm: 'आपने कहा: {x}. ठीक है?',
    saved: 'सेव कर लिया.',
    again: 'ठीक है, फिर से बोलिए.',
    notHeard: 'सुनाई नहीं दिया. फ़ोन के पास फिर से बोलिए.',
    reminder: '{name}, {x} लेने का समय हो गया. यह वाली गोली.',
    doneOk: 'बहुत अच्छा {name}. आज तबीयत कैसी है?',
    okay: 'ठीक है {name}.',
    remindDoctor: 'ठीक है {name}, अगली बार डॉक्टर के पास जाने पर याद दिलाऊँगा.',
    familyTold: 'आपके परिवार को बता रहा हूँ.',
    showRx: 'यह रहा डॉक्टर का पर्चा. दुकान वाले को दिखाइए.',
    noRx: 'अभी कोई पर्चा नहीं है.',
    meds: 'आपकी दवाइयाँ: {x}',
    noMeds: 'अभी कोई दवा दर्ज नहीं है.',
    emergency: 'आपके परिवार को फ़ोन कर रहा हूँ.',
    nothingDue: 'अभी कोई दवा लेनी नहीं है.',
    missed: 'दवा नहीं ली गई. परिवार को बता दिया.'
  },
  'en-IN': {
    allDone: 'All of today\'s medicines are done',
    nextLabel: 'Next',
    liveOn: 'Talk to me, I am listening. Tap again to end.',
    liveOff: 'Okay, talk to you later.',
    hold: 'Hmm, one moment.',
    undone: 'Okay, I removed that.',
    nothingToUndo: 'There is nothing to remove.',
    hello: 'Hello {name}. Tell me, I am listening.',
    medsHeard: 'Medicines: {x}. Is that right?',
    medsSaved: 'Medicines saved. I will remind you on time.',
    confirm: 'I heard: {x}. Is that right?',
    saved: 'Saved.',
    again: 'Okay, please say it again.',
    notHeard: 'I could not hear you. Please say it again close to the phone.',
    reminder: '{name}, it is time to take {x}. This tablet.',
    doneOk: 'Good, {name}. How are you feeling today?',
    okay: 'Okay, {name}.',
    remindDoctor: 'Okay {name}, I will remind the doctor at your next visit.',
    familyTold: 'I am telling your family now.',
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
const DEFAULT_CALL = { 'te-IN': 'అమ్మా', 'hi-IN': 'अम्मा', 'en-IN': 'Amma' };

function callName() {
  const p = state.record && state.record.patient;
  return (p && p.callName) || DEFAULT_CALL[lang()] || 'Amma';
}

function say(key, x) {
  const p = PHRASES[lang()] || PHRASES['en-IN'];
  return (p[key] || '').replace('{x}', x || '').replace('{name}', callName());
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
  if (document.hidden) return; // another page is in front: show, do not talk over it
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
  if (state.mode === 'feeling') {
    state.mode = 'idle';
    if (state.sarvam) return converse(text, 'NOTE', null, 'checkin');
    return askConfirm(text);
  }
  const { intent } = await post('/api/intent', { text });
  if (intent === 'DOCTOR_MODE') return openDoctor();
  if (intent === 'SHOW_PRESCRIPTION') return openPrescription();
  if (intent === 'LIST_MEDICINES' && !state.sarvam) return listMedicines();
  if (intent === 'EMERGENCY') return emergency();
  if (intent === 'UNDO') return undoLastNote();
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

// If the AI takes more than a moment, Mitra says a short natural filler so she knows it heard her.
// A different one each time; a second one if the wait is long.
const HOLDS = {
  'te-IN': ['ఆఁ, ఒక్క నిమిషం…', 'నాకు అర్థమైంది ఏంటంటే…', 'మీరు చెప్తున్నది ఏంటంటే…', 'నాకు వినబడింది ఏంటంటే…', 'సరే, చెప్తాను…', 'ఆఁ, ఆలోచిస్తున్నాను…'],
  'hi-IN': ['हाँ, एक मिनट…', 'मैं समझा कि…', 'आप कह रहे हैं कि…', 'मैंने सुना कि…', 'ठीक है, बताता हूँ…'],
  'en-IN': ['Hmm, one moment…', 'So what I understood is…', 'What you are saying is…', 'Okay, let me tell you…']
};
const HOLDS_LONG = { 'te-IN': 'ఇంకొక్క క్షణం…', 'hi-IN': 'बस एक पल और…', 'en-IN': 'Just a moment more…' };
const HOLD_AFTER_MS = 1200;
const HOLD_AGAIN_MS = 6000;
let lastHold = '';

function pickHold() {
  const list = HOLDS[lang()] || HOLDS['en-IN'];
  const choices = list.filter((h) => h !== lastHold);
  lastHold = choices[Math.floor(Math.random() * choices.length)];
  return lastHold;
}

async function converse(text, intent, pendingNote, context) {
  setStatus('…');
  $('mic').classList.add('listening');
  let holding = null;
  const timer = setTimeout(() => { holding = Voice.speak(pickHold(), lang()); }, HOLD_AFTER_MS);
  const timer2 = setTimeout(() => {
    holding = Promise.resolve(holding).then(() => Voice.speak(HOLDS_LONG[lang()] || HOLDS_LONG['en-IN'], lang()));
  }, HOLD_AGAIN_MS);
  const out = await post('/api/talk', { text, history: state.history, pendingNote, context }).catch(() => ({ ok: false }));
  clearTimeout(timer);
  clearTimeout(timer2);
  if (holding) await holding;
  $('mic').classList.remove('listening');
  if (!out.ok) return fallbackReply(text, intent);
  remember('user', text);
  remember('assistant', out.reply);
  if (out.action === 'save_note' && pendingNote) return saveNote(pendingNote, out.reply);
  if (out.action === 'skip_note') return speak(out.reply);
  if (out.action === 'emergency') return emergency();
  if (out.action === 'doctor') return openDoctor();
  if (out.action === 'prescription') return openPrescription();
  if (out.importance === 'urgent' && out.note) return urgent(out.note, out.reply);
  // Worth telling the doctor: Mitra has asked her by voice; saved only if she agrees.
  if (out.importance === 'doctor' && out.note) return askVoiceConfirm(out.note, out.reply);
  await speak(out.reply);
}

async function saveNote(note, reply) {
  await post('/api/symptoms', { text: note });
  await speak(reply || say('saved'));
}

// Voice-only question (no popup): "Shall I remind the doctor about this?"
async function askVoiceConfirm(note, reply) {
  state.mode = 'confirm';
  state.pending = note;
  state.pendingFromAi = true;
  state.unclearCount = 0;
  await speak(reply);
}

// Urgent: save it, tell the family, and offer to call them.
async function urgent(note, reply) {
  await post('/api/symptoms', { text: note });
  const alert = await post('/api/alerts', { level: 'urgent', text: `${state.record.patient.callName || state.record.patient.name}: "${note}"` });
  showFamilyContacts(alert.to || [], `URGENT from Mitra: ${note}`);
  await speak(reply || say('familyTold'));
}

// Big buttons to call or WhatsApp the family members chosen for this kind of alert.
function showFamilyContacts(to, message) {
  const box = $('alertContacts');
  box.innerHTML = '';
  const list = to.length ? to : [{ name: 'Family', phone: state.record.patient.familyPhone }].filter((c) => c.phone);
  list.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<a class="call" href="tel:${c.phone}">📞 ${c.name}</a>
      <a class="call wa" target="_blank" href="https://wa.me/${c.phone.replace(/^0/, '91').replace(/^(\d{10})$/, '91$1')}?text=${encodeURIComponent(message)}">WhatsApp</a>`;
    box.appendChild(row);
  });
  show('alertOverlay', true);
}

// "That's wrong, remove it": deletes the last thing she told Mitra.
async function undoLastNote() {
  const out = await api('/api/symptoms/last', { method: 'DELETE' });
  await speak(out.removed ? say('undone') : say('nothingToUndo'));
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
  // Not a clear yes or no: let the AI understand her answer.
  if (state.sarvam && state.mode === 'confirm') {
    const pending = state.pending;
    state.mode = 'idle';
    state.pending = '';
    show('confirmOverlay', false);
    return converse(text, 'NOTE', pending);
  }
  state.unclearCount += 1;
  if (state.unclearCount >= 2) return confirmNo();
  if (state.mode === 'confirmMeds') return speak(say('medsHeard', spokenMeds()));
  await speak(say('confirm', state.pending));
}

// Spoken prescription: work out the schedule, read it back, save after "yes".
// Times are spoken the way people say them ("సాయంత్రం ఆరు గంటలకు"), see speaktime.js.
const DAYS_WORD = { 'te-IN': 'రోజులు', 'hi-IN': 'दिन', 'en-IN': 'days' };

function spokenTime(t) {
  return speakTime(t, lang());
}

function describeMedicine(m, spoken) {
  const times = spoken ? m.times.map(spokenTime).join(', ') : m.times.join(', ');
  const days = m.days ? `${m.days} ${spoken ? DAYS_WORD[lang()] || 'days' : 'days'}` : '';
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
  const fromAi = state.pendingFromAi;
  state.pendingFromAi = false;
  await post('/api/symptoms', { text: state.pending });
  state.mode = 'idle';
  state.pending = '';
  show('confirmOverlay', false);
  await speak(fromAi ? say('remindDoctor') : say('saved'));
}

async function confirmNo() {
  const fromAi = state.pendingFromAi;
  state.mode = 'idle';
  state.pending = '';
  state.pendingMeds = [];
  state.pendingFromAi = false;
  show('confirmOverlay', false);
  await speak(fromAi ? say('okay') : say('again'));
}

// ---------- doctor ----------

async function fillDoctorCard() {
  await loadRecord();
  $('doctorCard').innerHTML = HealthCard.render(state.record);
}

// Shows the doctor her summary, prescription and QR at once (no waiting for the AI).
async function showDoctorScreen() {
  if (!$('doctorOverlay').classList.contains('hidden')) return; // already showing
  $('doctorSummary').textContent = '';
  if (state.record) $('doctorCard').innerHTML = HealthCard.render(state.record);
  show('doctorOverlay', true);
  const [share] = await Promise.all([post('/api/share?quick=1'), fillDoctorCard()]);
  $('doctorQr').src = share.qr;
  $('doctorLink').href = share.url;
  $('doctorExpiry').textContent = `Valid until ${new Date(share.expiresAt).toLocaleTimeString()}`;
}

async function showPrescriptionScreen() {
  await loadRecord();
  const rx = state.record.documents.find((d) => d.kind === 'prescription');
  $('rxPhoto').src = rx ? rx.file : '';
  $('rxPhoto').classList.toggle('hidden', !rx);
  $('rxEmpty').textContent = rx ? '' : say('noRx');
  renderPharmacistPhotos();
  show('rxOverlay', true);
}

async function openDoctor() {
  await showDoctorScreen();
  // The spoken summary is written by the AI in the background, then read out.
  const sum = await api('/api/doctor-summary').catch(() => null);
  if (!sum || $('doctorOverlay').classList.contains('hidden')) return;
  $('doctorSummary').textContent = sum.spoken;
  state.shareParts = sum.parts;
  await speakParts(sum.parts);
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
  const list = meds.filter((m) => m.times.length).map((m) => `${m.name}, ${m.times.map(spokenTime).join(', ')}`).join('. ');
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

// Her screen shows only what she must take NEXT: one time, its 1 or 2 tablets.
// When those are done, it moves on to the next time on its own.
function nextGroup() {
  const pending = state.today.filter((s) => s.status === 'due' && minutesLate(s.time) <= LATE_LIMIT_MIN);
  if (!pending.length) return null;
  const time = pending[0].time;
  const later = pending.find((s) => s.time !== time);
  return { time, slots: state.today.filter((s) => s.time === time), after: later ? later.time : '' };
}

function clockLabel(t) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

function renderToday() {
  const box = $('today');
  box.innerHTML = '';
  const group = nextGroup();
  if (!group) {
    box.innerHTML = state.today.length ? `<div class="next-done">✓ ${say('allDone')}</div>` : '';
    return;
  }
  const card = document.createElement('button');
  card.className = 'next-dose';
  card.innerHTML = `
    <div class="next-time"><b>${clockLabel(group.time)}</b><span>${spokenTime(group.time)}</span></div>
    <div class="next-pills">${group.slots.map((s) => `
      <div class="next-pill ${s.status}">
        ${s.photo ? `<img src="${s.photo}" alt="">` : '<span class="pill">💊</span>'}
        <span>${s.name}</span>${s.status === 'taken' ? '<i>✓</i>' : ''}
      </div>`).join('')}</div>
    ${group.after ? `<div class="next-after">${say('nextLabel')}: ${clockLabel(group.after)}</div>` : ''}`;
  card.addEventListener('click', () => speak(`${spokenTime(group.time)}. ${group.slots.map((s) => `${s.name} ${s.note || ''}`).join('. ')}`));
  box.appendChild(card);
}

// Only ring for doses from the last 90 minutes; older ones are left for the family to see.
const LATE_LIMIT_MIN = 90;

function minutesLate(time) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() - (h * 60 + m);
}

// Rings only for the dose shown on her screen, once its time has come.
function checkReminders() {
  if (state.reminder || state.mode === 'confirm' || state.mode === 'confirmMeds') return;
  const group = nextGroup();
  if (!group || minutesLate(group.time) < 0) return;
  const due = group.slots.find((s) => s.status === 'due' && shouldRemind(s));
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
  if (Live.active()) return; // she is talking with Mitra: show it, do not speak over it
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
  const who = state.record.patient.callName || state.record.patient.name;
  await post('/api/alerts', { level: 'missed', text: `${who} did not take ${slot.name} (${slot.time}).` });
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

// ---------- live conversation (voice engine running) ----------

let liveSince = Date.now();
let livePoll = null;

async function toggleLive() {
  if (Live.active()) {
    Live.stop();
    return liveEnded();
  }
  liveSince = Date.now();
  Voice.stopHandsFree();
  await Live.start((s) => {
    if (s === 'live') {
      $('mic').classList.add('listening');
      setStatus(say('liveOn'));
      if (!orbFrame) orbFrame = requestAnimationFrame(animateOrb);
    }
    if (s === 'connecting') setStatus('…');
    if (s === 'ended') liveEnded();
  }).catch(() => { setStatus('…'); resumeWakeWord(); });
  clearInterval(livePoll);
  livePoll = setInterval(pollLiveEvents, 1500);
}

// The orb follows the voices: it swells when she speaks, and dances when Mitra speaks.
let orbFrame = 0;
let orbLevel = 0;

function animateOrb() {
  const mic = $('mic');
  if (!Live.active()) {
    mic.style.setProperty('--lvl', 0);
    mic.classList.remove('speaking');
    orbFrame = 0;
    return;
  }
  const l = Live.levels();
  orbLevel = orbLevel * 0.7 + Math.max(l.her, l.mitra) * 0.3;
  mic.style.setProperty('--lvl', orbLevel.toFixed(3));
  mic.classList.toggle('speaking', l.mitra > 0.08 && l.mitra >= l.her);
  orbFrame = requestAnimationFrame(animateOrb);
}

function liveEnded() {
  clearInterval(livePoll);
  $('mic').classList.remove('listening');
  setStatus(say('liveOff'));
  refreshToday();
  // Conversation over: listen for "Mitra" again.
  setTimeout(resumeWakeWord, 1500);
}

function resumeWakeWord() {
  if ($('handsFree').classList.contains('on') && !Live.active() && !document.hidden) setHandsFree(true);
}

// What Mitra decided during the conversation: show the doctor QR, the prescription, call buttons...
async function pollLiveEvents() {
  const out = await api(`/api/voice/events?since=${liveSince}`).catch(() => ({ events: [] }));
  for (const e of out.events) {
    liveSince = Math.max(liveSince, e.id);
    if (e.type === 'refresh') { await loadRecord(); refreshToday(); }
    if (e.type === 'doctor') await showDoctorScreen();
    if (e.type === 'prescription') await showPrescriptionScreen();
    if (e.type === 'urgent') showFamilyContacts(e.to || [], `URGENT from Mitra: ${e.note}`);
    if (e.type === 'emergency') emergency();
    if (e.type === 'ended' && Live.active()) { Live.stop(); liveEnded(); }
  }
}

function bindMic() {
  const mic = $('mic');
  if (state.live) {
    // Live mode: tap once to start talking, tap again to end. No holding.
    mic.addEventListener('click', (e) => { e.preventDefault(); toggleLive(); });
    return;
  }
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
  try {
    const v = localStorage.getItem(HANDS_FREE_KEY);
    return v === '1' || (v === null && state.live); // live mode: on unless turned off
  } catch (err) { return Boolean(state.live); }
}

function setHandsFree(on) {
  const btn = $('handsFree');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  rememberHandsFree(on);
  if (!on) return Voice.stopHandsFree();
  if (state.live) {
    // Saying "Mitra" starts a live conversation; inside it no wake word is needed.
    return Voice.startHandsFree({ onWake: () => { if (!Live.active()) toggleLive(); } });
  }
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
  // Only listen while this screen is in front, so it never answers someone using another page.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return Voice.stopHandsFree();
    if (btn.classList.contains('on') && !Live.active()) setHandsFree(true);
  });
}

function bindButtons() {
  $('confirmYes').onclick = confirmYes;
  $('confirmNo').onclick = confirmNo;
  $('reminderDone').onclick = markTaken;
  $('reminderOverlay').addEventListener('click', (e) => { if (e.target.id === 'reminderOverlay') snoozeReminder(); });
  $('doctorClose').onclick = () => show('doctorOverlay', false);
  $('doctorCloseTop').onclick = () => show('doctorOverlay', false);
  $('doctorRepeat').onclick = () => speakParts(state.shareParts);
  $('rxClose').onclick = () => show('rxOverlay', false);
  $('alertClose').onclick = () => show('alertOverlay', false);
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
  state.live = Boolean(config.live);
  await loadRecord();
  Voice.setup({ sarvam: config.sarvam, onText: handleSpeech, language: lang() });
  bindMic();
  bindButtons();
  bindHandsFree();
  if (state.sarvam) {
    [...(HOLDS[lang()] || []), HOLDS_LONG[lang()], say('saved'), say('okay')].forEach((t) => Voice.prefetch(t, lang()));
  }
  if (!Voice.supported()) setStatus('Voice not supported in this browser. Use Chrome. ⌨');
  await refreshToday();
  setInterval(refreshToday, 20 * 1000);
}

init();
