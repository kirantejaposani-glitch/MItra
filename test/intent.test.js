// Quick checks for the voice-intent rules. Run with: npm test
const assert = require('assert');
const { detectIntent, detectYesNo } = require('../src/intent');

const cases = [
  ['Mitra, talk to the doctor', 'DOCTOR_MODE'],
  ['మిత్ర, డాక్టర్ తో మాట్లాడు', 'DOCTOR_MODE'],
  ['डॉक्टर से बात करो', 'DOCTOR_MODE'],
  ['show the prescription at the medical shop', 'SHOW_PRESCRIPTION'],
  ['చీటీ చూపించు', 'SHOW_PRESCRIPTION'],
  ['done', 'DONE'],
  ['మాత్ర వేసుకున్నాను', 'DONE'],
  ['दवा ले ली', 'DONE'],
  ['which tablet now', 'LIST_MEDICINES'],
  ['హలో మిత్ర, ఎలా ఉన్నావ్?', 'GREETING'],
  ['అవును', 'GREETING'],
  ['మనం ఎప్పుడు వేసుకోవాలి దాన్ని?', 'LIST_MEDICINES'],
  ['help me', 'EMERGENCY'],
  ['నాకు మోకాలు నొప్పిగా ఉంది', 'NOTE'],
  ['I have a headache since two days', 'NOTE'],
  ['', 'EMPTY']
];

cases.forEach(([text, expected]) => {
  assert.strictEqual(detectIntent(text).intent, expected, `"${text}" should be ${expected}`);
});

assert.strictEqual(detectYesNo('అవును'), 'yes');
assert.strictEqual(detectYesNo('haan ji'), 'yes');
assert.strictEqual(detectYesNo('కాదు'), 'no');
assert.strictEqual(detectYesNo('nahi'), 'no');
assert.strictEqual(detectYesNo('happy'), 'unclear');
assert.strictEqual(detectYesNo('అవునండి'), 'yes');
assert.strictEqual(detectYesNo('రాసి పెట్టు'), 'yes');
assert.strictEqual(detectYesNo('వద్దు'), 'no');

console.log(`All ${cases.length + 8} intent checks passed.`);
