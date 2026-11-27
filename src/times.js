// Turns how families actually write medicine timings into clock times.
// "after lunch, after dinner" -> 13:30, 20:30
// "every 12 hours"            -> 08:00, 20:00
// "2 times a day"             -> 08:00, 20:00
// "8 am, 9:30 pm"             -> 08:00, 21:30
// Order of trust: exact clock times, then meal/time-of-day words,
// then "every N hours", then "N times a day".

const MEAL_WORDS = [
  { time: '08:00', words: ['morning', 'subah', 'ఉదయం', 'పొద్దున', 'सुबह'] },
  { time: '08:30', words: ['breakfast', 'tiffin', 'టిఫిన్', 'नाश्ता'] },
  { time: '13:30', words: ['lunch', 'భోజనం', 'खाना', 'दोपहर का खाना'] },
  { time: '14:00', words: ['afternoon', 'dopahar', 'మధ్యాహ్నం', 'दोपहर'] },
  { time: '18:00', words: ['evening', 'shaam', 'సాయంత్రం', 'शाम'] },
  { time: '20:30', words: ['dinner', 'supper', 'రాత్రి భోజనం', 'रात का खाना'] },
  { time: '21:00', words: ['night', 'raat', 'రాత్రి', 'रात'] },
  { time: '22:00', words: ['bedtime', 'before sleep', 'నిద్ర', 'सोने'] }
];

const TIMES_PER_DAY = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['08:00', '12:00', '16:00', '20:00']
};

const COUNT_WORDS = { once: 1, twice: 2, thrice: 3 };

function pad(n) {
  return String(n).padStart(2, '0');
}

function toClock(hour, minute, ampm) {
  let h = Number(hour);
  const m = Number(minute || 0);
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  if (h > 23 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

function clockTimes(text) {
  const found = [];
  const withColon = /\b(\d{1,2})[:.](\d{2})\s*(am|pm)?/g;
  const withAmPm = /\b(\d{1,2})\s*(am|pm)\b/g;
  for (const m of text.matchAll(withColon)) found.push(toClock(m[1], m[2], m[3]));
  const rest = text.replace(withColon, ' ');
  for (const m of rest.matchAll(withAmPm)) found.push(toClock(m[1], 0, m[2]));
  return found.filter(Boolean);
}

function mealTimes(text) {
  // Longer phrases first, so "రాత్రి భోజనం" is dinner, not just "night".
  const hits = [];
  let rest = text;
  const entries = MEAL_WORDS.flatMap((g) => g.words.map((w) => ({ w, time: g.time })))
    .sort((a, b) => b.w.length - a.w.length);
  entries.forEach(({ w, time }) => {
    if (!rest.includes(w)) return;
    hits.push(time);
    rest = rest.split(w).join(' ');
  });
  return hits;
}

function everyHours(text) {
  const m = text.match(/(?:every|each|har)?\s*(\d{1,2})\s*(?:hours?|hrs?|ghante|గంటల)/);
  if (!m) return [];
  const step = Number(m[1]);
  if (step < 4 || step > 24) return [];
  const out = [];
  for (let h = 8; h < 8 + 24; h += step) out.push(`${pad(h % 24)}:00`);
  return out;
}

function timesPerDay(text) {
  const word = Object.keys(COUNT_WORDS).find((w) => text.includes(w));
  if (word) return TIMES_PER_DAY[COUNT_WORDS[word]];
  const m = text.match(/(\d)\s*(?:times?|x)\s*(?:a|per|in a)?\s*day/);
  if (m && TIMES_PER_DAY[m[1]]) return TIMES_PER_DAY[m[1]];
  return [];
}

function unique(list) {
  return [...new Set(list)].sort();
}

// Accepts the times box, the note and the name, so "2 times a day"
// typed anywhere still works.
function parseTimes(...inputs) {
  const text = inputs.map((x) => (Array.isArray(x) ? x.join(', ') : String(x || ''))).join(' , ').toLowerCase();
  const steps = [clockTimes, mealTimes, everyHours, timesPerDay];
  for (const step of steps) {
    const out = step(text);
    if (out.length) return unique(out);
  }
  return [];
}

module.exports = { parseTimes };
