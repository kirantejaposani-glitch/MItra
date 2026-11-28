// Builds the short summary Mitra speaks to the doctor, and the
// one-page record the doctor sees after scanning the QR code.
// Mitra only repeats what the patient and family recorded. It never diagnoses.

const { sarvamChat } = require('./chat');
const { normalise, isSmallTalk } = require('./intent');

const DAY_MS = 24 * 60 * 60 * 1000;
const EN = 'en-IN';

function daysAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
  if (d <= 0) return 'Today';
  if (d === 1) return 'Yesterday';
  return `${d} days ago`;
}

function recentSymptoms(db, days) {
  const since = Date.now() - days * DAY_MS;
  return db.symptoms
    .filter((s) => new Date(s.at).getTime() >= since)
    .filter((s) => !isSmallTalk(normalise(s.text)))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

function activeMedicines(db) {
  return db.medicines.filter((m) => !m.stopped);
}

function adherence(db, days) {
  const since = Date.now() - days * DAY_MS;
  const logs = db.doseLog.filter((l) => new Date(l.at).getTime() >= since);
  const taken = logs.filter((l) => l.status === 'taken').length;
  const missed = logs.filter((l) => l.status === 'missed').length;
  return { taken, missed };
}

function openingSentence(db) {
  const p = db.patient;
  return `Hello doctor. I am Mitra, speaking for ${p.name}${p.age ? `, age ${p.age}` : ''}.`;
}

// Medicines, missed doses, tests, last visit, and the QR request.
function closingSentences(db) {
  const out = [];
  const meds = activeMedicines(db);
  if (meds.length) {
    const list = meds.map((m) => `${m.name}${m.dose ? ` ${m.dose}` : ''} ${m.times.length ? `at ${m.times.join(' and ')}` : `only when needed (${m.note || 'as advised'})`}`).join('; ');
    out.push(`She is currently taking: ${list}.`);
  }
  const a = adherence(db, 14);
  if (a.taken + a.missed > 0) out.push(`In the last two weeks she took ${a.taken} of ${a.taken + a.missed} doses.`);
  const tests = db.documents.filter((d) => d.kind === 'test' || d.kind === 'xray');
  if (tests.length) out.push(`There are ${tests.length} test reports and scans in her record. Please check them before ordering new tests.`);
  if (db.visits.length) {
    const last = db.visits[db.visits.length - 1];
    out.push(`Her last visit was to ${last.doctor || 'a doctor'}${last.place ? ` at ${last.place}` : ''}, ${daysAgo(last.at).toLowerCase()}.`);
  }
  out.push('Please scan the QR code on my screen to see her full record and add your prescription.');
  return out;
}

// Spoken in parts: Mitra's sentences in English, her own words in her language.
function spokenParts(db) {
  const lang = db.patient.language || 'te-IN';
  const parts = [{ lang: EN, text: openingSentence(db) }];
  const symptoms = recentSymptoms(db, 30).slice(0, 5);
  if (!symptoms.length) parts.push({ lang: EN, text: 'She has not recorded any symptoms with me recently.' });
  if (symptoms.length) parts.push({ lang: EN, text: 'In the last month she told me these things, in her own words.' });
  symptoms.forEach((s) => {
    parts.push({ lang: EN, text: `${daysAgo(s.at)}:` });
    parts.push({ lang, text: s.text });
  });
  closingSentences(db).forEach((text) => parts.push({ lang: EN, text }));
  return parts;
}

// One block of text, shown on screen.
function spokenSummary(db) {
  return spokenParts(db).map((p) => p.text).join(' ');
}

// With a Sarvam key: one natural spoken summary in English, written by Sarvam's
// model from the recorded facts only (her Telugu/Hindi words translated).
const DOCTOR_PROMPT = [
  'You are Mitra, a voice assistant speaking out loud to a doctor on behalf of an elderly patient.',
  'Using ONLY the facts given, speak a warm, natural summary in simple English, at most 100 words.',
  'Translate her own words into English. Say how long each complaint has lasted, if known.',
  'Then her current medicines, any missed doses, test reports in the record, and her last doctor visit.',
  'Do not diagnose. Do not suggest treatment. Do not add anything that is not in the facts.',
  'Write flowing sentences for speech: no lists, no headings, no markdown, no times like 08:00 (say 8 in the morning).',
  'End with: Please scan the QR code to see her full record and add your prescription.'
].join('\n');

function factsForDoctor(db) {
  const now = new Date();
  return JSON.stringify({
    today: now.toDateString(),
    patient: { name: db.patient.callName || db.patient.name, age: db.patient.age, knownConditions: db.patient.conditions, allergies: db.patient.allergies },
    sheToldMitra: recentSymptoms(db, 30).slice(0, 12).map((s) => ({ when: daysAgo(s.at), words: s.text })),
    currentMedicines: activeMedicines(db).map((m) => ({ name: m.name, dose: m.dose, times: m.times, days: m.days, note: m.note })),
    dosesLast14Days: adherence(db, 14),
    testReports: db.documents.filter((d) => d.kind === 'test' || d.kind === 'xray').map((d) => ({ kind: d.kind, note: d.note, when: daysAgo(d.at) })),
    visits: db.visits.slice(-3).map((v) => ({ doctor: v.doctor, place: v.place, when: daysAgo(v.at) }))
  });
}

async function doctorSummary(db) {
  const answer = await sarvamChat(DOCTOR_PROMPT, factsForDoctor(db), 'doctor summary').catch(() => null);
  const text = answer && answer.content && !answer.content.trim().startsWith('{') ? answer.content : '';
  if (text) return { text, parts: [{ lang: EN, text }], source: 'sarvam' };
  const parts = spokenParts(db);
  return { text: parts.map((p) => p.text).join(' '), parts, source: 'rules' };
}

// Short daily update for the family (WhatsApp).
function dailyUpdate(db, date) {
  const p = db.patient;
  const who = p.callName || p.name || 'Amma';
  const lines = [`Mitra update for ${who}, ${new Date().toDateString()}:`];
  const meds = db.medicines.filter((m) => !m.stopped);
  const logs = db.doseLog.filter((l) => l.date === date);
  meds.forEach((m) => m.times.forEach((t) => {
    const l = logs.find((x) => x.medicineId === m.id && x.time === t);
    const status = l ? (l.status === 'taken' ? '✅ taken' : '❌ missed') : '⏳ not yet';
    lines.push(`• ${m.name} ${t}: ${status}`);
  }));
  const today = db.symptoms.filter((s) => s.at.slice(0, 10) === date || new Date(s.at).toLocaleDateString('en-CA') === date);
  if (today.length) lines.push(`She told Mitra: ${today.map((s) => `"${s.text}"`).join('; ')}`);
  const alerts = db.alerts.filter((a) => new Date(a.at).toLocaleDateString('en-CA') === date);
  if (alerts.length) lines.push(`Alerts: ${alerts.map((a) => a.text).join('; ')}`);
  if (lines.length === 1) lines.push('No medicines or notes recorded today.');
  return lines.join('\n');
}

// The full record for the doctor page.
function fullRecord(db) {
  return {
    patient: db.patient,
    symptoms: recentSymptoms(db, 365),
    medicines: activeMedicines(db),
    documents: [...db.documents].sort((a, b) => new Date(b.at) - new Date(a.at)),
    visits: [...db.visits].sort((a, b) => new Date(b.at) - new Date(a.at)),
    adherence: adherence(db, 14),
    spoken: spokenSummary(db)
  };
}

module.exports = { spokenSummary, spokenParts, doctorSummary, fullRecord, dailyUpdate, recentSymptoms, adherence };
