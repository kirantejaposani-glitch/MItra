// Checks spoken-prescription parsing without a key, and reading Sarvam's reply. Run with: npm test
const assert = require('assert');
const { extractWithRules, firstJsonObject } = require('../src/extract');

const meds = extractWithRules('Doctor gave Paracetamol 500 mg one tablet after lunch and after dinner for 12 days. Pantoprazole 40 mg before breakfast for 10 days');
assert.strictEqual(meds.length, 2);
assert.strictEqual(meds[0].name, 'Paracetamol');
assert.strictEqual(meds[0].dose, '500 mg');
assert.strictEqual(meds[0].days, 12);
assert.strictEqual(meds[1].name, 'Pantoprazole');

const reply = '<think>The user mentions one medicine.</think>\nSure: {"medicines":[{"name":"Dolo 650","dose":"1 tablet","when":"8 am, 8 pm","days":5,"note":"after food"}]}';
const parsed = firstJsonObject(reply);
assert.strictEqual(parsed.medicines[0].name, 'Dolo 650');
assert.strictEqual(firstJsonObject('no json here'), null);

console.log('All 8 prescription checks passed.');
