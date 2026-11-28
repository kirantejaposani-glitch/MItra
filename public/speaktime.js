// Says a clock time the way people speak it, used by both the browser and the server.
// te: 18:00 -> "సాయంత్రం ఆరు గంటలకు", 20:30 -> "రాత్రి ఎనిమిదిన్నర గంటలకు"
// hi: 18:00 -> "शाम छह बजे",          20:30 -> "रात साढ़े आठ बजे"
// en: 18:00 -> "six in the evening",   20:30 -> "half past eight at night"
(function (root) {
  const WORDS = {
    'te-IN': {
      hours: ['', 'ఒంటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది', 'పది', 'పదకొండు', 'పన్నెండు'],
      half: ['', 'ఒకటిన్నర', 'రెండున్నర', 'మూడున్నర', 'నాలుగున్నర', 'ఐదున్నర', 'ఆరున్నర', 'ఏడున్నర', 'ఎనిమిదిన్నర', 'తొమ్మిదిన్నర', 'పదిన్నర', 'పదకొండున్నర', 'పన్నెండున్నర'],
      parts: ['తెల్లవారుజామున', 'ఉదయం', 'మధ్యాహ్నం', 'సాయంత్రం', 'రాత్రి'],
      say: (part, hourWord) => `${part} ${hourWord} గంటలకు`
    },
    'hi-IN': {
      hours: ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह'],
      half: ['', 'डेढ़', 'ढाई', 'साढ़े तीन', 'साढ़े चार', 'साढ़े पाँच', 'साढ़े छह', 'साढ़े सात', 'साढ़े आठ', 'साढ़े नौ', 'साढ़े दस', 'साढ़े ग्यारह', 'साढ़े बारह'],
      parts: ['तड़के', 'सुबह', 'दोपहर', 'शाम', 'रात'],
      say: (part, hourWord) => `${part} ${hourWord} बजे`
    },
    'en-IN': {
      hours: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
      half: ['', 'half past one', 'half past two', 'half past three', 'half past four', 'half past five', 'half past six',
        'half past seven', 'half past eight', 'half past nine', 'half past ten', 'half past eleven', 'half past twelve'],
      parts: ['early morning', 'in the morning', 'in the afternoon', 'in the evening', 'at night'],
      say: (part, hourWord) => `${hourWord} ${part}`
    }
  };

  function partOfDay(h) {
    if (h < 5) return 0;
    if (h < 12) return 1;
    if (h < 16) return 2;
    if (h < 20) return 3;
    return 4;
  }

  function speakTime(time, lang) {
    const w = WORDS[lang] || WORDS['te-IN'];
    const [h, m] = String(time).split(':').map(Number);
    const hour12 = h % 12 || 12;
    const part = w.parts[partOfDay(h)];
    const hourWord = m >= 30 ? w.half[hour12] : w.hours[hour12];
    return w.say(part, hourWord);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { speakTime };
  else root.speakTime = speakTime;
})(this);
