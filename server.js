// Mitra server. Starts with no secret keys.
// Optional: SARVAM_API_KEY for better Indian-language speech.

// Read optional settings from a .env file next to this file, if there is one.
// (Docker passes them in directly; this is for running with "npm start".)
(function loadEnvFile() {
  const fs = require('fs');
  const file = require('path').join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) return;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
})();

const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const store = require('./src/store');
const sarvam = require('./src/sarvam');
const { detectIntent, detectYesNo } = require('./src/intent');
const { parseTimes } = require('./src/times');
const { extractMedicines } = require('./src/extract');
const { talk } = require('./src/talk');
const telegram = require('./src/telegram');
const { profileFromSpeech } = require('./src/profile');
const { interviewTurn } = require('./src/interview');
const { liveContext, classifyTurn } = require('./src/live');

const VOICE_URL = process.env.VOICE_URL || 'http://localhost:7860';
const { doctorSummary, fullRecord, dailyUpdate } = require('./src/summary');

const PORT = Number(process.env.PORT || 3000);
const SHARE_MINUTES = Number(process.env.SHARE_MINUTES || 15);
const PUBLIC_URL = process.env.PUBLIC_URL || '';

// Dates in the server's local time zone (set TZ=Asia/Kolkata in Docker).
function localDate() {
  return new Date().toLocaleDateString('en-CA');
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(store.UPLOAD_DIR));

const upload = multer({
  storage: multer.diskStorage({
    destination: store.UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${store.newId()}${path.extname(file.originalname || '.jpg')}`)
  }),
  limits: { fileSize: 15 * 1024 * 1024 }
});
const audioUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// ---------- config and record ----------

app.get('/api/config', async (req, res) => {
  res.json({ sarvam: sarvam.hasKey(), shareMinutes: SHARE_MINUTES, live: sarvam.hasKey() && await voiceEngineUp() });
});

// ---------- live voice (voice/bot.py, Pipecat + Sarvam) ----------

async function voiceEngineUp() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 800);
  const res = await fetch(`${VOICE_URL}/status`, { signal: ctrl.signal }).catch(() => null);
  clearTimeout(timer);
  return Boolean(res && res.ok);
}

// Her screen sends its WebRTC offer here; we pass it to the voice engine (same origin for the browser).
app.all('/voice/offer', async (req, res) => {
  const out = await fetch(`${VOICE_URL}/api/offer`, {
    method: req.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req.body)
  }).catch(() => null);
  if (!out) return res.status(503).json({ error: 'Live voice engine is not running.' });
  res.status(out.status).type('application/json').send(await out.text());
});

app.get('/api/voice/context', (req, res) => res.json(liveContext(store.load())));

// The engine reports each finished exchange; we act on it and tell her screen.
const liveRecent = [];
const liveEvents = [];

function liveEvent(type, data) {
  liveEvents.push({ id: Date.now() + Math.random(), type, ...data });
  while (liveEvents.length > 50) liveEvents.shift();
}

app.post('/api/voice/turn', async (req, res) => {
  const user = String(req.body.user || '').slice(0, 1000);
  const assistant = String(req.body.assistant || '').slice(0, 1000);
  liveRecent.push({ role: 'user', content: user }, { role: 'assistant', content: assistant });
  while (liveRecent.length > 8) liveRecent.shift();
  res.json({ ok: true });
  console.log(`🗣  She: ${user}\n🤖 Mitra: ${assistant}`);
  const j = await classifyTurn(store.load(), liveRecent).catch(() => null);
  if (!j) return;
  const db = store.load();
  const who = db.patient.callName || db.patient.name;
  const note = String(j.note || '').trim();
  if (j.importance === 'urgent' && note) {
    addSymptom(note);
    const alert = store.update((d) => {
      const a = { id: store.newId(), level: 'urgent', text: `${who}: "${note}"`, at: store.now() };
      d.alerts.push(a);
      return a;
    });
    await telegram.notify('urgent', alert.text);
    const to = db.patient.contacts.filter((c) => c.urgent && c.phone).map((c) => ({ name: c.name, phone: c.phone }));
    liveEvent('urgent', { note, to });
  }
  // Every health complaint is saved automatically for the doctor (no questions asked).
  if (j.importance !== 'urgent' && j.saveNote && note) {
    addSymptom(note);
    liveEvent('refresh', {});
  }
  if (j.medicines) {
    const found = await extractMedicines(String(j.medicines));
    store.update((d) => {
      found.medicines.forEach((m) => d.medicines.push({ id: store.newId(), ...m, startDate: localDate(), photo: '', addedBy: 'voice' }));
    });
    liveEvent('refresh', {});
  }
  if (j.action === 'doctor') liveEvent('doctor', {});
  if (j.action === 'prescription') liveEvent('prescription', {});
  if (j.action === 'emergency') liveEvent('emergency', {});
});

// The engine hung up by itself (nobody spoke for a while).
app.post('/api/voice/ended', (req, res) => {
  liveEvent('ended', {});
  res.json({ ok: true });
});

// Instant actions from the voice engine (she said "doctor", "medical shop"...).
app.post('/api/voice/action', (req, res) => {
  if (['doctor', 'prescription'].includes(req.body.action)) liveEvent(req.body.action, {});
  res.json({ ok: true });
});

app.get('/api/voice/events', (req, res) => {
  const since = Number(req.query.since || 0);
  res.json({ events: liveEvents.filter((e) => e.id > since) });
});

app.get('/api/record', (req, res) => {
  res.json(fullRecord(store.load()));
});

function cleanContacts(list) {
  return (Array.isArray(list) ? list : []).slice(0, 10).map((c) => ({
    name: String(c.name || '').trim(),
    relation: String(c.relation || '').trim(),
    phone: String(c.phone || '').replace(/[^\d+]/g, ''),
    urgent: Boolean(c.urgent),
    missed: Boolean(c.missed),
    daily: Boolean(c.daily)
  })).filter((c) => c.name || c.phone);
}

app.put('/api/patient', (req, res) => {
  const allowed = ['name', 'age', 'language', 'familyName', 'familyPhone', 'emergencyNumbers', 'conditions',
    'callName', 'allergies', 'usualProblems', 'talkGuide', 'alertGuide', 'contacts', 'dailyTime'];
  if ('contacts' in req.body) req.body.contacts = cleanContacts(req.body.contacts);
  const patient = store.update((db) => {
    allowed.filter((k) => k in req.body).forEach((k) => { db.patient[k] = req.body[k]; });
    return db.patient;
  });
  res.json(patient);
});

// Family member describes her by voice -> suggested form values (not saved).
app.post('/api/patient/from-speech', async (req, res) => {
  const text = String(req.body.text || '').slice(0, 4000);
  if (!text.trim()) return res.status(400).json({ error: 'empty' });
  if (!sarvam.hasKey()) return res.status(501).json({ error: 'Needs the Sarvam key. You can still dictate into each box with Wispr Flow.' });
  const fields = await profileFromSpeech(text);
  if (!fields) return res.status(502).json({ error: 'Could not understand. Please try again.' });
  res.json({ fields });
});

// "Talk with Mitra": one interview turn. Saves what it heard straight away.
app.post('/api/family/interview', async (req, res) => {
  const text = String(req.body.text || '').slice(0, 2000);
  if (!text.trim()) return res.status(400).json({ error: 'empty' });
  if (!sarvam.hasKey()) return res.status(501).json({ error: 'Talking with Mitra needs the Sarvam key.' });
  // The model sometimes returns only its thinking; try once more before giving up.
  const turn = await interviewTurn(store.load(), text, req.body.history)
    || await interviewTurn(store.load(), text, req.body.history);
  if (!turn) return res.status(502).json({ error: 'Sorry, I did not catch that. Please say it again.' });
  store.update((db) => {
    Object.assign(db.patient, turn.fields);
    const have = new Set(db.patient.contacts.map((c) => c.phone || c.name));
    const fresh = cleanContacts(turn.contacts).filter((c) => !have.has(c.phone || c.name));
    db.patient.contacts = db.patient.contacts.concat(fresh);
  });
  let medicinesAdded = [];
  if (turn.medicines) {
    const found = await extractMedicines(turn.medicines);
    medicinesAdded = found.medicines;
    store.update((db) => {
      found.medicines.forEach((m) => db.medicines.push({ id: store.newId(), ...m, startDate: localDate(), photo: '', addedBy: 'family' }));
    });
  }
  res.json({ ...turn, medicinesAdded });
});

// Family page extras: alerts and the dose log.
app.get('/api/family', (req, res) => {
  const db = store.load();
  res.json({ alerts: [...db.alerts].reverse(), doseLog: [...db.doseLog].reverse().slice(0, 100) });
});

// Today's update for the family, to send on WhatsApp.
app.get('/api/family/update', (req, res) => {
  const db = store.load();
  res.json({ text: dailyUpdate(db, localDate()), contacts: db.patient.contacts.filter((c) => c.daily && c.phone) });
});

// Telegram: connection link, linked family members and their alert choices.
app.get('/api/telegram', (req, res) => res.json(telegram.status()));
app.put('/api/telegram', (req, res) => {
  telegram.updateChats(Array.isArray(req.body.chats) ? req.body.chats : []);
  res.json(telegram.status());
});
app.post('/api/telegram/test', async (req, res) => {
  const sent = await telegram.notify('daily', dailyUpdate(store.load(), localDate()));
  res.json({ sent });
});

// Sends the daily update once a day at the family's chosen time.
async function dailyUpdateTick() {
  if (!telegram.enabled()) return;
  const db = store.load();
  const today = localDate();
  const now = new Date().toTimeString().slice(0, 5);
  if ((db.telegram || {}).lastDaily === today || now < (db.patient.dailyTime || '20:00')) return;
  store.update((d) => { d.telegram = { ...(d.telegram || {}), lastDaily: today }; });
  await telegram.notify('daily', dailyUpdate(store.load(), today));
}

// ---------- voice understanding ----------

app.post('/api/intent', (req, res) => {
  res.json(detectIntent(req.body.text));
});

// Natural conversation through Sarvam. Answers 501 without a key, so the app
// falls back to its simple built-in replies.
app.post('/api/talk', async (req, res) => {
  const text = String(req.body.text || '').slice(0, 1000);
  if (!text.trim()) return res.status(400).json({ error: 'empty' });
  if (!sarvam.hasKey()) return res.status(501).json({ ok: false, reason: 'key not set' });
  const args = [text, req.body.history, String(req.body.pendingNote || '').slice(0, 300), req.body.context === 'checkin' ? 'checkin' : ''];
  const out = await talk(store.load(), ...args) || await talk(store.load(), ...args);
  if (!out) return res.status(502).json({ ok: false, reason: 'no reply' });
  res.json({ ok: true, ...out });
});

app.post('/api/yesno', (req, res) => {
  res.json({ answer: detectYesNo(req.body.text) });
});

app.post('/api/stt', audioUpload.single('audio'), async (req, res) => {
  if (!sarvam.hasKey()) return res.status(501).json({ ok: false, reason: 'key not set' });
  if (!req.file) return res.status(400).json({ ok: false, reason: 'no audio' });
  const out = await sarvam.speechToText(req.file.buffer, req.file.mimetype, req.body.language);
  res.status(out.ok ? 200 : 502).json(out);
});

app.post('/api/tts', async (req, res) => {
  if (!sarvam.hasKey()) return res.status(501).json({ ok: false, reason: 'key not set' });
  const out = await sarvam.textToSpeech(String(req.body.text || '').slice(0, 1500), req.body.language);
  res.status(out.ok ? 200 : 502).json(out);
});

// Open http://localhost:3000/api/voice-test in Chrome to hear Sarvam's voice directly.
app.get('/api/voice-test', async (req, res) => {
  if (!sarvam.hasKey()) return res.status(501).json({ ok: false, reason: 'key not set' });
  const lang = String(req.query.lang || 'te-IN');
  const text = String(req.query.text || 'నమస్కారం అమ్మా. నేను మిత్ర. మాత్ర వేసుకునే సమయం అయ్యింది.');
  const out = await sarvam.textToSpeech(text, lang);
  if (!out.ok) return res.status(502).json(out);
  res.type('audio/wav').send(Buffer.from(out.audioBase64, 'base64'));
});

// ---------- symptoms (things she tells Mitra) ----------

// Same note again within a day (ignoring spaces and punctuation): keep the first one.
const noteKey = (t) => String(t).toLowerCase().replace(/[\s.,!?।'"]+/g, '');

function addSymptom(text) {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  return store.update((db) => {
    const same = db.symptoms.find((x) => noteKey(x.text) === noteKey(text) && new Date(x.at).getTime() > dayAgo);
    if (same) return { ...same, duplicate: true };
    const s = { id: store.newId(), text, at: store.now() };
    db.symptoms.push(s);
    return s;
  });
}

app.post('/api/symptoms', (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'empty' });
  res.json(addSymptom(text));
});

app.delete('/api/symptoms/last', (req, res) => {
  const removed = store.update((db) => db.symptoms.pop() || null);
  res.json({ removed });
});

// ---------- medicines ----------

// Understands "after lunch", "every 12 hours", "2 times a day", "8 am" and 24-hour times.
function cleanTimes(body) {
  return parseTimes(body.times, body.note, body.name);
}

const TIMES_HELP = 'Please write when to take it, for example: "after lunch, after dinner", "every 12 hours", "2 times a day" or "8 am, 8 pm".';

app.post('/api/medicines', (req, res) => {
  const times = cleanTimes(req.body);
  if (!req.body.name || !times.length) return res.status(400).json({ error: req.body.name ? TIMES_HELP : 'Please write the medicine name.' });
  const med = store.update((db) => {
    const m = {
      id: store.newId(),
      name: String(req.body.name).trim(),
      dose: String(req.body.dose || '').trim(),
      times,
      days: parseInt(String(req.body.days || '0'), 10) || 0,
      startDate: localDate(),
      note: String(req.body.note || '').trim(),
      photo: '',
      addedBy: req.body.addedBy || 'family'
    };
    db.medicines.push(m);
    return m;
  });
  res.json(med);
});

// Spoken or typed prescription -> medicine schedules (preview only, nothing saved).
// Mitra reads the result back, and saves through /api/medicines after "yes".
app.post('/api/medicines/from-speech', async (req, res) => {
  const text = String(req.body.text || '').slice(0, 2000);
  if (!text.trim()) return res.status(400).json({ error: 'empty' });
  res.json(await extractMedicines(text));
});

app.post('/api/medicines/:id/photo', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no photo' });
  const med = store.update((db) => {
    const m = db.medicines.find((x) => x.id === req.params.id);
    if (m) m.photo = `/uploads/${req.file.filename}`;
    return m || null;
  });
  if (!med) return res.status(404).json({ error: 'medicine not found' });
  res.json(med);
});

app.delete('/api/medicines/:id', (req, res) => {
  store.update((db) => {
    const m = db.medicines.find((x) => x.id === req.params.id);
    if (m) m.stopped = true;
  });
  res.json({ ok: true });
});

// ---------- reminders and dose log ----------

function isMedicineActive(m, dateStr) {
  if (m.stopped) return false;
  if (!m.days) return true;
  const end = new Date(m.startDate);
  end.setDate(end.getDate() + m.days);
  return new Date(dateStr) < end;
}

// What is due today, with status for each slot.
app.get('/api/today', (req, res) => {
  const db = store.load();
  const date = req.query.date || localDate();
  const slots = [];
  db.medicines.filter((m) => isMedicineActive(m, date)).forEach((m) => {
    m.times.forEach((time) => {
      const log = db.doseLog.find((l) => l.medicineId === m.id && l.date === date && l.time === time);
      slots.push({ medicineId: m.id, name: m.name, dose: m.dose, photo: m.photo, note: m.note, time, status: log ? log.status : 'due' });
    });
  });
  slots.sort((a, b) => a.time.localeCompare(b.time));
  res.json({ date, slots });
});

app.post('/api/doses', (req, res) => {
  const { medicineId, date, time, status } = req.body;
  if (!['taken', 'missed'].includes(status)) return res.status(400).json({ error: 'bad status' });
  const entry = store.update((db) => {
    const existing = db.doseLog.find((l) => l.medicineId === medicineId && l.date === date && l.time === time);
    if (existing) existing.status = status;
    if (existing) return existing;
    const l = { id: store.newId(), medicineId, date, time, status, at: store.now() };
    db.doseLog.push(l);
    return l;
  });
  res.json(entry);
});

// Missed reminder: record an alert for the family. Real SMS/call needs a provider key.
app.post('/api/alerts', async (req, res) => {
  const alert = store.update((db) => {
    const level = ['urgent', 'missed'].includes(req.body.level) ? req.body.level : 'missed';
    const a = { id: store.newId(), level, text: String(req.body.text || 'Alert'), at: store.now() };
    db.alerts.push(a);
    return a;
  });
  const db = store.load();
  const to = db.patient.contacts.filter((c) => c[alert.level] && c.phone).map((c) => ({ name: c.name, phone: c.phone }));
  const telegramSent = await telegram.notify(alert.level, alert.text);
  res.json({ ...alert, to, telegramSent });
});

// ---------- documents: prescriptions, test reports, x-rays ----------

app.post('/api/documents', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  const kinds = ['prescription', 'test', 'xray', 'other'];
  const kind = kinds.includes(req.body.kind) ? req.body.kind : 'other';
  const doc = store.update((db) => {
    const d = { id: store.newId(), kind, file: `/uploads/${req.file.filename}`, note: req.body.note || '', by: req.body.by || 'family', at: store.now() };
    db.documents.push(d);
    return d;
  });
  res.json(doc);
});

app.post('/api/visits', (req, res) => {
  const visit = store.update((db) => {
    const v = { id: store.newId(), doctor: req.body.doctor || '', place: req.body.place || '', note: req.body.note || '', at: store.now() };
    db.visits.push(v);
    return v;
  });
  res.json(visit);
});

// ---------- doctor sharing (QR valid for a short time) ----------

function baseUrl(req) {
  return PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
}

app.post('/api/share', async (req, res) => {
  const token = crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + SHARE_MINUTES * 60 * 1000).toISOString();
  store.update((db) => {
    db.shares = db.shares.filter((s) => new Date(s.expiresAt) > new Date());
    db.shares.push({ token, expiresAt, createdAt: store.now() });
  });
  const url = `${baseUrl(req)}/doctor.html?t=${token}`;
  const qr = await QRCode.toDataURL(url, { width: 320, margin: 1 });
  // ?quick=1: just the QR, at once. The spoken summary comes from /api/doctor-summary.
  if (req.query.quick) return res.json({ url, qr, expiresAt });
  const summary = await doctorSummary(store.load());
  res.json({ url, qr, expiresAt, spoken: summary.text, parts: summary.parts, source: summary.source });
});

app.get('/api/doctor-summary', async (req, res) => {
  const summary = await doctorSummary(store.load());
  res.json({ spoken: summary.text, parts: summary.parts, source: summary.source });
});

function checkShare(req, res, next) {
  const db = store.load();
  const share = db.shares.find((s) => s.token === req.params.token);
  if (!share || new Date(share.expiresAt) < new Date()) return res.status(403).json({ error: 'This link has expired. Ask Mitra for a new QR code.' });
  next();
}

app.get('/api/doctor/:token', checkShare, (req, res) => {
  res.json(fullRecord(store.load()));
});

app.post('/api/doctor/:token/documents', checkShare, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  const doc = store.update((db) => {
    const d = { id: store.newId(), kind: req.body.kind || 'prescription', file: `/uploads/${req.file.filename}`, note: req.body.note || '', by: 'doctor', at: store.now() };
    db.documents.push(d);
    if (req.body.doctor) db.visits.push({ id: store.newId(), doctor: req.body.doctor, place: req.body.place || '', note: req.body.note || '', at: store.now() });
    return d;
  });
  res.json(doc);
});

app.post('/api/doctor/:token/medicines', checkShare, (req, res, next) => {
  req.body.addedBy = 'doctor';
  next();
}, (req, res) => {
  const times = cleanTimes(req.body);
  if (!req.body.name || !times.length) return res.status(400).json({ error: req.body.name ? TIMES_HELP : 'Please write the medicine name.' });
  const med = store.update((db) => {
    const m = { id: store.newId(), name: req.body.name, dose: req.body.dose || '', times, days: parseInt(String(req.body.days || '0'), 10) || 0, startDate: localDate(), note: req.body.note || '', photo: '', addedBy: 'doctor' };
    db.medicines.push(m);
    return m;
  });
  res.json(med);
});

// ---------- start ----------

// Last safety net: log unexpected errors instead of stopping Mitra.
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ ok: false, reason: 'server error' });
});
process.on('unhandledRejection', (err) => console.error('Unhandled:', err && err.message));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Mitra is running on http://localhost:${PORT}`);
    console.log(`Sarvam voice: ${sarvam.hasKey() ? 'ON' : 'key not set (using the browser voice instead)'}`);
    if (!telegram.enabled()) console.log('Telegram alerts: key not set (alerts stay on the family page)');
    telegram.poll();
    setInterval(() => dailyUpdateTick().catch((err) => console.error('Daily update:', err.message)), 60 * 1000);
  });
}

module.exports = app;
