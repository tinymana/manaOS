'use strict';
/* The floating session. Each device keeps one file in ~/.config/sessions with
   its open windows, drafts and place in each folder. The newest one can be
   picked up anywhere. Real paths are stored relative to a project or the home
   folder, so they land in the right place on the next computer. */
const SESS = HOME + '/.config/sessions';
const device = { id: '', label: '', name: '' };
function nameDevice() {
  if (host.on) { Object.assign(device, { id: host.id, label: host.label, name: host.info.hostname.replace(/\.local$/, '') }); return; }
  let id = quietGet('mana-device'); if (!id) { id = 'web-' + Math.random().toString(36).slice(2, 10); quietSet('mana-device', id); }
  const u = navigator.userAgent, what = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 2) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac browser' : /Windows/.test(u) ? 'PC browser' : 'Browser';
  Object.assign(device, { id, label: what, name: what });
}
const sessions = () => fs.has(SESS) ? fs.list(SESS).filter(n => n.endsWith('.json')).map(n => ({ id: n.slice(0, -5), ...(readJson(`${SESS}/${n}`) || {}) })).filter(s => s.at && Array.isArray(s.wins)).sort((a, b) => b.at - a.at) : [];
const mostActive = () => sessions()[0];

function toRef(p) {
  if (!host.on) return null; p = slash(p); let best = null;
  for (const [id, r] of Object.entries(machine.repos)) if (r.path && !r.missing && (p === r.path || p.startsWith(r.path + '/')) && (!best || r.path.length > best.len)) best = { proj: id, rel: p.slice(r.path.length), len: r.path.length };
  if (best) return { proj: best.proj, rel: best.rel };
  const h = host.info.homedir; return p === h || p.startsWith(h + '/') ? { home: p.slice(h.length) } : { abs: p, os: host.info.platform };
}
async function fromRef(r) {
  let p = null; if (!r || !host.on) return null;
  if (r.proj) { const m = machine.repos[r.proj]; p = m?.path && !m.missing ? m.path + r.rel : null; } else if (r.home !== undefined) p = host.info.homedir + r.home; else if (r.os === host.info.platform) p = r.abs;
  return p && await host.d.fs.exists(native(p)).catch(() => false) ? p : null;
}

(window.EXTRA ||= []).push(UI => {
const { h, icon, oops, wins, APP, snapAll, openSaved, dialog } = UI;
let live = false, last = '', lastAt = 0, active = 0, asked = 0, parked = [];
const isHost = a => a === 'realterm' || a === 'computer';
function pack(w) {
  if (isHost(w.app)) { const p = w.arg?.path || w.arg?.cwd, ref = p && toRef(p); return ref ? { ...w, arg: null, ref } : null; }
  const ep = w.app === 'editor' && String(w.arg?.path || '').startsWith('host:') ? w.arg.path.slice(5) : null;
  if (ep) { const ref = toRef(ep); return ref ? { ...w, arg: null, ref, text: w.arg.text } : null; }
  return w;
}
async function unpack(w) {
  if (!w.ref) return w; const p = await fromRef(w.ref); if (!p) return null;
  return { ...w, arg: w.app === 'realterm' ? { cwd: p } : w.app === 'computer' ? { path: p } : { path: 'host:' + p, ...(w.text !== undefined ? { text: w.text } : {}) } };
}
const mine = () => sessions().find(s => s.id === device.id);
function save(now) {
  if (!live || store.mode === 'connecting') return; const s = snapAll();
  const body = { label: device.label, name: device.name, ask: s.ask, wins: [...s.wins.map(pack).filter(Boolean), ...parked.slice(-12)] };
  if (JSON.stringify(body).length > 150000) { body.cut = true; for (const w of body.wins) { delete w.text; if (w.arg?.text) w.arg = { path: w.arg.path }; } }
  const sig = JSON.stringify(body), used = active > lastAt;
  if (!used || (sig === last && active - lastAt < 60000 && !now) || (sig === last && active - lastAt < 5000)) return;
  last = sig; lastAt = Date.now(); try { fs.mkdir(SESS, {}, true); fs.write(`${SESS}/${device.id}.json`, JSON.stringify({ ...body, at: lastAt }), {}); if (now) flush(); } catch (e) { log('float', e.message, 'warn'); }
}
const label = s => s.label === s.name ? s.label : `${s.label}`;
async function bring(s, quiet) {
  const back = snapAll().wins; await Promise.race([hostReady, wait(3500)]);
  for (const w of [...wins]) if (w.snap?.()?.text === undefined) await w.close(true);
  parked = []; const lost = [];
  for (const w of s.wins) { if (w.ref && !host.on) { parked.push(w); continue; } const u = await unpack(w); if (!u) { if (w.ref) { lost.push(w); parked.push(w); } continue; } try { openSaved(u); } catch { } }
  if (s.ask && !document.querySelector('#askbox').value) document.querySelector('#askbox').value = s.ask;
  asked = s.at; active = Date.now(); live = true; save(); if (quiet) return;
  const m = machines().find(x => x.id === s.id), left = m ? Object.entries(m.repos || {}).filter(([id, r]) => !r.missing && (r.dirty || r.ahead) && projects.get(id)).map(([id]) => projects.get(id).name) : [];
  const later = parked.length - lost.length, notes = [later && `${later} ${later > 1 ? 'windows need' : 'window needs'} a computer and will reopen there.`, lost.length && `${lost.length} ${lost.length > 1 ? 'folders are' : 'folder is'} not on this ${device.label}, so ${lost.length > 1 ? 'they wait' : 'it waits'} for the next one.`, left.length && `Not pushed from the ${label(s)}: ${left.slice(0, 3).join(', ')}${left.length > 3 ? ` and ${left.length - 3} more` : ''}.`, s.cut && 'A draft was too long to bring.'].filter(Boolean).join(' ');
  notify(`Picked up from your ${label(s)}`, notes, ['Undo', async () => { for (const w of [...wins]) await w.close(true); for (const w of back) try { openSaved(w); } catch { } }]);
}
function check() {
  const t = sessions().find(s => s.id !== device.id), me = mine();
  if (!live || !t || t.at <= asked || t.at <= (me?.at || 0) || Date.now() - t.at > 12096e5) return; asked = t.at;
  if (!t.wins.length || JSON.stringify(t.wins.map(w => [w.app, w.arg, w.ref])) === JSON.stringify((me?.wins || []).map(w => [w.app, w.arg, w.ref]))) return;
  if (!wins.length) return bring(t); notify(`Continue from your ${label(t)}?`, `${t.wins.length} open ${t.wins.length > 1 ? 'windows' : 'window'} there.`, ['Bring it here', () => bring(t)]);
}
const touch = e => { if (!e.isTrusted) return; const gap = Date.now() - active; if (gap > 60000) check(); active = Date.now(); };
addEventListener('pointerdown', touch, true); addEventListener('keydown', touch, true); addEventListener('focus', () => { if (Date.now() - active > 60000) check(); });
setInterval(() => save(), 4000); let lastRepo = 0;
const leave = () => { save(true); if (host.on && Date.now() - lastRepo > 30000) { lastRepo = Date.now(); refreshRepos(); } };
addEventListener('blur', leave); addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => document.hidden && leave());

const ago = t => { const m = (Date.now() - t) / 6e4; return m < 2 ? 'just now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${m / 60 | 0} h ago` : `${m / 1440 | 0} days ago`; };
const names = s => [...new Set(s.wins.map(w => APP[w.app]?.name || (w.app.endsWith('.app') && fs.has(w.app) ? appInfo(w.app).name : null)).filter(Boolean))].join(', ');
const btn = document.querySelector('#float'), show = () => { btn.hidden = sessions().length < 2; };
btn.onclick = () => dialog(c => [h('h3', { text: 'Your devices' }), h('p', { style: 'color:var(--mute);margin:0 0 8px', text: `You are on ${device.name}. Bring over what is open anywhere else.` }), ...sessions().filter(s => s.id !== device.id).map(s => h('div', { class: 'tk', style: 'border-top:1px solid var(--line);padding:8px 0' }, h('span', {}, h('b', { text: s.label === s.name ? s.name : `${s.label}, ${s.name}` }), h('br'), h('small', { style: 'color:var(--mute)', text: `${ago(s.at)}. ${names(s) || 'Nothing open'}` })), h('button', { style: 'width:auto;color:var(--act);font-weight:700', text: 'Bring here', disabled: !s.wins.length, onclick: () => { c(); bring(s).catch(oops); } }), h('button', { 'aria-label': 'Forget ' + s.name, onclick: () => { fs.rm(`${SESS}/${s.id}.json`, {}); c(); show(); } }, icon('x')))), h('div', { class: 'row' }, h('button', { class: 'btn go', text: 'Close', onclick: () => c() }))]);
on('fs', p => { if (p.startsWith(SESS)) show(); });
on('host', async () => { const old = device.id; nameDevice(); if (old && old !== device.id && old.startsWith('web-') && fs.has(`${SESS}/${old}.json`)) fs.rm(`${SESS}/${old}.json`, {}); if (host.on && parked.length && live) { const L = parked; parked = []; for (const w of L) { const u = await unpack(w); if (u) try { openSaved(u); } catch { } else parked.push(w); } } });
window.FLOAT = { bring, save, check, async boot(hadWindows) {
  if (hadWindows || store.mode === 'connecting') { nameDevice(); live = true; show(); return; }
  await Promise.race([hostReady, wait(3500)]); nameDevice(); show(); if (wins.length || active) { live = true; return; }
  const [t] = sessions(), me = mine(); live = true; if (!t || !t.wins.length || Date.now() - t.at > 12096e5) return;
  if (t.id === device.id) await bring(t, true); else if (t.at > (me?.at || 0)) await bring(t);
} };
});
