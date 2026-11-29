export async function load() { const r = await fetch('data/data.json?v=' + Date.now(), { cache: 'no-store' }); return r.json(); }
export function nav(active) {
  const links = [['index.html', 'Board', 'board'], ['list.html', 'List', 'list'], ['how.html', 'How it works', 'how']];
  return `<nav>${links.map(([h, t, k]) => `<a href="${h}"${k === active ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>`;
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const get = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
export const pairKey = (a, b) => [a, b].sort().join('|');
export const overrides = () => get('iw-links', { remove: [], add: [] });
export const saveOverrides = (o) => put('iw-links', o);
export const drafts = () => get('iw-drafts', []);
export const saveDrafts = (x) => put('iw-drafts', x);
export function sliders(it, axes) {
  return `<div class="sliders">${axes.map(([lo, hi], k) => { const v = it.scores[k]; return `<div class="sl" title="${esc(lo)} to ${esc(hi)}: ${v} of 10"><span>${esc(lo)}</span><i class="tr"><b style="left:${v * 10}%"></b></i><span>${esc(hi)}</span></div>`; }).join('')}</div>`;
}
export function match(it, q, clusters) {
  if (!q) return true; const hay = `${it.title} ${it.by} ${it.handle} ${it.what} ${it.tool} ${it.idea} ${it.tags} ${it.note} ${it.kind} ${clusters[it.cluster].name}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
export function captureDialog(dlg) {
  dlg.innerHTML = `<h2 style="margin-top:0">Quick add</h2><p class="by">Paste a link or type the idea. It is saved as a draft on this device and shows at the top of the List.</p><textarea id="captext" class="search" rows="4" style="padding:10px" placeholder="A link, or the idea in your own words"></textarea><div class="chips"><button class="btn" id="capsave">Save draft</button><button class="btn" data-close>Close</button></div>`;
  dlg.showModal();
  dlg.querySelector('#capsave').onclick = () => { const t = dlg.querySelector('#captext').value.trim(); if (!t) return; saveDrafts([{ id: Date.now(), text: t, ts: new Date().toISOString().slice(0, 10) }, ...drafts()]); dlg.close(); };
  dlg.querySelector('[data-close]').onclick = () => dlg.close();
}
