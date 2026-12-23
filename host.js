'use strict';
/* The real computer. Only present when ManaOS runs as an installed desktop app
   and the person has allowed full access. Everything here is off elsewhere. */
const host = { d: null, on: false, state: 'checking', install: 'unavailable', info: null, id: '', label: '', win: false };
const quietGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, quietSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } };
const slash = p => String(p).replace(/\\/g, '/');
const native = p => host.win ? p.replace(/\//g, '\\') : p;
const hostTilde = p => host.info && (p === host.info.homedir || p.startsWith(host.info.homedir + '/')) ? '~' + p.slice(host.info.homedir.length) : p;
const hostPath = p => { p = slash(p); return p === '~' ? host.info.homedir : p.startsWith('~/') ? host.info.homedir + p.slice(1) : /^(\/|[a-z]:)/i.test(p) ? p.replace(/(.)\/$/, '$1') : host.info.homedir + '/' + p; };
const hostName = p => p.split('/').filter(Boolean).pop() || p;
const hostUp = p => { const u = p.replace(/\/[^/]*$/, ''); return !u ? '/' : /^[a-z]:$/i.test(u) ? u + '/' : u; };
const hostJoin = (d, n) => d.replace(/\/$/, '') + '/' + n;

const hostReady = use('desktop').then(async d => {
  host.d = d; host.install = await d?.install?.state?.().catch(() => 'unavailable') || 'unavailable';
  if (!d?.fs) { host.state = 'web'; emit('host'); return; }
  drawIcon(d); await hostCheck();
}).catch(() => { host.state = 'web'; emit('host'); });
async function hostCheck() {
  let s = 'unavailable'; for (let i = 0; i < 4; i++) { s = await host.d.permissions.state('full-access').catch(() => 'unavailable'); if (s !== 'unavailable') break; await wait(700); }
  host.state = s; if (s === 'granted' && quietGet('mana-loose') !== '1') await hostUpNow(); emit('host');
}
async function hostUpNow() {
  const i = await host.d.os.info(); host.info = { ...i, homedir: slash(i.homedir), tmpdir: slash(i.tmpdir) }; host.win = i.platform === 'win32';
  host.id = slug(i.hostname.replace(/\.local$/, '')); host.label = host.win ? 'PC' : i.platform === 'darwin' ? 'Mac' : 'Linux PC';
  host.on = true; log('host', `connected to ${i.hostname}`); await loadMachine();
}
/* Let go of this computer: nothing here can reach it until the person latches on again. */
function hostRelease() { quietSet('mana-loose', '1'); host.on = false; okayed.clear(); log('host', 'let go of ' + host.info.hostname); emit('host'); }
/* Call from a click: the first time, the desktop app asks the person. */
async function hostConnect() {
  if (host.on) return true; quietSet('mana-loose', null);
  if (!host.d?.fs) throw Error('Install ManaOS as a desktop app first.');
  if (host.state === 'denied') { await host.d.permissions.manage(); }
  else await host.d.permissions.request(['full-access', 'notifications', 'shortcuts', 'menu-bar']);
  await hostCheck();
  if (!host.on) throw Error(host.state === 'denied' ? 'Access is turned off. Turn on full access in the app’s Permissions.' : 'Access was not allowed.');
  return true;
}
async function drawIcon(d) {
  try {
    const im = new Image(); im.src = 'img/mark.png'; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#04082b'; g.beginPath(); g.roundRect(12, 12, 232, 232, 54); g.fill(); g.drawImage(im, 40, 72, 176, 176 * im.height / im.width); await d.app.dock.setIcon(c.toDataURL('image/png'));
  } catch { }
}

/* Run a program without a shell, so names and messages are never interpreted. */
function hostSpawn(cmd, args, cwd, signal) {
  return new Promise((ok, no) => {
    let out = '', err = '', done = false; const p = host.d.childProcess.spawn(cmd, args, { cwd: cwd && native(cwd) });
    const end = code => { if (done) return; done = true; ok({ out, err, code: code ?? 1 }); };
    p.stdout.on('data', s => out += s); p.stderr.on('data', s => err += s); p.on('error', e => { if (!done) { done = true; no(e); } });
    p.on('close', end); p.on('exit', c => setTimeout(end, 400, c)); signal?.addEventListener('abort', () => p.kill().catch(() => { }));
  });
}
async function hostExec(command, cwd, input) {
  const r = await host.d.childProcess.exec(command, { cwd: native(cwd || host.info.homedir), timeout: 120000, ...(input ? { input } : {}) });
  return { out: r.stdout + (r.stderr ? (r.stdout && !r.stdout.endsWith('\n') ? '\n' : '') + r.stderr : '') + (r.truncated ? '\n(output was cut)' : ''), code: r.code ?? 1 };
}

/* Which commands Claude may run without asking: ones that only look. Anything
   not clearly on this list asks first, including anything near a secret. */
const SECRET = /(^|[\s/\\"'=:,])\.(?!git\b|gitignore|github|\/|\.|\s|$)|id_(rsa|ed25519)|\.(pem|key|p12|pfx|kdbx)\b|secret|credential|token|passw|keychain|cookies|login data/i;
function lookOnly(command) {
  if (SECRET.test(command) || /[`$<>%\n^?{}[\]]|\w["']+\w|(^|[^&])&([^&]|$)/.test(command) || (!host.win && command.includes('\\'))) return false;
  return command.split(/&&|\|\||\||;/).every(part => {
    const w = part.trim().split(/\s+/), c = w[0], a = w.slice(1), has = re => a.some(x => re.test(x));
    if (/^(cd|ls|pwd|cat|head|tail|wc|dir|type|where|which|whoami|hostname|uname|date|df|du|ps|echo|file|stat|tasklist|systeminfo|ver)$/.test(c)) return !((c === 'date' || c === 'hostname') && a.length) && !(c === 'file' && has(/^-.*C|^--comp/));
    if (c === 'grep' || c === 'rg' || c === 'findstr') return a.every(x => x.startsWith('--') ? /^--(include|count|ignore-case|line-number|files-with-matches|glob|type|max-count|context)(=|$)/.test(x) : x[0] === '-' ? /^-[inlcowvEFABCm0-9e]+$/.test(x) : !(host.win && /^\/s/i.test(x)));
    if (c === 'find') return !has(/^-(delete|exec|execdir|ok|okdir|fprint|fprintf|fls)/);
    if (/^(node|npm|npx|python3?|pip3?|git|cargo|go|ruby|java|ffmpeg|godot)$/.test(c) && a.length === 1 && /^(-v|-V|--version)$/.test(a[0])) return true;
    if (c === 'git') {
      let i = 0; if (a[0] === '-C') i = 2; const s = a[i], r = a.slice(i + 1); if (r.some(x => /^--(?!oneline$)(o|ext|textc|exec|upl)/.test(x))) return false;
      if (/^(status|log|diff|show|rev-parse|ls-files|shortlog|blame|describe)$/.test(s)) return true;
      if (s === 'branch') return r.every(x => /^(-a|-v|-vv|-r|--show-current|--list)$/.test(x)); if (s === 'remote') return !r.length || r.join() === '-v'; if (s === 'stash') return r[0] === 'list' && r.length === 1;
    }
    return false;
  });
}
const okayed = new Set();                     // exact commands allowed until ManaOS closes
async function hostApprove(command, cwd) {
  const k = cwd + '\0' + command; if (lookOnly(command) || okayed.has(k)) return;
  const v = await askBox({ title: `Let Claude run this on your ${host.label}?`, body: `${command}\n\nin ${hostTilde(cwd)}`, ok: 'Run it', also: 'Always, until I close ManaOS' });
  if (v === 'also') okayed.add(k); else if (!v) throw Error('the person said no');
}

/* ---------- git ---------- */
const git = async (dir, ...a) => { const r = await hostSpawn('git', a, dir); if (r.code) throw Error((r.err || r.out).trim().split('\n').slice(-4).join('\n') || `git ${a[0]} failed`); return r.out; };
const repoId = url => { const m = /(?:^|[:/])([^/:\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(url || ''); return m ? m[1].toLowerCase() : ''; };
async function gitState(dir) {
  const s = { path: dir, branch: '', dirty: 0, ahead: 0, behind: 0, up: false, files: [] };
  for (const l of (await git(dir, 'status', '--porcelain=v2', '--branch', '--untracked-files=normal')).split('\n')) {
    let m; if ((m = /^# branch\.head (.*)/.exec(l))) s.branch = m[1]; else if (/^# branch\.upstream/.test(l)) s.up = true; else if ((m = /^# branch\.ab \+(\d+) -(\d+)/.exec(l))) { s.ahead = +m[1]; s.behind = +m[2]; }
    else if ((m = /^1 (..) (?:\S+ ){6}(.*)/.exec(l)) || (m = /^2 (..) (?:\S+ ){7}([^\t]*)/.exec(l)) || (m = /^u (..) (?:\S+ ){8}(.*)/.exec(l))) s.files.push([m[1].replace(/\./g, ''), m[2]]); else if (l.startsWith('? ')) s.files.push(['new', l.slice(2)]);
  }
  s.dirty = s.files.length;
  try { const [t, ...m] = (await git(dir, 'log', '-1', '--format=%ct %s')).trim().split(' '); s.last = +t * 1000; s.subject = m.join(' ').slice(0, 120); if (!s.up) s.ahead = +(await git(dir, 'rev-list', '--count', 'HEAD', '--not', '--remotes')).trim() || 0; } catch { }
  return s;
}

/* ---------- projects ----------
   One JSON file per project in ~/Projects, shared by every device. Each
   computer writes only its own file in ~/.config/machines. */
const PROJ = HOME + '/Projects', MACH = HOME + '/.config/machines';
const STATUS = { active: 'Active', idea: 'Idea', paused: 'Paused', live: 'Live', done: 'Done' };
const readJson = p => { try { const v = JSON.parse(fs.read(p)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const projects = {
  list: () => fs.has(PROJ) ? fs.list(PROJ).filter(n => n.endsWith('.json')).map(n => projects.get(n.slice(0, -5))).filter(Boolean) : [],
  get(id) { const j = readJson(`${PROJ}/${id}.json`); if (!j) return null; return { id, name: String(j.name || id), status: STATUS[j.status] ? j.status : 'active', next: String(j.next || ''), notes: String(j.notes || ''), repo: String(j.repo || ''), tasks: Array.isArray(j.tasks) ? j.tasks.filter(t => t?.t).map(t => ({ t: String(t.t), done: !!t.done, due: t.due ? String(t.due) : undefined })) : [], links: Array.isArray(j.links) ? j.links.map(String) : [], at: +j.at || 0 }; },
  save(p, ctx = {}) { const { id, ...v } = p; v.at = Date.now(); fs.mkdir(PROJ, ctx, true); fs.write(`${PROJ}/${id}.json`, JSON.stringify(v, null, 2) + '\n', { ...ctx, agent: false }); return p; },
  add(name, o = {}) { let id = slug(name), k = 2; while (fs.has(`${PROJ}/${id}.json`)) id = `${slug(name)}-${k++}`; return projects.save({ id, name, status: 'active', next: '', notes: '', repo: '', tasks: [], links: [], ...o }); },
  find: n => { const s = slug(n), L = projects.list(); return L.find(p => p.id === s || slug(p.name) === s) || L.find(p => p.id.startsWith(s) || slug(p.name).includes(s)); },
  url: p => /^https:\/\//.test(p.repo) ? p.repo.replace(/\.git$/, '') : repoId(p.repo) ? 'https://github.com/' + repoId(p.repo) : '',
};
const machine = { id: '', repos: {}, roots: [] };
const machines = () => fs.has(MACH) ? fs.list(MACH).map(n => ({ id: n.replace(/\.json$/, ''), ...(readJson(`${MACH}/${n}`) || {}) })) : [];
async function loadMachine() {
  while (store.mode === 'connecting') await wait(200);
  machine.id = host.id; const j = readJson(`${MACH}/${host.id}.json`); machine.repos = j?.repos || {}; machine.roots = j?.roots || []; saveMachine();
}
let machineSaved = '';
function saveMachine() {
  const repos = Object.fromEntries(Object.entries(machine.repos).map(([k, r]) => [k, { path: r.path, branch: r.branch, dirty: r.dirty, ahead: r.ahead, behind: r.behind, last: r.last, subject: r.subject, missing: r.missing }]));
  const body = { name: host.info.hostname.replace(/\.local$/, ''), label: host.label, roots: machine.roots, repos }, k = JSON.stringify(body) + Math.floor(Date.now() / 3.6e6);
  if (k === machineSaved) return; machineSaved = k; fs.mkdir(MACH, {}, true); fs.write(`${MACH}/${host.id}.json`, JSON.stringify({ ...body, seen: Date.now() }), {});
}
async function pool(L, n, f) { const q = [...L]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }
let refreshing = null;
const refreshRepos = (fetchFirst, only) => refreshing ||= (async () => {
  try {
    await pool(Object.keys(machine.repos).filter(id => (!only || id === only) && fs.has(`${PROJ}/${id}.json`)), 4, async id => {
      const path = machine.repos[id].path;
      try { if (!await host.d.fs.exists(native(path))) { machine.repos[id] = { path, missing: true }; return; } if (fetchFirst) await git(path, 'fetch', '--quiet').catch(e => log('git', `${id}: ${e.message}`, 'warn')); machine.repos[id] = await gitState(path); } catch (e) { machine.repos[id] = { ...machine.repos[id], error: e.message }; }
      emit('repos');
    }); saveMachine();
  } finally { refreshing = null; emit('repos'); }
})();
const SKIP = /^(\.|node_modules$|Library$|AppData$|Applications$|Pictures$|Music$|Movies$|Videos$|Program|Windows$|\$|System Volume)/i;
async function findRepos(roots, deep = 3, tick) {
  const found = new Map(), seen = new Set();
  const go = async (d, n) => {
    if (seen.has(d) || seen.size > 4000) return; seen.add(d); if (seen.size % 25 === 0) tick?.(seen.size, found.size);
    let L; try { L = await host.d.fs.readdir(native(d)); } catch { return; }
    if (L.some(e => e.name === '.git')) { found.set(d, 1); return; } if (n) await pool(L.filter(e => e.isDirectory && !e.isSymbolicLink && !SKIP.test(e.name)), 6, e => go(hostJoin(d, e.name), n - 1));
  };
  for (const r of roots) await go(r, deep);
  const out = []; await pool([...found.keys()], 5, async path => { let url = ''; try { url = (await git(path, 'remote', 'get-url', 'origin')).trim(); } catch { } out.push({ path, url: url.replace(/\/\/[^/@]+@/, '//'), name: hostName(path) }); });
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------- commands ---------- */
cmd('host', 'host command...', 'Run a command on your real computer', async (a, io) => { if (io.sh.agent) throw Error('use the computer tool instead'); if (!host.on) throw Error('ManaOS is not connected to a computer here. See Settings.'); const r = await hostExec(a.join(' '), io.sh.vars.HOSTDIR, io.in); io.out(r.out); return r.code; }, 'system');
cmd('project projects', 'project [list | show NAME | add NAME [REPO] | set NAME status|next|notes|repo VALUE | task NAME TEXT | done NAME NUMBER]', 'Your project board', async (a, io) => {
  const [k = 'list', n, ...r] = a, need = () => { const p = n && projects.find(n); if (!p) throw Error(`no project called ${n || '(missing name)'}`); return p; };
  if (k === 'list') return put(io, projects.list().map(p => `${pad(p.id, 26)} ${pad(STATUS[p.status], 7)} ${p.next}`));
  if (k === 'show') { const p = need(); return io.out(`${p.name} (${STATUS[p.status]})\nNext: ${p.next || 'not set'}\nRepo: ${p.repo || 'none'}\n${p.tasks.map((t, i) => `${i + 1}. [${t.done ? 'x' : ' '}] ${t.t}`).join('\n')}\n${p.notes}\n`); }
  if (k === 'add') { if (!n) throw Error('needs a name'); const p = projects.add(n, { repo: r[0] || '' }); return io.out(`added ${p.id}\n`); }
  if (k === 'set') { const p = need(), f = r.shift(), v = r.join(' '); if (!['status', 'next', 'notes', 'repo', 'name'].includes(f)) throw Error(`cannot set ${f}`); if (f === 'status' && !STATUS[v]) throw Error('status is one of: ' + Object.keys(STATUS).join(', ')); p[f] = v; projects.save(p); return io.out(`${p.id}: ${f} updated\n`); }
  if (k === 'task') { const p = need(); p.tasks.push({ t: r.join(' '), done: false }); projects.save(p); return io.out(`${p.id}: task ${p.tasks.length} added\n`); }
  if (k === 'done') { const p = need(), t = p.tasks[r[0] - 1]; if (!t) throw Error('no task with that number'); t.done = true; projects.save(p); return io.out(`${p.id}: done, ${t.t}\n`); }
  throw Error('try: help project');
}, 'system');

/* ---------- what Claude is told and given ---------- */
function hostPrompt() {
  const L = projects.list().slice(0, 60), ms = machines();
  let s = L.length ? `\n\nProjects (the board in ~/Projects; change it with the "project" command, never by editing the JSON):\n${L.map(p => { const w = ms.flatMap(m => m.repos?.[p.id] ? [`on ${m.name}: ${m.repos[p.id].path}, ${m.repos[p.id].dirty || 0} changed, ${m.repos[p.id].ahead || 0} unpushed`] : []); return `- ${p.id}: ${p.name}, ${STATUS[p.status]}${p.next ? ', next: ' + p.next : ''}${w.length ? ' [' + w.join('; ') + ']' : ''}`; }).join('\n')}` : '';
  if (host.on) s += `\n\nThis ManaOS is an app on the person's real computer: ${host.info.hostname}, ${host.info.platform} ${host.info.release}, home ${host.info.homedir}. The computer_* tools act on it for real; the shell tool only touches ManaOS's own private files. Commands run in ${host.win ? 'cmd.exe' : 'sh'}. Ones that only look run at once, others ask the person first, so prefer one clear command to many. Start anything that keeps running (a dev server) with keep_running. Never delete their files unless asked, and never print secrets.`;
  else s += '\n\nThe person\'s real computer is not reachable from here (this is a browser or phone). Project and repo states above are what each computer last reported.';
  return s;
}
function hostTools(step, str, obj) {
  if (!host.on) return [];
  const dir = c => c ? hostPath(String(c)) : host.info.homedir;
  return [
    { name: 'computer_run', description: `Run a command on the person's real computer. Returns its output and exit code. Commands that change anything ask the person first. Set keep_running for servers and other long-lived programs: it opens them in a terminal window instead.`, inputSchema: obj({ command: str('The command'), cwd: str('Folder to run in, absolute or ~'), keep_running: { type: 'boolean' } }, ['command']),
      execute: i => step('host', `${host.label}: ${i.command}`, async s => { const c = String(i.command), d = dir(i.cwd); await hostApprove(c, d); if (i.keep_running) { launch('realterm', { cwd: d, run: c }); return 'started in a terminal window'; } const r = await hostExec(c, d); s.code = r.code; return r.out + (r.code ? `\n[exit ${r.code}]` : ''); })() },
    { name: 'computer_read', description: 'Read a text file on the real computer, or list a folder.', inputSchema: obj({ path: str('Absolute or ~ path') }, ['path']),
      execute: i => step('host', `${host.label}: read ${i.path}`, async () => { const p = hostPath(i.path); if (SECRET.test(p) && !await confirmBox({ title: 'Let Claude read this file?', body: p, ok: 'Allow' })) throw Error('the person said no'); const st = await host.d.fs.stat(native(p)); if (st.isDirectory) return (await host.d.fs.readdir(native(p))).map(e => e.name + (e.isDirectory ? '/' : '')).join('\n'); if (st.size > 400000) throw Error('that file is too large to read whole; use computer_run with head or tail'); return host.d.fs.readFile(native(p), 'utf8'); })() },
    { name: 'computer_write', description: 'Create or replace a text file on the real computer. Asks the person first.', inputSchema: obj({ path: str('Absolute or ~ path'), content: str('Whole file') }, ['path', 'content']),
      execute: i => step('host', `${host.label}: write ${i.path}`, async () => { const p = hostPath(i.path), c = String(i.content), had = await host.d.fs.exists(native(p)); if (!await confirmBox({ title: had ? 'Let Claude replace this file?' : 'Let Claude create this file?', body: `${hostTilde(p)}\n\n${c.slice(0, 1200)}${c.length > 1200 ? `\n... ${c.length - 1200} more characters` : ''}`, ok: had ? 'Replace' : 'Create' })) throw Error('the person said no'); await host.d.fs.mkdir(native(hostUp(p)), { recursive: true }); await host.d.fs.writeFile(native(p), c, 'utf8'); return 'wrote ' + p; })() },
  ];
}
