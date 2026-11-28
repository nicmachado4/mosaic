import { load, nav, esc, sliders, match, pairKey, overrides, saveOverrides, captureDialog } from './common.js';
const d = await load();
const { items, clusters, ideas, axes } = d;
let mode = new URLSearchParams(location.search).get('mode') === 'sliders' ? 'sliders' : 'meaning', act = [], kindF = '', q = '';
const allEdges = () => (mode === 'meaning' ? d.edges : d.edgesS);
const thrNow = () => (mode === 'meaning' ? d.thr : 0);
function active() { const o = overrides(); const rm = new Set(o.remove); const base = allEdges().filter(([a, b]) => !rm.has(pairKey(items[a].id, items[b].id))); const have = new Set(base.map(([a, b]) => pairKey(items[a].id, items[b].id))); const extra = o.add.filter((k) => !have.has(k)).map((k) => { const [x, y] = k.split('|'); return [items.findIndex((i) => i.id === x), items.findIndex((i) => i.id === y), 1, 1, 'added by you']; }).filter(([a, b]) => a >= 0 && b >= 0); return base.filter(([, , w]) => w >= thrNow()).concat(extra); }
const ORDER = Object.keys(clusters);
const NS = 'http://www.w3.org/2000/svg';
let seed = items.map((i) => (mode === 'meaning' ? i.map : i.mapS));
document.getElementById('nav').innerHTML = nav('board');
document.getElementById('count').textContent = `${items.length} items: ${items.filter((i) => i.kind === 'Idea').length} ideas, ${items.filter((i) => i.kind === 'Tool').length} tools, ${items.filter((i) => i.kind === 'Inspiration').length} inspiration`;
const wrap = document.getElementById('canvas'), dlg = document.getElementById('dlg'), pills = document.getElementById('pills');
let W = 0, H = 0, T = 62, alpha = 1, raf = 0, focus = null, dragging = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ns = items.map((it, i) => ({ i, x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null }));
const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
const under = mk('svg', { class: 'web' }, wrap), top = mk('svg', { class: 'web top' }, wrap);
const blobs = {}, labels = {};
ORDER.forEach((c) => { blobs[c] = mk('circle', { fill: clusters[c].color, 'fill-opacity': '0.10' }, under); });
let lines = [];
function buildLines() { lines.forEach((l) => l.remove()); act = active(); lines = act.map(([a, b]) => { const x = items[a].cluster !== items[b].cluster; return mk('line', { stroke: '#8a7774', 'stroke-opacity': x ? .35 : .45, 'stroke-width': 1, 'stroke-dasharray': x ? '4 4' : '' }, under); }); }
buildLines();
ORDER.forEach((c) => { const t = mk('text', { class: 'clabel', fill: clusters[c].color, 'text-anchor': 'middle', 'fill-opacity': '.8' }, top); t.textContent = clusters[c].name; labels[c] = t; });
const els = items.map((it, k) => {
  const n = document.createElement('div'); n.className = 'node';
  const col = clusters[it.cluster].color;
  const inner = it.photos.length ? `<img src="${esc(it.photos[0])}" alt="${esc(it.alt)}" draggable="false">` : `<div class="tile" style="background:${col}"><b>${esc(it.title)}</b>${it.kind}</div>`;
  n.innerHTML = `<div class="card" tabindex="0" role="button" aria-label="${esc(it.title)}" style="border-color:${col};--t:${5 + (k % 5)}s;--d:${-(k % 7)}s;--e:${k * 30}ms">${inner}</div>`;
  wrap.appendChild(n); return n;
});
const card = (k) => els[k].firstChild;
function render() {
  ns.forEach((n, k) => { els[k].style.transform = `translate(${(n.x - T / 2).toFixed(1)}px,${(n.y - T / 2).toFixed(1)}px)`; });
  act.forEach(([a, b], li) => { const l = lines[li], p = ns[a], q = ns[b]; l.setAttribute('x1', p.x); l.setAttribute('y1', p.y); l.setAttribute('x2', q.x); l.setAttribute('y2', q.y); });
  const lp = {};
  ORDER.forEach((c) => {
    const m = ns.filter((n) => items[n.i].cluster === c); if (!m.length) return;
    const cx = m.reduce((t, n) => t + n.x, 0) / m.length, cy = m.reduce((t, n) => t + n.y, 0) / m.length;
    const r = Math.max(T, ...m.map((n) => Math.hypot(n.x - cx, n.y - cy))) + T * .75;
    blobs[c].setAttribute('cx', cx); blobs[c].setAttribute('cy', cy); blobs[c].setAttribute('r', r);
    const hw = clusters[c].name.length * 4.8 + 12; lp[c] = { x: Math.min(W - hw, Math.max(hw, cx)), y: Math.max(14, cy - r * .55), hw };
  });
  const placed = [];
  const hit = (x, y, hw) => ns.some((n) => Math.abs(n.x - x) < hw + T / 2 && Math.abs(n.y - y) < 8 + T / 2) || placed.some((q) => Math.abs(q.x - x) < hw + q.hw + 4 && Math.abs(q.y - y) < 15);
  ORDER.forEach((c) => { const p = lp[c]; if (!p) return; let best = null; for (let off = 0; off <= 260 && !best; off += 8) for (const sg of off ? [1, -1] : [1]) for (const dx of [0, -28, 28, -56, 56]) { const x = Math.min(W - p.hw, Math.max(p.hw, p.x + dx)), y = Math.min(H - 8, Math.max(12, p.y + sg * off)); if (!hit(x, y, p.hw)) { best = { x, y }; break; } } if (best) { p.x = best.x; p.y = best.y; placed.push(p); } labels[c].style.opacity = best ? '1' : '0'; labels[c].setAttribute('x', p.x); labels[c].setAttribute('y', Math.min(H - 6, p.y)); });
}
function step() {
  const a = alpha, rep = T * 9, minD = T * 1.1, dmax = Math.min(W * .95, H * .5);
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
    const p = ns[i], q = ns[j]; let dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 < .01) { dx = (i - j) * .7; dy = .5; d2 = dx * dx + dy * dy; }
    const dd = Math.sqrt(d2);
    if (dd < T * 4) { const f = rep * a / dd / dd; p.vx -= dx * f; p.vy -= dy * f; q.vx += dx * f; q.vy += dy * f; }
    if (dd < minD) { const m = (minD - dd) / dd * .35; p.x -= dx * m; p.y -= dy * m; q.x += dx * m; q.y += dy * m; }
  }
  const mg = T * .9;
  act.forEach(([ai, bi, w]) => {
    const p = ns[ai], q = ns[bi], dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy) || 1;
    const wn = mode === 'meaning' ? Math.min(1, Math.max(.1, (w - .55) / .3)) : Math.min(1, Math.max(.1, (w - .4) / .5)), t = T * 1.1 + (1 - wn) * dmax * .5, k = .02 + .12 * wn;
    const f = (dd - t) / dd * k * (.5 + a) * .5; p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f;
  });
  ns.forEach((n) => {
    const sx = mg + seed[n.i][0] * (W - 2 * mg), sy = mg + seed[n.i][1] * (H - 2 * mg);
    n.vx += (sx - n.x) * .02 * (.5 + a); n.vy += (sy - n.y) * .02 * (.5 + a);
    const wm = T * 1.1;
    if (n.x < wm) n.vx += (wm - n.x) * .06 * (.3 + a); if (n.x > W - wm) n.vx -= (n.x - (W - wm)) * .06 * (.3 + a);
    if (n.y < wm) n.vy += (wm - n.y) * .06 * (.3 + a); if (n.y > H - wm) n.vy -= (n.y - (H - wm)) * .06 * (.3 + a);
    n.vx *= .6; n.vy *= .6;
    if (n.fx !== null) { n.x = n.fx; n.y = n.fy; n.vx = n.vy = 0; } else { n.x += n.vx; n.y += n.vy; }
    const h = T / 2 + 2; n.x = Math.min(W - h, Math.max(h, n.x)); n.y = Math.min(H - h, Math.max(h, n.y));
  });
  alpha = dragging ? Math.max(.3, alpha * .99) : alpha * .985;
}
function loop() { step(); render(); raf = (alpha > .005 || dragging) ? requestAnimationFrame(loop) : 0; }
function kick(a) { alpha = Math.max(alpha, a); if (reduced) { for (let k = 0; k < 220; k++) step(); render(); return; } if (!raf) raf = requestAnimationFrame(loop); }
function layout() {
  const w = Math.round(wrap.clientWidth); if (!w || (W && Math.abs(W - w) < 40)) return;
  W = w; T = W < 600 ? 62 : 92; H = W < 600 ? Math.round(W * 4.1) : Math.round(Math.max(760, W * .62));
  wrap.style.height = H + 'px'; [under, top].forEach((s) => { s.setAttribute('width', W); s.setAttribute('height', H); });
  els.forEach((e) => { e.style.width = e.style.height = T + 'px'; });
  const m0 = T * .9; ns.forEach((n, i) => { n.x = m0 + seed[i][0] * (W - 2 * m0); n.y = m0 + seed[i][1] * (H - 2 * m0); n.fx = n.fy = null; });
  alpha = 1; render(); kick(1);
}
new ResizeObserver(layout).observe(wrap); layout();
let g = null;
els.forEach((el, k) => {
  const c = card(k), n = ns[k];
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); g = { sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false }; el.style.zIndex = 50; });
  c.addEventListener('pointermove', (e) => {
    if (!g) return; const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (!g.moved && Math.hypot(dx, dy) < 6) return;
    if (!g.moved) { g.moved = true; dragging = true; c.classList.add('drag'); }
    n.fx = g.ox + dx; n.fy = g.oy + dy; kick(.3);
  });
  const up = () => {
    const s = g; g = null; if (!s) return; dragging = false; c.classList.remove('drag'); el.style.zIndex = '';
    if (s.moved) { alpha = Math.min(alpha, .18); kick(.18); return; }
    n.fx = n.fy = null; openItem(k);
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openItem(k); } });
});
function applyFocus() {
  pills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p.dataset.c === (focus || '')));
  items.forEach((it, k) => card(k).classList.toggle('dim', !((!focus || it.cluster === focus || it.also.includes(focus)) && (!kindF || it.kind === kindF) && match(it, q, clusters))));
}
document.querySelectorAll('#modes [data-m]').forEach((p) => p.classList.toggle('on', p.dataset.m === mode));
const kindsEl = document.getElementById('kinds'), qEl = document.getElementById('q');
kindsEl.innerHTML = `<button class="pill on" data-k="">All kinds</button>` + ['Idea', 'Inspiration', 'Tool'].map((k) => `<button class="pill" data-k="${k}">${k}</button>`).join('');
kindsEl.addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (!b) return; kindF = b.dataset.k; kindsEl.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p === b)); applyFocus(); });
qEl.addEventListener('input', () => { q = qEl.value.trim(); applyFocus(); });
document.getElementById('modes').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return; mode = b.dataset.m; document.querySelectorAll('#modes [data-m]').forEach((p) => p.classList.toggle('on', p === b)); seed = items.map((i) => (mode === 'meaning' ? i.map : i.mapS)); buildLines(); alpha = 1; ns.forEach((n) => { n.fx = n.fy = null; }); kick(1); });
document.getElementById('add').addEventListener('click', () => captureDialog(dlg));
pills.innerHTML = `<button class="pill on" data-c="">All</button>` + ORDER.map((c) => `<button class="pill" data-c="${c}"><i style="background:${clusters[c].color}"></i>${esc(clusters[c].name)}</button>`).join('');
pills.addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (!b) return; focus = b.dataset.c && b.dataset.c !== focus ? b.dataset.c : null; applyFocus(); });
function linksFor(k) {
  const id = items[k].id; const out = [];
  act.forEach(([a, b, w, , r]) => { if (a === k) out.push([b, w, r]); else if (b === k) out.push([a, w, r]); });
  return out.sort((x, y) => y[1] - x[1]).slice(0, 6);
}
function openItem(k) {
  const it = items[k], col = clusters[it.cluster].color, idea = ideas[it.id];
  let h = `<h2 style="margin-top:0">${esc(it.title)}</h2>`;
  h += it.kind === 'Idea' ? `<p class="by">Idea · ${esc(it.by)}</p>` : `<p class="by">${it.kind} · ${esc(it.by)}${it.handle ? ' · @' + esc(it.handle) : ''}${it.date ? ' · ' + esc(it.date) : ''}</p>`;
  if (it.photos.length) h += `<div class="shots${it.photos.length > 1 ? ' many' : ''}">${it.photos.map((p) => `<img src="${esc(p)}" alt="${esc(it.alt)}">`).join('')}</div>`;
  if (idea) h += `<p class="note">${esc(idea.pitch)}</p><dl class="facts">${idea.steps.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
  else h += `<dl class="facts"><div><dt>What</dt><dd>${esc(it.what)}</dd></div><div><dt>Tool or technique</dt><dd>${esc(it.tool)}</dd></div><div><dt>Idea</dt><dd>${esc(it.idea)}</dd></div></dl>` + (it.note ? `<p class="note">${esc(it.note)}</p>` : '') + (it.why ? `<p class="why">${esc(it.why)}</p>` : '');
  h += `<p class="by" style="margin-top:12px">Sliders</p>${sliders(it, axes)}`;
  h += `<div class="chips"><span class="chip" style="background:#4d3533">${it.kind}</span><span class="chip" style="background:${col}">${esc(clusters[it.cluster].name)}</span>${it.also.map((a) => `<span class="chip" style="background:${clusters[a].color}">${esc(clusters[a].name)}</span>`).join('')}</div>`;
  h += `<p class="by" style="margin-top:14px">Linked to (${mode === 'meaning' ? 'by meaning' : 'by sliders'}), with the reason</p>${linksFor(k).map(([j, , r]) => `<div class="why-link"><div><button class="lk" data-k="${j}">${esc(items[j].title)}</button><p class="by">${esc(r)}</p></div><button class="x" data-rm="${esc(pairKey(it.id, items[j].id))}" aria-label="Remove this link" title="Remove this link">×</button></div>`).join('')}`;
  h += `<p class="by" style="margin-top:8px">Add a link: <select class="sel" id="addlink"><option value="">Choose</option>${items.map((x, j) => (j === k ? '' : `<option value="${j}">${esc(x.title)}</option>`)).join('')}</select></p>`;
  if (it.links.length) h += `<p class="by" style="margin-top:12px">${it.links.map((l, i) => `<a href="${/^https?:/.test(l) ? esc(l) : l.includes('/status/') ? 'https://x.com/' + esc(l) : 'https://' + esc(l)}">${it.links.length > 1 ? 'Link ' + (i + 1) : 'Source'}</a>`).join(' · ')}</p>`;
  h += `<button class="btn" data-close>Close</button>`; dlg.dataset.k = k;
  dlg.innerHTML = h; if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', (e) => {
  const l = e.target.closest('.lk'), r = e.target.closest('[data-rm]');
  if (l) openItem(+l.dataset.k);
  else if (r) { const o = overrides(); o.remove.push(r.dataset.rm); o.add = o.add.filter((x) => x !== r.dataset.rm); saveOverrides(o); buildLines(); kick(.4); openItem(+dlg.dataset.k); }
  else if (e.target.closest('[data-close]') || e.target === dlg) dlg.close();
});
dlg.addEventListener('change', (e) => { if (e.target.id !== 'addlink' || !e.target.value) return; const k = +dlg.dataset.k, j = +e.target.value, key = pairKey(items[k].id, items[j].id), o = overrides(); o.remove = o.remove.filter((x) => x !== key); if (!o.add.includes(key)) o.add.push(key); saveOverrides(o); buildLines(); kick(.4); openItem(k); });
const hk = items.findIndex((i) => '#' + i.id === location.hash); if (hk >= 0) openItem(hk);
