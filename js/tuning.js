// Tunings, string counts and capo for guitar and bass, chosen once and used everywhere.
import { data, save } from './store.js';
import { guitarShapes, pc } from './theory.js';
import { CHORD_TYPES, parseNote } from './music.js';
import { placeOnNeck } from './neck.js';
import { SOUNDS, soundFor, setSound } from './audio.js';

export const TUNING_SETS = {
  guitar: [
    { id: 'std', name: 'Standard', notes: 'E A D G B E', strings: [40, 45, 50, 55, 59, 64] },
    { id: 'dropd', name: 'Drop D', notes: 'D A D G B E', strings: [38, 45, 50, 55, 59, 64] },
    { id: 'half', name: 'Half-step down', notes: 'E♭ A♭ D♭ G♭ B♭ E♭', strings: [39, 44, 49, 54, 58, 63] },
    { id: 'openg', name: 'Open G', notes: 'D G D G B D', strings: [38, 43, 50, 55, 59, 62] },
    { id: 'opend', name: 'Open D', notes: 'D A D F♯ A D', strings: [38, 45, 50, 54, 57, 62] },
    { id: 'dadgad', name: 'DADGAD', notes: 'D A D G A D', strings: [38, 45, 50, 55, 57, 62] },
    { id: 'seven', name: '7-string', notes: 'B E A D G B E', strings: [35, 40, 45, 50, 55, 59, 64] },
  ],
  bass: [
    { id: 'b4', name: '4-string', notes: 'E A D G', strings: [28, 33, 38, 43] },
    { id: 'b4dropd', name: '4-string, drop D', notes: 'D A D G', strings: [26, 33, 38, 43] },
    { id: 'b4half', name: '4-string, half-step down', notes: 'E♭ A♭ D♭ G♭', strings: [27, 32, 37, 42] },
    { id: 'b5', name: '5-string', notes: 'B E A D G', strings: [23, 28, 33, 38, 43] },
    { id: 'b5half', name: '5-string, half-step down', notes: 'B♭ E♭ A♭ D♭ G♭', strings: [22, 27, 32, 37, 42] },
    { id: 'b5c', name: '5-string, high C', notes: 'E A D G C', strings: [28, 33, 38, 43, 48] },
    { id: 'b6', name: '6-string', notes: 'B E A D G C', strings: [23, 28, 33, 38, 43, 48] },
  ],
};

const DEFAULT = { guitar: 'std', bass: 'b5' };

function prefs() {
  if (!data.prefs.tuning) data.prefs.tuning = { ...DEFAULT, capo: 0 };
  return data.prefs.tuning;
}

// {id, name, notes, strings (open, without capo), capo, open (with capo), label}
export function tuningOf(inst) {
  const kind = inst === 'bass' ? 'bass' : 'guitar';
  const p = prefs();
  const t = TUNING_SETS[kind].find(x => x.id === p[kind]) || TUNING_SETS[kind].find(x => x.id === DEFAULT[kind]);
  const capo = kind === 'guitar' ? p.capo || 0 : 0;
  return { ...t, capo, open: t.strings.map(m => m + capo), label: `${t.name} (${t.notes})${capo ? `, capo ${capo}` : ''}` };
}

export function setTuning(inst, id) { prefs()[inst === 'bass' ? 'bass' : 'guitar'] = id; save(); }
export function setCapo(n) { prefs().capo = Math.max(0, Math.min(9, n | 0)); save(); }

export const lowestNote = inst => Math.min(...tuningOf(inst).open);
// Lowest frequency to listen for, a little under the lowest open string.
export const listenFloor = inst => (inst === 'piano' ? 26 : 0.85 * (data.prefs.a4 || 440) * 2 ** ((lowestNote(inst) - 69) / 12));

// Controls for choosing the tuning (and capo for guitar).
export function tuningControls(inst, idPrefix) {
  if (inst !== 'guitar' && inst !== 'bass') return '';
  const t = tuningOf(inst);
  const opts = TUNING_SETS[inst].map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${x.name}: ${x.notes}</option>`).join('');
  const capo = inst === 'guitar'
    ? `<label class="capo"><span>Capo</span><select id="${idPrefix}-capo">${Array.from({ length: 10 }, (_, n) => `<option value="${n}" ${n === t.capo ? 'selected' : ''}>${n ? 'Fret ' + n : 'None'}</option>`).join('')}</select></label>`
    : '';
  const cur = soundFor(inst);
  const sound = `<label class="snd"><span>Sound</span><select id="${idPrefix}-sound">${SOUNDS[inst].map(x => `<option value="${x.id}" ${x.id === cur.id ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>`;
  return `<div class="tuningrow"><label class="tun"><span>Tuning</span><select id="${idPrefix}-tuning">${opts}</select></label>${capo}${sound}</div>`;
}

// Wires the controls made by tuningControls; onChange runs after a change.
export function soundChange(e, inst, idPrefix) {
  if (e.target.id !== `${idPrefix}-sound`) return false;
  setSound(inst, e.target.value);
  return true;
}

export function bindTuning(root, inst, idPrefix, onChange) {
  root.addEventListener('change', e => {
    if (e.target.id === `${idPrefix}-tuning`) { setTuning(inst, e.target.value); onChange(); }
    if (e.target.id === `${idPrefix}-capo`) { setCapo(+e.target.value); onChange(); }
  });
}

// Places a run of notes on the player's neck. Frets are counted from the nut.
export function placeRun(seq, inst, firstString = null) {
  const t = tuningOf(inst);
  // a run that goes below the capo is shown without it
  const capo = Math.min(...seq) < Math.min(...t.open) ? 0 : t.capo;
  const out = placeOnNeck(seq, t.strings.map(m => m + capo), firstString === null ? 17 : 22, firstString).map(p => ({ ...p, f: p.f + capo }));
  out.capoOff = capo !== t.capo;
  return out;
}

// Places on the neck where a run can be played: makeSeq(startMidi) gives the notes.
// Returns [{start, string, fret, label, sig}] ordered up the neck.
const STRING_WORD = n => ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][n - 1];
export function runPositions(makeSeq, inst, tonicPc) {
  const t = tuningOf(inst);
  const open = t.open, low = Math.min(...open);
  const names = t.notes.split(' ');
  const out = [], seen = new Set();
  for (let m = low; m <= low + 30; m++) {
    if (pc(m) !== tonicPc) continue;
    const seq = makeSeq(m);
    if (Math.min(...seq) < low) continue;
    for (let k = 0; k < open.length; k++) {
      const f0 = m - open[k];
      if (f0 < 0 || f0 > 14) continue;
      const placed = placeOnNeck(seq, open, 22, k);
      if (placed[0].s !== k || placed.some(p => p.f < 0 || p.f > 21 || open[p.s] + p.f !== p.m)) continue;
      const sig = placed.map(p => p.s + ':' + p.f).join(',');
      if (seen.has(sig)) continue;
      seen.add(sig);
      const fret = f0 + t.capo;
      const top = Math.max(...placed.map(p => p.f)) + t.capo;
      out.push({ start: m, string: k, fret, sig,
        label: `${names[k]} string (${STRING_WORD(open.length - k)}), ${f0 === 0 ? (t.capo ? 'at the capo' : 'open') : 'fret ' + fret}, to fret ${top}` });
    }
  }
  return out.sort((a, b) => a.fret - b.fret || a.string - b.string);
}

// Chord shapes for the current guitar tuning: [{frets (from the nut, null = muted), label}].
export function chordShapes(rootName, type, bassName = null) {
  const t = tuningOf('guitar');
  const rootPc = parseNote(rootName).pc;
  const out = [];
  if ((t.id === 'std' || t.id === 'seven') && !bassName) {
    for (const s of guitarShapes(((rootPc - t.capo) % 12 + 12) % 12, type)) {
      const frets = s.frets.map(f => (f === null ? null : f + t.capo));
      out.push({ frets: t.id === 'seven' ? [null, ...frets] : frets, label: t.capo ? `${s.label === 'Open' ? 'Open shape' : s.label}, with capo` : s.label });
    }
    if (out.length) return out;
  }
  return findShapes(t, rootPc, type, bassName ? parseNote(bassName).pc : rootPc);
}

// A small search for playable voicings in any tuning.
function findShapes(t, rootPc, type, bassPc) {
  if (!CHORD_TYPES[type]) return [];
  const iv = CHORD_TYPES[type].iv;
  const pcs = iv.map(x => (rootPc + x) % 12);
  if (!pcs.includes(bassPc)) pcs.push(bassPc);
  const need = new Set([rootPc, bassPc, (rootPc + iv[1]) % 12]);
  if (iv.length >= 4) need.add((rootPc + iv[iv.length - 1]) % 12);
  const open = t.open, n = open.length;
  const found = [];
  for (let p = 1; p <= 10; p++) {
    const choices = open.map(o => {
      const c = [null];
      for (const f of [0, p, p + 1, p + 2, p + 3]) if (!c.includes(f) && pcs.includes(pc(o + f))) c.push(f);
      return c;
    });
    const cur = new Array(n);
    const walk = s => {
      if (s === n) { judge(cur.slice(), p); return; }
      for (const f of choices[s]) { cur[s] = f; walk(s + 1); }
    };
    walk(0);
  }
  function judge(fr, p) {
    const played = fr.map((f, s) => (f === null ? null : open[s] + f));
    const first = played.findIndex(m => m !== null);
    if (first < 0) return;
    const last = played.length - 1 - [...played].reverse().findIndex(m => m !== null);
    for (let s = first; s <= last; s++) if (played[s] === null) return; // no muted strings in the middle
    const count = last - first + 1;
    if (count < Math.min(n - 1, type === '5' ? 3 : 4)) return;
    if (pc(played[first]) !== bassPc) return;
    const have = new Set(played.filter(m => m !== null).map(pc));
    for (const x of need) if (!have.has(x)) return;
    const fretted = fr.filter(f => f !== null && f > 0);
    const minF = fretted.length ? Math.min(...fretted) : 0;
    const fingers = fretted.filter(f => f !== minF).length + (fretted.some(f => f === minF) ? 1 : 0);
    if (fingers > 4) return;
    const score = count * 3 - fingers - minF * 0.6 + fr.filter(f => f === 0).length * 0.8;
    const key = fr.join(',');
    if (!found.some(x => x.key === key)) found.push({ key, frets: fr.map(f => (f === null ? null : f + t.capo)), score, minF });
  }
  found.sort((a, b) => b.score - a.score);
  const pickd = [];
  for (const f of found) {
    if (pickd.some(x => Math.abs(x.minF - f.minF) < 2)) continue;
    pickd.push(f);
    if (pickd.length === 3) break;
  }
  return pickd.map(f => ({ frets: f.frets, label: f.minF <= 1 ? (t.capo ? 'Next to the capo' : 'Open position') : t.capo ? `${f.minF} frets above the capo` : `Around fret ${f.minF}` }));
}

// Chord boxes are drawn from the capo, as capo charts are.
export const boxFrets = frets => { const c = tuningOf('guitar').capo; return frets.map(f => (f === null ? null : f - c)); };

export const shapeMidis = (frets, inst = 'guitar') => {
  const t = tuningOf(inst);
  return frets.map((f, i) => (f === null ? null : t.strings[i] + f));
};
