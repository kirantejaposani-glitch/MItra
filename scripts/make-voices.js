// Makes the character voices for the Mitra demo video with Sarvam (bulbul:v3).
//
//   node scripts/make-voices.js
//
// Writes WAV files to demo/voices/. For Indiramma garu and the doctor it first
// makes one sample per candidate voice (grandma-try-<name>.wav) so you can pick
// the one that sounds right; then run again with your choice:
//
//   node scripts/make-voices.js grandma=kavya doctor=shubh
//
// Needs SARVAM_API_KEY in .env (the same key Mitra uses).
const fs = require('fs');
const path = require('path');

// Same .env loader as the server.
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
}

const KEY = process.env.SARVAM_API_KEY;
const URL = `${process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai'}/text-to-speech`;
const OUT = path.join(__dirname, '..', 'demo', 'voices');

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const GRANDMA_TRY = ['kavya', 'ritu', 'roopa', 'pooja', 'neha', 'simran', 'ishita', 'shreya'];
const DOCTOR_TRY = ['shubh', 'rahul', 'aditya', 'anand', 'amit'];
const MITRA = 'priya'; // the voice Mitra already uses

// Every line in the video, in order. "who" decides the voice.
const LINES = [
  // Scene 5: her day
  { id: '05a-grandma-wake', who: 'grandma', text: 'మిత్ర!' },
  { id: '05b-grandma-shoulder', who: 'grandma', text: 'నా కుడి భుజం బాగా నొప్పిగా ఉంది.' },
  { id: '05c-mitra-noted', who: 'mitra', text: 'అయ్యో ఇందిరమ్మ గారు. మీ డాక్టర్ గారి కోసం ఇది రాసి పెట్టాను. కాసేపు వేడి కాపడం పెట్టుకోండి.' },
  { id: '05d-mitra-reminder', who: 'mitra', text: 'ఇందిరమ్మ గారు, రాత్రి ఎనిమిదిన్నర అయింది. పారాసెటమాల్ మాత్ర వేసుకోండి, భుజానికి జెల్ రాసుకోండి.' },
  { id: '05e-grandma-done', who: 'grandma', text: 'సరే, వేసుకున్నాను.' },
  // Scene 6: doctor and medical shop
  { id: '06a-grandma-doctor', who: 'grandma', text: 'మిత్ర, డాక్టర్ గారితో మాట్లాడు.' },
  { id: '06b-mitra-doctor', who: 'mitra', text: 'డాక్టర్ గారు, ఇందిరమ్మ గారి ఆరోగ్య వివరాలు, మందులు స్క్రీన్ మీద ఉన్నాయి.' },
  { id: '06c-doctor-wow', who: 'doctor', text: 'చాలా బాగుంది. నెల రోజుల వివరాలు అన్నీ ఇక్కడే ఉన్నాయి.' },
  { id: '06d-grandma-shop', who: 'grandma', text: 'మిత్ర, మందుల చీటీ చూపించు.' },
  { id: '06e-mitra-shop', who: 'mitra', text: 'ఇదిగోండి, డాక్టర్ గారు రాసిన మందుల చీటీ.' },
  // Scene 7: emergency
  { id: '07a-grandma-chest', who: 'grandma', text: 'మిత్ర... ఛాతీలో నొప్పిగా ఉంది... ఊపిరి ఆడట్లేదు.', pace: 0.8 },
  { id: '07b-mitra-calm', who: 'mitra', text: 'ఇందిరమ్మ గారు, భయపడకండి. నేను ఇప్పుడే కిరణ్ కి చెబుతున్నాను. నెమ్మదిగా కూర్చోండి.' },
  // Scene 8: ending
  { id: '08a-mitra-ending', who: 'mitra', lang: 'en-IN', text: 'No more rocket science for our loved seniors.' }
];

async function speak(text, speaker, lang = 'te-IN', pace = 1) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'api-subscription-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target_language_code: lang, model: 'bulbul:v3', speaker, pace, speech_sample_rate: 24000 })
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
  const data = await res.json();
  return Buffer.from(data.audios[0], 'base64');
}

async function save(file, text, speaker, lang, pace) {
  try {
    fs.writeFileSync(path.join(OUT, `${file}.wav`), await speak(text, speaker, lang, pace));
    console.log(`  ✓ ${file}.wav`);
    return true;
  } catch (err) {
    console.log(`  ✗ ${file} (${speaker}): ${err.message}`);
    return false;
  }
}

async function main() {
  if (!KEY) return console.log('SARVAM_API_KEY is missing in .env');
  fs.mkdirSync(OUT, { recursive: true });

  if (!args.grandma || !args.doctor) {
    console.log('Step 1: voice samples to choose from (listen in demo/voices):');
    for (const name of GRANDMA_TRY) await save(`grandma-try-${name}`, 'నా కుడి భుజం బాగా నొప్పిగా ఉంది. మిత్ర, డాక్టర్ గారితో మాట్లాడు.', name, 'te-IN', 0.85);
    for (const name of DOCTOR_TRY) await save(`doctor-try-${name}`, 'చాలా బాగుంది. నెల రోజుల వివరాలు అన్నీ ఇక్కడే ఉన్నాయి.', name);
    console.log('\nPick one of each, then run for example:  node scripts/make-voices.js grandma=kavya doctor=shubh');
    return;
  }

  console.log(`All lines: grandma=${args.grandma}, doctor=${args.doctor}, mitra=${MITRA}`);
  const voice = { grandma: args.grandma, doctor: args.doctor, mitra: MITRA };
  let ok = 0;
  for (const l of LINES) {
    const pace = l.pace || (l.who === 'grandma' ? 0.85 : 1);
    if (await save(l.id, l.text, voice[l.who], l.lang || 'te-IN', pace)) ok += 1;
  }
  console.log(`\nDone: ${ok} of ${LINES.length} voice lines in demo/voices.`);
}

main();
