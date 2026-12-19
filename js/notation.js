// Graded sight-reading pieces and rhythms, and drawing them as notation.
// Durations are in ticks: crotchet = 12, quaver = 6, semiquaver = 3, triplet quaver = 4.
import { spellScale, parseNote, LETTERS } from './music.js';
import { pick } from './ui.js';

export const TPQ = 12;
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };
const T_SHARP = [38, 35, 39, 36, 33, 37, 34];
const T_FLAT = [34, 37, 33, 36, 32, 35, 31];

// ---------- the grade ladder ----------
// An approximation of the ABRSM sight-reading parameters (and the Trinity / RSL ones for guitar
// and bass): length, time signatures, note values, range and leaps grow grade by grade.
export const LADDER = [
  { bars: 4, times: ['4/4', '3/4'], level: 0, leap: 2, bpm: 60, hands: 'one' },
  { bars: 4, times: ['2/4', '3/4', '4/4'], level: 1, leap: 2, bpm: 66, hands: 'one' },
  { bars: 4, times: ['2/4', '3/4', '4/4'], level: 2, leap: 4, bpm: 72, hands: 'one' },
  { bars: 8, times: ['2/4', '3/4', '4/4', '6/8'], level: 3, leap: 5, bpm: 76, hands: 'two' },
  { bars: 8, times: ['2/4', '3/4', '4/4', '6/8', '3/8'], level: 4, leap: 5, bpm: 80, hands: 'two', chrom: 0.06 },
  { bars: 8, times: ['2/4', '3/4', '4/4', '6/8', '3/8'], level: 5, leap: 7, bpm: 84, hands: 'two', chrom: 0.08 },
  { bars: 12, times: ['3/4', '4/4', '6/8', '9/8', '2/2'], level: 6, leap: 7, bpm: 88, hands: 'two', chrom: 0.1 },
  { bars: 12, times: ['3/4', '4/4', '6/8', '9/8', '12/8', '5/4'], level: 7, leap: 8, bpm: 92, hands: 'two', chrom: 0.12 },
  { bars: 16, times: ['3/4', '4/4', '6/8', '9/8', '12/8', '5/4'], level: 8, leap: 8, bpm: 96, hands: 'two', chrom: 0.14 },
];

export function meter(ts) {
  const [n, d] = ts.split('/').map(Number);
  const compound = d === 8 && n % 3 === 0;
  const beat = compound ? 18 : d === 2 ? 24 : d === 8 ? 6 : 12;
  const bar = n * (d === 8 ? 6 : d === 2 ? 24 : d === 4 ? 12 : 48);
  return { n, d, ts, compound, beat, bar, beats: bar / beat };
}

// Beat patterns: [ticks per note, ...], 'r' marks a rest. lv: first level it appears; w: weight; beats: how many beats.
const SIMPLE = [
  { p: [12], lv: 0, w: 6 }, { p: [24], beats: 2, lv: 0, w: 3 }, { p: [36], beats: 3, lv: 0, w: 1 }, { p: [48], beats: 4, lv: 0, w: 1 },
  { p: [6, 6], lv: 1, w: 4 }, { p: ['r12'], lv: 2, w: 1 }, { p: [18, 6], beats: 2, lv: 2, w: 2 },
  { p: ['r6', 6], lv: 3, w: 1 }, { p: [6, 3, 3], lv: 4, w: 2 }, { p: [3, 3, 6], lv: 4, w: 2 }, { p: [3, 3, 3, 3], lv: 4, w: 1 },
  { p: [9, 3], lv: 5, w: 2 }, { p: [4, 4, 4], lv: 5, w: 1, trip: true }, { p: [6, 12, 6], beats: 2, lv: 6, w: 1 },
  { p: [3, 6, 3], lv: 7, w: 1 }, { p: ['r3', 3, 6], lv: 7, w: 1 },
];
const COMPOUND = [
  { p: [18], lv: 0, w: 4 }, { p: [12, 6], lv: 0, w: 4 }, { p: [6, 6, 6], lv: 0, w: 3 }, { p: [36], beats: 2, lv: 0, w: 1 },
  { p: ['r6', 6, 6], lv: 3, w: 1 }, { p: [6, 12], lv: 4, w: 1 }, { p: [9, 3, 6], lv: 4, w: 2 }, { p: [6, 3, 3, 6], lv: 5, w: 1 },
  { p: [3, 3, 3, 3, 6], lv: 6, w: 1 }, { p: ['r18'], lv: 5, w: 1 },
];

function weighted(list) {
  let t = list.reduce((s, x) => s + x.w, 0) * Math.random();
  for (const x of list) if ((t -= x.w) < 0) return x;
  return list[list.length - 1];
}

// One bar of rhythm: [{dur, rest, g (beat group), trip}]
function rhythmBar(m, level, last, allowRests = true) {
  const pool = (m.compound ? COMPOUND : SIMPLE).filter(x => x.lv <= level && (allowRests || !String(x.p[0]).startsWith('r')));
  // 2/2: treat as two minim beats made of crotchet patterns
  const unit = m.compound ? 18 : 12;
  const units = m.bar / unit;
  if (m.d === 8 && !m.compound) { // 3/8: one group of three quavers or variants
    const opts = [[6, 6, 6], [12, 6], [18], [6, 12]].concat(level >= 5 ? [[9, 3, 6], [6, 3, 3, 6]] : []);
    return pick(last ? [[18]] : opts).map(d => ({ dur: d, rest: false, g: 0 }));
  }
  const out = [];
  let u = 0, g = 0;
  // the last bar: something short, then a long final note of at least two units
  const finalUnits = m.compound ? Math.min(2, units) : units >= 4 ? pick([2, 4]) : units === 3 ? pick([2, 3]) : units;
  const endAt = last ? units - finalUnits : units;
  while (u < endAt) {
    const room = endAt - u;
    const c = weighted(pool.filter(x => (x.beats || 1) <= room && !(x.beats > 1 && u % 2 === 1 && units === 4)));
    for (const d of c.p) {
      const rest = typeof d === 'string';
      out.push({ dur: rest ? +d.slice(1) : d, rest, g, trip: c.trip || false });
    }
    u += c.beats || 1;
    g++;
  }
  if (last && endAt < units) out.push({ dur: (units - endAt) * unit, rest: false, g });
  // a bar should not start with a rest at the lower levels
  if (level < 3 && out[0].rest) out[0].rest = false;
  return out;
}

// Rhythm only (for rhythm reading): bars of events on one line.
export function makeRhythm(grade) {
  const L = LADDER[grade];
  const ts = pick(L.times);
  const m = meter(ts);
  const bars = [];
  const n = Math.min(L.bars, 8);
  for (let b = 0; b < n; b++) bars.push(rhythmBar(m, L.level, b === n - 1));
  return { clef: 'perc', time: ts, m, bars, bpm: m.compound ? Math.round(L.bpm * 0.7) : L.bpm };
}

// ---------- melodies ----------
function keyInfo(k) {
  const [t, q] = k.split(' ');
  const minor = q === 'minor';
  const names = spellScale(t, minor ? 'natural' : 'major');
  const keyAcc = [0, 0, 0, 0, 0, 0, 0];
  for (const n of names) { const p = parseNote(n); keyAcc[p.letter] = p.acc; }
  return { name: k, tonic: t, minor, names, keyAcc, pc: parseNote(t).pc, letter: parseNote(t).letter };
}

const PROG4 = [['I', 'IV', 'V', 'I'], ['I', 'V', 'V', 'I'], ['I', 'IV', 'I', 'V'], ['I', 'I', 'IV', 'V']];
const DEG = { I: 0, IV: 3, V: 4 };

// opts: {key: 'G major', grade, inst: 'piano'|'guitar'|'bass', lo, hi (sounding range for fretted)}
export function makePiece({ key, grade, inst, lo = 40, hi = 84 }) {
  const L = LADDER[grade];
  const ts = pick(L.times);
  const m = meter(ts);
  const k = keyInfo(key);
  const semis = k.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const written = inst === 'piano' ? 0 : 12; // guitar and bass read an octave above the sound
  const twoHands = inst === 'piano' && L.hands === 'two';
  let clef = inst === 'bass' ? 'bass' : 'treble';
  // tonic placement and the pool of scale steps
  let tonic, minD, maxD;
  if (inst === 'piano') {
    if (!twoHands && Math.random() < 0.4) clef = 'bass';
    tonic = clef === 'bass' ? 48 + k.pc - (k.pc > 7 ? 12 : 0) : grade <= 2 || k.pc <= 4 ? 60 + k.pc : 48 + k.pc;
    [lo, hi] = clef === 'bass' ? [40, 62] : [57, 81];
    [minD, maxD] = grade <= 1 ? [0, 4] : grade === 2 ? [0, 7] : grade <= 4 ? [-2, 9] : [-4, 11];
  } else {
    tonic = lo + ((k.pc - lo) % 12 + 12) % 12;
    minD = -7; maxD = 14;
  }
  const midiOf = d => tonic + semis[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const inRange = d => d >= minD && d <= maxD && midiOf(d) >= lo && midiOf(d) <= hi;
  const pool = [];
  for (let d = -14; d <= 21; d++) if (inRange(d)) pool.push(d);
  if (!pool.length) pool.push(0);

  const bars = [];
  const prog = [];
  const phrases = Array.from({ length: Math.ceil(L.bars / 4) }, (_, i) => (i === 0 ? PROG4[0] : pick(PROG4)));
  for (let b = 0; b < L.bars; b++) {
    const phrase = phrases[b >> 2];
    prog.push(b === L.bars - 1 ? 'I' : b === L.bars - 2 ? 'V' : b % 4 === 3 ? pick(['V', 'I']) : phrase[b % 4]);
  }
  const chordTones = c => [0, 2, 4].map(x => x + DEG[c]);
  const startPool = pool.filter(d => [0, 2, 4].includes(((d % 7) + 7) % 7));
  let d = startPool.includes(0) ? (Math.random() < 0.6 ? 0 : pick(startPool.filter(x => Math.abs(x) <= 4) || [0])) : pick(startPool.length ? startPool : pool);
  let dir = Math.random() < 0.5 ? 1 : -1;
  const melody = [];
  for (let b = 0; b < L.bars; b++) {
    const last = b === L.bars - 1;
    const rh = rhythmBar(m, L.level, last, grade >= 2);
    const notes = rh.filter(e => !e.rest);
    notes.forEach((e, i) => {
      if (melody.length || i) {
        const finalNote = last && i === notes.length - 1;
        const penult = last && i === notes.length - 2;
        if (finalNote) {
          const t = pool.filter(x => x % 7 === 0);
          d = t.length ? t.reduce((a, x) => (Math.abs(x - d) < Math.abs(a - d) ? x : a)) : d;
        } else if (i === 0) {
          // first note of a bar: a chord tone near the last note
          const ct = pool.filter(x => chordTones(prog[b]).includes(((x % 7) + 7) % 7) && Math.abs(x - d) <= L.leap);
          d = ct.length ? ct.reduce((a, x) => (Math.abs(x - d) < Math.abs(a - d) ? x : a)) : d;
          if (ct.length > 1 && Math.random() < 0.35) d = pick(ct);
        } else {
          const r = Math.random();
          let step = r < 0.62 ? 1 : r < 0.72 ? 0 : r < 0.9 ? 2 : 2 + Math.ceil(Math.random() * Math.max(1, L.leap - 2));
          step = Math.min(step, L.leap);
          if (penult) step = 1;
          let nd = d + dir * step;
          if (!pool.includes(nd)) { dir = -dir; nd = d + dir * step; }
          if (!pool.includes(nd)) nd = d;
          if (step >= 3) dir = -dir; else if (Math.random() < 0.25) dir = -dir;
          d = nd;
        }
      }
      e.d = d;
      melody.push(e);
    });
    bars.push(rh);
  }
  // spell: names and staff steps; raised 7th going to the tonic in minor; chromatic touches
  const harm = k.minor ? spellScale(k.tonic, 'harmonic') : null;
  const flat = bars.flat();
  const notes = flat.filter(e => !e.rest);
  notes.forEach((e, i) => {
    const deg = ((e.d % 7) + 7) % 7;
    let name = k.names[deg];
    let midi = midiOf(e.d);
    const next = notes[i + 1];
    if (k.minor && deg === 6 && (!next || next.d === e.d + 1) && grade >= 2) { name = harm[6]; midi += 1; }
    else if (L.chrom && next && next.d === e.d + 1 && Math.random() < L.chrom) {
      const p = parseNote(name);
      const gapUp = midiOf(next.d) - midi;
      if (gapUp === 2 && p.acc < 1) { name = LETTERS[p.letter] + (p.acc === 0 ? '♯' : '♮'); midi += 1; }
    }
    const p = parseNote(name.replace('♮', ''));
    const acc = name.includes('♮') ? 0 : p.acc;
    const wm = midi + written;
    e.midi = midi;
    e.acc = acc;
    e.step = (Math.floor((wm - acc) / 12) - 1) * 7 + p.letter;
    e.name = name.replace('♮', '');
  });
  // the left hand: one long chord-root note per bar (two in 4/4 at the higher grades)
  let lh = null;
  if (twoHands) {
    lh = prog.map((c, b) => {
      const root = DEG[c];
      const lowTonic = 40 + ((k.pc - 40) % 12 + 12) % 12;
      const dd = root === 4 && lowTonic >= 45 ? -3 : root;
      const mk = (dur, deg) => {
        const midi = lowTonic + semis[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
        const name = k.names[((deg % 7) + 7) % 7];
        const p = parseNote(name);
        return { dur, rest: false, g: 0, midi, acc: p.acc, step: (Math.floor((midi - p.acc) / 12) - 1) * 7 + p.letter, name };
      };
      const whole = [24, 36, 48].includes(m.bar) ? m.bar : null;
      if ((m.beats === 4 && grade >= 5 && b !== prog.length - 1) || !whole) {
        if (m.bar === 72 || m.bar === 48) return [mk(m.bar / 2, dd), mk(m.bar / 2, dd + 4)];
        if (m.bar === 54) return [mk(36, dd), mk(18, dd + 4)];
        if (m.bar === 60) return [mk(36, dd), mk(24, dd + 4)];
        if (m.bar === 18 || m.bar === 12) return [mk(m.bar, dd)];
        return [mk(m.bar, dd)];
      }
      return [mk(whole, dd)];
    });
  }
  return { clef: twoHands ? 'grand' : clef, key: k, time: ts, m, bars, lh, bpm: m.compound ? Math.round(L.bpm * 0.66) : m.d === 2 ? Math.round(L.bpm / 2) : L.bpm, melody: notes };
}

// Playback events in seconds for a piece (melody plus left hand), beat = the time signature's beat.
export function pieceEvents(p, bpm, offset = 0) {
  const sec = (60 / bpm) / p.m.beat; // seconds per tick
  const ev = [];
  let t = 0;
  for (const e of p.bars.flat()) {
    if (!e.rest) ev.push({ t: offset + t * sec, m: e.midi, d: e.dur * sec * 0.95, k: ev.length });
    t += e.dur;
  }
  if (p.lh) { let u = 0; for (const e of p.lh.flat()) { ev.push({ t: offset + u * sec, m: e.midi, d: e.dur * sec * 0.95, g: 0.22, lh: true }); u += e.dur; } }
  return { ev, total: t * sec, sec };
}

// ---------- drawing ----------
const GAP = 10;
const isBeamable = e => !e.rest && e.dur < 12;

function staffGeom(clef) {
  if (clef === 'perc') return { ref: null };
  return { ref: clef === 'bass' ? 18 : 30 };
}

// Draws a piece or a rhythm. barsPerLine: bars on each system. Returns SVG markup.
// Melody noteheads carry data-k (index among the melody notes) so they can be coloured.
export function drawPiece(p, { barsPerLine = 2, width = 340 } = {}) {
  const grand = p.clef === 'grand';
  const perc = p.clef === 'perc';
  const staves = grand ? ['treble', 'bass'] : [p.clef];
  const sig = perc ? [0, 0, 0, 0, 0, 0, 0] : p.key.keyAcc;
  const nAcc = sig.filter(a => a !== 0).length;
  const sharps = sig.some(a => a > 0);
  const staffH = 4 * GAP;
  const pad = 46; // space above and below each staff for ledger lines and stems
  const staffGap = grand ? 70 : 0;
  const sysH = pad + staffH + (grand ? staffGap + staffH : 0) + pad;
  const lines = [];
  for (let i = 0; i < p.bars.length; i += barsPerLine) lines.push(i);
  let svg = '';
  let k = 0; // melody index
  let y0 = 0;
  lines.forEach((startBar, li) => {
    const tops = staves.map((_, si) => y0 + pad + si * (staffH + staffGap));
    const left = 8;
    const clefW = perc ? 18 : 34;
    const ksW = perc ? 0 : nAcc * 10 + (nAcc ? 8 : 0);
    const tsW = li === 0 ? 26 : 0;
    const x0 = left + clefW + ksW + tsW + 8;
    const right = width - 6;
    // staff lines, clefs, key signatures
    staves.forEach((cl, si) => {
      const top = tops[si];
      if (perc) svg += `<line x1="${left}" x2="${right}" y1="${top + 2 * GAP}" y2="${top + 2 * GAP}" class="sl"/>`;
      else for (let i = 0; i < 5; i++) svg += `<line x1="${left}" x2="${right}" y1="${top + i * GAP}" y2="${top + i * GAP}" class="sl"/>`;
      if (perc) svg += `<rect x="${left + 4}" y="${top + GAP}" width="3" height="${2 * GAP}" class="pclef"/><rect x="${left + 10}" y="${top + GAP}" width="3" height="${2 * GAP}" class="pclef"/>`;
      else if (cl === 'bass') svg += `<text x="${left + 2}" y="${top + 2 * GAP + 4}" class="clef cb2">𝄢</text>`;
      else svg += `<text x="${left}" y="${top + 3 * GAP + 1}" class="clef ct2">𝄞</text>`;
      if (!perc) {
        const shift = cl === 'bass' ? -14 : 0;
        const bottom = top + staffH, ref = cl === 'bass' ? 18 : 30;
        for (let i = 0; i < nAcc; i++) {
          const st = (sharps ? T_SHARP : T_FLAT)[i] + shift;
          svg += `<text x="${left + clefW + 4 + i * 10}" y="${bottom - (st - ref) * GAP / 2 + 6}" class="acc ks2">${sharps ? '♯' : '♭'}</text>`;
        }
      }
      if (li === 0) {
        const [n, d] = p.time.split('/');
        const tx = left + clefW + ksW + 12;
        svg += `<text x="${tx}" y="${top + GAP * 2 - 2}" class="tsig">${n}</text><text x="${tx}" y="${top + GAP * 4 - 2}" class="tsig">${d}</text>`;
      }
    });
    if (grand) svg += `<line x1="${left}" x2="${left}" y1="${tops[0]}" y2="${tops[1] + staffH}" class="bl"/>`;
    // bars on this line
    const barList = p.bars.slice(startBar, startBar + barsPerLine);
    const barW = (right - x0) / barsPerLine;
    barList.forEach((bar, bi) => {
      const bx = x0 + bi * barW;
      const lhBar = p.lh ? p.lh[startBar + bi] : null;
      // onset positions shared by both hands
      const onsets = new Set([0]);
      let t = 0; for (const e of bar) { onsets.add(t); t += e.dur; }
      if (lhBar) { let u = 0; for (const e of lhBar) { onsets.add(u); u += e.dur; } }
      const ticks = [...onsets].sort((a, b) => a - b);
      const total = p.m.bar;
      const wts = ticks.map((tk, i) => Math.pow((ticks[i + 1] ?? total) - tk, 0.55) + 1.2);
      const sum = wts.reduce((a, b) => a + b, 0);
      const xOf = new Map();
      let acc = bx + 14;
      const usable = barW - 22;
      ticks.forEach((tk, i) => { xOf.set(tk, acc); acc += (wts[i] / sum) * usable; });
      const drawVoice = (events, cl, top, isMelody) => {
        const bottom = top + staffH;
        const ref = cl === 'bass' ? 18 : 30;
        const yOf = s => (perc ? top + 2 * GAP : bottom - (s - ref) * GAP / 2);
        const accState = {};
        let tt = 0;
        const placed = events.map(e => {
          const x = xOf.get(tt); const q = { e, x, t: tt };
          tt += e.dur;
          if (!e.rest) {
            q.y = yOf(e.step);
            q.up = perc ? true : e.step - ref < 4;
            if (isMelody) q.k = k++;
          }
          return q;
        });
        // stem direction for beamed groups: by the average position
        const groups = new Map();
        placed.forEach(q => { if (!q.e.rest && isBeamable(q.e)) { const key = q.e.g; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(q); } });
        for (const [, g] of groups) {
          const groupIdx = placed.filter(q => q.e.g === g[0].e.g);
          if (g.length < 2 || groupIdx.some(q => q.e.rest)) { g.forEach(q => { q.flag = true; }); continue; }
          const up = perc ? true : g.reduce((s, q) => s + (q.e.step - ref), 0) / g.length < 4;
          g.forEach(q => { q.up = up; q.beam = g; });
        }
        let out = '';
        for (const q of placed) {
          const { e, x } = q;
          if (e.rest) {
            const glyph = { 3: '𝄿', 6: '𝄾', 12: '𝄽', 18: '𝄽', 24: '𝄼', 36: '𝄼', 48: '𝄻' }[e.dur] || '𝄽';
            const ry = top + 2 * GAP + (e.dur === 6 ? 12 : e.dur === 3 ? 16 : 14);
            const bar = e.dur >= 24 ? `<rect x="${x - 6}" y="${e.dur === 48 ? top + GAP : top + 2 * GAP - 5}" width="12" height="5" class="restbar"/>` : `<text x="${x}" y="${ry}" class="rest">${glyph}</text>`;
            out += bar;
            if ([18, 36].includes(e.dur)) out += `<circle cx="${x + 10}" cy="${top + 1.5 * GAP}" r="1.8" class="dot"/>`;
            continue;
          }
          const y = q.y;
          const cls = q.k !== undefined ? ` data-k="${q.k}"` : '';
          // ledger lines
          if (!perc) {
            const off = e.step - ref;
            for (let s = -2; s >= off; s -= 2) out += `<line x1="${x - 10}" x2="${x + 10}" y1="${yOf(ref + s)}" y2="${yOf(ref + s)}" class="sl"/>`;
            for (let s = 10; s <= off; s += 2) out += `<line x1="${x - 10}" x2="${x + 10}" y1="${yOf(ref + s)}" y2="${yOf(ref + s)}" class="sl"/>`;
            // accidentals: against the key signature and earlier notes in this bar
            const cur = accState[e.step] ?? sig[e.step % 7];
            if (e.acc !== cur) out += `<text x="${x - 14}" y="${y + 5}" class="acc a2">${ACC[e.acc]}</text>`;
            accState[e.step] = e.acc;
          }
          const hollow = e.dur >= 24;
          out += `<g class="n"${cls}><ellipse cx="${x}" cy="${y}" rx="6" ry="4.4" transform="rotate(-20 ${x} ${y})" class="nh ${hollow ? 'hollow' : ''}"/>`;
          if ([9, 18, 36].includes(e.dur)) {
            const dy = perc || (e.step - ref) % 2 === 0 ? -GAP / 2 : 0;
            out += `<circle cx="${x + 10}" cy="${y + dy}" r="1.8" class="dot"/>`;
          }
          if (e.dur < 48) {
            const sx = q.up ? x + 5.4 : x - 5.4;
            let tip = q.up ? y - 32 : y + 32;
            if (q.beam) {
              const ys = q.beam.map(b => b.y);
              tip = q.up ? Math.min(...ys) - 30 : Math.max(...ys) + 30;
              q.tip = tip; q.sx = sx;
            }
            out += `<line x1="${sx}" x2="${sx}" y1="${y}" y2="${tip}" class="stem"/>`;
            if (q.flag && e.dur < 12) {
              const n = e.dur === 3 ? 2 : 1;
              for (let f = 0; f < n; f++) {
                const fy = tip + (q.up ? f * 7 : -f * 7);
                out += q.up ? `<path d="M${sx} ${fy} c 1 6 9 8 7 17" class="flag"/>` : `<path d="M${sx} ${fy} c 1 -6 9 -8 7 -17" class="flag"/>`;
              }
            }
          }
          out += '</g>';
        }
        // beams
        for (const [, g] of groups) {
          if (!g[0].beam || g[0].beam !== g) continue;
          const tip = g[0].tip;
          const sgn = g[0].up ? 1 : -1;
          const x1 = g[0].sx, x2 = g[g.length - 1].sx;
          out += `<rect x="${x1}" y="${g[0].up ? tip : tip - 4}" width="${x2 - x1}" height="4" class="beam"/>`;
          // second beams for semiquavers
          g.forEach((q, i) => {
            if (q.e.dur !== 3) return;
            const y2 = g[0].up ? tip + 6 : tip - 10;
            const nx = g[i + 1];
            if (nx && nx.e.dur === 3) out += `<rect x="${q.sx}" y="${y2}" width="${nx.sx - q.sx}" height="4" class="beam"/>`;
            else if (!(g[i - 1] && g[i - 1].e.dur === 3)) {
              const toLeft = i > 0;
              out += `<rect x="${toLeft ? q.sx - 8 : q.sx}" y="${y2}" width="8" height="4" class="beam"/>`;
            }
          });
          if (g[0].e.trip) out += `<text x="${(x1 + x2) / 2}" y="${tip - sgn * 6}" class="trip">3</text>`;
        }
        return out;
      };
      svg += drawVoice(bar, staves[0], tops[0], true);
      if (lhBar) svg += drawVoice(lhBar, 'bass', tops[1], false);
      // bar line (double at the very end)
      const ex = bx + barW;
      const yTop = tops[0] + (perc ? GAP : 0), yBot = tops[tops.length - 1] + (perc ? 3 * GAP : staffH);
      const isEnd = startBar + bi === p.bars.length - 1;
      svg += isEnd ? `<line x1="${ex - 5}" x2="${ex - 5}" y1="${yTop}" y2="${yBot}" class="bl"/><rect x="${ex - 3}" y="${yTop}" width="3" height="${yBot - yTop}" class="blk"/>`
        : `<line x1="${ex}" x2="${ex}" y1="${yTop}" y2="${yBot}" class="bl"/>`;
    });
    y0 += sysH;
  });
  return `<svg class="score" viewBox="0 0 ${width} ${y0}" style="max-width:${Math.round(width * 1.35)}px" role="img" aria-label="Music to read">${svg}</svg>`;
}

export { keyInfo };
