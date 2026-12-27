// The same progress on every device, through a private GitHub repository of the owner's own (the one that Sì uses will do).
// The access key stays on this device, in its own place: never in the progress, a backup or a message.
// shared/link.js talks to GitHub, and is the same file in all the owner's learning apps; this says how this app's progress is combined.
import '../shared/link.js';
import { data, replaceAll, onSave } from './store.js';

const BASE = 'practice-room.base'; // what the devices last agreed
const LOCAL = ['prefs', 'timer', 'guide', 'size', 'smartHide']; // choices for one device, and a running timer
const WHOLE = ['routines', 'grades', 'ticks', 'plan', 'plans']; // on first linking the shared copy of these wins
const COUNTS = /^(scaleStats|aural|stats)$/;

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

const agreed = x => { try { localStorage.setItem(BASE, JSON.stringify(x)); } catch { /* full: the next round compares again */ } };

let held = () => false;
function agree(file, first) {
  if (file && (file.app !== 'practice-room' || !isObj(file.data))) throw new Error('not progress from this app');
  const mine = shared(), send = x => JSON.stringify({ v: 1, app: 'practice-room', data: x });
  if (!file) return { changed: false, send: send(mine), done: () => agreed(mine) };
  const theirs = file.data;
  let base = null;
  if (!first) try { base = JSON.parse(localStorage.getItem(BASE)); } catch { /* none yet */ }
  if (!base) { base = {}; WHOLE.forEach(k => { if (theirs[k] !== undefined) base[k] = mine[k]; }); }
  let now = merge3(base, mine, theirs);
  if (now.mockResults) now = { ...now, mockResults: [...now.mockResults].sort((a, b) => String(b.day).localeCompare(String(a.day))).slice(0, 30) };
  const changed = !same(now, mine);
  if (changed && held()) return { wait: true }; // something is open: news from the other device waits
  if (changed) replaceAll({ ...now, ...Object.fromEntries(LOCAL.filter(k => data[k] !== undefined).map(k => [k, data[k]])) });
  agreed(theirs); // theirs is now in this device's progress: if the save below fails, the next round must not add it again
  return { changed, send: same(now, theirs) ? null : send(now), done: () => agreed(now) };
}

const L = window.LinkedDevices({ key: 'practice-room.sync', file: 'practice-progress.json', note: 'Update music practice', delay: 4000, agree, forget: () => localStorage.removeItem(BASE) });
export const { now, link, unlink, listen, edit, look: read } = L;
export const state = { get text() { return L.state; }, get error() { return L.error; } };
export const linked = () => L.linked;
export const about = () => ({ repo: L.repo, last: L.last });

// hold: true while something is open that must not change under the player's hands
export function start(hold) {
  held = hold;
  onSave(() => L.soon());
  return now();
}
