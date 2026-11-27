// Builds the short summary Mitra speaks to the doctor, and the
// one-page record the doctor sees after scanning the QR code.
// Mitra only repeats what the patient and family recorded. It never diagnoses.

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
    const list = meds.map((m) => `${m.name}${m.dose ? ` ${m.dose}` : ''} at ${m.times.join(' and ')}`).join('; ');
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

module.exports = { spokenSummary, spokenParts, fullRecord, recentSymptoms, adherence };
