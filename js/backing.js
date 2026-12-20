// Jam: drums, bass and chords in a chosen key, genre, time signature and tempo, to play along to.
import { audio, tone, drum, soundReady } from './audio.js';
import { midiToFreq, SCALES } from './theory.js';
import { spellScale } from './music.js';
import { data, save, INSTRUMENTS } from './store.js';
import { GRADE_NAMES } from './syllabus.js';
import { esc } from './draw.js';
import { gradeScales } from './grades.js';

const $ = id => document.getElementById(id);

// ---------- time signatures ----------
// beats: grid steps in each beat (4 = semiquavers, 3 = quavers in a dotted crotchet, 6 = three quavers in semiquavers).
// kick and back: the beats a rock beat puts the bass drum and the snare on.
const METERS = {
  '4/4': { beats: [4, 4, 4, 4], kick: [0, 2], back: [1, 3] },
  '3/4': { beats: [4, 4, 4], kick: [0], back: [2] },
  '2/4': { beats: [4, 4], kick: [0], back: [1] },
  '6/8': { beats: [3, 3], kick: [0], back: [1] },
  '12/8': { beats: [3, 3, 3, 3], kick: [0, 2], back: [1, 3] },
  '5/4': { beats: [4, 4, 4, 4, 4], kick: [0, 3], back: [2, 4], label: '5/4 (3 + 2)' },
  '7/8': { beats: [4, 4, 6], kick: [0, 2], back: [1], label: '7/8 (2 + 2 + 3)' },
};

function grid(meter) {
  const m = METERS[meter] || METERS['4/4'];
  let s = 0;
  const pos = [];
  const beats = m.beats.map((L, i) => {
    const b = { i, L, s, kick: m.kick.includes(i), back: m.back.includes(i) };
    for (let o = 0; o < L; o++) pos.push({ L, o, i });
    s += L;
    return b;
  });
  const compound = m.beats.every(L => L === 3);
  return { m, beats, steps: s, pos, per: compound ? 3 : 4, compound };
}
const Q = b => (b.L === 3 ? [0, 1, 2] : b.L === 6 ? [0, 2, 4] : [0, 2]); // quavers in a beat
const AND = b => (b.L === 6 ? 4 : 2); // the off-beat quaver
const QL = b => (b.L === 3 ? 1 : 2); // a quaver, in steps
const ALL = b => [...Array(b.L).keys()];
const mid = g => g.beats[g.beats.length >= 3 ? Math.floor(g.beats.length / 2) : g.beats.length - 1];
const offbeats = g => g.beats.filter(b => !b.kick);
// syncopated hits in groups of 3 + 3 + 2 (the bossa nova pattern in 4/4)
function clave(g) {
  if (g.steps === 16 && !g.compound) return [0, 3, 6, 10, 12];
  const out = [];
  for (let s = 0, k = 0; s < g.steps; s += [3, 3, 2][k++ % 3]) out.push(s);
  return out;
}

// ---------- genres ----------
// gen(g, P) fills P with drums (P.d), bass (P.b: step, chord tone, length) and chord hits (P.c: step, length, options).
// Chord tones: R root, 3, 5, 8 octave, 10 (3rd up an octave), 6, 7 (the chord's 7th), b7, ap (a semitone from the next root).
// Drums: k kick, q soft kick, s snare, g ghost, r rim, h hat, f hat pedal, o open hat, d ride, x shaker, c crash.
const GENRES = {
  rock: { name: 'Rock', meter: '4/4', bpm: 110, prog: 'rock', gen(g, P) {
    for (const b of g.beats) {
      for (const o of Q(b)) { P.d(b.s + o, 'h'); P.b(b.s + o, 'R', QL(b)); }
      if (b.kick) P.d(b.s, 'k');
      if (b.back) P.d(b.s, 's');
    }
    const kicks = g.beats.filter(b => b.kick);
    const last = kicks[kicks.length - 1];
    if (g.beats.length > 2) P.d(last.s + AND(last), 'k');
    kicks.forEach((b, j) => P.c(b.s, (kicks[j + 1]?.s ?? g.steps) - b.s));
  } },
  pop: { name: 'Pop', meter: '4/4', bpm: 96, prog: 'pop4', gen(g, P) {
    g.beats.forEach((b, j) => {
      for (const o of Q(b)) P.d(b.s + o, 'h');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, 'R', b.L + QL(b)); }
      if (b.back) P.d(b.s, 's');
      const nx = g.beats[j + 1];
      if (!nx || nx.kick) P.b(b.s + AND(b), nx ? 'R' : '5', QL(b));
      if (nx?.kick && b.back && g.beats.length > 2) P.d(b.s + AND(b), 'k');
      P.c(b.s, b.L);
    });
  } },
  ballad: { name: 'Ballad', meter: '6/8', bpm: 50, prog: '50s', gen(g, P) {
    const ARP = ['R', '5', '8', '10', '8', '5'];
    let n = 0;
    for (const b of g.beats) {
      for (const o of Q(b)) { P.d(b.s + o, 'h'); P.c(b.s + o, QL(b) * 2.5, { n: ARP[n++ % ARP.length] }); }
      if (b.i === 0) P.d(b.s, 'k');
      if (b.back) P.d(b.s, g.compound ? 's' : 'r');
      P.b(b.s, b.kick ? 'R' : b.back ? '5' : '3', b.L);
    }
  } },
  heavy: { name: 'Heavy rock (half time)', meter: '4/4', bpm: 76, prog: 'min3', gen(g, P) {
    const m = mid(g);
    for (const b of g.beats) {
      for (const o of Q(b)) P.d(b.s + o, 'h');
      if (b.i === m.i - 1) P.d(b.s + AND(b), 'k');
    }
    P.d(0, 'k'); P.d(m.s, 's');
    P.b(0, 'R', m.s); P.b(m.s, 'R', g.steps - m.s);
    P.c(0, m.s, { pow: true }); P.c(m.s, g.steps - m.s, { pow: true });
  } },
  metal: { name: 'Metal (double kick)', meter: '4/4', bpm: 110, prog: 'andal', gen(g, P) {
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, 'k');
      P.d(b.s, 'd');
      if (b.back) P.d(b.s, 's');
      for (const o of Q(b)) { P.b(b.s + o, 'R', QL(b)); P.c(b.s + o, QL(b), { pow: true, short: 0.55 }); }
    }
  } },
  shuffle: { name: 'Blues shuffle', meter: '12/8', bpm: 90, prog: 'blues', swing: 1, gen(g, P) {
    const WALK = [['R', 'R'], ['3', '3'], ['5', '5'], ['6', 'b7']];
    for (const b of g.beats) {
      const a = AND(b), w = WALK[b.i % 4];
      P.d(b.s, 'h'); P.d(b.s + a, 'h');
      if (b.kick) P.d(b.s, 'k');
      if (b.back) { P.d(b.s, 's'); P.c(b.s, a); }
      P.b(b.s, w[0], a); P.b(b.s + a, w[1], b.L - a);
    }
  } },
  jazz: { name: 'Jazz swing', meter: '4/4', bpm: 130, prog: '251', swing: 1, sev: 'jazz', gen(g, P) {
    const WALK = ['R', '3', '5', '8', '5', '3'];
    const n = g.beats.length;
    for (const b of g.beats) {
      P.d(b.s, 'd');
      if (b.back) { P.d(b.s, 'f'); P.d(b.s + AND(b), 'd'); }
      P.b(b.s, b.i === n - 1 ? 'ap' : WALK[b.i], b.L);
    }
    P.c(0, 3, { short: 0.8 });
    const b1 = g.beats[1];
    if (b1) P.c(b1.s + AND(b1), 2, { short: 0.8 });
    const last = g.beats[n - 1];
    P.d(last.s + AND(last), 'g');
  } },
  bossa: { name: 'Bossa nova', meter: '4/4', bpm: 120, prog: '251', sev: 'jazz', gen(g, P) {
    g.beats.forEach((b, j) => {
      P.d(b.s, 'q');
      if (b.L >= 4) P.d(b.s + b.L - 1, 'q');
      for (const o of Q(b)) P.d(b.s + o, 'x');
      if (j % 2 === 0) {
        const nx = g.beats[j + 1];
        P.b(b.s, 'R', b.L - 1);
        P.b(b.s + b.L - 1, '5', nx ? nx.L + 1 : 1);
      }
    });
    for (const s of clave(g)) { P.d(s, 'r'); P.c(s, 2, { short: 0.85 }); }
  } },
  samba: { name: 'Samba', meter: '2/4', bpm: 96, prog: 'turn', gen(g, P) {
    for (const b of g.beats) {
      P.d(b.s, b.i % 2 ? 'k' : 'q');
      if (b.L >= 4) P.d(b.s + b.L - 1, 'q');
      for (const o of ALL(b)) P.d(b.s + o, 'x');
      const tok = b.i % 2 ? '5' : 'R';
      P.b(b.s, tok, b.L - 1); P.b(b.s + b.L - 1, tok, 1);
    }
    for (const s of clave(g)) { P.d(s, 'r'); P.c((s + 2) % g.steps, 1, { short: 0.7 }); }
  } },
  reggae: { name: 'Reggae (one drop)', meter: '4/4', bpm: 76, prog: 'reggae', swing: 0.3, gen(g, P) {
    const m = mid(g);
    for (const b of g.beats) for (const o of Q(b)) P.d(b.s + o, 'h');
    P.d(m.s, 'kr');
    for (const b of offbeats(g)) P.c(b.s, QL(b), { short: 0.55, oct: 12 });
    const b0 = g.beats[0];
    P.b(0, 'R', b0.L + QL(b0));
    P.b(m.s, '5', QL(m)); P.b(m.s + AND(m), 'R', QL(m));
    const last = g.beats[g.beats.length - 1];
    if (last !== m) P.b(last.s + AND(last), '8', QL(last));
  } },
  motown: { name: 'Soul / Motown', meter: '4/4', bpm: 112, prog: '50s', gen(g, P) {
    const LINE = ['R', null, '8', '5', '6', '5', '3', '5'];
    let n = 0;
    for (const b of g.beats) {
      P.d(b.s, 's');
      if (b.kick) P.d(b.s, 'k');
      if (b.back) P.d(b.s, 'x');
      for (const o of Q(b)) {
        P.d(b.s + o, 'h');
        const tok = LINE[n++ % LINE.length];
        if (tok) P.b(b.s + o, tok, QL(b));
      }
    }
    for (const b of offbeats(g)) P.c(b.s, QL(b), { short: 0.8 });
  } },
  rnb: { name: 'R&B groove', meter: '4/4', bpm: 84, prog: 'vi', swing16: 0.4, sev: 'jazz', gen(g, P) {
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, 'h');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, 'R', b.L + QL(b)); }
      if (b.back) { P.d(b.s, 's'); P.d(b.s + b.L - 1, 'g'); P.b(b.s + AND(b), '5', QL(b)); }
    }
    const b0 = g.beats[0];
    if (b0.L >= 4) P.d(b0.s + 3, 'k');
    P.c(0, g.steps, { short: 0.98 });
  } },
  funk: { name: 'Funk', meter: '4/4', bpm: 100, prog: 'dorian', sev: 'dom', gen(g, P) {
    const n = g.beats.length, last = g.beats[n - 1];
    const at = (b, o) => b.s + Math.min(o, b.L - 1);
    for (const b of g.beats) {
      for (const o of ALL(b)) if (!(b === last && o === AND(b))) P.d(b.s + o, 'h');
      if (b.back) { P.d(b.s, 's'); P.d(at(b, 3), 'g'); }
      if (b.kick && b.i > 0) { P.d(b.s + AND(b), 'k'); P.b(at(b, 2), '5', 2); }
      P.c(at(b, 2), 1, { short: 0.5 });
      if (b.back) P.c(at(b, 3), 1, { short: 0.5 });
    }
    P.d(0, 'k'); P.d(at(g.beats[0], 3), 'k'); P.d(last.s + AND(last), 'o');
    P.b(0, 'R', 2); P.b(at(g.beats[0], 3), '8', 1);
    if (g.beats[1]) P.b(at(g.beats[1], 2), 'R', 1);
    if (n > 2) { P.b(at(last, 1), '8', 1); P.b(at(last, 2), 'b7', 1); }
  } },
  disco: { name: 'Disco', meter: '4/4', bpm: 120, prog: 'disco', gen(g, P) {
    for (const b of g.beats) {
      P.d(b.s, 'kh'); P.d(b.s + AND(b), 'o');
      if (b.back) P.d(b.s, 'sx');
      Q(b).forEach((o, j) => P.b(b.s + o, j % 2 ? '8' : 'R', QL(b)));
      P.c(b.s + AND(b), QL(b), { short: 0.6 });
    }
  } },
  country: { name: 'Country (train beat)', meter: '4/4', bpm: 110, prog: 'country', gen(g, P) {
    let j = 0;
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, b.back && o === 0 ? 's' : 'g');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, j++ % 2 ? '5' : 'R', b.L); }
    }
    for (const b of offbeats(g)) P.c(b.s, QL(b), { short: 0.7 });
    P.alt = g.beats.filter(b => b.kick).length === 1; // one bass note a bar: alternate root and 5th
  } },
  classical: { name: 'Classical', meter: '4/4', bpm: 80, prog: 'cad', nodrums: true, bassVoice: 'piano', gen(g, P) {
    if (g.beats.length === 3 && !g.compound) { // waltz: bass note, then two chords
      P.b(0, 'R', 4);
      for (const b of g.beats.slice(1)) P.c(b.s, 3, { short: 0.8 });
      return;
    }
    const pat = g.compound || g.beats.some(b => b.L === 6) ? ['R', '5', '8', '10', '8', '5'] : ['R', '5', '3', '5'];
    let n = 0;
    for (const b of g.beats) for (const o of Q(b)) P.c(b.s + o, QL(b), { n: pat[n++ % pat.length], short: 0.95 });
    P.b(0, 'R', g.steps);
  } },
  chorale: { name: 'Chorale (classical)', meter: '4/4', bpm: 60, prog: 'pach', nodrums: true, bassVoice: 'piano', gen(g, P) {
    P.b(0, 'R', g.steps);
    P.c(0, g.steps, { add8: true, short: 0.97 });
  } },
};

// ---------- chord progressions ----------
// Roman numerals from the key note: lower case minor, upper case major; ♭ and ♯ before; 7, maj7, o (diminished), ø after.
const PROGS = [
  { id: 'pop4', name: 'I – V – vi – IV', chords: ['I', 'V', 'vi', 'IV'] },
  { id: 'rock', name: 'I – IV – V – IV', chords: ['I', 'IV', 'V', 'IV'] },
  { id: '50s', name: 'I – vi – IV – V', chords: ['I', 'vi', 'IV', 'V'] },
  { id: 'turn', name: 'I – vi – ii – V', chords: ['I', 'vi', 'ii', 'V'] },
  { id: 'vi', name: 'vi – IV – I – V', chords: ['vi', 'IV', 'I', 'V'] },
  { id: 'country', name: 'I – IV – I – V', chords: ['I', 'IV', 'I', 'V'] },
  { id: 'reggae', name: 'I – IV vamp', chords: ['I', 'IV'] },
  { id: 'mixo', name: 'I – ♭VII – IV – I (Mixolydian)', chords: ['I', 'bVII', 'IV', 'I'], scales: ['mixo', 'majpent'] },
  { id: '251', name: 'ii – V – I (jazz)', chords: ['ii7', 'V7', 'Imaj7', 'Imaj7'], scales: ['major', 'majpent'] },
  { id: 'pach', name: 'Pachelbel’s canon', chords: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'], scales: ['major'] },
  { id: 'cad', name: 'I – IV – V7 – I (perfect cadence)', chords: ['I', 'IV', 'V7', 'I'], scales: ['major'] },
  { id: 'cad2', name: 'I – ii – V7 – I', chords: ['I', 'ii', 'V7', 'I'], scales: ['major'] },
  { id: 'blues', name: '12-bar blues', mode: 'blues', chords: ['I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'] },
  { id: 'jblues', name: 'Jazz blues', mode: 'blues', chords: ['I7', 'IV7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'VI7', 'ii7', 'V7', 'I7', 'V7'] },
  { id: 'mblues', name: 'Minor blues', mode: 'minor', chords: ['i7', 'i7', 'i7', 'i7', 'iv7', 'iv7', 'i7', 'i7', 'bVI7', 'V7', 'i7', 'V7'], scales: ['blues', 'minpent', 'dorian'] },
  { id: 'min1', name: 'i – ♭VI – ♭III – ♭VII', mode: 'minor', chords: ['i', 'bVI', 'bIII', 'bVII'] },
  { id: 'min3', name: 'i – ♭VII – ♭VI – ♭VII', mode: 'minor', chords: ['i', 'bVII', 'bVI', 'bVII'] },
  { id: 'min2', name: 'i – iv – v – i', mode: 'minor', chords: ['i', 'iv', 'v', 'i'] },
  { id: 'harm', name: 'i – iv – V – i (harmonic minor)', mode: 'minor', chords: ['i', 'iv', 'V', 'i'], scales: ['hminor', 'mminor'] },
  { id: 'andal', name: 'i – ♭VII – ♭VI – V (Andalusian)', mode: 'minor', chords: ['i', 'bVII', 'bVI', 'V'], scales: ['hminor', 'nminor'] },
  { id: 'dorian', name: 'i7 – IV7 vamp (Dorian)', mode: 'minor', chords: ['i7', 'IV7'], scales: ['dorian', 'minpent'] },
  { id: 'disco', name: 'i – iv vamp', mode: 'minor', chords: ['i', 'iv'] },
  { id: 'one', name: 'One chord vamp (major)', chords: ['I'] },
  { id: 'onem', name: 'One chord vamp (minor)', mode: 'minor', chords: ['i'], scales: ['minpent', 'dorian', 'blues'] },
];
const MODE_SCALES = { major: ['majpent', 'major'], minor: ['minpent', 'nminor'], blues: ['blues', 'minpent', 'majpent'] };
const TONICS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const ENHARM = { 'C♯': 'D♭', 'G♯': 'A♭', 'D♯': 'E♭', 'A♯': 'B♭', 'G♭': 'F♯', 'C♭': 'B', 'F♭': 'E', 'E♯': 'F', 'B♯': 'C' };
export function jamTonic(t) {
  if (!t) return t;
  const s = String(t).trim().replace('#', '♯').replace(/^([A-G])b$/, '$1♭');
  return ENHARM[s] || s;
}
const DEG = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
const NUMS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];
const IV = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], hdim: [0, 3, 6, 10] };
const SYM = { '': '', m: 'm', 7: '7', m7: 'm7', maj7: 'maj7', dim: 'dim', hdim: 'm7♭5' };

function alter(n, acc) {
  if (!acc) return n;
  const v = (n[1] === '♯' ? 1 : n[1] === '♭' ? -1 : 0) + acc;
  if (v > 1 || v < -1) return null;
  const out = n[0] + (v === 1 ? '♯' : v === -1 ? '♭' : '');
  return /^(C♭|F♭|E♯|B♯)$/.test(out) ? null : out;
}

// 'bVII' in a key -> { off: semitones above the key note, qual, name, iv: chord intervals }
function chordOf(roman, tonic, sev) {
  const m = roman.match(/^([b#]?)([ivIV]+)(maj7|7|o|ø)?$/);
  const acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
  const word = m[2].toLowerCase();
  const minor = m[2] === word;
  const off = (DEG[word] + acc + 12) % 12;
  let q = m[3] === 'o' ? 'dim' : m[3] === 'ø' ? 'hdim' : m[3] === 'maj7' ? 'maj7' : m[3] === '7' ? (minor ? 'm7' : '7') : minor ? 'm' : '';
  if (sev === 'jazz') q = { '': [0, 3, 5, 8].includes(off) ? 'maj7' : '7', m: 'm7', dim: 'hdim' }[q] || q;
  if (sev === 'dom') q = { '': '7', m: 'm7' }[q] || q;
  const letters = spellScale(tonic, 'major');
  const root = alter(letters[NUMS.indexOf(word)], acc) || TONICS[(TONICS.indexOf(tonic) + off) % 12];
  return { off, qual: q, name: root + SYM[q], iv: IV[q] };
}

// a chord tone, in semitones above the chord's root
function semis(tok, c) {
  switch (tok) {
    case '3': return c.iv[1];
    case '5': return c.iv[2];
    case '8': return 12;
    case '10': return c.iv[1] + 12;
    case '6': return c.qual === 'm' ? 10 : 9;
    case '7': return c.iv[3] ?? 10;
    case 'b7': return 10;
    default: return 0;
  }
}

// ---------- recommended jams for each scale ----------
// [genre, progression]; the first is the main suggestion.
const RECS = {
  major: [['pop', 'pop4'], ['ballad', '50s'], ['classical', 'cad'], ['jazz', '251']],
  majpent: [['country', 'country'], ['rock', 'rock'], ['reggae', 'reggae'], ['motown', '50s']],
  nminor: [['rock', 'min1'], ['ballad', 'min3'], ['disco', 'disco'], ['heavy', 'min3']],
  hminor: [['bossa', 'andal'], ['classical', 'harm'], ['metal', 'andal']],
  mminor: [['jazz', 'mblues'], ['classical', 'harm'], ['bossa', 'harm']],
  minpent: [['shuffle', 'blues'], ['funk', 'onem'], ['heavy', 'min3'], ['rock', 'min1']],
  blues: [['shuffle', 'blues'], ['jazz', 'mblues'], ['funk', 'onem']],
  dorian: [['funk', 'dorian'], ['bossa', 'dorian'], ['rnb', 'dorian']],
  mixo: [['rock', 'mixo'], ['funk', 'one'], ['shuffle', 'blues']],
};
const scaleName = id => (SCALES.find(s => s.id === id)?.name || id).toLowerCase().replace(' (up)', '');
export const canJam = type => !!RECS[type];

export function recFor(type, tonic, k = 0) {
  const list = RECS[type] || RECS.major;
  const [style, prog] = list[k % list.length];
  const G = GENRES[style];
  return { style, prog, tonic: jamTonic(tonic) || 'A', meter: G.meter, bpm: G.bpm, scale: type };
}

// ---------- state ----------
function prefs() {
  if (!data.prefs.jam) data.prefs.jam = { style: 'rock', prog: 'pop4', tonic: 'A', bpm: 110, drums: true, bass: true, chords: true, chordVoice: 'piano' };
  const p = data.prefs.jam;
  if (!GENRES[p.style]) p.style = 'rock';
  if (!PROGS.some(x => x.id === p.prog)) p.prog = 'pop4';
  if (!METERS[p.meter]) p.meter = GENRES[p.style].meter;
  if (!TONICS.includes(p.tonic)) p.tonic = jamTonic(p.tonic) || 'A';
  if (!TONICS.includes(p.tonic)) p.tonic = 'A';
  return p;
}

const S = { on: false, timer: null, step: 0, next: 0 };

function compile(style, meter) {
  const g = grid(meter);
  const P = { drums: {}, bass: {}, comp: {}, alt: false };
  P.d = (s, h) => { P.drums[s] = (P.drums[s] || '') + h; };
  P.b = (s, tok, len) => (P.bass[s] ||= []).push([tok, len]);
  P.c = (s, len, o = {}) => (P.comp[s] ||= []).push([len, o]);
  GENRES[style].gen(g, P);
  return { g, P };
}

function tipText(p, prog) {
  const scales = prog.scales || MODE_SCALES[prog.mode || 'major'];
  const list = scales.slice(0, 2).map(s => `${p.tonic} ${scaleName(s)}`);
  return `To improvise, try ${list.join(' or ')}.`;
}

function suggestions() {
  const inst = data.prefs.instrument || 'guitar';
  const g = data.grades?.[inst] ?? 0;
  let list = [];
  try { list = gradeScales(inst, g).filter(x => RECS[x.type]); } catch { list = []; }
  const instName = INSTRUMENTS.find(x => x.id === inst)?.name || '';
  const head = `<h2>Suggested for ${esc(instName)} · ${esc(GRADE_NAMES[inst]?.[g] || '')}</h2>`;
  const seen = {};
  if (!list.length) return `${head}<p class="small">No scales in this grade to suggest jams for. Pick any key and genre above.</p>`;
  return `${head}<p class="small">A backing track for each scale in your grade. Tap one to load it, then press Play.</p>
    <ul class="jrecs">${list.slice(0, 14).map(x => {
      const n = (seen[x.type] = (seen[x.type] ?? -1) + 1), R = RECS[x.type];
      const ks = [n % R.length, (n + 1) % R.length]; // vary the genres between scales of the same kind
      return `<li><span>${esc(x.key)} ${esc(scaleName(x.type))}</span><span class="jrb">${ks.map(k => `<button class="golink" data-jrec="${x.type}|${esc(x.key)}|${k}">${esc(GENRES[R[k][0]].name)}</button>`).join('')}</span></li>`;
    }).join('')}</ul>`;
}

function draw() {
  const p = prefs();
  const prog = PROGS.find(x => x.id === p.prog);
  const G = GENRES[p.style];
  const mode = prog.mode === 'minor' ? 'minor' : 'major';
  const chords = prog.chords.map(r => chordOf(r, p.tonic, prog.mode === 'blues' ? null : G.sev));
  $('j-key').innerHTML = TONICS.map(t => `<option ${t === p.tonic ? 'selected' : ''}>${t}</option>`).join('');
  $('j-style').innerHTML = Object.entries(GENRES).map(([k, s]) => `<option value="${k}" ${k === p.style ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  $('j-meter').innerHTML = Object.entries(METERS).map(([k, m]) => `<option value="${k}" ${k === p.meter ? 'selected' : ''}>${esc(m.label || k)}</option>`).join('');
  $('j-prog').innerHTML = PROGS.map(x => `<option value="${x.id}" ${x.id === p.prog ? 'selected' : ''}>${esc(x.name)}${x.mode === 'minor' ? ' (minor)' : ''}</option>`).join('');
  $('j-bpm').value = p.bpm; $('j-bpmv').textContent = p.bpm;
  S.c = compile(p.style, p.meter);
  $('j-unit').textContent = S.c.g.compound ? 'dotted crotchets a minute' : 'crotchets a minute';
  for (const k of ['drums', 'bass', 'chords']) $('j-' + k).checked = p[k];
  $('j-drums').disabled = !!G.nodrums;
  $('j-drums').closest('label').classList.toggle('off', !!G.nodrums);
  $('j-voice').value = p.chordVoice;
  $('j-chart').innerHTML = chords.map((c, i) => `<span class="jc" data-i="${i}">${esc(c.name)}</span>`).join('');
  const keyName = prog.mode === 'blues' ? `${p.tonic} blues` : `${p.tonic} ${mode}`;
  $('j-tip').textContent = `${G.name} in ${p.meter}, ${keyName}${G.nodrums ? ', piano only' : ''}. ${tipText(p, prog)}`;
  $('j-recs').innerHTML = suggestions();
  S.chords = chords;
}

// ---------- playing ----------
function schedule() {
  const a = audio();
  const p = prefs();
  const G = GENRES[p.style];
  const { g, P } = S.c;
  const stepDur = 60 / p.bpm / g.per;
  const tp = TONICS.indexOf(p.tonic);
  const inRange = (lo, off) => lo + (((tp + off - lo) % 12) + 12) % 12;
  while (S.next < a.currentTime + 0.12) {
    let t = S.next;
    const k = ((S.step % g.steps) + g.steps) % g.steps;
    const bar = Math.floor(S.step / g.steps);
    const pos = g.pos[k];
    if (pos.L === 4) { // swing: off-beat quavers late, towards a triplet
      if (G.swing && pos.o === 2) t += (G.swing * stepDur * 2) / 3;
      if (G.swing && pos.o === 3) t += (G.swing * stepDur) / 3;
      if (G.swing16 && pos.o % 2) t += (G.swing16 * stepDur) / 3;
    }
    if (bar < 0) { // count-in: sticks on the beats
      if (pos.o === 0) drum('r', t, k === 0 ? 1 : 0.75);
    } else {
      const n = S.chords.length;
      const c = S.chords[bar % n], nx = S.chords[(bar + 1) % n];
      const rootBass = inRange(33, c.off); // A1 to G♯2
      if (p.drums && !G.nodrums) {
        const strong = pos.o === 0;
        for (const h of P.drums[k] || '') {
          if (h === 'h') drum('h', t, strong ? 0.9 : 0.6);
          else if (h === 'f') drum('h', t, 0.4);
          else if (h === 'q') drum('k', t, 0.5);
          else if (h === 'd') drum('d', t, strong ? 0.9 : 0.65);
          else if (h === 'x') drum('x', t, strong ? 0.9 : 0.55);
          else if (h === 'k') drum('k', t, p.style === 'metal' && !strong ? 0.7 : 1);
          else drum(h, t, 1);
        }
        if (k === 0 && bar % (n === 1 ? 4 : n) === 0 && !G.nodrums) drum('c', t, 0.6);
      }
      if (p.bass) for (let [tok, len] of P.bass[k] || []) {
        if (P.alt && bar % 2) tok = tok === 'R' ? '5' : tok === '5' ? 'R' : tok;
        let m;
        if (tok === 'ap') {
          const target = inRange(33, nx.off);
          m = target - 1 >= rootBass - 2 ? target - 1 : target + 1;
        } else m = rootBass + semis(tok, c);
        const voice = G.bassVoice || 'bass';
        tone(midiToFreq(m + (voice === 'piano' ? 12 : 0)), { voice, when: t, dur: len * stepDur * 0.9, gain: voice === 'piano' ? 0.28 : 0.42, line: voice === 'bass' ? 'jam-bass' : null });
      }
      if (p.chords) for (const [len, o] of P.comp[k] || []) {
        const rootC = inRange(52, c.off) + (o.oct || 0) + (o.pow ? -12 : 0); // E3 to D♯4
        const notes = o.n ? [semis(o.n, c)] : o.pow ? [0, 7, 12] : o.add8 ? [...c.iv, 12] : c.iv;
        const dur = (o.short || 0.95) * len * stepDur;
        const gain = o.n ? 0.2 : o.pow ? 0.18 : 0.16;
        notes.forEach((x, i) => tone(midiToFreq(rootC + x), { voice: p.chordVoice, when: t + (p.chordVoice === 'guitar' && !o.n ? i * 0.012 : 0), dur, gain }));
      }
      if (k === 0) {
        const at = (t - a.currentTime) * 1000;
        setTimeout(() => showBar(bar), Math.max(0, at));
      }
    }
    S.step++;
    S.next += stepDur;
  }
}

function showBar(bar) {
  if (!S.on) return;
  const n = S.chords.length;
  const i = bar % n;
  $('j-now').textContent = S.chords[i].name;
  $('j-next').textContent = `next: ${S.chords[(i + 1) % n].name}`;
  $('j-bar').textContent = `bar ${bar + 1}`;
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.toggle('on', +x.dataset.i === i));
}

async function start() {
  const p = prefs();
  const G = GENRES[p.style];
  await Promise.all([G.bassVoice || 'bass', p.chordVoice, 'drums'].map(soundReady));
  const a = audio();
  draw();
  S.on = true;
  S.step = -S.c.g.steps; // one bar of count-in
  S.next = a.currentTime + 0.1;
  $('j-go').textContent = 'Stop';
  $('j-go').classList.add('on');
  $('j-now').textContent = 'Count-in';
  $('j-next').textContent = `then ${S.chords[0].name}`;
  $('j-bar').textContent = '';
  schedule();
  S.timer = setInterval(schedule, 25);
}

export function stopBacking() {
  if (!S.on) return;
  S.on = false;
  clearInterval(S.timer);
  $('j-go').textContent = 'Play';
  $('j-go').classList.remove('on');
  $('j-now').textContent = 'Ready'; $('j-next').textContent = ''; $('j-bar').textContent = '';
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.remove('on'));
}

function restart(fn) {
  const playing = S.on;
  stopBacking();
  fn();
  save();
  draw();
  if (playing) start();
}

export function initBacking() {
  draw();
  const root = $('v-backing');
  root.addEventListener('change', e => {
    const p = prefs();
    const id = e.target.id;
    const v = e.target.value;
    if (id === 'j-key') restart(() => { p.tonic = v; });
    else if (id === 'j-style') restart(() => { p.style = v; const G = GENRES[v]; p.bpm = G.bpm; p.meter = G.meter; p.prog = G.prog; });
    else if (id === 'j-meter') restart(() => { p.meter = v; });
    else if (id === 'j-prog') restart(() => { p.prog = v; });
    else if (['j-drums', 'j-bass', 'j-chords'].includes(id)) { p[id.slice(2)] = e.target.checked; save(); }
    else if (id === 'j-voice') { p.chordVoice = v; soundReady(v); save(); }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-jrec]');
    if (!b) return;
    const [type, key, k] = b.dataset.jrec.split('|');
    restart(() => Object.assign(prefs(), recFor(type, key, +k)));
    $('j-go').scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  $('j-bpm').addEventListener('input', e => { prefs().bpm = +e.target.value; $('j-bpmv').textContent = e.target.value; save(); });
  $('j-go').addEventListener('click', () => (S.on ? stopBacking() : start()));
}

// Set from a link: a routine step, an exam plan or a scale's "Jam with this" button.
// o.scale (a scale id) with o.tonic loads the recommended jam for that scale.
export function setJam(o) {
  stopBacking();
  const p = prefs();
  o = { ...o };
  if (o.scale) {
    let tonic = o.tonic;
    if (!tonic) {
      const inst = data.prefs.instrument;
      try { tonic = gradeScales(inst, data.grades?.[inst] ?? 0).find(x => x.type === o.scale)?.key; } catch { tonic = null; }
    }
    Object.assign(p, recFor(o.scale, tonic || 'A', o.pick || 0));
    delete o.scale; delete o.tonic; delete o.pick;
  }
  if (o.style && GENRES[o.style]) {
    if (!o.meter) p.meter = GENRES[o.style].meter;
    if (!o.bpm) p.bpm = GENRES[o.style].bpm;
  }
  if (p.prog === 'one' && !o.prog) p.prog = 'pop4';
  if (o.tonic) o.tonic = jamTonic(o.tonic);
  Object.assign(p, o);
  save();
  draw();
}

// The parts follow the instrument: no bass part for a bass player; chords on the other instrument.
export function jamFollow(inst) {
  const p = prefs();
  p.bass = inst !== 'bass';
  p.chords = true;
  p.chordVoice = inst === 'piano' ? 'guitar' : 'piano';
  p.follow = inst;
  save();
  if (S.on) soundReady(p.chordVoice);
  if (!S.on) draw();
}

export function refreshBacking() { if (!S.on) draw(); }
export const jamFollows = () => prefs().follow;
