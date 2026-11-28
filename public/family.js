// Family setup page: add medicines, upload documents, see alerts.
const $ = (id) => document.getElementById(id);
const fmt = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function formJson(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function postJson(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

// Show a short "Saved" message under a form so the family knows it worked.
function flash(form, text) {
  let note = form.querySelector('.saved-note');
  if (!note) {
    note = document.createElement('p');
    note.className = 'saved-note';
    form.appendChild(note);
  }
  note.textContent = text || 'Saved ✓';
  clearTimeout(note.timer);
  note.timer = setTimeout(() => { note.textContent = ''; }, 4000);
}

function li(html) {
  const el = document.createElement('li');
  el.innerHTML = html;
  return el;
}

async function load() {
  const rec = await (await fetch('/api/record')).json();
  const full = await (await fetch('/api/family')).json().catch(() => ({ alerts: [] }));
  fillPatient(rec.patient);
  renderMeds(rec.medicines);
  renderDocs(rec.documents);
  renderList('visitList', rec.visits, (v) => `<span class="when">${fmt(v.at)}</span><span>${v.doctor} ${v.place ? '· ' + v.place : ''} ${v.note}</span>`);
  renderList('symptomList', rec.symptoms, (s) => `<span class="when">${fmt(s.at)}</span><span>${s.text}</span>`);
  renderList('alertList', full.alerts || [], (a) => `<span class="when">${fmt(a.at)}</span><span>${a.level === 'urgent' ? '🔴' : '🟠'} ${a.text}</span>`);
  renderDailyUpdate();
  renderTelegram();
}

function fillPatient(p) {
  const f = $('patientForm');
  ['name', 'callName', 'age', 'language', 'conditions', 'allergies', 'usualProblems', 'talkGuide', 'alertGuide', 'familyName', 'familyPhone', 'dailyTime']
    .forEach((k) => { f.elements[k].value = p[k] || ''; });
  renderContacts(p.contacts || []);
  f.elements.emergencyNumbers.value = (p.emergencyNumbers || []).join(', ');
}

// ---------- contacts: who gets which alert ----------

function waLink(phone, text) {
  const digits = String(phone).replace(/[^\d]/g, '').replace(/^0/, '');
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

function contactRow(c) {
  const row = document.createElement('div');
  row.className = 'contact';
  row.innerHTML = `
    <input data-k="name" placeholder="Name" value="${c.name || ''}">
    <input data-k="relation" placeholder="Relation (son, daughter...)" value="${c.relation || ''}">
    <input data-k="phone" placeholder="Phone" inputmode="tel" value="${c.phone || ''}">
    <label><input type="checkbox" data-k="urgent" ${c.urgent ? 'checked' : ''}> Urgent alerts</label>
    <label><input type="checkbox" data-k="missed" ${c.missed ? 'checked' : ''}> Missed tablets</label>
    <label><input type="checkbox" data-k="daily" ${c.daily ? 'checked' : ''}> Daily update</label>
    <button type="button" class="ghost remove">Remove</button>`;
  row.querySelector('.remove').onclick = () => row.remove();
  return row;
}

function renderContacts(list) {
  const box = $('contacts');
  box.innerHTML = '';
  list.forEach((c) => box.appendChild(contactRow(c)));
}

function readContacts() {
  return [...document.querySelectorAll('#contacts .contact')].map((row) => {
    const c = {};
    row.querySelectorAll('[data-k]').forEach((el) => { c[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; });
    return c;
  });
}

$('addContact').onclick = () => $('contacts').appendChild(contactRow({ urgent: true, missed: true, daily: true }));
$('saveContacts').onclick = async () => {
  const res = await fetch('/api/patient', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contacts: readContacts() }) });
  $('contactsNote').textContent = res.ok ? 'Saved ✓' : 'Could not save';
  load();
};

// ---------- Telegram: automatic alerts ----------

async function renderTelegram() {
  const t = await (await fetch('/api/telegram')).json();
  const box = $('telegramBox');
  if (!t.enabled) {
    box.innerHTML = '<p class="muted">Not set up. Add TELEGRAM_BOT_TOKEN to the .env file to send alerts automatically.</p>';
    return;
  }
  if (!t.link) {
    box.innerHTML = '<p class="muted">Connecting to Telegram… refresh in a few seconds.</p>';
    return;
  }
  box.innerHTML = `
    <p>Each family member opens this link on their phone and presses <b>Start</b>:</p>
    <p><a class="button-link" target="_blank" href="${t.link}">Connect on Telegram</a> <span class="muted">${t.link}</span></p>
    <div id="tgChats"></div>
    <button type="button" id="tgSave">Save choices</button>
    <button type="button" id="tgTest" class="ghost">Send a test update now</button>
    <p class="saved-note" id="tgNote"></p>`;
  const list = $('tgChats');
  if (!t.chats.length) list.innerHTML = '<p class="muted">Nobody connected yet.</p>';
  t.chats.forEach((c) => {
    const row = document.createElement('div');
    row.className = 'contact';
    row.dataset.chat = c.chatId;
    row.innerHTML = `<b>${c.name}</b><span></span><span></span>
      <label><input type="checkbox" data-k="urgent" ${c.urgent ? 'checked' : ''}> Urgent alerts</label>
      <label><input type="checkbox" data-k="missed" ${c.missed ? 'checked' : ''}> Missed tablets</label>
      <label><input type="checkbox" data-k="daily" ${c.daily ? 'checked' : ''}> Daily update</label>
      <label><input type="checkbox" data-k="remove"> Disconnect</label>`;
    list.appendChild(row);
  });
  $('tgSave').onclick = async () => {
    const chats = [...list.querySelectorAll('[data-chat]')].map((row) => {
      const c = { chatId: Number(row.dataset.chat) };
      row.querySelectorAll('[data-k]').forEach((el) => { c[el.dataset.k] = el.checked; });
      return c;
    });
    await fetch('/api/telegram', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chats }) });
    $('tgNote').textContent = 'Saved ✓';
    renderTelegram();
  };
  $('tgTest').onclick = async () => {
    const out = await (await fetch('/api/telegram/test', { method: 'POST' })).json();
    $('tgNote').textContent = out.sent ? `Sent to ${out.sent} ✓` : 'Nobody connected with "Daily update" ticked.';
  };
}

// ---------- "Tell Mitra about her" by voice ----------

function setupAboutVoice() {
  const form = $('aboutVoice');
  const area = form.querySelector('textarea');
  const dictate = form.querySelector('.dictate');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) dictate.classList.add('hidden');
  let rec = null;
  dictate.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = $('patientForm').elements.language.value || 'te-IN';
    rec.continuous = true;
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      if (r.isFinal) area.value = `${area.value} ${r[0].transcript}`.trim();
    };
    rec.onend = () => { rec = null; dictate.textContent = '🎤 Speak'; };
    dictate.textContent = '■ Stop';
    rec.start();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!area.value.trim()) return;
    $('aboutNote').textContent = 'Understanding…';
    const res = await fetch('/api/patient/from-speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: area.value }) });
    const out = await res.json();
    if (!res.ok) { $('aboutNote').textContent = out.error || 'Could not understand.'; return; }
    const f = $('patientForm');
    Object.entries(out.fields).filter(([k]) => f.elements[k]).forEach(([k, v]) => { f.elements[k].value = v; });
    (out.fields.contacts || []).forEach((c) => $('contacts').appendChild(contactRow({ urgent: true, missed: true, daily: true, ...c })));
    $('aboutNote').textContent = 'Filled ✓ Please check below, then press Save.';
    f.scrollIntoView({ behavior: 'smooth' });
  });
}

async function renderDailyUpdate() {
  const out = await (await fetch('/api/family/update')).json();
  $('dailyUpdate').textContent = out.text;
  const box = $('dailySend');
  box.innerHTML = '';
  out.contacts.forEach((c) => {
    const a = document.createElement('a');
    a.className = 'button-link';
    a.target = '_blank';
    a.href = waLink(c.phone, out.text);
    a.textContent = `Send to ${c.name} on WhatsApp`;
    box.appendChild(a);
  });
  if (!out.contacts.length) box.innerHTML = '<p class="muted">Tick "Daily update" for a family member above to send this on WhatsApp.</p>';
}

function renderList(id, items, row) {
  const ul = $(id);
  ul.innerHTML = '';
  if (!items.length) ul.appendChild(li('<span class="muted">Nothing yet.</span>'));
  items.forEach((x) => ul.appendChild(li(row(x))));
}

function renderMeds(meds) {
  const ul = $('medList');
  ul.innerHTML = '';
  if (!meds.length) ul.appendChild(li('<span class="muted">No medicines yet.</span>'));
  meds.forEach((m) => {
    const row = li(`${m.photo ? `<img src="${m.photo}" alt="">` : '💊'}
      <span><b>${m.name}</b> ${m.dose} · ${m.times.join(', ')} ${m.days ? `· ${m.days} days` : ''} ${m.note ? '· ' + m.note : ''}</span>
      <label class="ghost">📷<input type="file" accept="image/*" capture="environment" hidden></label>
      <button data-stop>Stop</button>`);
    row.querySelector('input').addEventListener('change', (e) => uploadPhoto(m.id, e.target.files[0]));
    row.querySelector('[data-stop]').addEventListener('click', () => stopMed(m.id));
    ul.appendChild(row);
  });
}

function renderDocs(docs) {
  const box = $('docList');
  box.innerHTML = '';
  docs.forEach((d) => {
    const a = document.createElement('a');
    a.href = d.file;
    a.target = '_blank';
    const isPdf = d.file.endsWith('.pdf');
    a.innerHTML = `${isPdf ? '<p>📄 PDF</p>' : `<img src="${d.file}" alt="">`}<b>${d.kind}</b><br>${d.note}<br><span class="when">${fmt(d.at)} · by ${d.by}</span>`;
    box.appendChild(a);
  });
}

async function uploadPhoto(id, file) {
  if (!file) return;
  const form = new FormData();
  form.append('photo', file);
  await fetch(`/api/medicines/${id}/photo`, { method: 'POST', body: form });
  load();
}

async function stopMed(id) {
  await fetch(`/api/medicines/${id}`, { method: 'DELETE' });
  load();
}

$('patientForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = formJson(e.target);
  body.emergencyNumbers = body.emergencyNumbers.split(',').map((x) => x.trim()).filter(Boolean);
  body.contacts = readContacts();
  const res = await fetch('/api/patient', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  flash(e.target, res.ok ? 'Saved ✓' : 'Could not save. Is Mitra still running?');
  load();
});

$('medForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = await postJson('/api/medicines', formJson(e.target));
  if (out.error) return flash(e.target, out.error);
  e.target.reset();
  flash(e.target, `${out.name} added ✓ Reminders at ${out.times.join(', ')}`);
  load();
});

$('docForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch('/api/documents', { method: 'POST', body: new FormData(e.target) });
  e.target.reset();
  flash(e.target, res.ok ? 'Uploaded ✓' : 'Upload failed');
  load();
});

$('visitForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await postJson('/api/visits', formJson(e.target));
  e.target.reset();
  flash(e.target);
  load();
});

setupRxVoice({ containerId: 'rxVoice', saveUrl: '/api/medicines', addedBy: 'family', onSaved: load });
setupAboutVoice();
load();
