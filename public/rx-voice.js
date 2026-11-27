// "Speak the prescription" box for the doctor and family pages.
// Say or type: "Paracetamol 500 mg, one tablet after lunch and dinner, 5 days."
// Mitra shows what it understood; nothing is saved until "Save these" is pressed.
function setupRxVoice(opts) {
  const box = document.getElementById(opts.containerId);
  box.innerHTML = `
    <form class="rx-voice">
      <textarea rows="3" placeholder="Say or type the prescription, e.g. Paracetamol 500 mg, one tablet after lunch and after dinner, 5 days. Pantoprazole 40 mg before breakfast, 10 days."></textarea>
      <div class="rx-buttons">
        <button type="button" class="dictate">🎤 Speak</button>
        <button type="submit">Understand</button>
      </div>
      <ul class="list preview"></ul>
      <button type="button" class="save hidden">Save these</button>
      <p class="saved-note"></p>
    </form>`;
  const form = box.querySelector('form');
  const area = form.querySelector('textarea');
  const preview = form.querySelector('.preview');
  const saveBtn = form.querySelector('.save');
  const note = form.querySelector('.saved-note');
  let found = [];

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictate = form.querySelector('.dictate');
  if (!SR) dictate.classList.add('hidden');
  dictate.onclick = () => {
    const rec = new SR();
    rec.lang = opts.lang || 'en-IN';
    rec.onresult = (e) => { area.value = `${area.value} ${e.results[0][0].transcript}`.trim(); };
    rec.onend = () => { dictate.textContent = '🎤 Speak'; };
    dictate.textContent = '… listening';
    rec.start();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    note.textContent = 'Understanding…';
    const res = await fetch('/api/medicines/from-speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: area.value })
    });
    const out = await res.json();
    found = out.medicines || [];
    preview.innerHTML = '';
    found.forEach((m) => {
      const li = document.createElement('li');
      li.innerHTML = `💊 <span><b>${m.name}</b> ${m.dose} · ${m.times.join(', ')} ${m.days ? `· ${m.days} days` : ''} ${m.note ? '· ' + m.note : ''}</span>`;
      preview.appendChild(li);
    });
    saveBtn.classList.toggle('hidden', !found.length);
    note.textContent = found.length
      ? `Please check. ${out.source === 'sarvam' ? 'Understood by Sarvam AI.' : 'Understood by simple rules (no AI key set).'}`
      : 'Could not find a medicine with a time. Try: name, dose, when, how many days.';
  });

  saveBtn.onclick = async () => {
    for (const m of found) {
      await fetch(opts.saveUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...m, times: m.times.join(', '), addedBy: opts.addedBy })
      });
    }
    note.textContent = `${found.length} medicine(s) saved ✓ Mitra will remind her on time.`;
    found = [];
    area.value = '';
    preview.innerHTML = '';
    saveBtn.classList.add('hidden');
    if (opts.onSaved) opts.onSaved();
  };
}
