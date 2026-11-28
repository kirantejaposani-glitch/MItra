// Simple JSON file store. One patient per installation (the prototype).
// Everything lives in data/db.json so the record survives restarts.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

const EMPTY_DB = {
  patient: {
    name: 'Amma',
    age: '',
    language: 'te-IN',
    familyName: '',
    familyPhone: '',
    emergencyNumbers: ['108'],
    conditions: '',
    callName: '',          // how Mitra addresses her, e.g. "ఇందిరమ్మ గారు"
    allergies: '',
    usualProblems: '',     // long-standing complaints that are normal for her
    talkGuide: '',         // family's guidance: how to talk to her
    alertGuide: '',        // family's guidance: when to alert
    contacts: [],          // { name, relation, phone, urgent, missed, daily }
    dailyTime: '20:00'     // when the daily update goes to the family
  },
  symptoms: [],      // { id, text, at }
  medicines: [],     // { id, name, dose, times: ['08:00'], days, startDate, photo, note }
  documents: [],     // { id, kind: 'prescription'|'test'|'xray'|'other', file, note, by, at }
  visits: [],        // { id, doctor, place, note, at }
  doseLog: [],       // { id, medicineId, date, time, status: 'taken'|'missed', at }
  alerts: [],        // { id, text, at }
  shares: [],        // { token, expiresAt, createdAt }
  telegram: { code: '', chats: [], lastDaily: '' }
};

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function load() {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) return structuredClone(EMPTY_DB);
  const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const base = structuredClone(EMPTY_DB);
  return { ...base, ...raw, patient: { ...base.patient, ...(raw.patient || {}) } };
}

function save(db) {
  ensureDirs();
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function newId() {
  return crypto.randomBytes(6).toString('hex');
}

function now() {
  return new Date().toISOString();
}

// Helper: run a change against the db and persist it.
function update(fn) {
  const db = load();
  const result = fn(db);
  save(db);
  return result;
}

module.exports = { load, save, update, newId, now, UPLOAD_DIR, DATA_DIR };
