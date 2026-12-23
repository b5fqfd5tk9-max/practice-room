// The same progress on every device, through a private GitHub repository of the owner's own (the one that Sì uses will do).
// The access key stays on this device, in its own place: never in the progress, a backup or a message.
import { data, replaceAll, onSave } from './store.js';

const KEY = 'practice-room.sync', BASE = 'practice-room.base', FILE = 'practice-progress.json', API = 'https://api.github.com/repos/';
const LOCAL = ['prefs', 'timer', 'guide', 'size', 'smartHide']; // choices for one device, and a running timer
const WHOLE = ['routines', 'grades', 'ticks', 'plan', 'plans']; // on first linking the shared copy of these wins
const COUNTS = /^(scaleStats|aural|stats)$/;

let C = null, busy = null, timer = 0, quiet = false, held = () => false;
export const state = { text: '', error: '' };
const heard = [];
const tell = changed => heard.forEach(f => f(changed));
export const listen = f => heard.push(f);
try { C = JSON.parse(localStorage.getItem(KEY)); } catch { C = null; }
const keep = () => { try { if (C) localStorage.setItem(KEY, JSON.stringify(C)); else { localStorage.removeItem(KEY); localStorage.removeItem(BASE); } } catch { /* full or blocked */ } };

export const linked = () => !!C;
export const about = () => ({ repo: C?.repo || '', last: C?.last || 0 });

const trouble = (kind, msg) => Object.assign(new Error(msg), { kind });
async function call(cfg, path, opt) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  let r, body = null;
  try {
    r = await fetch(API + cfg.repo + path, { cache: 'no-store', signal: stop.signal, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.key }, ...opt });
    try { body = await r.json(); } catch (e) { if (r.ok) throw e; }
  } catch { throw trouble('offline', 'GitHub could not be reached. Your progress is safe on this device and will be sent next time.'); }
  finally { clearTimeout(t); }
  if (r.status === 401) throw trouble('key', 'GitHub did not accept the access key. It may have expired or been mistyped. Unlink this device, then link it with a new key.');
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw trouble('offline', 'GitHub asked the app to wait. It will try again later.');
  if (r.status === 403) throw trouble('key', 'The access key is not allowed to do this. It needs the Contents permission, set to read and write.');
  if (r.status >= 500) throw trouble('offline', 'GitHub is having trouble. The app will try again later.');
  return { status: r.status, ok: r.ok, body };
}
const pack = s => { const b = new TextEncoder().encode(s); let out = ''; for (let i = 0; i < b.length; i += 8192) out += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(out); };
const unpack = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function look(cfg, file) {
  const r = await call(cfg, '/contents/' + file);
  if (r.status === 404) return null;
  if (!r.ok || !r.body.sha) throw trouble('file', 'GitHub sent an answer the app did not understand.');
  let text = r.body.encoding === 'base64' ? r.body.content : '';
  if (!text && r.body.size) { const b = await call(cfg, '/git/blobs/' + r.body.sha); if (!b.ok) throw trouble('file', 'The saved progress could not be read.'); text = b.body.content; } // over 1 MB
  try { return { sha: r.body.sha, data: JSON.parse(unpack(text)) }; } catch { throw trouble('file', 'The saved progress on GitHub is damaged. Nothing was changed. GitHub keeps the earlier versions.'); }
}
const put = (cfg, file, text, sha, message) => call(cfg, '/contents/' + file, { method: 'PUT', body: JSON.stringify({ message, content: pack(text), ...(sha ? { sha } : {}) }) });

// ---------- combining: what each device changed since the last time they agreed ----------
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const sorted = x => Array.isArray(x) ? x.map(sorted) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x;
const text = x => JSON.stringify(sorted(x)) ?? '';
const byId = a => Array.isArray(a) && a.every(x => isObj(x) && x.id !== undefined);
export function merge3(base, mine, theirs, counts = false) {
  if (text(mine) === text(theirs) || text(theirs) === text(base)) return mine;
  if (text(mine) === text(base)) return theirs;
  if (isObj(mine) && isObj(theirs)) {
    if (typeof mine.t === 'number' && typeof theirs.t === 'number') return mine.t >= theirs.t ? mine : theirs; // one record: the later one
    const b = isObj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) { const v = merge3(b[k], mine[k], theirs[k], counts || COUNTS.test(k)); if (v !== undefined) out[k] = v; }
    return out;
  }
  if (byId(mine) && byId(theirs) && (mine.length || theirs.length)) {
    const m = a => Object.fromEntries((byId(a) ? a : []).map(x => [x.id, x])), B = m(base), M = m(mine), T = m(theirs), out = [];
    for (const id of new Set([...mine, ...theirs].map(x => x.id))) { const v = merge3(B[id], M[id], T[id]); if (v !== undefined) out.push(v); }
    return out;
  }
  if (typeof mine === 'number' && typeof theirs === 'number') return counts ? mine + theirs - (typeof base === 'number' ? base : 0) : Math.max(mine, theirs);
  if (Array.isArray(mine) && Array.isArray(theirs)) { const seen = new Set(theirs.map(text)); return [...theirs, ...mine.filter(x => !seen.has(text(x)))]; }
  return mine === undefined ? theirs : mine;
}
const shared = () => { const o = JSON.parse(JSON.stringify(data)); LOCAL.forEach(k => delete o[k]); return o; };
const same = (a, b) => text(a) === text(b);

async function round(cfg) {
  for (let n = 0; n < 4; n++) {
    const there = await look(cfg, FILE);
    if (cfg !== C) return;
    if (there && (there.data?.app !== 'practice-room' || !isObj(there.data.data))) throw trouble('file', `The file ${FILE} on GitHub is not progress from this app. Nothing was changed.`);
    const mine = shared();
    let base = null, now = mine;
    try { base = JSON.parse(localStorage.getItem(BASE)); } catch { /* none yet */ }
    if (there) {
      if (!base) { base = {}; WHOLE.forEach(k => { if (there.data.data[k] !== undefined) base[k] = mine[k]; }); }
      now = merge3(base, mine, there.data.data);
      if (now.mockResults) now = { ...now, mockResults: [...now.mockResults].sort((a, b) => String(b.day).localeCompare(String(a.day))).slice(0, 30) };
      if (!same(now, mine) && held()) { soon(20000); return; } // something is open: news from the other device waits
      if (!same(now, mine)) { const own = Object.fromEntries(LOCAL.filter(k => data[k] !== undefined).map(k => [k, data[k]])); quiet = true; replaceAll({ ...now, ...own }); quiet = false; tell(true); }
    }
    if (!there || !same(now, there.data.data)) {
      const r = await put(cfg, FILE, JSON.stringify({ v: 1, app: 'practice-room', data: now }), there?.sha, 'Update music practice');
      if (r.status === 409 || r.status === 422) { await new Promise(f => setTimeout(f, 400 * (n + 1))); continue; }
      if (r.status === 404) throw trouble('key', 'The repository was not found. Check its name, and that the access key covers it.');
      if (!r.ok) throw trouble('file', 'GitHub did not save the progress. The app will try again later.');
    }
    if (cfg !== C) return;
    try { localStorage.setItem(BASE, JSON.stringify(now)); } catch { /* full: the next round compares again */ }
    cfg.last = Date.now(); keep();
    return;
  }
  throw trouble('offline', 'Another device was saving at the same time. The app will try again later.');
}

let again = false, failed = 0;
export function now() {
  if (!C) return Promise.resolve();
  if (busy) { again = true; return busy; }
  clearTimeout(timer); again = false; state.text = 'busy'; tell(false);
  busy = round(C).then(() => { state.text = ''; state.error = ''; failed = 0; }, e => { state.text = 'error'; state.error = e.kind ? e.message : 'Something went wrong. Your progress is safe on this device.'; failed = Date.now(); if (!e.kind) console.warn(e); })
    .then(() => { busy = null; tell(false); if (again) soon(); });
  return busy;
}
function soon(ms = 4000) { if (!C || quiet) return; clearTimeout(timer); timer = setTimeout(now, ms); }

export async function link(repo, key) {
  repo = repo.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\.git$|\/+$/g, ''); key = key.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Write the repository as account/name, for example yourname/si-progress.');
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('Paste the access key from GitHub.');
  const cfg = { repo, key, last: 0 }, r = await call(cfg, '');
  if (!r.ok) throw new Error('The repository was not found. Check its name, and that the access key covers it.');
  if (r.body.private !== true) throw new Error('That repository is public, so anyone could read your progress. Make it private, or use another one.');
  try { localStorage.removeItem(BASE); } catch { /* none */ }
  C = cfg; await (busy || Promise.resolve()); await now();
  if (state.text === 'error') { const m = state.error; if (!cfg.last) unlink(); throw new Error(m); }
}
export function unlink() { C = null; clearTimeout(timer); state.text = state.error = ''; keep(); tell(false); }

// Another file in the same repository (the reminders).
export const read = async file => (await look(C, file))?.data ?? null;
export async function edit(file, change) {
  for (let n = 0; n < 4; n++) {
    const was = await look(C, file), next = change(was?.data ?? null);
    if (!next) return null;
    const r = await put(C, file, JSON.stringify(next), was?.sha, 'Update reminders');
    if (r.ok) return next;
    if (r.status !== 409 && r.status !== 422) throw trouble('file', 'GitHub did not save this. Try again later.');
    await new Promise(f => setTimeout(f, 400 * (n + 1)));
  }
  throw trouble('offline', 'Another device was saving at the same time. Try again.');
}

// hold: true while something is open that must not change under the player's hands
export function start(hold) {
  held = hold;
  onSave(() => soon());
  document.addEventListener('visibilitychange', () => { if (C && (document.hidden ? timer : Date.now() - Math.max(C.last || 0, failed) > 20000)) now(); });
  addEventListener('online', () => now());
  return now();
}
