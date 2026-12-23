// What is secure, decided by playing (or answering) and never by ticking a box.
// Two passes on different days make an item secure. After that it comes back for a check, at longer and longer gaps;
// a check that goes wrong takes the item back one step. Kept in data.tests[id] = { b, due, day, t }; data.secure[id] is the day it became secure.
import { data, save, dayKey, parseDay } from './store.js';

const WAIT = [0, 1, 7, 16, 35, 80, 160]; // days until the next check, by step; from step 2 an item is secure
const plus = n => { const d = parseDay(dayKey()); d.setDate(d.getDate() + n); return dayKey(d); };
const all = () => (data.tests ||= {});
const say = k => parseDay(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

// Items ticked by hand before version 43 keep their tick, and come back for a check spread over four weeks.
export function adopt() {
  const old = Object.keys(data.secure).filter(id => !all()[id]);
  old.forEach((id, i) => { data.tests[id] = { b: 2, due: plus(1 + Math.floor((i * 28) / old.length)), day: '', t: 0 }; });
  if (old.length) save();
}

export const isDue = id => !!data.secure[id] && !!all()[id] && all()[id].due <= dayKey();
export const mark = id => (data.secure[id] ? (isDue(id) ? 'ok due' : 'ok') : all()[id]?.b === 1 ? 'half' : '');

// ok: true for a pass at the full standard. Returns a sentence saying what it means.
export function record(id, ok) {
  const today = dayKey(), r = all()[id];
  if (!ok) {
    if (r && (isDue(id) || r.b === 1)) { data.tests[id] = { b: r.b > 2 ? 1 : 0, due: plus(1), day: '', t: Date.now() }; const was = data.secure[id]; delete data.secure[id]; save(); return was ? 'It was due for a check, so it needs passing again to be secure.' : ''; }
    return '';
  }
  if (r?.day === today) return r.b >= 2 ? '' : 'Already passed today. Pass it again on another day to make it secure.';
  const b = r?.b >= 2 ? (r.due <= today ? Math.min(r.b + 1, WAIT.length - 1) : r.b) : (r?.b || 0) + 1;
  data.tests[id] = { b, due: r?.b >= 2 && r.due > today ? r.due : plus(WAIT[b]), day: today, t: Date.now() };
  if (b >= 2 && !data.secure[id]) data.secure[id] = today;
  save();
  return b === 1 ? 'Passed once. Pass it again on another day to make it secure.' : `Secure. It comes back for a check on ${say(data.tests[id].due)}.`;
}

export function stateLine(id, how) {
  const r = all()[id];
  if (isDue(id)) return `<b>Secure, and due for a check.</b> ${how}`;
  if (data.secure[id]) return `<b>Secure.</b> Next check on ${say(r?.due || dayKey())}.`;
  if (r?.b === 1) return `<b>Passed once${r.day ? `, on ${say(r.day)}` : ''}.</b> Pass it again on another day to make it secure.`;
  return `<b>Not secure yet.</b> ${how}`;
}

// Recent answers, kept as a short run of 1s and 0s: { n, r, t }.
export function note(group, key, ok) {
  const g = (data[group] ||= {}), s = g[key] || { n: 0, r: '' };
  g[key] = { n: s.n + 1, r: (s.r + (ok ? '1' : '0')).slice(-10), t: Date.now() };
  save();
}
export function lately(group, key) {
  const s = data[group]?.[key];
  return s ? { n: s.r.length, ok: (s.r.match(/1/g) || []).length } : { n: 0, ok: 0 };
}
