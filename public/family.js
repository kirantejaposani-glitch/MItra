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
  renderList('alertList', full.alerts || [], (a) => `<span class="when">${fmt(a.at)}</span><span>${a.text}</span>`);
}

function fillPatient(p) {
  const f = $('patientForm');
  ['name', 'age', 'language', 'conditions', 'familyName', 'familyPhone'].forEach((k) => { f.elements[k].value = p[k] || ''; });
  f.elements.emergencyNumbers.value = (p.emergencyNumbers || []).join(', ');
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
  await fetch('/api/patient', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  load();
});

$('medForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = await postJson('/api/medicines', formJson(e.target));
  if (out.error) return alert(out.error);
  e.target.reset();
  load();
});

$('docForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch('/api/documents', { method: 'POST', body: new FormData(e.target) });
  e.target.reset();
  load();
});

$('visitForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await postJson('/api/visits', formJson(e.target));
  e.target.reset();
  load();
});

load();
