import { load, nav, esc, sliders, match, drafts, saveDrafts, captureDialog } from './common.js';
const d = await load(); const { items, clusters, axes } = d;
document.getElementById('nav').innerHTML = nav('list');
document.getElementById('count').textContent = `${items.length} items: ${items.filter((i) => i.kind === 'Idea').length} ideas, ${items.filter((i) => i.kind === 'Tool').length} tools, ${items.filter((i) => i.kind === 'Inspiration').length} inspiration`;
const q = document.getElementById('q'), kindsEl = document.getElementById('kinds'), themesEl = document.getElementById('themes'), sortEl = document.getElementById('sort');
const KINDS = ['Idea', 'Inspiration', 'Tool']; let kind = '', theme = '';
kindsEl.innerHTML = `<button class="pill on" data-k="">All kinds</button>` + KINDS.map((k) => `<button class="pill" data-k="${k}">${k}</button>`).join('');
themesEl.innerHTML = `<button class="pill on" data-t="">All themes</button>` + Object.keys(clusters).map((c) => `<button class="pill" data-t="${c}"><i style="background:${clusters[c].color}"></i>${esc(clusters[c].name)}</button>`).join('');
sortEl.innerHTML = `<option value="">Board order</option><option value="title">Title A to Z</option>` + axes.map(([lo, hi], k) => `<option value="${k}:1">Most ${esc(hi)}</option><option value="${k}:0">Most ${esc(lo)}</option>`).join('');
kindsEl.onclick = (e) => { const b = e.target.closest('.pill'); if (!b) return; kind = b.dataset.k; kindsEl.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p === b)); draw(); };
themesEl.onclick = (e) => { const b = e.target.closest('.pill'); if (!b) return; theme = b.dataset.t; themesEl.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p === b)); draw(); };
sortEl.onchange = draw; q.oninput = draw;
const dlg = document.getElementById('dlg');
document.getElementById('add').onclick = () => { captureDialog(dlg); dlg.addEventListener('close', drawDrafts, { once: true }); };
function drawDrafts() {
  const dr = drafts();
  document.getElementById('drafts').innerHTML = dr.length ? `<h2 style="margin-top:16px">Drafts on this device</h2>` + dr.map((x) => `<div class="row"><p style="margin:0;white-space:pre-wrap">${esc(x.text)}</p><p class="by">${x.ts} · <button class="chip link" data-del="${x.id}">Delete</button></p></div>`).join('') : '';
}
document.getElementById('drafts').onclick = (e) => { const b = e.target.closest('[data-del]'); if (!b) return; saveDrafts(drafts().filter((x) => String(x.id) !== b.dataset.del)); drawDrafts(); };
function draw() {
  let rows = items.map((it, k) => ({ it, k })).filter(({ it }) => (!kind || it.kind === kind) && (!theme || it.cluster === theme || it.also.includes(theme)) && match(it, q.value.trim(), clusters));
  const s = sortEl.value;
  if (s === 'title') rows.sort((a, b) => a.it.title.localeCompare(b.it.title));
  else if (s) { const [ax, hi] = s.split(':').map(Number); rows.sort((a, b) => (hi ? b.it.scores[ax] - a.it.scores[ax] : a.it.scores[ax] - b.it.scores[ax])); }
  document.getElementById('n').textContent = `${rows.length} of ${items.length}`;
  document.getElementById('rows').innerHTML = rows.map(({ it, k }) => `<div class="row"><div class="rowtop">${it.photos.length ? `<img class="thumb" src="${esc(it.photos[0])}" alt="${esc(it.alt)}">` : `<span class="thumb tile-s" style="background:${clusters[it.cluster].color}">Idea</span>`}<div><h3><a href="index.html#${esc(it.id)}">${esc(it.title)}</a></h3><p class="by"><span class="kind">${it.kind}</span> · ${esc(clusters[it.cluster].name)}${it.kind === 'Idea' ? '' : ' · ' + esc(it.by)}</p></div></div><dl><div><dt>What</dt><dd>${esc(it.what)}</dd></div><div><dt>Idea</dt><dd>${esc(it.idea)}</dd></div></dl>${sliders(it, axes)}<p class="by">${esc(it.tags)}</p>${it.links.map((l, j) => `<a class="by" href="${/^https?:/.test(l) ? esc(l) : 'https://x.com/' + esc(l)}">${it.links.length > 1 ? 'Post ' + (j + 1) : 'View post'}</a> `).join('')}</div>`).join('');
}
draw(); drawDrafts();
