import { load, nav, esc } from './common.js';
const d = await load();
document.getElementById('nav').innerHTML = nav('how');
const sec = (title, rows) => `<h2>${title}</h2>` + rows.map(([h, t]) => `<h3>${esc(h)}</h3><p class="note">${esc(t)}</p>`).join('');
document.getElementById('how').innerHTML = sec('How this works', d.how.today) + sec('Where the model is going', d.how.ideal) + `<h2>Moving it to your own hosting</h2>` + d.how.migrate.map((t) => `<p class="note">${esc(t)}</p>`).join('');
