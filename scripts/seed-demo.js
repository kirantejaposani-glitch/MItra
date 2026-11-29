// Loads Indiramma garu's SAMPLE health record for the demo:
// past history, visits, documents (sample prescriptions, X-ray report),
// current medicines with times and tablet photos.
//
//   node scripts/seed-demo.js
//
// - Makes a backup of data/db.json first.
// - Gives a CLEAN demo record: her health details, medicines, documents,
//   visits, notes and dose history are replaced by the sample ones.
//   Kept as they are: her age, family contacts, Telegram and daily-update time.
// - Adds two weeks of doses (mostly taken, two missed) and marks today's
//   earlier doses as taken, so the screen starts at the next real dose.
// - Safe to run again.
// All documents and photos are marked SAMPLE: this is demo data, not a real record.
const fs = require('fs');
const path = require('path');
const store = require('../src/store');

const FILES = path.join(__dirname, '..', 'demo', 'files');
const at = (date) => new Date(`${date}T11:00:00+05:30`).toISOString();

function copy(file) {
  fs.copyFileSync(path.join(FILES, file), path.join(store.UPLOAD_DIR, `demo-${file}`));
  return `/uploads/demo-${file}`;
}

const PATIENT = {
  name: 'Indiramma',
  callName: 'ఇందిరమ్మ గారు',
  language: 'te-IN',
  conditions: [
    "Alzheimer's disease (mild), diagnosed March 2025: forgets recent conversations, on Donepezil",
    'Osteoarthritis of right shoulder (age-related wear and tear): AIIMS Mangalagiri, Oct 2026, surgery not advised due to age',
    'Breast cancer (left), 2020: surgery, chemo, radiation, Letrozole till 2024; no evidence of disease since Nov 2024',
    'Total knee replacement, both knees, Nov 2022'
  ].join('. '),
  allergies: 'None known',
  usualProblems: 'Right shoulder ache, worse at night and in cold weather. Mild knee stiffness in the morning. Forgets what she said a few minutes ago and repeats questions; this is expected with her memory condition.',
  talkGuide: 'Speak slowly in simple Telugu, one thing at a time. She forgets what was said a few minutes ago, so repeat gently and never say "I already told you". Call her ఇందిరమ్మ గారు.',
  alertGuide: 'Alert at once for a fall, chest pain, breathlessness, sudden confusion worse than usual, or if she has not taken her medicines. Shoulder pain is usual for her; alert only if it is suddenly much worse, or the arm is swollen or cannot move.'
};

const VISITS = [
  { doctor: 'Dr. V. Prasad (Orthopaedics)', place: 'Guntur', note: 'Total knee replacement, both knees. Physiotherapy 6 weeks.', at: at('2022-11-26') },
  { doctor: 'Dr. M. Sunitha (Oncology)', place: 'Guntur', note: 'Breast cancer follow-up: no evidence of disease. Letrozole stopped. Yearly check-up.', at: at('2024-11-20') },
  { doctor: 'Dr. S. Lakshmi (Neurology)', place: 'Guntur', note: "Memory loss. Diagnosed Alzheimer's disease (mild). Started Donepezil 5 mg at night.", at: at('2025-03-18') },
  { doctor: 'Dr. S. Lakshmi (Neurology)', place: 'Guntur', note: 'Review: stable. Continue Donepezil 5 mg. Family to supervise medicines.', at: at('2026-06-12') },
  { doctor: 'Dr. K. Ramesh (Orthopaedics)', place: 'AIIMS Mangalagiri, Guntur', note: 'Right shoulder osteoarthritis. Surgery not advised due to age. Painkillers, gel, hot packs, gentle exercises. Review in 1 month.', at: at('2026-10-14') }
];

const DOCUMENTS = [
  { kind: 'other', file: 'knee-2022-11.jpg', note: 'Discharge summary: total knee replacement, both knees (Nov 2022)', by: 'family', at: at('2022-11-26') },
  { kind: 'test', file: 'oncology-2024-11.jpg', note: 'Oncology follow-up: breast cancer treatment completed, no evidence of disease (Nov 2024)', by: 'family', at: at('2024-11-20') },
  { kind: 'prescription', file: 'rx-neuro-2025-03.jpg', note: "Neurology: Alzheimer's disease (mild), Donepezil 5 mg at night (Mar 2025)", by: 'family', at: at('2025-03-18') },
  { kind: 'xray', file: 'xray-shoulder-2026-10.jpg', note: 'X-ray right shoulder: osteoarthritis (Oct 2026)', by: 'family', at: at('2026-10-14') },
  { kind: 'prescription', file: 'rx-ortho-2026-10.jpg', note: 'AIIMS Mangalagiri, Orthopaedics: right shoulder pain (Oct 2026)', by: 'family', at: at('2026-10-14') }
];

const MEDICINES = [
  { name: 'Pantoprazole', dose: '40 mg, 1 tablet', times: ['07:30'], note: 'before breakfast, protects the stomach', photo: 'pill-pantoprazole.jpg', startDate: '2026-10-14' },
  { name: 'Paracetamol', dose: '650 mg, 1 tablet', times: ['08:30', '20:30'], note: 'after food, for shoulder pain', photo: 'pill-paracetamol.jpg', startDate: '2026-10-14' },
  { name: 'Diclofenac gel', dose: 'thin layer', times: ['08:30', '20:30'], note: 'rub gently on the right shoulder', photo: 'gel-diclofenac.jpg', startDate: '2026-10-14' },
  { name: 'Calcium + Vitamin D3', dose: '1 tablet', times: ['13:30'], note: 'after lunch, for bones', photo: 'pill-calcium.jpg', startDate: '2026-10-14' },
  { name: 'Donepezil', dose: '5 mg, 1 tablet', times: ['21:00'], note: 'at night after dinner, for memory', photo: 'pill-donepezil.jpg', startDate: '2025-03-18' },
  { name: 'Aceclofenac + Paracetamol', dose: '1 tablet', times: [], note: 'ONLY when shoulder pain is severe, after food, not more than 2 a day', photo: 'pill-aceclofenac.jpg', startDate: '2026-10-14' }
];

const SYMPTOMS = [
  { text: 'కుడి భుజం నొప్పిగా ఉంది, రాత్రి ఎక్కువగా ఉంది', daysAgo: 3 },
  { text: 'ఈరోజు భుజం నొప్పి కొంచెం తగ్గింది', daysAgo: 1 }
];

// ----------------------------------------------------------------------

store.update(() => {}); // creates data/ and uploads/ if missing
const dbFile = path.join(store.DATA_DIR, 'db.json');
const backup = path.join(store.DATA_DIR, `db.backup-${Date.now()}.json`);
fs.copyFileSync(dbFile, backup);

const localDay = (d) => d.toLocaleDateString('en-CA');
const hhmm = (d) => d.toTimeString().slice(0, 5);

store.update((db) => {
  Object.assign(db.patient, PATIENT);
  // Sample age and family contacts only when the family has not set them (numbers are not real).
  if (!db.patient.age) db.patient.age = '85';
  if (!db.patient.contacts || !db.patient.contacts.length) {
    db.patient.contacts = [
      { name: 'Kiran (grandson)', phone: '9000000001', relation: 'grandson', urgent: true },
      { name: 'Lakshmi (daughter)', phone: '9000000002', relation: 'daughter', urgent: true }
    ];
  }

  // Clean slate for everything health-related.
  db.visits = [];
  db.documents = [];
  db.medicines = [];
  db.symptoms = [];
  db.doseLog = [];
  db.alerts = [];
  db.shares = [];

  VISITS.forEach((v) => db.visits.push({ id: store.newId(), ...v, demo: true }));
  db.visits.sort((a, b) => new Date(a.at) - new Date(b.at));
  DOCUMENTS.forEach((d) => db.documents.push({ id: store.newId(), ...d, file: copy(d.file), demo: true }));
  MEDICINES.forEach((m) => db.medicines.push({ id: store.newId(), days: 0, addedBy: 'family', ...m, photo: copy(m.photo), demo: true }));
  SYMPTOMS.forEach((s) => db.symptoms.push({
    id: store.newId(), text: s.text, at: new Date(Date.now() - s.daysAgo * 86400000).toISOString(), demo: true
  }));

  // Two weeks of doses: all taken except two; today, everything before now is taken.
  const now = new Date();
  const missed = new Set(['5|Donepezil|21:00', '9|Paracetamol|20:30']);
  for (let daysAgo = 13; daysAgo >= 0; daysAgo -= 1) {
    const day = new Date(now.getTime() - daysAgo * 86400000);
    db.medicines.forEach((m) => m.times.forEach((time) => {
      if (daysAgo === 0 && time >= hhmm(now)) return;
      const status = missed.has(`${daysAgo}|${m.name}|${time}`) ? 'missed' : 'taken';
      db.doseLog.push({ id: store.newId(), medicineId: m.id, date: localDay(day), time, status, at: day.toISOString() });
    }));
  }
});

const db = store.load();
console.log(`Sample record loaded for ${db.patient.callName || db.patient.name}.`);
console.log(`  ${db.medicines.filter((m) => m.demo).length} medicines with photos, ${db.documents.filter((d) => d.demo).length} documents, ${db.visits.filter((v) => v.demo).length} visits.`);
console.log(`  Backup of the old record: ${backup}`);
