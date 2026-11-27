// Doctor view, opened by scanning the QR code on the patient's phone.
const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.search).get('t') || '';
const fmt = (iso) => new Date(iso).toLocaleDateString([], { dateStyle: 'medium' });

function li(html) {
  const el = document.createElement('li');
  el.innerHTML = html;
  return el;
}

function fill(id, items, row) {
  const ul = $(id);
  ul.innerHTML = '';
  if (!items.length) ul.appendChild(li('<span class="muted">Nothing recorded.</span>'));
  items.forEach((x) => ul.appendChild(li(row(x))));
}

function showError(msg) {
  $('error').textContent = msg;
  $('error').classList.remove('hidden');
  $('record').classList.add('hidden');
}

async function load() {
  const res = await fetch(`/api/doctor/${token}`);
  const data = await res.json();
  if (!res.ok) return showError(data.error || 'Could not open the record.');
  const p = data.patient;
  $('record').classList.remove('hidden');
  $('patientName').textContent = p.name;
  $('patientInfo').textContent = [p.age && `Age ${p.age}`, p.conditions && `Known: ${p.conditions}`].filter(Boolean).join(' · ');
  fill('symptoms', data.symptoms, (s) => `<span class="when">${fmt(s.at)}</span><span>${s.text}</span>`);
  fill('meds', data.medicines, (m) => `${m.photo ? `<img src="${m.photo}" alt="">` : '💊'}<span><b>${m.name}</b> ${m.dose} · ${m.times.join(', ')} ${m.days ? `· ${m.days} days` : ''} <span class="muted">(added by ${m.addedBy || 'family'})</span></span>`);
  fill('visits', data.visits, (v) => `<span class="when">${fmt(v.at)}</span><span>${v.doctor} ${v.place ? '· ' + v.place : ''} ${v.note}</span>`);
  const a = data.adherence;
  $('adherence').textContent = a.taken + a.missed ? `Last 14 days: ${a.taken} doses taken, ${a.missed} missed.` : '';
  const docs = $('docs');
  docs.innerHTML = '';
  data.documents.forEach((d) => {
    const link = document.createElement('a');
    link.href = d.file;
    link.target = '_blank';
    link.innerHTML = `${d.file.endsWith('.pdf') ? '<p>📄 PDF</p>' : `<img src="${d.file}" alt="">`}<b>${d.kind}</b> ${d.note}<br><span class="when">${fmt(d.at)} · by ${d.by}</span>`;
    docs.appendChild(link);
  });
}

$('rxForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  form.append('kind', 'prescription');
  const res = await fetch(`/api/doctor/${token}/documents`, { method: 'POST', body: form });
  if (!res.ok) return showError('This link has expired. Ask Mitra for a new QR code.');
  e.target.reset();
  $('saved').textContent = 'Prescription saved to her record.';
  load();
});

$('medForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target).entries());
  const res = await fetch(`/api/doctor/${token}/medicines`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await res.json();
  if (!res.ok) return alert(out.error || 'Could not save');
  e.target.reset();
  $('saved').textContent = `${out.name} added. Mitra will remind her at ${out.times.join(', ')}.`;
  load();
});

setupRxVoice({ containerId: 'rxVoice', saveUrl: `/api/doctor/${token}/medicines`, addedBy: 'doctor', onSaved: load });
load();
