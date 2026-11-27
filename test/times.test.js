// Checks that everyday timing phrases become clock times. Run with: npm test
const assert = require('assert');
const { parseTimes } = require('../src/times');

const cases = [
  [['12 hours', 'aftr lunch aftr dinner', 'paracitmal 2 times a day'], ['13:30', '20:30']],
  [['every 12 hours'], ['08:00', '20:00']],
  [['every 8 hours'], ['08:00', '16:00', '00:00'].sort()],
  [['2 times a day'], ['08:00', '20:00']],
  [['twice'], ['08:00', '20:00']],
  [['8 am, 8 pm'], ['08:00', '20:00']],
  [['08:00, 14:00'], ['08:00', '14:00']],
  [['9:30 pm'], ['21:30']],
  [['after breakfast and at night'], ['08:30', '21:00']],
  [['ఉదయం, రాత్రి భోజనం తర్వాత'], ['08:00', '20:30']],
  [['सुबह और शाम'], ['08:00', '18:00']],
  [['whenever'], []]
];

cases.forEach(([input, expected]) => {
  assert.deepStrictEqual(parseTimes(...input), expected, `${JSON.stringify(input)} -> ${expected}`);
});
console.log(`All ${cases.length} timing checks passed.`);
