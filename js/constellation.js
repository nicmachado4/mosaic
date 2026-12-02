import { load, nav, esc, sliders, pairKey, overrides, saveOverrides, captureDialog } from './common.js';
const d = await load(); const { items, clusters, ideas, axes } = d;
const NAVY = '#14213d', W0 = 2000, H0 = 1250, R = 38, DOT = 4.5, DBG = location.search.includes('dbg');
const cv = document.getElementById('sky'), cx = cv.getContext('2d'), tip = document.getElementById('tip'), dlg = document.getElementById('dlg'), topEl = document.getElementById('top');
document.getElementById('nav').innerHTML = nav('board') + '';
const names = Object.keys(clusters), cl = items.map((i) => i.cluster);
let mode = new URLSearchParams(location.search).get('mode') === 'sliders' ? 'sliders' : 'meaning', kindF = '', focus = null, q = '';
document.getElementById('count').textContent = `${items.length} items: ${items.filter((i) => i.kind === 'Idea').length} ideas, ${items.filter((i) => i.kind === 'Tool').length} tools, ${items.filter((i) => i.kind === 'Inspiration').length} inspiration`;
// ---- layout: seeded force layout. Stretched link strength; in Meaning mode each theme pulls its members together.
function layout() {
  const n = items.length, meaning = mode === 'meaning'; let sd = 12345;
  const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ctr = {}; names.forEach((c, i) => { const a = i / names.length * 6.2832; ctr[c] = [.5 + .3 * Math.cos(a), .5 + .3 * Math.sin(a)]; });
  const Q = items.map((it, i) => meaning ? [ctr[cl[i]][0] + (rnd() - .5) * .2, ctr[cl[i]][1] + (rnd() - .5) * .2] : [it.mapS[0] + (rnd() - .5) * .02, it.mapS[1] + (rnd() - .5) * .02]);
  const raw = meaning ? d.edges : d.edgesS, lo = meaning ? .6 : .4, sp = meaning ? .26 : .5;
  const ed = raw.map(([a, b, w]) => [a, b, Math.pow(Math.max(0, (w - lo) / sp), 2)]);
  for (let it = 0; it < 600; it++) {
    const t = 1 - it / 600, F = Q.map(() => [0, 0]), cap = .05 * t + .002, c = {};
    if (meaning) names.forEach((k) => { const m = Q.filter((_, i) => cl[i] === k); c[k] = m.length ? [m.reduce((x, p) => x + p[0], 0) / m.length, m.reduce((x, p) => x + p[1], 0) / m.length] : [.5, .5]; });
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const dx = Q[a][0] - Q[b][0], dy = Q[a][1] - Q[b][1], dd = Math.hypot(dx, dy) + 1e-3, f = .002 / (dd * dd); F[a][0] += dx / dd * f; F[a][1] += dy / dd * f; F[b][0] -= dx / dd * f; F[b][1] -= dy / dd * f; }
    ed.forEach(([a, b, s]) => { const dx = Q[b][0] - Q[a][0], dy = Q[b][1] - Q[a][1]; F[a][0] += dx * s; F[a][1] += dy * s; F[b][0] -= dx * s; F[b][1] -= dy * s; });
    Q.forEach((p, i) => { if (meaning) { F[i][0] += 1.6 * (c[cl[i]][0] - p[0]); F[i][1] += 1.6 * (c[cl[i]][1] - p[1]); } else { F[i][0] += .15 * (items[i].mapS[0] - p[0]); F[i][1] += .15 * (items[i].mapS[1] - p[1]); } const m = Math.hypot(F[i][0], F[i][1]); if (m > cap) { F[i][0] *= cap / m; F[i][1] *= cap / m; } p[0] += F[i][0]; p[1] += F[i][1]; });
  }
  const xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = Math.max(...xs) - x0 || 1, sy = Math.max(...ys) - y0 || 1;
  const P = Q.map((p) => ({ x: 120 + (p[0] - x0) / sx * (W0 - 240), y: 120 + (p[1] - y0) / sy * (H0 - 240) }));
  for (let it = 0; it < 40; it++) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y, dd = Math.hypot(dx, dy) || .01; if (dd < 2 * R + 8) { const f = (2 * R + 8 - dd) / dd * .5; P[a].x -= dx * f / 2; P[a].y -= dy * f / 2; P[b].x += dx * f / 2; P[b].y += dy * f / 2; } }
  return P;
}
let P = layout();
// ---- links (with the user's add/remove edits), drawn set keeps each star's 3 strongest
let act = [], E = [], nb = [];
function active() { const o = overrides(); const rm = new Set(o.remove); const all = mode === 'meaning' ? d.edges : d.edgesS, thr = mode === 'meaning' ? d.thr : 0; const base = all.filter(([a, b]) => !rm.has(pairKey(items[a].id, items[b].id))); const have = new Set(base.map(([a, b]) => pairKey(items[a].id, items[b].id))); const extra = o.add.filter((k) => !have.has(k)).map((k) => { const [x, y] = k.split('|'); return [items.findIndex((i) => i.id === x), items.findIndex((i) => i.id === y), 1, 1, 'added by you']; }).filter(([a, b]) => a >= 0 && b >= 0); return { base: base.filter(([, , w]) => w >= thr), extra }; }
function buildLinks() { const { base, extra } = active(), deg = items.map(() => 0); act = base.concat(extra); E = base.slice().sort((a, b) => b[2] - a[2]).filter(([a, b]) => deg[a] < 3 && deg[b] < 3 && (deg[a]++, deg[b]++, true)).concat(extra); nb = items.map(() => new Set()); act.forEach(([a, b]) => { nb[a].add(b); nb[b].add(a); }); }
buildLinks();
const imgs = items.map(() => null);
function img(k) { if (imgs[k] === null) { const p = items[k].photos[0]; if (!p) { imgs[k] = false; return false; } const im = new Image(); im.src = p; im.onload = () => draw(); imgs[k] = im; } return imgs[k]; }
let w = 0, h = 0, dpr = 1, v = { s: 1, x: 0, y: 0 }, s0 = 1, hover = -1;
const topH = () => topEl.offsetHeight;
const fit = () => { const t = topH(), f = Math.min((w - 40) / W0, (h - t - 90) / H0); s0 = f; return { s: f, x: (w - W0 * f) / 2, y: t + (h - t - W0 * 0 - H0 * f) / 2 - 10 }; };
function resize() { dpr = devicePixelRatio || 1; w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; const first = !v.init; const f = fit(); if (first) { v = { ...f, init: 1 }; const p = new URLSearchParams(location.search); const fo = items.findIndex((i) => i.id === p.get('focus')); if (fo >= 0) { v.s = s0 * (+p.get('k') || 5); v.x = w / 2 - P[fo].x * v.s; v.y = h / 2 - P[fo].y * v.s; } else if (p.get('k')) { v.s = s0 * +p.get('k'); v.x = w / 2 - W0 / 2 * v.s; v.y = h / 2 - H0 / 2 * v.s; } } draw(); }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const reveal = () => sm(2.2, 4.2, v.s / s0);
const S = (p) => [p.x * v.s + v.x, p.y * v.s + v.y];
const match = (it) => (!q || `${it.title} ${it.by} ${it.handle} ${it.what} ${it.tool} ${it.idea} ${it.tags} ${it.note || ''} ${it.kind} ${clusters[it.cluster].name}`.toLowerCase().split(/\s+/).filter(Boolean).length && q.split(/\s+/).filter(Boolean).every((x) => `${it.title} ${it.by} ${it.handle} ${it.what} ${it.tool} ${it.idea} ${it.tags} ${it.note || ''} ${it.kind} ${clusters[it.cluster].name}`.toLowerCase().includes(x))) && (!kindF || it.kind === kindF) && (!focus || it.cluster === focus || it.also.includes(focus));
const rad = (e) => DOT + (R * v.s - DOT) * e;
function draw() {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  const e = reveal(), ok = items.map(match);
  if (e < .98) items.forEach((it, k) => { const [x, y] = S(P[k]), rr = 85 * v.s; if (x < -rr || x > w + rr || y < -rr || y > h + rr) return; const g = cx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, `rgba(20,33,61,${(ok[k] ? .075 : .02) * (1 - e)})`); g.addColorStop(1, 'rgba(20,33,61,0)'); cx.fillStyle = g; cx.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); });
  E.forEach(([a, b]) => {
    const [x1, y1] = S(P[a]), [x2, y2] = S(P[b]); if (Math.max(x1, x2) < -50 || Math.min(x1, x2) > w + 50 || Math.max(y1, y2) < -50 || Math.min(y1, y2) > h + 50) return;
    const on = hover >= 0 && (a === hover || b === hover), dim = !ok[a] || !ok[b], same = cl[a] === cl[b];
    cx.strokeStyle = `rgba(20,33,61,${on ? .75 : dim ? .05 : (same || mode === 'sliders' ? .3 : .14) - .08 * e})`; cx.lineWidth = on ? 1.4 : 1;
    cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
  });
  items.forEach((it, k) => {
    const [x, y] = S(P[k]), r = rad(e); if (x < -r - 20 || x > w + r + 20 || y < -r - 20 || y > h + r + 20) return;
    const m = ok[k], hv = k === hover || (hover >= 0 && nb[hover].has(k)), A = m ? 1 : .15; cx.globalAlpha = A;
    if (e < .02 || !img(k) || !img(k).complete) {
      if (hv && e < .5) { cx.fillStyle = 'rgba(20,33,61,.12)'; cx.beginPath(); cx.arc(x, y, r + 7, 0, 7); cx.fill(); }
      cx.fillStyle = DBG ? clusters[it.cluster].color : NAVY; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
      if (e > .6) { cx.save(); cx.beginPath(); cx.arc(x, y, r - 4, 0, 7); cx.clip(); cx.fillStyle = '#fff'; cx.font = '600 13px Georgia,serif'; cx.textAlign = 'center'; const ws = it.title.split(' '); const ln = ['']; let i = 0; ws.forEach((t) => { if ((ln[i] + ' ' + t).length > 16) { ln[++i] = t; } else ln[i] = (ln[i] + ' ' + t).trim(); }); ln.slice(0, 4).forEach((t, j) => cx.fillText(t, x, y + 5 + (j - (Math.min(ln.length, 4) - 1) / 2) * 17)); cx.restore(); }
    } else {
      const im = img(k); cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip(); cx.fillStyle = NAVY; cx.fill();
      cx.globalAlpha = A * Math.min(1, e * 1.6);
      const sc = Math.max(2 * r / im.width, 2 * r / im.height); cx.drawImage(im, x - im.width * sc / 2, y - im.height * sc / 2, im.width * sc, im.height * sc); cx.restore();
      cx.globalAlpha = A; cx.strokeStyle = NAVY; cx.lineWidth = 1 + 2.5 * e; cx.beginPath(); cx.arc(x, y, r - cx.lineWidth / 2, 0, 7); cx.stroke();
    }
    cx.globalAlpha = 1;
    if (e > .75) { cx.fillStyle = NAVY; cx.font = '500 12px Georgia,serif'; cx.textAlign = 'center'; cx.globalAlpha = sm(.75, 1, e) * A; cx.fillText(it.title.length > 34 ? it.title.slice(0, 33) + '…' : it.title, x, y + r + 18); cx.globalAlpha = 1; }
  });
}
function hit(mx, my) { const e = reveal(); let best = -1, bd = 1e9; items.forEach((_, k) => { const [x, y] = S(P[k]), dd = Math.hypot(x - mx, y - my); if (dd < Math.max(rad(e), 14) + 6 && dd < bd) { bd = dd; best = k; } }); return best; }
let anim = 0;
function go(t, ms = 650) { cancelAnimationFrame(anim); const a = { ...v }, t0 = performance.now(); const f = (n) => { const u = Math.min(1, (n - t0) / ms), k = u * u * (3 - 2 * u); v.s = a.s * (t.s / a.s) ** k; v.x = a.x + (t.x - a.x) * k; v.y = a.y + (t.y - a.y) * k; draw(); if (u < 1) anim = requestAnimationFrame(f); }; anim = requestAnimationFrame(f); }
function zoomAt(px, py, f) { const ns = Math.min(s0 * 9, Math.max(s0 * .8, v.s * f)), r = ns / v.s; v.x = px - (px - v.x) * r; v.y = py - (py - v.y) * r; v.s = ns; draw(); }
const ptrs = new Map(); let drag = null, pinch = null;
const pd = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
const quiet = () => { document.getElementById('hint').style.opacity = 0; };
cv.addEventListener('pointerdown', (ev) => { cancelAnimationFrame(anim); try { cv.setPointerCapture(ev.pointerId); } catch {} ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (ptrs.size === 2) { const g = pd(); pinch = { d: g.d, s: v.s, mx: g.mx, my: g.my, vx: v.x, vy: v.y }; drag = null; quiet(); }
  else if (ptrs.size === 1) drag = { x: ev.clientX, y: ev.clientY, vx: v.x, vy: v.y, moved: false }; });
cv.addEventListener('pointermove', (ev) => {
  if (ptrs.has(ev.pointerId)) ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pinch && ptrs.size >= 2) { const g = pd(), ns = Math.min(s0 * 9, Math.max(s0 * .8, pinch.s * g.d / pinch.d)), r = ns / pinch.s; v.s = ns; v.x = g.mx - (pinch.mx - pinch.vx) * r; v.y = g.my - (pinch.my - pinch.vy) * r; draw(); return; }
  if (drag) { const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; if (Math.hypot(dx, dy) > 8) { drag.moved = true; cv.classList.add('drag'); quiet(); } if (drag.moved) { v.x = drag.vx + dx; v.y = drag.vy + dy; draw(); return; } }
  if (ev.pointerType === 'touch') return;
  const k = hit(ev.clientX, ev.clientY); if (k !== hover) { hover = k; cv.classList.toggle('hot', k >= 0); draw(); }
  if (k >= 0 && reveal() < .75) { tip.textContent = items[k].title; tip.style.left = ev.clientX + 'px'; tip.style.top = ev.clientY + 'px'; tip.style.opacity = 1; } else tip.style.opacity = 0;
});
const upH = (ev) => { ptrs.delete(ev.pointerId); if (pinch) { if (ptrs.size < 2) { pinch = null; drag = null; if (ptrs.size === 1) { const [p] = [...ptrs.values()]; drag = { x: p.x, y: p.y, vx: v.x, vy: v.y, moved: true }; } } return; }
  const m = drag && drag.moved; drag = null; cv.classList.remove('drag'); if (m || ev.type === 'pointercancel') return; const k = hit(ev.clientX, ev.clientY); if (k < 0) return;
  if (reveal() < .8) { const s = s0 * 5; go({ s, x: w / 2 - P[k].x * s, y: (h + topH()) / 2 - P[k].y * s }); tip.style.opacity = 0; } else openItem(k); };
cv.addEventListener('pointerup', upH); cv.addEventListener('pointercancel', upH);
cv.addEventListener('wheel', (ev) => { ev.preventDefault(); cancelAnimationFrame(anim); zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * (ev.ctrlKey ? .01 : .0018))); quiet(); }, { passive: false });
const zb = (f) => () => { const s = Math.min(s0 * 9, Math.max(s0 * .8, v.s * f)), r = s / v.s, cy = (h + topH()) / 2; go({ s, x: w / 2 - (w / 2 - v.x) * r, y: cy - (cy - v.y) * r }, 350); };
document.getElementById('zin').onclick = zb(1.8); document.getElementById('zout').onclick = zb(1 / 1.8); document.getElementById('zfit').onclick = () => go(fit());
// ---- controls: search, kind, theme, mode, quick add
const qEl = document.getElementById('q'), kindsEl = document.getElementById('kinds'), pills = document.getElementById('pills'), panel = document.getElementById('panel');
qEl.addEventListener('input', () => { q = qEl.value.trim().toLowerCase(); draw(); });
kindsEl.innerHTML = `<button class="pill on" data-k="">All kinds</button>` + ['Idea', 'Inspiration', 'Tool'].map((k) => `<button class="pill" data-k="${k}">${k}</button>`).join('');
kindsEl.addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (!b) return; kindF = b.dataset.k; kindsEl.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p === b)); draw(); });
pills.innerHTML = `<button class="pill on" data-c="">All</button>` + names.map((c) => `<button class="pill" data-c="${c}"><i style="background:${clusters[c].color}"></i>${esc(clusters[c].name)}</button>`).join('');
pills.addEventListener('click', (e) => { const b = e.target.closest('.pill'); if (!b) return; focus = b.dataset.c && b.dataset.c !== focus ? b.dataset.c : null; pills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p.dataset.c === (focus || ''))); draw(); });
document.querySelectorAll('#modes [data-m]').forEach((p) => p.classList.toggle('on', p.dataset.m === mode));
document.getElementById('modes').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return; mode = b.dataset.m; document.querySelectorAll('#modes [data-m]').forEach((p) => p.classList.toggle('on', p === b)); P = layout(); buildLinks(); go(fit(), 300); });
document.getElementById('add').addEventListener('click', () => captureDialog(dlg));
const tgl = document.getElementById('tgl'); tgl.onclick = () => { const o = panel.classList.toggle('open'); tgl.setAttribute('aria-expanded', o); tgl.textContent = o ? 'Hide filters' : 'Filters'; setTimeout(resize, 0); };
// ---- detail card with sliders and link editing
function linksFor(k) { const out = []; act.forEach(([a, b, wt, , r]) => { if (a === k) out.push([b, wt, r]); else if (b === k) out.push([a, wt, r]); }); return out.sort((x, y) => y[1] - x[1]).slice(0, 6); }
function openItem(k) {
  const it = items[k], col = clusters[it.cluster].color, idea = ideas[it.id];
  let hh = `<h2 style="margin-top:0">${esc(it.title)}</h2>`;
  hh += it.kind === 'Idea' ? `<p class="by">Idea · ${esc(it.by)}</p>` : `<p class="by">${it.kind} · ${esc(it.by)}${it.handle ? ' · @' + esc(it.handle) : ''}${it.date ? ' · ' + esc(it.date) : ''}</p>`;
  if (it.photos.length) hh += `<div class="shots${it.photos.length > 1 ? ' many' : ''}">${it.photos.map((p) => `<img src="${esc(p)}" alt="${esc(it.alt)}">`).join('')}</div>`;
  if (idea) hh += `<p class="note">${esc(idea.pitch)}</p><dl class="facts">${idea.steps.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
  else hh += `<dl class="facts"><div><dt>What</dt><dd>${esc(it.what)}</dd></div><div><dt>Tool or technique</dt><dd>${esc(it.tool)}</dd></div><div><dt>Idea</dt><dd>${esc(it.idea)}</dd></div></dl>` + (it.note ? `<p class="note">${esc(it.note)}</p>` : '') + (it.why ? `<p class="why">${esc(it.why)}</p>` : '');
  hh += `<p class="by" style="margin-top:12px">Sliders</p>${sliders(it, axes)}`;
  hh += `<div class="chips"><span class="chip" style="background:#4d3533">${it.kind}</span><span class="chip" style="background:${col}">${esc(clusters[it.cluster].name)}</span>${it.also.map((a) => `<span class="chip" style="background:${clusters[a].color}">${esc(clusters[a].name)}</span>`).join('')}</div>`;
  hh += `<p class="by" style="margin-top:14px">Linked to (${mode === 'meaning' ? 'by meaning' : 'by sliders'}), with the reason</p>${linksFor(k).map(([j, , r]) => `<div class="why-link"><div><button class="lk" data-k="${j}">${esc(items[j].title)}</button><p class="by">${esc(r)}</p></div><button class="x" data-rm="${esc(pairKey(it.id, items[j].id))}" aria-label="Remove this link" title="Remove this link">×</button></div>`).join('')}`;
  hh += `<p class="by" style="margin-top:8px">Add a link: <select class="sel" id="addlink"><option value="">Choose</option>${items.map((x, j) => (j === k ? '' : `<option value="${j}">${esc(x.title)}</option>`)).join('')}</select></p>`;
  if (it.links.length) hh += `<p class="by" style="margin-top:12px">${it.links.map((l, i) => `<a href="${/^https?:/.test(l) ? esc(l) : l.includes('/status/') ? 'https://x.com/' + esc(l) : 'https://' + esc(l)}">${it.links.length > 1 ? 'Link ' + (i + 1) : 'Source'}</a>`).join(' · ')}</p>`;
  hh += `<button class="btn" data-close>Close</button>`; dlg.dataset.k = k; dlg.innerHTML = hh; if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', (e) => {
  const l = e.target.closest('.lk'), r = e.target.closest('[data-rm]');
  if (l) openItem(+l.dataset.k);
  else if (r) { const o = overrides(); o.remove.push(r.dataset.rm); o.add = o.add.filter((x) => x !== r.dataset.rm); saveOverrides(o); buildLinks(); draw(); openItem(+dlg.dataset.k); }
  else if (e.target.closest('[data-close]') || e.target === dlg) dlg.close();
});
dlg.addEventListener('change', (e) => { if (e.target.id !== 'addlink' || !e.target.value) return; const k = +dlg.dataset.k, j = +e.target.value, key = pairKey(items[k].id, items[j].id), o = overrides(); o.remove = o.remove.filter((x) => x !== key); if (!o.add.includes(key)) o.add.push(key); saveOverrides(o); buildLinks(); draw(); openItem(k); });
addEventListener('resize', resize); resize();
const hk = items.findIndex((i) => '#' + i.id === location.hash); if (hk >= 0) { openItem(hk); }
if (new URLSearchParams(location.search).has('selftest')) {
  const ev = (t, id, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
  const log = []; ev('pointerdown', 1, 200, 400); ev('pointermove', 1, 260, 460); ev('pointerup', 1, 260, 460); log.push('drag dx=' + Math.round(v.x));
  const a = v.s; ev('pointerdown', 2, 150, 400); ev('pointerdown', 3, 250, 400); ev('pointermove', 2, 80, 400); ev('pointermove', 3, 320, 400); ev('pointerup', 2, 80, 400); ev('pointerup', 3, 320, 400); log.push('pinch x' + (v.s / a).toFixed(2));
  const [x, y] = S(P[0]); const b = v.s; ev('pointerdown', 4, x, y); ev('pointerup', 4, x, y); setTimeout(() => { log.push('tap zoom x' + (v.s / b).toFixed(2)); const p = document.createElement('pre'); p.style.cssText = 'position:fixed;top:200px;left:8px;background:#fff;z-index:99;font-size:13px'; p.textContent = log.join(' | '); document.body.appendChild(p); }, 900);
}
