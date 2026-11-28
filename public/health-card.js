// Health summary + current prescription, for the doctor.
// The same card is shown on her screen ("talk to my doctor"), at the top of
// the record the doctor opens with the QR code, and in the family page.
const HealthCard = (() => {
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const date = (iso) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

  function clock(t) {
    const [h, m] = t.split(':').map(Number);
    const ampm = h < 12 ? 'am' : 'pm';
    return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${ampm}`;
  }

  // "A. B. C" -> ['A', 'B', 'C'], keeping decimals like "2.5 mg" intact.
  const points = (text) => String(text || '').split(/\.\s+(?=[A-Z(])/).map((s) => s.replace(/\.$/, '').trim()).filter(Boolean);

  function render(rec) {
    const p = rec.patient;
    const meds = rec.medicines || [];
    const a = rec.adherence || { taken: 0, missed: 0 };
    const latestRx = (rec.documents || []).find((d) => d.kind === 'prescription');
    const recent = (rec.symptoms || []).filter((s) => Date.now() - new Date(s.at) < 30 * 86400000).slice(0, 5);
    const conditions = points(p.conditions);

    const medRows = meds.map((m) => `
      <tr>
        <td>${m.photo ? `<img src="${esc(m.photo)}" alt="">` : ''}</td>
        <td><b>${esc(m.name)}</b><br><span class="hc-muted">${esc(m.dose)}</span></td>
        <td>${m.times.length ? m.times.map(clock).join('<br>') : '<b>Only if needed</b>'}</td>
        <td>${esc(m.note)}${m.days ? `<br><span class="hc-muted">${m.days} days</span>` : ''}</td>
      </tr>`).join('');

    return `
      <section class="health-card">
        <h2>Health summary</h2>
        <p class="hc-who"><b>${esc(p.name)}</b>${p.age ? `, ${esc(p.age)} years` : ''}${p.allergies ? ` · Allergies: <b>${esc(p.allergies)}</b>` : ''}</p>
        ${conditions.length ? `<ul class="hc-list">${conditions.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '<p class="hc-muted">No conditions recorded.</p>'}
        ${p.usualProblems ? `<p><b>Usual for her:</b> ${esc(p.usualProblems)}</p>` : ''}
        ${recent.length ? `<p><b>She told Mitra (last 30 days):</b></p><ul class="hc-list">${recent.map((s) => `<li><span class="hc-muted">${date(s.at)}</span> ${esc(s.text)}</li>`).join('')}</ul>` : ''}

        <h2>Current prescription</h2>
        ${latestRx ? `<p class="hc-muted">Latest: ${esc(latestRx.note || 'prescription')} · <a href="${esc(latestRx.file)}" target="_blank">view</a></p>` : ''}
        ${meds.length ? `<table class="hc-meds"><thead><tr><th></th><th>Medicine</th><th>When</th><th>How</th></tr></thead><tbody>${medRows}</tbody></table>` : '<p class="hc-muted">No medicines recorded.</p>'}
        ${a.taken + a.missed ? `<p class="hc-muted">Last 14 days: ${a.taken} doses taken, ${a.missed} missed.</p>` : ''}
      </section>`;
  }

  return { render };
})();
