// Aural training. ABRSM-style tests for every instrument, plus Trinity Rock & Pop-style playback
// for guitar and bass. The tests are this app's own versions of the exam test types.
import { TRP, GRADE_NAMES } from './syllabus.js';
import { spellScale, parseNote, plainName } from './music.js';
import { pc } from './theory.js';
import { checkSequence } from './seqcheck.js';
import { audio, click, startMic, stopMic } from './audio.js';
import { listenFloor } from './tuning.js';
import { micError } from './listen.js';
import { esc } from './draw.js';
import { auralNote, whyHtml, gapNote } from './why.js';
import { data, save, INSTRUMENTS } from './store.js';
import { $, segSet, segOn, play, stopPlayback, pick, shuffle } from './ui.js';
import { note, lately } from './master.js';
import { stave, sigOf } from './theoryq.js';

const MAJ = [0, 2, 4, 5, 7, 9, 11], HMIN = [0, 2, 3, 5, 7, 8, 11];
const MAJOR_KEYS = ['C', 'G', 'F', 'D', 'B♭', 'A', 'E♭', 'E', 'A♭', 'B', 'D♭'];
const MINOR_KEYS = ['A', 'E', 'D', 'B', 'G', 'F♯', 'C', 'C♯', 'F'];
const inst = () => data.prefs.gInst || 'piano';
const grade = () => data.grades[inst()] ?? 1;

// ---------- music helpers ----------
const keyCount = g => Math.min(MAJOR_KEYS.length, 3 + g);
function randomKey(g, allowMinor = true) {
  const minor = allowMinor && Math.random() < 0.4;
  const t = minor ? pick(MINOR_KEYS.slice(0, Math.max(2, keyCount(g) - 1))) : pick(MAJOR_KEYS.slice(0, keyCount(g)));
  return { tonic: t, minor, pc: parseNote(t).pc };
}
const tonicMidi = (k, around = 60) => around - 5 + ((k.pc - (around - 5)) % 12 + 12) % 12;
const degMidi = (k, t, d) => t + Math.floor(d / 7) * 12 + (k.minor ? HMIN : MAJ)[((d % 7) + 7) % 7];

// Rhythm: beats in a bar, number of bars; returns durations in beats.
function rhythm(beats, bars, g, compound = false) {
  const out = [];
  for (let b = 0; b < bars; b++) {
    let left = beats;
    const last = b === bars - 1;
    while (left > 0) {
      if (last && left <= 2 && out.length) { out.push(left); left = 0; break; }
      const r = Math.random();
      if (compound) {
        if (r < 0.45) { out.push(1.5); left -= 1.5; } else if (r < 0.8) { out.push(1, 0.5); left -= 1.5; } else { out.push(0.5, 0.5, 0.5); left -= 1.5; }
      } else if (r < 0.2 && left >= 2 && g >= 1) { out.push(2); left -= 2; }
      else if (r < 0.45 && g >= 1) { out.push(0.5, 0.5); left -= 1; }
      else { out.push(1); left -= 1; }
    }
  }
  return out;
}

// Melody: degrees from a random walk, ending on the tonic.
function melody(k, durs, span, { startOnTonic = true } = {}) {
  const degs = [];
  let d = startOnTonic ? 0 : pick([0, 2, 4].filter(x => x <= span));
  for (let i = 0; i < durs.length; i++) {
    if (i === durs.length - 1) { d = span >= 7 && d > 4 ? 7 : 0; }
    else if (i > 0) {
      const leap = Math.random() < 0.25 ? pick([-2, 2]) : pick([-1, 1, 1, -1, 0]);
      d = Math.max(0, Math.min(span, d + leap));
      if (d === degs[i - 1] && Math.random() < 0.6) d = Math.min(span, d + 1);
    }
    degs.push(d);
  }
  return degs;
}

function toEvents(k, t, degs, durs, beat, { start = 0, gain = 0.3, accentEvery = 0 } = {}) {
  const ev = [];
  let pos = 0;
  degs.forEach((d, i) => {
    const acc = accentEvery && Math.abs(pos % accentEvery) < 0.001;
    ev.push({ t: start + pos * beat, m: degMidi(k, t, d), d: Math.max(0.3, durs[i] * beat * 0.95), g: acc ? gain * 1.5 : gain });
    pos += durs[i];
  });
  return ev;
}

// Chords for harmony tests.
const DEG = {
  maj: { I: [0, [0, 4, 7]], ii: [2, [0, 3, 7]], IV: [5, [0, 4, 7]], V: [7, [0, 4, 7]], V7: [7, [0, 4, 7, 10]], vi: [9, [0, 3, 7]] },
  min: { I: [0, [0, 3, 7]], ii: [2, [0, 3, 6]], IV: [5, [0, 3, 7]], V: [7, [0, 4, 7]], V7: [7, [0, 4, 7, 10]], vi: [8, [0, 4, 7]] },
};
function voiceChord(kPc, minor, deg, prev, inv = 0) {
  const [r, iv] = DEG[minor ? 'min' : 'maj'][deg];
  const root = kPc + r;
  const pcs = iv.map(x => (root + x) % 12);
  let best = null;
  for (let lo = 55; lo <= 64; lo++) {
    if (!pcs.includes(lo % 12)) continue;
    const up = [lo];
    let m = lo;
    while (up.length < 3) { m++; if (pcs.includes(m % 12) && !up.some(x => x % 12 === m % 12)) up.push(m); }
    const cost = prev ? up.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0) : Math.abs(up[0] - 60);
    if (!best || cost < best.cost) best = { up, cost };
  }
  const bassPc = (root + iv[inv]) % 12;
  const bass = 40 + ((bassPc - 40) % 12 + 12) % 12;
  return { notes: [bass, ...best.up], up: best.up };
}
function progression(k, degs, start, dur, invs = []) {
  const ev = [];
  let prev = null;
  degs.forEach((d, i) => {
    const v = voiceChord(k.pc, k.minor, d, prev, invs[i] || 0);
    prev = v.up;
    ev.push({ t: start + i * dur, m: v.notes, d: dur * 0.95, g: 0.18 });
  });
  return ev;
}
const keyName = k => `${k.tonic} ${k.minor ? 'minor' : 'major'}`;

// ---------- tests ----------
// Each make() returns {events, answers?, correct?, seq?, reveal, voice?, prompt?}
export const TESTS = [
  {
    id: 'metre', name: 'Time signature', src: 'ABRSM', from: 0, to: 8,
    about: 'Listen to the accents and say whether the music is in 2, 3 or 4 time (6/8 from Grade 7). Clap along on the beat, stressing the strong beat.',
    make(g) {
      const opts = ['2 time', '3 time'];
      if (g >= 3) opts.push('4 time');
      if (g >= 7) opts.push('6/8');
      const ans = pick(opts);
      const k = randomKey(g);
      const t = tonicMidi(k, 67);
      const beats = { '2 time': 2, '3 time': 3, '4 time': 4, '6/8': 3 }[ans];
      const compound = ans === '6/8';
      const beat = compound ? 0.3 : 0.55;
      const bars = ans === '2 time' ? 6 : 4;
      const durs = rhythm(beats, bars, Math.max(1, g), compound);
      const degs = melody(k, durs, 7);
      const ev = toEvents(k, t, degs, durs, beat, { accentEvery: beats });
      for (let b = 0; b < bars; b++) {
        const v = voiceChord(k.pc, k.minor, b % 2 && b !== bars - 1 ? 'V' : 'I', null);
        ev.push({ t: b * beats * beat, m: v.notes[0], d: beats * beat * 0.9, g: 0.34 });
        ev.push({ t: b * beats * beat, m: v.up, d: 0.35, g: 0.12 });
      }
      return { events: ev, answers: opts, correct: ans, reveal: `It was in ${ans}.`, pulse: { beat, beats, bars } };
    },
  },
  {
    id: 'echo', name: 'Echo the phrase', src: 'ABRSM', from: 0, to: 3,
    about: 'You will hear the key chord, then a short phrase. Sing or play it back. The app listens and follows each note.',
    make(g) {
      const k = randomKey(g, g >= 3);
      const t = tonicMidi(k, inst() === 'bass' ? 48 : 60);
      const durs = rhythm(g >= 2 ? 3 : 2, 2, g);
      const degs = melody(k, durs, g >= 3 ? 7 : 4);
      const chord = progression(k, ['I'], 0, 1.4);
      return { events: [...chord, ...toEvents(k, t, degs, durs, 0.55, { start: 1.8 })], seq: degs.map(d => degMidi(k, t, d)), key: k, degs, reveal: `In ${keyName(k)}` };
    },
  },
  {
    id: 'change', name: 'Spot the change', src: 'ABRSM', from: 1, to: 3,
    about: 'A phrase is played twice. The second time something changes. Was it near the beginning or the end? From Grade 2, say also whether the rhythm or the pitch changed.',
    make(g) {
      const k = randomKey(g, false);
      const t = tonicMidi(k, 60);
      const durs = rhythm(4, 4, 1).map(x => (x === 2 ? 1 : x));
      while (durs.reduce((a, b) => a + b, 0) < 16) durs.push(1);
      const degs = melody(k, durs, 5);
      const half = Math.random() < 0.5 ? 'beginning' : 'end';
      let kind = g >= 2 && Math.random() < 0.5 ? 'rhythm' : 'pitch';
      const d2 = [...durs], g2 = [...degs];
      let pos = 0;
      const idx = durs.map(d => { const p = pos; pos += d; return p; });
      const cand = idx.map((p, i) => i).filter(i => (half === 'beginning' ? idx[i] < 8 && idx[i] >= 1 : idx[i] >= 8 && i < durs.length - 1));
      if (kind === 'rhythm') {
        const r = shuffle(cand).find(i => i + 1 < durs.length && durs[i] === durs[i + 1] && (half === 'end' || idx[i + 1] < 8));
        if (r === undefined) kind = 'pitch';
        else { d2[r] = durs[r] * 1.5; d2[r + 1] = durs[r + 1] * 0.5; }
      }
      if (kind === 'pitch') {
        const i = pick(cand);
        g2[i] = degs[i] + (degs[i] >= 4 ? -pick([1, 2]) : pick([1, 2]));
      }
      const beat = 0.5;
      const len = 16 * beat + 1.2;
      const events = [...toEvents(k, t, degs, durs, beat), ...toEvents(k, t, g2, d2, beat, { start: len })];
      const answers = g >= 2 ? ['Beginning · pitch', 'Beginning · rhythm', 'End · pitch', 'End · rhythm'] : ['Beginning', 'End'];
      const correct = g >= 2 ? `${half === 'beginning' ? 'Beginning' : 'End'} · ${kind}` : half === 'beginning' ? 'Beginning' : 'End';
      return { events, answers, correct, reveal: `The ${kind} changed near the ${half}.` };
    },
  },
  {
    id: 'majmin', name: 'Major or minor', src: 'ABRSM', from: 1, to: 5,
    about: 'Is the music in a major or a minor key?',
    make(g) {
      const k = randomKey(g);
      k.minor = Math.random() < 0.5;
      const t = tonicMidi(k, 67);
      const durs = rhythm(4, 2, g);
      const degs = melody(k, durs, 5);
      const ev = [...progression(k, ['I', 'IV', 'V', 'I'], 0, 1.1), ...toEvents(k, t, degs, durs, 0.55, { start: 0 })];
      return { events: ev, key: k, answers: ['Major', 'Minor'], correct: k.minor ? 'Minor' : 'Major', reveal: `It was in ${keyName(k)}.` };
    },
  },
  {
    id: 'memory', name: 'Melody from memory', src: 'ABRSM', from: 4, to: 5,
    about: 'You will hear the key chord and starting note, then a melody played twice. Sing or play it back.',
    make(g) {
      const k = randomKey(g, g >= 5);
      const t = tonicMidi(k, inst() === 'bass' ? 48 : 60);
      const durs = rhythm(g >= 5 ? 3 : 4, 2, g);
      const degs = melody(k, durs, 7);
      const mel = toEvents(k, t, degs, durs, 0.55, { start: 0 });
      const len = durs.reduce((a, b) => a + b, 0) * 0.55 + 1.2;
      const ev = [...progression(k, ['I'], 0, 1.4), { t: 1.6, m: degMidi(k, t, degs[0]), d: 0.8 }, ...mel.map(e => ({ ...e, t: e.t + 2.8 })), ...mel.map(e => ({ ...e, t: e.t + 2.8 + len }))];
      return { events: ev, seq: degs.map(d => degMidi(k, t, d)), key: k, degs, reveal: `In ${keyName(k)}` };
    },
  },
  {
    id: 'sightsing', name: 'Sing from the score', src: 'ABRSM', from: 4, to: 8,
    about: 'Sight-singing: you hear the key chord and the first note, then sing the notes shown (any octave). Grade 4: five notes; Grade 5: six; from Grade 6, a longer phrase. The app follows each note.',
    make(g) {
      const k = randomKey(Math.min(g, 5), g >= 5);
      const t = tonicMidi(k, inst() === 'bass' ? 48 : 60);
      const n = g <= 4 ? 5 : g === 5 ? 6 : 8;
      const [lo, hi] = g <= 4 ? [-2, 2] : g === 5 ? [-3, 4] : [-4, 7];
      const degs = [0];
      while (degs.length < n) {
        const last = degs[degs.length - 1];
        const step = g >= 6 && Math.random() < 0.25 ? pick([-2, 2, 3, -3]) : pick([-1, 1, 1, -1, 2, -2]);
        const d = Math.max(lo, Math.min(hi, last + step));
        if (d !== last) degs.push(d);
      }
      if (g <= 5) degs[n - 1] = 0; // ends on the key note
      const seq = degs.map(d => degMidi(k, t, d));
      // the notes on a stave, spelt in the key
      const sc = spellScale(k.tonic, k.minor ? 'harmonic' : 'major'), clef = inst() === 'bass' ? 'bass' : 'treble';
      const nat = spellScale(k.tonic, k.minor ? 'natural' : 'major');
      // written in the octave that centres the phrase on the stave (any octave may be sung)
      const mid = seq.reduce((x, y) => x + y, 0) / seq.length, shift = 12 * Math.round(((clef === 'bass' ? 50 : 71) - mid) / 12);
      const notes = degs.map((d, i) => {
        const nm = sc[((d % 7) + 7) % 7], p = parseNote(nm), m = seq[i] + shift;
        const oct = Math.floor((m - p.acc) / 12) - 1;
        return { d: p.letter + 7 * oct, a: p.acc, show: nm !== nat[((d % 7) + 7) % 7] };
      });
      return { events: [...progression(k, ['I'], 0, 1.4), { t: 1.7, m: seq[0], d: 0.9 }], seq, key: k, degs, svg: stave(clef, { sig: sigOf(k.tonic, k.minor), notes }), reveal: `In ${keyName(k)}` };
    },
  },
  {
    id: 'cadence', name: 'Cadences', src: 'ABRSM', from: 6, to: 8,
    about: 'Name the cadence at the end: perfect (V–I) or imperfect (ending on V); interrupted (V–vi) from Grade 7; plagal (IV–I) at Grade 8.',
    make(g) {
      const opts = ['Perfect', 'Imperfect'];
      if (g >= 7) opts.push('Interrupted');
      if (g >= 8) opts.push('Plagal');
      const ans = pick(opts);
      const k = randomKey(g);
      const end = { Perfect: ['V', 'I'], Imperfect: [pick(['I', 'IV', 'ii']), 'V'], Interrupted: ['V', 'vi'], Plagal: ['IV', 'I'] }[ans];
      const lead = ['I', pick(['vi', 'IV', 'ii'])];
      return { events: progression(k, [...lead, ...end], 0, 0.95), answers: opts, correct: ans, reveal: `${ans}: ${[...lead, ...end].join(' – ')} in ${keyName(k)}.` };
    },
  },
  {
    id: 'chords', name: 'Name the chord', src: 'Suggested', from: 7, to: 8,
    about: 'You hear the key chord (I), then another chord. Name it. Grade 8 adds first and second inversions of the tonic chord.',
    make(g) {
      const opts = ['I', 'IV', 'V', 'V7', 'vi'];
      if (g >= 8) opts.push('Ib', 'Ic');
      const ans = pick(opts);
      const k = randomKey(g, false);
      const deg = ans.startsWith('I') && ans.length === 2 && ans !== 'IV' ? 'I' : ans;
      const inv = ans === 'Ib' ? 1 : ans === 'Ic' ? 2 : 0;
      const ev = [...progression(k, ['I'], 0, 1.2), ...progression(k, [deg], 1.6, 1.5, [inv])];
      return { events: ev, key: k, answers: opts, correct: ans, reveal: `It was ${ans} in ${keyName(k)}.` };
    },
  },
  {
    id: 'modulation', name: 'Modulation', src: 'ABRSM', from: 7, to: 8,
    about: 'The music starts in a major key and moves to a new key. Is the new key the dominant, the subdominant or the relative minor? Grade 8 also starts in minor keys.',
    make(g) {
      const k = randomKey(g, g >= 8);
      const opts = k.minor ? ['Relative major', 'Dominant', 'Subdominant'] : ['Dominant', 'Subdominant', 'Relative minor'];
      const ans = pick(opts);
      const shift = { Dominant: [7, k.minor], Subdominant: [5, k.minor], 'Relative minor': [9, true], 'Relative major': [3, false] }[ans];
      const k2 = { tonic: plainName(k.pc + shift[0], false), pc: (k.pc + shift[0]) % 12, minor: shift[1] };
      const ev = [...progression(k, ['I', 'IV', 'V7', 'I'], 0, 0.85), ...progression(k2, ['V7', 'I', 'IV', 'V7', 'I'], 4 * 0.85, 0.85)];
      return { events: ev, key: k, answers: opts, correct: ans, reveal: `${keyName(k)} to ${ans.toLowerCase()} (${plainName(k2.pc, /♭/.test(k.tonic) || k2.pc === 5)} ${k2.minor ? 'minor' : 'major'}).` };
    },
  },
  {
    id: 'intervals', name: 'Intervals', src: 'Suggested', from: 0, to: 8,
    about: 'Two notes, one after the other. Name the interval. This is extra practice; the exams test intervals inside other tests.',
    make(g) {
      const all = [['Minor 2nd', 1], ['Major 2nd', 2], ['Minor 3rd', 3], ['Major 3rd', 4], ['Perfect 4th', 5], ['Tritone', 6], ['Perfect 5th', 7], ['Minor 6th', 8], ['Major 6th', 9], ['Minor 7th', 10], ['Major 7th', 11], ['Octave', 12]];
      const allowed = g <= 2 ? [2, 4, 5, 7, 12] : g <= 5 ? [2, 3, 4, 5, 7, 9, 12] : all.map(x => x[1]);
      const list = all.filter(x => allowed.includes(x[1]));
      const [name, semi] = pick(list);
      const lo = 55 + Math.floor(Math.random() * 10);
      return { events: [{ t: 0, m: lo, d: 0.9 }, { t: 1, m: lo + semi, d: 1.1 }], answers: list.map(x => x[0]), correct: name, reveal: `${name} (${semi} semitones).` };
    },
  },
  {
    id: 'playback', name: 'Playback', src: 'Trinity Rock & Pop (style)', from: 0, to: 8, only: ['guitar', 'bass'],
    about: 'A short riff in this grade’s playback keys, played twice after a count-in. Play it back on your instrument; the app follows each note.',
    make(g) {
      const i = inst();
      const spec = TRP[i].playback[g];
      const keys = [];
      for (const s of spec) {
        const m = s.match(/up to (\d)/);
        if (s === 'any') keys.push(...MAJOR_KEYS.map(t => t + ' major'), ...MINOR_KEYS.map(t => t + ' minor'));
        else if (m) { const n = +m[1]; keys.push(...MAJOR_KEYS.slice(0, 1 + 2 * n).map(t => t + ' major'), ...MINOR_KEYS.slice(0, 1 + 2 * n).map(t => t + ' minor')); }
        else keys.push(s);
      }
      const [t0, q] = pick(keys).split(' ');
      const k = { tonic: t0, minor: q === 'minor', pc: parseNote(t0).pc };
      const t = tonicMidi(k, i === 'bass' ? 38 : 52);
      const bars = g <= 1 ? 1 : 2;
      const durs = rhythm(4, bars, g);
      const degs = melody(k, durs, g <= 1 ? 4 : 7);
      const beat = 0.6;
      const len = bars * 4 * beat;
      const riff = toEvents(k, t, degs, durs, beat, { gain: 0.35 });
      const ev = [...riff.map(e => ({ ...e, t: e.t + 4 * beat })), ...riff.map(e => ({ ...e, t: e.t + 4 * beat + len + 4 * beat }))];
      return { events: ev, clicks: { every: beat, count: 4 }, seq: degs.map(d => degMidi(k, t, d)), key: k, degs, voice: i, reveal: `In ${keyName(k)}` };
    },
  },
];

// ---------- UI ----------
const S = { test: null, q: null, score: {}, check: null };

function available() {
  const g = grade(), i = inst();
  return TESTS.filter(t => g >= t.from && g <= t.to && (!t.only || t.only.includes(i)));
}

export function renderAural() {
  const i = inst(), g = grade();
  segSet('a-inst', i);
  $('a-grade').innerHTML = GRADE_NAMES[i].map((n, k) => `<option value="${k}" ${k === g ? 'selected' : ''}>${n}</option>`).join('');
  $('subtitle').textContent = `${INSTRUMENTS.find(x => x.id === i).name} · ${GRADE_NAMES[i][g]}`;
  const list = available();
  if (!list.some(t => t.id === S.test)) S.test = (auralWeak(i, g) || list.find(t => !lately('auralStats', `${g}:${t.id}`).n) || list[0])?.id;
  $('a-tests').innerHTML = list.map(t => `<button data-v="${t.id}" class="key">${esc(t.name)}<small>${esc(t.src)}</small></button>`).join('');
  for (const b of $('a-tests').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === S.test);
  newQuestion();
}

function test() { return TESTS.find(t => t.id === S.test); }

function newQuestion() {
  cancelCheck();
  stopPlayback();
  const t = test();
  if (!t) return;
  S.q = t.make(grade());
  S.answered = false;
  const sc = S.score[t.id] || { r: 0, n: 0 };
  $('a-card').innerHTML = `<div class="trow-h"><h3>${esc(t.name)}</h3><span class="src">${esc(t.src)}</span></div>
    <p class="small">${esc(t.about)}</p>
    ${S.q.svg ? `<div class="astave">${S.q.svg}</div>` : ''}
    <div class="btns"><button id="a-play" class="primary big">Play</button><button id="a-new" class="big">New question</button>${S.q.pulse ? '<button id="a-clap" class="big">Clap along</button>' : ''}</div>
    ${S.q.answers ? `<div class="answers">${S.q.answers.map(a => `<button data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>`
      : `<div class="btns"><button id="a-listen">Sing or play it back</button><button id="a-show">Show the notes</button></div>
         <div id="a-strip" class="strip" hidden>${S.q.seq.map((m, k) => `<i data-k="${k}">${k + 1}</i>`).join('')}</div>`}
    <p id="a-fb" class="feedback" role="status"></p>
    <p class="small" id="a-score">${scoreLine(t, sc)}</p>`;
}

function names() {
  const q = S.q;
  const sc = spellScale(q.key.tonic, q.key.minor ? 'harmonic' : 'major');
  return q.degs.map(d => sc[((d % 7) + 7) % 7]);
}

function fb(t, cls = '', why = '') { const f = $('a-fb'); if (f) { f.innerHTML = esc(t) + whyHtml(why); f.className = 'feedback ' + cls; } }

function mark(ok) {
  const t = test();
  const sc = S.score[t.id] || (S.score[t.id] = { r: 0, n: 0 });
  sc.n++; if (ok) sc.r++;
  data.aural[t.id] = (data.aural[t.id] || 0) + 1;
  note('auralStats', `${grade()}:${t.id}`, ok);
  $('a-score').textContent = scoreLine(t, sc);
}

function scoreLine(t, sc) {
  const l = lately('auralStats', `${grade()}:${t.id}`);
  return [sc.n ? `${sc.r} of ${sc.n} right this session.` : '', l.n ? `Lately: ${l.ok} of ${l.n}.` : ''].join(' ').trim();
}

// The test at this grade that has gone wrong most lately (at least four answers, under 70% right).
export function auralWeak(i, g) {
  return TESTS.filter(t => g >= t.from && g <= t.to && (!t.only || t.only.includes(i))).map(t => ({ id: t.id, name: t.name, ...lately('auralStats', `${g}:${t.id}`) }))
    .filter(x => x.n >= 4 && x.ok / x.n < 0.7).sort((a, b) => a.ok / a.n - b.ok / b.n)[0] || null;
}

function cancelCheck() { S.check?.cancel(); S.check = null; S.clapStop?.(); }

// Clap along on the beat while the music plays: the microphone hears the claps (sharp, high sounds),
// then says how many beats you caught and whether you stressed the strong beat.
async function clapAlong(btn) {
  if (S.clapStop) { S.clapStop(); return; }
  const q = S.q, P = q.pulse, a = audio();
  let m;
  try { m = await startMic(); } catch (err) { fb(micError(err), 'bad'); return; }
  const src = a.createMediaStreamSource(m.stream), hp = a.createBiquadFilter(), an = a.createAnalyser();
  hp.type = 'highpass'; hp.frequency.value = 2500; an.fftSize = 1024;
  src.connect(hp).connect(an);
  const buf = new Float32Array(an.fftSize);
  const t0 = a.currentTime + 0.1 + 4 * P.beat; // a bar of clicks first, then the music
  for (let n = 0; n < 4; n++) click(a.currentTime + 0.1 + n * P.beat, n === 0 ? 1 : 0);
  setTimeout(() => play(q.events, { voice: inst() === 'piano' ? 'piano' : inst() }), (t0 - a.currentTime) * 1000);
  const claps = [], lat = (a.outputLatency || a.baseLatency || 0) + 0.03;
  let floor = 0.003, last = -1, quiet = 0;
  const timer = setInterval(() => {
    an.getFloatTimeDomainData(buf);
    let s = 0; for (let i = buf.length - 256; i < buf.length; i++) s += buf[i] * buf[i];
    const rms = Math.sqrt(s / 256), now = a.currentTime;
    if (rms < floor * 2) { floor = floor * 0.95 + rms * 0.05; quiet++; }
    if (rms > Math.max(0.02, floor * 6) && quiet >= 2 && now - last > 0.12) { last = now; quiet = 0; claps.push({ t: now - lat - t0, v: rms }); }
    else if (rms > floor * 2) quiet = 0;
  }, 8);
  const total = P.beats * P.bars;
  const end = setTimeout(() => S.clapStop?.(), (t0 - a.currentTime + total * P.beat + 0.6) * 1000);
  btn.textContent = 'Stop';
  fb('A bar of clicks, then clap on every beat, a little louder on the first beat of each bar. Headphones help.');
  S.clapStop = () => {
    clearInterval(timer); clearTimeout(end); S.clapStop = null;
    try { src.disconnect(); } catch { /* gone */ }
    stopMic(); stopPlayback();
    btn.textContent = 'Clap along';
    const tol = Math.min(0.13, P.beat * 0.3);
    const hit = new Map();
    for (const c of claps) { const n = Math.round(c.t / P.beat); if (n >= 0 && n < total && Math.abs(c.t - n * P.beat) <= tol && !hit.has(n)) hit.set(n, c.v); }
    const stray = claps.filter(c => c.t > -tol).length - hit.size;
    if (!claps.length) { fb('No claps heard. Clap closer to the phone, or turn the microphone sensitivity up in Settings.', 'bad'); return; }
    const strong = [...hit].filter(([n]) => n % P.beats === 0).map(x => x[1]), weak = [...hit].filter(([n]) => n % P.beats !== 0).map(x => x[1]);
    const avg = v => v.reduce((x, y) => x + y, 0) / (v.length || 1);
    const stressed = strong.length && weak.length && avg(strong) > avg(weak) * 1.15;
    const good = hit.size >= total * 0.75 && stray <= total * 0.25;
    fb(`${hit.size} of ${total} beats clapped in time${stray > 0 ? `, ${stray} extra` : ''}. ${strong.length && weak.length ? (stressed ? 'You stressed the strong beat.' : 'Make the first beat of each bar a little louder.') : ''}`, good ? 'good' : '');
  };
}

export function leaveAural() { cancelCheck(); stopPlayback(); }

export function initAural() {
  segOn('a-inst', v => { data.prefs.gInst = v; save(); renderAural(); });
  $('a-grade').addEventListener('change', e => { data.grades[inst()] = +e.target.value; save(); renderAural(); });
  $('a-tests').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    S.test = b.dataset.v;
    for (const x of $('a-tests').querySelectorAll('button')) x.setAttribute('aria-pressed', x.dataset.v === S.test);
    newQuestion();
  });
  $('a-card').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const q = S.q;
    if (b.id === 'a-play') {
      cancelCheck();
      play(q.events, { voice: q.voice || (inst() === 'piano' ? 'piano' : inst()) });
      if (q.clicks) { // a one-bar count-in
        const a = audio();
        for (let n = 0; n < q.clicks.count; n++) click(a.currentTime + 0.08 + n * q.clicks.every, n === 0 ? 1 : 0);
      }
      return;
    }
    if (b.id === 'a-new') { newQuestion(); return; }
    if (b.id === 'a-clap') { clapAlong(b); return; }
    if (b.dataset.a !== undefined) {
      if (S.answered) return;
      const ok = b.dataset.a === q.correct;
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) for (const x of $('a-card').querySelectorAll('[data-a]')) if (x.dataset.a === q.correct) x.classList.add('right');
      S.answered = true;
      mark(ok);
      fb((ok ? 'Yes. ' : 'Not this time. ') + q.reveal, ok ? 'good' : 'bad', ok ? '' : auralNote(S.test, q, b.dataset.a));
      $('a-fb').scrollIntoView({ block: 'nearest' }); // it can be behind the tabs on a phone
      return;
    }
    if (b.id === 'a-show') {
      const nm = names();
      $('a-strip').hidden = false;
      $('a-strip').querySelectorAll('i').forEach((x, k) => { x.textContent = nm[k]; });
      fb(q.reveal + '.');
      return;
    }
    if (b.id === 'a-listen') {
      if (S.check) { S.check.stop(); return; }
      stopPlayback();
      const strip = $('a-strip');
      strip.hidden = false;
      strip.querySelectorAll('i').forEach(x => { x.className = ''; });
      strip.querySelector('i').classList.add('next');
      fb('Listening…');
      const nm = names();
      try {
        S.check = await checkSequence(q.seq, {
          minF: Math.min(70, listenFloor(inst())),
          onNote(k, ok, heard) {
            const cell = strip.querySelector(`[data-k="${k}"]`);
            if (ok) { cell.className = 'good'; cell.textContent = nm[k]; strip.querySelector(`[data-k="${k + 1}"]`)?.classList.add('next'); }
            else if (heard === null) { cell.className = 'miss'; cell.textContent = nm[k]; }
            else { cell.classList.add('bad'); fb(`Heard ${plainName(heard, nm.some(n => n.includes('♭')))} at note ${k + 1}.`, 'bad', `That is ${gapNote(heard, q.seq[k])}.`); }
          },
          onDone(res) {
            S.check = null;
            b.textContent = 'Sing or play it back';
            const ok = res.complete && !res.wrong && !res.missed;
            if (res.complete || res.reached > 0) mark(ok);
            fb(ok ? 'All the notes in order. Well done.' : res.complete ? `Finished, with ${res.wrong} wrong and ${res.missed} missed. ${q.reveal}.` : `Stopped after ${res.reached} of ${q.seq.length} notes.`, ok ? 'good' : '');
          },
        });
        b.textContent = 'Stop listening';
      } catch (err) { fb(micError(err), 'bad'); }
    }
  });
}
