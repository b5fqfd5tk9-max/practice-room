// Jam: drums, bass and chords in a chosen key, genre, time signature and tempo, to play along to.
import { audio, tone, drum, soundReady, startMic, stopMic, appOutput } from './audio.js';
import { saveTake } from './rec.js';
import { micError } from './listen.js';
import { midiToFreq, SCALES } from './theory.js';
import { spellScale, spellChord, plainName } from './music.js';
import { data, save, INSTRUMENTS } from './store.js';
import { GRADE_NAMES } from './syllabus.js';
import { esc, keyboard, fretboard, tab } from './draw.js';
import { tuningOf, placeRun } from './tuning.js';
import { degreeOf, degreeClass } from './shapes.js';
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
  if (g.steps === 16 && !g.compound) return [0, 3, 6, 10, 13];
  const out = [];
  for (let s = 0, k = 0; s < g.steps; s += [3, 3, 2][k++ % 3]) out.push(s);
  return out;
}

// ---------- genres ----------
// gen(g, P) fills P with drums (P.d), bass (P.b: step, chord tone, length) and chord hits (P.c: step, length, options).
// Chord tones: R root, 3, 5, 8 octave, 10 (3rd up an octave), 6, 7 (the chord's 7th), b7, ap (a semitone from the next root).
// Drums: k kick, q soft kick, s snare, g ghost, r rim, h hat, f hat pedal, o open hat, d ride, x shaker, c crash.
const GENRES = {
  rock: { name: 'Rock', keys: 'piano', gtr: 'drive', prefer: 'gtr', bs: 'pick', meter: '4/4', bpm: 110, prog: 'rock', gstyle: 'pow', gen(g, P) {
    for (const b of g.beats) {
      for (const o of Q(b)) { P.d(b.s + o, 'h'); P.b(b.s + o, 'R', QL(b)); }
      if (b.kick) P.d(b.s, 'k');
      if (b.back) P.d(b.s, 's');
    }
    const kicks = g.beats.filter(b => b.kick);
    const last = kicks[kicks.length - 1];
    if (g.beats.length > 2) P.d(last.s + AND(last), 'k');
    if (g.steps === 16 && !g.compound) { P.c(0, 6, { pow: true }); P.c(6, 10, { pow: true }); } // 1, then the push on the and of 2
    else kicks.forEach((b, j) => P.c(b.s, (kicks[j + 1]?.s ?? g.steps) - b.s, { pow: true }));
  } },
  pop: { name: 'Pop', keys: 'piano', gtr: 'steel', prefer: 'keys', bs: 'finger', meter: '4/4', bpm: 96, prog: 'pop4', gstyle: 'strum', gen(g, P) {
    g.beats.forEach((b, j) => {
      for (const o of Q(b)) P.d(b.s + o, 'h');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, 'R', b.L + QL(b)); }
      if (b.back) P.d(b.s, 's');
      const nx = g.beats[j + 1];
      if (!nx || nx.kick) P.b(b.s + AND(b), nx ? 'R' : '5', QL(b));
      if (nx?.kick && b.back && g.beats.length > 2) P.d(b.s + AND(b), 'k');
      if (g.steps !== 16 || g.compound) P.c(b.s, b.L);
    });
    if (g.steps === 16 && !g.compound) { P.c(0, 6); P.c(6, 6, { short: 0.9 }); P.c(12, 4, { short: 0.9 }); }
  } },
  ballad: { name: 'Ballad', keys: 'piano', gtr: 'steel', prefer: 'keys', bs: 'finger', meter: '6/8', bpm: 50, prog: '50s', gstyle: 'strum', gen(g, P) {
    const ARP = ['R', '5', '8', '10', '8', '5'];
    let n = 0;
    for (const b of g.beats) {
      for (const o of Q(b)) { P.d(b.s + o, 'h'); P.c(b.s + o, QL(b) * 2.5, { n: ARP[n++ % ARP.length] }); }
      if (b.i === 0) P.d(b.s, 'k');
      if (b.back) P.d(b.s, 'r');
      P.b(b.s, b.kick ? 'R' : b.back ? '5' : '3', b.L);
    }
  } },
  heavy: { name: 'Heavy rock', keys: 'organ', gtr: 'drive', prefer: 'gtr', bs: 'pick', meter: '4/4', bpm: 76, prog: 'min3', gstyle: 'pow', gen(g, P) {
    const m = mid(g);
    for (const b of g.beats) {
      for (const o of Q(b)) P.d(b.s + o, 'h');
      if (b.i === m.i - 1) P.d(b.s + AND(b), 'k');
    }
    P.d(0, 'k'); P.d(m.s, 's');
    P.b(0, 'R', m.s); P.b(m.s, 'R', g.steps - m.s);
    P.c(0, m.s, { pow: true }); P.c(m.s, g.steps - m.s, { pow: true });
  } },
  metal: { name: 'Metal', keys: 'organ', gtr: 'drive', prefer: 'gtr', bs: 'pick', meter: '4/4', bpm: 110, prog: 'andal', gstyle: 'pow', gen(g, P) {
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, 'k');
      P.d(b.s, 'd');
      if (b.back) P.d(b.s, 's');
      for (const o of Q(b)) { P.b(b.s + o, 'R', QL(b)); P.c(b.s + o, QL(b), { pow: true, short: 0.55 }); }
    }
  } },
  shuffle: { name: 'Blues', keys: 'organ', gtr: 'clean', prefer: 'keys', bs: 'finger', meter: '12/8', bpm: 90, prog: 'blues', swing: 1, gen(g, P) {
    const WALK = [['R', '3'], ['5', '6'], ['b7', '6'], ['5', '3']];
    for (const b of g.beats) {
      const a = AND(b), w = WALK[b.i % 4];
      P.d(b.s, 'h'); P.d(b.s + a, 'h');
      if (b.kick) P.d(b.s, 'k');
      if (b.back) { P.d(b.s, 's'); P.c(b.s, a); }
      P.b(b.s, w[0], a); P.b(b.s + a, w[1], b.L - a);
    }
  } },
  jazz: { name: 'Jazz', keys: 'piano', gtr: 'clean', prefer: 'keys', bs: 'upright', meter: '4/4', bpm: 130, prog: '251', swing: 1, sev: 'jazz', gen(g, P) {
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
  bossa: { name: 'Bossa nova', keys: 'epiano', gtr: 'nylon', prefer: 'gtr', bs: 'upright', meter: '4/4', bpm: 120, prog: '251', sev: 'jazz', fill: false, gstyle: 'strum', gen(g, P) {
    g.beats.forEach((b, j) => {
      P.d(b.s, 'q');
      if (b.L >= 4) P.d(b.s + b.L - 1, 'q');
      for (const o of Q(b)) P.d(b.s + o, 'x');
      const nx = g.beats[j + 1];
      if (j % 2 === 0 && nx) { P.b(b.s, 'R', b.L + AND(nx)); P.b(nx.s + AND(nx), '5', nx.L - AND(nx)); }
      else if (j % 2 === 0) P.b(b.s, 'R', b.L);
    });
    for (const s of clave(g)) { P.d(s, 'r'); P.c(s, 2, { short: 0.85 }); }
  } },
  samba: { name: 'Samba', keys: 'piano', gtr: 'nylon', prefer: 'gtr', bs: 'upright', meter: '2/4', bpm: 96, prog: 'turn', fill: false, gstyle: 'strum', gen(g, P) {
    for (const b of g.beats) {
      P.d(b.s, b.i % 2 ? 'k' : 'q');
      if (b.L >= 4) P.d(b.s + b.L - 1, 'q');
      for (const o of ALL(b)) P.d(b.s + o, 'x');
      const tok = b.i % 2 ? '5' : 'R';
      P.b(b.s, tok, b.L - 1); P.b(b.s + b.L - 1, tok, 1);
    }
    const SYNC = g.steps === 8 && !g.compound ? [0, 2, 3, 5, 7] : clave(g);
    for (const s of SYNC) P.d(s, 'v');
    for (const s of g.steps === 8 && !g.compound ? [0, 3, 6] : clave(g)) P.c(s, 2, { short: 0.6 });
  } },
  reggae: { name: 'Reggae', keys: 'organ', gtr: 'clean', prefer: 'keys', bs: 'finger', meter: '4/4', bpm: 76, prog: 'reggae', swing: 0.3, gen(g, P) {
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
  motown: { name: 'Motown', keys: 'piano', gtr: 'clean', prefer: 'keys', bs: 'finger', meter: '4/4', bpm: 120, prog: '50s', gen(g, P) { GEN.motown(g, P); } },
  soul: { name: 'Soul', keys: 'organ', gtr: 'clean', prefer: 'keys', bs: 'finger', meter: '4/4', bpm: 96, prog: 'reggae', gen(g, P) { GEN.motown(g, P); } },
  oldmotown: { hidden: true, name: '', gen(g, P) {
    const LINE = ['R', null, '8', '5', '6', '5', '3', '5'];
    let n = 0;
    for (const b of g.beats) {
      P.d(b.s, 's');
      if (b.kick) P.d(b.s, 'k');
      if (b.back) P.d(b.s, 't');
      for (const o of Q(b)) {
        P.d(b.s + o, 'h');
        const tok = LINE[n++ % LINE.length];
        if (tok) P.b(b.s + o, tok, QL(b));
      }
    }
    for (const b of g.beats) P.c(b.s, QL(b), { short: b.back ? 0.8 : 0.6 });
  } },
  rnb: { name: 'R&B groove', keys: 'epiano', gtr: 'clean', prefer: 'keys', bs: 'finger', meter: '4/4', bpm: 84, prog: 'vi', swing16: 0.4, sev: 'jazz', gen(g, P) {
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, 'h');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, 'R', b.L + QL(b)); }
      if (b.back) { P.d(b.s, 'sp'); P.d(b.s + b.L - 1, 'g'); P.b(b.s + AND(b), '5', QL(b)); }
    }
    const b0 = g.beats[0];
    if (b0.L >= 4) P.d(b0.s + 3, 'k');
    P.c(0, g.steps, { short: 0.98 });
  } },
  funk: { name: 'Funk', keys: 'epiano', gtr: 'clean', prefer: 'gtr', bs: 'finger', meter: '4/4', bpm: 108, prog: 'dorian', sev: 'dom', gen(g, P) {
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
  disco: { name: 'Disco', keys: 'epiano', gtr: 'clean', prefer: 'gtr', bs: 'finger', meter: '4/4', bpm: 112, prog: 'disco', sev: 'jazz', fill: false, gen(g, P) {
    for (const b of g.beats) {
      P.d(b.s, 'k'); for (const o of ALL(b)) P.d(b.s + o, o === AND(b) ? 'o' : 'h');
      if (b.back) P.d(b.s, 'sp');
      Q(b).forEach((o, j) => P.b(b.s + o, j % 2 ? '8' : 'R', QL(b)));
      P.c(b.s, b.L, { short: 0.9 });
    }
  } },
  bluesrock: { name: 'Blues rock', keys: 'organ', gtr: 'drive', prefer: 'gtr', bs: 'pick', meter: '4/4', bpm: 92, prog: 'mixo', gstyle: 'pow', gen(g, P) { GENRES.rock.gen(g, P); } },
  shred: { name: 'Shred (rock soloing)', keys: 'strings', gtr: 'drive', prefer: 'gtr', bs: 'pick', meter: '4/4', bpm: 132, prog: 'min3', gstyle: 'pow', gen(g, P) { GENRES.rock.gen(g, P); } },
  country: { name: 'Country', keys: 'piano', gtr: 'steel', prefer: 'gtr', bs: 'finger', meter: '4/4', bpm: 110, prog: 'country', gstyle: 'strum', gen(g, P) {
    let j = 0;
    for (const b of g.beats) {
      for (const o of ALL(b)) P.d(b.s + o, b.back && o === 0 ? 's' : 'g');
      if (b.kick) { P.d(b.s, 'k'); P.b(b.s, j++ % 2 ? '5' : 'R', b.L); }
    }
    for (const b of offbeats(g)) P.c(b.s, QL(b), { short: 0.7 });
    P.alt = g.beats.filter(b => b.kick).length === 1; // one bass note a bar: alternate root and 5th
  } },
  classical: { name: 'Classical', keys: 'piano', gtr: 'nylon', prefer: 'keys', bs: 'piano', meter: '4/4', bpm: 80, prog: 'cad', nodrums: true, gen(g, P) {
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
  chorale: { name: 'Chorale (classical)', keys: 'strings', gtr: 'nylon', prefer: 'keys', bs: 'cello', meter: '4/4', bpm: 60, prog: 'pach', nodrums: true, gen(g, P) {
    P.b(0, 'R', g.steps);
    P.c(0, g.steps, { add8: true, short: 0.97 });
  } },
};

const GEN = { motown: (g, P) => GENRES.oldmotown.gen(g, P) };

// ---------- hand-written two-bar grooves, with feels ----------
// Each feel is two bars on a grid of semiquavers (4/4: 16 a bar) or triplet quavers (12/8: 12 a bar). Spaces are ignored.
// Drum lines: X loud, x normal, . soft (on the snare line a ghost note); on the hat line o is an open hat.
// Drum names: k kick, s snare, h hat, d ride, r rim, t tambourine, p clap, x shaker, c crash.
// bass: 'step tone length' items; ^ before the tone accents it, x is a dead (muted) note.
// Extra tones for these lines: b3, 4, b5, 2, and L5, L6, L7 for the 5th, 6th and ♭7th below the root.
// gtr, keys, horn and pad lines: C loud chord, c chord, m a muted scratch (guitar), n a high single note, a the next
// note of an arpeggio, = holds the one before.
const FEELS = {
  rock: {
    straight: { name: 'Straight rock (about 116)', bpm: 116, meter: '4/4',
      k: 'X-----x-X------- X-----x-X-x-----', s: '----X-------X--- ----X-------X---', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', c: 'X--------------- ----------------',
      bass: '0 ^R 2, 2 R 2, 4 R 2, 6 R 2, 8 R 2, 10 R 2, 12 R 2, 14 R 2, 16 ^R 2, 18 R 2, 20 R 2, 22 R 2, 24 5 2, 26 5 2, 28 8 2, 30 ap 2',
      gtr: 'C=====C========= C=====C=====C===', keys: 'C=======C======= C=======C=======' },
    driving: { name: 'Driving, 16th hi-hat (about 138)', bpm: 138, meter: '4/4',
      k: 'X-x---x-X-x---x- X-x---x-X-x-x---', s: '----X-------X--- ----X-------X-X-', h: 'xxxxxxxxxxxxxxxx xxxxxxxxxxxxxxxx', c: 'X--------------- ----------------',
      bass: '0 ^R 2, 2 R 2, 4 R 2, 6 R 2, 8 R 2, 10 R 2, 12 R 2, 14 R 2, 16 ^R 2, 18 R 2, 20 R 2, 22 R 2, 24 R 2, 26 R 2, 28 R 2, 30 R 2',
      gtr: 'mmmmmmmmmmmmmmmm C=======C=======', keys: 'C=============== C===============' },
    boogie: { name: 'Rock and roll boogie in 12/8 (about 132)', bpm: 132, meter: '12/8', unison: true,
      k: 'X-----X----- X-----X--x--', s: '---X-----X-- ---X-----X-X', h: 'x-xx-xx-xx-x x-xx-xx-xx-x', c: 'X----------- ------------',
      bass: '0 ^R 2, 2 R 1, 3 3 2, 5 3 1, 6 5 2, 8 5 1, 9 6 2, 11 6 1, 12 b7 2, 14 b7 1, 15 6 2, 17 6 1, 18 5 2, 20 5 1, 21 3 2, 23 ap 1',
      gtr: '------------ ------------', keys: 'cc-cc-cc-cc- cc-cc-cc-cc-' },
  },
  pop: {
    modern: { name: 'Modern pop (about 100)', bpm: 100, meter: '4/4',
      k: 'X-------X-x----- X-------X-----x-', s: '----X-------X--- ----X-------X---', h: 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.',
      bass: '0 ^R 3, 3 R 1, 6 R 2, 8 5 2, 10 R 2, 12 R 2, 14 8 2, 16 ^R 3, 19 R 1, 22 R 2, 24 5 2, 26 6 2, 28 5 2, 30 3 2',
      gtr: 'C-c-c-cc-cc-c-c- C-c-c-cc-cc-c-c-', keys: 'C=====c=====c=== C=====c=====c===' },
    sixties: { name: 'Sixties beat with tambourine (about 126)', bpm: 126, meter: '4/4',
      k: 'X---x---X---x--- X---x---X-x-x---', s: '----X-------X--- ----X-------X---', t: 'x-x-X-x-x-x-X-x- x-x-X-x-x-x-X-x-', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 2, 2 R 2, 4 5 2, 6 5 2, 8 8 2, 10 8 2, 12 5 2, 14 3 2, 16 ^R 2, 18 R 2, 20 3 2, 22 5 2, 24 6 2, 26 5 2, 28 3 2, 30 ap 2',
      gtr: 'C-c-C-c-C-c-C-c- C-c-C-c-C-c-C-c-', keys: 'c---c---c---c--- c---c---c---c---' },
    halftime: { name: 'Half-time pop ballad (about 76)', bpm: 76, meter: '4/4',
      k: 'X-----x---x----- X-----x-X-------', s: '--------X------- --------X-------', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 6, 6 R 2, 8 5 4, 12 3 4, 16 ^R 6, 22 R 2, 24 8 4, 28 5 4',
      gtr: 'a-a-a-a-a-a-a-a- a-a-a-a-a-a-a-a-', keys: 'C=======c======= C=======c=======', pad: 'C=============== C===============' },
  },
  ballad: {
    sixeight: { name: 'Piano ballad in 6/8 (about 50)', bpm: 50, meter: '6/8',
      k: 'X----- X-----', r: '---x-- ---x--', h: 'x..x.. x..x..',
      bass: '0 ^R 3, 3 5 3, 6 ^R 3, 9 3 3',
      gtr: 'aaaaaa aaaaaa', keys: 'aaaaaa aaaaaa', pad: 'C===== C=====' },
    power: { name: 'Power ballad in 4/4 (about 68)', bpm: 68, meter: '4/4',
      k: 'X-------X-x----- X-------X-------', s: '----X-------X--- ----X-------X-.X', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', c: 'X--------------- ----------------',
      bass: '0 ^R 8, 8 5 4, 12 8 4, 16 ^R 8, 24 5 4, 28 ap 4',
      gtr: 'C=============== C===============', keys: 'C=======c======= C=======c=======', pad: 'C=============== C===============' },
  },
  heavy: {
    halftime: { name: 'Half-time heavy (about 76)', bpm: 76, meter: '4/4', unison: true,
      k: 'X-x----XX-x----- X-x----XX-x--x--', s: '--------X------- --------X-----..', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-o-', c: 'X--------------- ----------------',
      bass: '0 ^R 3, 3 R 1, 4 x 2, 6 b3 2, 8 R 4, 12 4 2, 14 b3 2, 16 ^R 3, 19 R 1, 20 x 2, 22 b7 2, 24 R 4, 28 L7 2, 30 L6 2',
      gtr: 'C--------------- C---------------', keys: 'C=============== C===============' },
    gallop: { name: 'Gallop (about 150)', bpm: 150, meter: '4/4', unison: true,
      k: 'X-x-X-x-X-x-X-x- X-x-X-x-X-x-X-x-', s: '----X-------X--- ----X-------X---', d: 'x---x---x---x--- x---x---x---x---', c: 'X--------------- ----------------',
      bass: '0 ^R 2, 2 R 1, 3 R 1, 4 R 2, 6 R 1, 7 R 1, 8 R 2, 10 R 1, 11 R 1, 12 R 2, 14 R 1, 15 R 1, 16 ^R 2, 18 R 1, 19 R 1, 20 R 2, 22 R 1, 23 R 1, 24 b7 2, 26 b7 1, 27 b7 1, 28 L7 2, 30 L6 1, 31 L6 1',
      gtr: '---------------- ----------------', keys: 'C=============== C===============' },
  },
  metal: {
    double: { name: 'Double kick (about 110)', bpm: 110, meter: '4/4', unison: true,
      k: 'XxxxXxxxXxxxXxxx XxxxXxxxXxxxXxxx', s: '----X-------X--- ----X-------X---', d: 'x---x---x---x--- x---x---x---x---', c: 'X--------------- ----------------',
      bass: '0 ^R 1, 1 x 1, 2 R 1, 3 x 1, 4 R 2, 6 R 1, 7 x 1, 8 ^R 1, 9 x 1, 10 R 1, 11 x 1, 12 b3 2, 14 R 2, 16 ^R 1, 17 x 1, 18 R 1, 19 x 1, 20 R 2, 22 R 1, 23 x 1, 24 ^R 1, 25 x 1, 26 R 1, 27 x 1, 28 b5 2, 30 4 2',
      gtr: '---------------- ----------------', keys: 'C=============== C===============' },
    thrash: { name: 'Thrash (about 180)', bpm: 180, meter: '4/4', unison: true,
      k: 'X---X---X---X--- X---X---X---X---', s: '--X---X---X---X- --X---X---X---X-', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', c: 'X--------------- ----------------',
      bass: '0 ^R 2, 2 R 2, 4 R 2, 6 R 2, 8 R 2, 10 R 2, 12 b3 2, 14 R 2, 16 ^R 2, 18 R 2, 20 R 2, 22 R 2, 24 b5 2, 26 4 2, 28 b3 2, 30 2 2',
      gtr: '---------------- ----------------', keys: 'C=============== C===============' },
  },
  shuffle: {
    texas: { name: 'Texas shuffle (about 112)', bpm: 112, meter: '12/8',
      k: 'X-----X----- X-----X--x--', s: '---X-----X-- ---X-----X.X', h: 'x-xx-xx-xx-x x-xx-xx-xx-x',
      bass: '0 ^R 2, 2 R 1, 3 3 2, 5 3 1, 6 5 2, 8 5 1, 9 6 2, 11 6 1, 12 b7 2, 14 b7 1, 15 6 2, 17 6 1, 18 5 2, 20 5 1, 21 3 2, 23 ap 1',
      gtr: '---C-----C-- ---C-----C-C', keys: 'C=========== C===========' },
    slow: { name: 'Slow blues in 12/8 (about 58)', bpm: 58, meter: '12/8',
      k: 'X-----X----- X-----X--x-x', s: '---X-----X-- ---X-----X..', d: 'xxxxxxxxxxxx xxxxxxxxxxxx',
      bass: '0 ^R 2, 2 R 1, 3 3 2, 5 4 1, 6 5 2, 8 6 1, 9 b7 2, 11 6 1, 12 ^R 2, 14 R 1, 15 3 2, 17 5 1, 18 6 2, 20 5 1, 21 3 2, 23 ap 1',
      gtr: 'n-----n----- ------n--n--', keys: 'C=====C===== C=====c=c=c=' },
    boogie: { name: 'Boogie-woogie (about 120)', bpm: 120, meter: '12/8',
      k: 'X--X--X--X-- X--X--X--X--', s: '---X-----X-- ---X-----X--', h: 'x-xx-xx-xx-x x-xx-xx-xx-x',
      bass: '0 ^R 2, 2 3 1, 3 5 2, 5 6 1, 6 b7 2, 8 6 1, 9 5 2, 11 3 1, 12 ^R 2, 14 3 1, 15 5 2, 17 6 1, 18 b7 2, 20 6 1, 21 5 2, 23 ap 1',
      gtr: '---c-----c-- ---c-----c--', keys: 'c--c--c--c-- c--c--c--c--' },
  },
  jazz: {
    swing: { name: 'Medium swing, walking bass (about 130)', bpm: 130, meter: '4/4', swing: 1,
      d: 'X---X-x-X---X-x- X---X-x-X---X-x-', f: '----x-------x--- ----x-------x---', k: '.---.---.---.--- .---.---.---.---', s: '----------.----- ------.-------.-',
      bass: '0 ^R 4, 4 3 4, 8 5 4, 12 ap 4, 16 ^R 4, 20 5 4, 24 6 4, 28 ap 4',
      gtr: 'c---c---c---c--- c---c---c---c---', keys: 'c=====c--------- ---c=-----c=----' },
    ballad: { name: 'Jazz ballad, two feel (about 66)', bpm: 66, meter: '4/4', swing: 0.7,
      d: '.---.-..---.-.-- .---.-..---.-.--', f: '----x-------x--- ----x-------x---',
      bass: '0 ^R 8, 8 5 8, 16 ^R 8, 24 ap 8',
      gtr: 'c=======c======= c=======c=======', keys: 'C=======------c= ========c=======' },
    waltz: { name: 'Jazz waltz in 3/4 (about 150)', bpm: 150, meter: '3/4', swing: 1,
      d: 'X---x-x-x--- X---x-x-x---', f: '----x---x--- ----x---x---', k: '.----------- .-----------',
      bass: '0 ^R 4, 4 5 4, 8 3 4, 12 ^R 4, 16 5 4, 20 ap 4',
      gtr: 'c---c---c--- c---c---c---', keys: 'c-------c=-- ----c=------' },
  },
  bossa: {
    classic: { name: 'Bossa nova (about 120)', bpm: 120, meter: '4/4',
      k: 'X--xX--xX--xX--x X--xX--xX--xX--x', r: 'x--x--x---x--x-- --x--x---x--x---', x: 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.',
      bass: '0 ^R 6, 6 5 2, 8 5 6, 14 R 2, 16 ^R 6, 22 5 2, 24 5 6, 30 ap 2',
      gtr: 'c--c--c---c--c-- --c--c---c--c---', keys: 'C=======--c===== C=======--c=====' },
    slow: { name: 'Slow and soft (about 92)', bpm: 92, meter: '4/4',
      k: 'X--xX--xX--xX--x X--xX--xX--xX--x', r: 'x--x--x---x--x-- --x--x---x--x---', d: '.-.-.-.-.-.-.-.- .-.-.-.-.-.-.-.-',
      bass: '0 ^R 6, 6 5 2, 8 5 6, 14 R 2, 16 ^R 6, 22 5 2, 24 5 6, 30 ap 2',
      gtr: 'c--c--c---c--c-- --c--c---c--c---', keys: 'C=============== C===============', pad: 'C=============== C===============' },
  },
  samba: {
    samba: { name: 'Samba (about 96)', bpm: 96, meter: '2/4',
      k: '.---X--- .---X---', x: 'Xxx.Xxx. Xxx.Xxx.', r: 'x-x--x-x --x-x--x', t: '--x---x- --x---xx',
      bass: '0 ^R 3, 3 R 1, 4 5 3, 7 5 1, 8 ^R 3, 11 R 1, 12 5 3, 15 ap 1',
      gtr: 'c-cc-c-c -c-cc-c-', keys: 'c--c--c- -c--c-c-' },
    partido: { name: 'Partido alto, laid back (about 84)', bpm: 84, meter: '2/4',
      k: 'X---x--- X---x--x', x: 'x.x.x.x. x.x.x.x.', r: '-x--x-x- x--x-x--',
      bass: '0 ^R 3, 3 5 1, 4 8 2, 6 5 2, 8 ^R 2, 10 R 1, 11 5 2, 13 6 1, 14 ap 2',
      gtr: '-c--c-c- c--c-c--', keys: 'C======= ------c=' },
  },
  reggae: {
    onedrop: { name: 'One drop (about 76)', bpm: 76, meter: '4/4', swing: 0.35,
      k: '--------X------- --------X-------', r: '--------x------- --------x-------', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-xo',
      bass: '0 ^R 4, 6 5 1, 7 6 1, 8 8 4, 14 5 2, 16 ^R 4, 22 3 1, 23 5 1, 24 R 4, 30 ap 2',
      gtr: '----c-------c--- ----c-------c---', keys: '--cc--cc--cc--cc --cc--cc--cc--cc' },
    steppers: { name: 'Steppers, kick on every beat (about 80)', bpm: 80, meter: '4/4', swing: 0.3,
      k: 'X---X---X---X--- X---X---X---X---', r: '--------x------- --------x-------', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 3, 3 R 1, 6 5 2, 8 8 3, 11 8 1, 12 5 2, 14 3 2, 16 ^R 3, 19 R 1, 22 5 2, 24 6 3, 27 5 1, 28 3 2, 30 ap 2',
      gtr: '--c---c---c---c- --c---c---c---c-', keys: '--cc--cc--cc--cc --cc--cc--cc--cc' },
    rockers: { name: 'Rockers (about 84)', bpm: 84, meter: '4/4', swing: 0.3,
      k: 'X-------X------- X-------X-----x-', s: '----X-------X--- ----X-------X---', h: 'xxxxxxxxxxxxxxxx xxxxxxxxxxxxxxxx',
      bass: '0 ^R 2, 3 R 1, 4 5 2, 6 8 2, 8 R 2, 11 R 1, 12 5 2, 14 3 2, 16 ^R 2, 19 R 1, 20 5 2, 22 6 2, 24 8 2, 27 6 1, 28 5 2, 30 ap 2',
      gtr: '--c---c---c---c- --c---c---c---c-', keys: '--cc--cc--cc--cc --cc--cc--cc--cc' },
  },
  rnb: {
    neosoul: { name: 'Neo-soul, laid back (about 84)', bpm: 84, meter: '4/4', swing16: 0.5, late: 0.022,
      k: 'X-----x-X--x---- X--x--x---x-----', s: '----X-------X--- ----X-------X-.-', h: 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.',
      bass: '0 ^R 3, 3 x 1, 6 R 2, 8 5 3, 11 6 1, 12 b7 2, 14 8 2, 16 ^R 3, 19 R 1, 22 3 1, 23 4 1, 24 5 2, 26 6 2, 28 b7 1, 29 8 1, 30 ap 2',
      gtr: '----n-------n--- ------n-----n-n-', keys: 'C=====c=====c=== C=====c=====c===' },
    nineties: { name: 'Nineties R&B (about 92)', bpm: 92, meter: '4/4', swing16: 0.3,
      k: 'X--x--x---x--x-- X--x--x-X-----x-', s: '----X-------X--- ----X-------X---', p: '----x-------x--- ----x-------x---', h: 'xxxxxxxxxxxxxxxx xxxxxxxxxxxxxxxo',
      bass: '0 ^R 3, 3 R 1, 6 R 2, 10 5 2, 13 R 3, 16 ^R 3, 19 R 1, 22 8 2, 26 5 2, 28 6 2, 30 ap 2',
      gtr: '--c---c---c---c- --c---c---c---c-', keys: 'C=======C======= C=======C=======', pad: 'C=============== C===============' },
  },
  country: {
    train: { name: 'Train beat (about 110)', bpm: 110, meter: '4/4',
      k: 'X-------X------- X-------X-------', s: '....X.......X... ....X.......X...',
      bass: '0 ^R 8, 8 5 8, 16 ^R 8, 24 L5 2, 26 L6 2, 28 L7 2, 30 ap 2',
      gtr: '----C-c-----C-c- ----C-c-----C-c-', keys: 'c---c---c---c--- c---c---c---c---' },
    twostep: { name: 'Two-step (about 160)', bpm: 160, meter: '4/4',
      k: 'X-------X------- X-------X-------', s: '----X-------X--- ----X-------X---', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 4, 4 5 4, 8 R 4, 12 5 4, 16 ^R 4, 20 5 4, 24 3 4, 28 ap 4',
      gtr: '----C-------C--- ----C-------C---', keys: '--c---c---c---c- --c---c---c---c-' },
    shuffle: { name: 'Country shuffle in 12/8 (about 104)', bpm: 104, meter: '12/8',
      k: 'X-----X----- X-----X-----', s: '---X-----X-- ---X-----X--', h: 'x-xx-xx-xx-x x-xx-xx-xx-x',
      bass: '0 ^R 3, 3 5 3, 6 R 3, 9 5 3, 12 ^R 3, 15 5 3, 18 3 2, 20 4 1, 21 ap 3',
      gtr: '---C-----C-- ---C-----C--', keys: '-cc-cc-cc-cc -cc-cc-cc-cc' },
  },
  disco: {
    chic: { name: 'Chic-style (about 112)', bpm: 112, meter: '4/4',
      k: 'X---X---X---X--- X---X---X---X---', s: '----X-------X--- ----X-------X--.', h: 'x.o.x.o.x.o.x.o. x.o.x.o.x.o.x.o.',
      bass: '0 ^R 2, 3 R 1, 4 8 2, 7 R 1, 8 R 2, 10 8 1, 11 R 1, 12 b7 2, 14 8 2, 16 ^R 2, 19 R 1, 20 8 2, 22 x 1, 24 5 2, 27 5 1, 28 b7 1, 29 8 1, 30 ap 2',
      gtr: 'Cmmc mmcm Cmmc mcmc Cmmc mmcm Cmmc mCmc', keys: 'C=======--c===== C=======------c=', pad: 'C=============== C===============', horn: '---------------- ----------C--C--' },
    philly: { name: 'Philly, strings and horns (about 124)', bpm: 124, meter: '4/4',
      k: 'X---X---X---X--- X---X---X---X---', s: '----X-------X--- ----X-------X---', p: '----x-------x--- ----x-------x---', h: 'x.o.x.o.x.o.x.o. x.o.x.o.x.o.x.o.', t: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 2, 2 8 2, 4 R 2, 6 8 2, 8 R 2, 10 8 2, 12 R 2, 14 8 2, 16 ^R 2, 18 8 2, 20 R 2, 22 8 2, 24 5 2, 26 6 2, 28 b7 2, 30 ap 2',
      gtr: 'mmcm mmcm mmcm mmcm mmcm mmcm mmcm mmCm', keys: 'C=======C======= C=======C=======', pad: 'C=============== C===============', horn: 'C-----C---C----- ----------------' },
  },
  funk: {
    jb: { name: 'Tight and sparse, James Brown style (about 108)', bpm: 108, meter: '4/4',
      k: 'X------x--X----- X-x----x--X--x--', s: '-.--X-.-.-.-X-.- -.--X-.-.--.X-.X', h: 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.o.',
      bass: '0 ^R 2, 3 x 1, 6 8 1, 7 b7 1, 10 R 1, 11 5 1, 14 R 1, 15 ap 1, 16 ^R 3, 22 8 1, 23 x 1, 24 b7 2, 27 5 1, 28 6 1, 29 b7 1, 30 8 2',
      gtr: 'm-Cm mCmm m-Cm mCmm m-Cm mCmm mmCm Cm-m', keys: '------c-------c- ---c--c---------', horn: '---------------- ----------C--C-C' },
    tower: { name: 'Busy, Tower of Power style (about 104)', bpm: 104, meter: '4/4',
      k: 'X--x--X---X--x-- X--x--X-x-X---x-', s: '-.-.X.-.-.-.X.-. -.-.X.-.-..-X.X.', h: 'XxXxXxXxXxXxXxXx XxXxXxXxXxXxXxXo',
      bass: '0 ^R 1, 2 x 1, 3 R 1, 5 8 1, 6 R 1, 8 b7 1, 9 8 1, 10 R 1, 11 x 1, 12 5 1, 13 6 1, 14 b7 1, 15 R 1, 16 ^R 1, 18 x 1, 19 R 1, 21 8 1, 22 b7 1, 23 5 1, 24 R 1, 26 L7 1, 27 R 1, 28 b3 1, 29 4 1, 30 b5 1, 31 5 1',
      gtr: '-CmC -mC- mCmC -mCm -CmC -mC- mCmC -mCm', keys: 'c-c- -c-c -c-- c-c- c-c- -c-c -c-- c-c-', horn: '--------------C- C-C---C---C-C-C-' },
  },
  motown: {
    motown: { name: 'Driving, with a busy bass (about 120)', bpm: 120, meter: '4/4',
      k: 'X---x---X---x--- X---x---X---x---', s: 'x---X---x---X--- x---X---x---X---', t: 'x-x-X-x-x-x-X-x- x-x-X-x-x-x-X-x-', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 3, 3 R 1, 4 5 2, 6 6 2, 8 8 3, 11 8 1, 12 5 2, 14 ap 2, 16 ^R 2, 18 3 1, 19 x 1, 20 5 2, 22 6 1, 23 b7 1, 24 8 2, 26 5 1, 27 3 1, 28 R 2, 30 ap 2',
      gtr: '----C-------C--- ----C-------C---', keys: 'c---c---c---c--- c---c---c---c---', horn: '---------------- --------C---C=--' },
    stomp: { name: 'Four on the floor, stomps and claps (about 126)', bpm: 126, meter: '4/4',
      k: 'X---X---X---X--- X---X---X---X---', s: '----X-------X--- ----X-------X---', p: '----X-------X--- ----X-------X---', t: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 2, 2 R 2, 4 5 2, 6 R 2, 8 8 2, 10 R 2, 12 5 2, 14 ap 2, 16 ^R 2, 18 R 2, 20 5 2, 22 6 2, 24 8 2, 26 6 2, 28 5 2, 30 ap 2',
      gtr: '----C-------C--- ----C-------C---', keys: 'c-c-c-c-c-c-c-c- c-c-c-c-c-c-c-c-', horn: '---------------- ------------C---' },
  },
  soul: {
    stax: { name: 'Memphis groove, Stax style (about 96)', bpm: 96, meter: '4/4', late: 0.018,
      k: 'X-----X-X------- X-----X---X-----', s: '----X-------X--- ----X-------X---', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 4, 6 R 1, 8 5 3, 11 6 1, 12 8 2, 14 5 2, 16 ^R 4, 22 R 1, 24 5 2, 26 6 2, 28 b7 2, 30 ap 2',
      gtr: '----C-------C--- ----C-----n-C-n-', keys: 'C=======C======= C=======--C=====', horn: '---------------- C=------C-C=----' },
    ballad: { name: 'Soul ballad in 12/8 (about 58)', bpm: 58, meter: '12/8',
      k: 'X-----X--X-- X-----X-----', s: '---X-----X-- ---X-----X-X', h: 'x..x..x..x.. x..x..x..x..',
      bass: '0 ^R 5, 6 5 2, 8 6 1, 9 8 3, 12 ^R 6, 18 3 2, 20 4 1, 21 ap 3',
      gtr: 'aaaaaaaaaaaa aaaaaaaaaaaa', keys: 'cccccccccccc cccccccccccc', pad: 'C=========== C===========' },
    upbeat: { name: 'Upbeat soul, horns up front (about 120)', bpm: 120, meter: '4/4', late: 0.012,
      k: 'X--x--X-X--x---- X--x--X-X-------', s: '----X-------X--- ----X-------X-.X', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', t: '----x-------x--- ----x-------x---',
      bass: '0 ^R 2, 3 R 1, 6 5 1, 8 6 2, 11 b7 1, 12 8 2, 14 5 2, 16 ^R 2, 19 R 1, 22 3 1, 24 4 2, 26 b5 1, 27 5 1, 28 6 2, 30 ap 2',
      gtr: '----C-------C--- ----C-------C---', keys: 'C=======C======= C=======C=======', horn: 'C--C------C----- C--C------C-C---' },
  },
  bluesrock: {
    riff: { name: 'Heavy straight riff (about 92)', bpm: 92, meter: '4/4', unison: true,
      k: 'X-----X-X--X---- X-----X-X-------', s: '----X-------X--- ----X-------X-XX', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', c: 'X--------------- ----------------',
      bass: '0 ^R 3, 3 b3 1, 4 R 2, 6 4 1, 7 b5 1, 8 4 2, 10 b3 2, 12 R 4, 16 ^R 3, 19 b3 1, 20 R 2, 22 L7 2, 24 L5 4, 28 x 2, 30 L7 2',
      gtr: 'C--------------- C---------------', keys: 'C=============== C===============' },
    shuffle: { name: 'Blues-rock shuffle in 12/8 (about 100)', bpm: 100, meter: '12/8', unison: true,
      k: 'X-----X----- X-----X--x--', s: '---X-----X-- ---X-----X.X', d: 'x-xx-xx-xx-x x-xx-xx-xx-x',
      bass: '0 ^R 2, 2 R 1, 3 5 2, 5 5 1, 6 6 2, 8 6 1, 9 b7 2, 11 6 1, 12 ^R 2, 14 R 1, 15 5 2, 17 5 1, 18 6 2, 20 6 1, 21 5 2, 23 ap 1',
      gtr: '------------ ------------', keys: 'C=========== C===========' },
    halftime: { name: 'Half-time stomp, big drums (about 72)', bpm: 72, meter: '4/4', unison: true,
      k: 'X------XX-----x- X------XX-x-----', s: '--------X------- --------X-----..', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-o-', c: 'X--------------- ----------------',
      bass: '0 ^R 6, 6 b7 2, 8 R 4, 12 b3 2, 14 4 2, 16 ^R 6, 22 L7 2, 24 L5 4, 28 L7 2, 30 R 2',
      gtr: 'C--------------- C---------------', keys: 'C=============== C===============' },
  },
  shred: {
    drive: { name: 'Driving rock for soloing (about 132)', bpm: 132, meter: '4/4',
      k: 'X-x---x-X-x---x- X-x---x-X-x-x-x-', s: '----X-------X--- ----X-------X---', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-', c: 'X--------------- ----------------',
      bass: '0 ^R 2, 2 R 2, 4 R 2, 6 R 2, 8 R 2, 10 R 2, 12 R 2, 14 R 2, 16 ^R 2, 18 R 2, 20 R 2, 22 R 2, 24 R 2, 26 R 2, 28 8 2, 30 5 2',
      gtr: 'C=======C======= C=======C=======', keys: 'C=============== C===============', pad: 'C=============== C===============' },
    boogie: { name: 'Fast shuffle boogie in 12/8 (about 132)', bpm: 132, meter: '12/8', unison: true,
      k: 'X--X--X--X-- X--X--X--X--', s: '---X-----X-- ---X-----X-X', d: 'x-xx-xx-xx-x x-xx-xx-xx-x',
      bass: '0 ^R 2, 2 R 1, 3 5 2, 5 5 1, 6 6 2, 8 6 1, 9 5 2, 11 5 1, 12 ^R 2, 14 R 1, 15 5 2, 17 5 1, 18 6 2, 20 b7 1, 21 6 2, 23 5 1',
      gtr: '------------ ------------', keys: 'C=========== C===========' },
    ballad: { name: 'Melodic ballad (about 70)', bpm: 70, meter: '4/4',
      k: 'X-------X-x----- X-------X-------', s: '----X-------X--- ----X-------X---', h: 'x-x-x-x-x-x-x-x- x-x-x-x-x-x-x-x-',
      bass: '0 ^R 8, 8 5 4, 12 3 4, 16 ^R 8, 24 8 4, 28 5 4',
      gtr: 'a-a-a-a-a-a-a-a- a-a-a-a-a-a-a-a-', keys: 'C=============== C===============', pad: 'C=============== C===============' },
  },
};
const VEL = { X: 1, x: 0.78, '.': 0.5, o: 0.8, C: 1, c: 0.8, m: 0.55, n: 0.85, a: 0.7 };
const clean = s => s.replace(/[\s|]/g, '');
function feelOf(style, id) { const F = FEELS[style]; if (!F) return null; return F[id] || Object.values(F)[0]; }
function compilePattern(g, P, F) {
  P.len = g.steps * 2;
  P.dv = {}; P.lines = { gtr: {}, keys: {}, horn: {}, pad: {} };
  for (const d of 'kshdrtpxcfvwb') {
    if (!F[d]) continue;
    [...clean(F[d])].forEach((ch, s) => {
      if (ch === '-') return;
      let type = d, v = VEL[ch] ?? 0.78;
      if (d === 'h' && ch === 'o') type = 'o';
      if (d === 's' && ch === '.') { type = 'g'; v = 0.9; }
      (P.dv[s] ||= []).push([type, v]);
    });
  }
  for (const it of F.bass.split(',')) {
    const [s, tok, len] = it.trim().split(/\s+/);
    const acc = tok[0] === '^';
    P.b(+s, acc ? tok.slice(1) : tok, +len, acc ? 1.12 : 1);
  }
  for (const line of ['gtr', 'keys', 'horn', 'pad']) {
    if (!F[line]) continue;
    const ch = [...clean(F[line])];
    ch.forEach((c, s) => {
      if (c === '-' || c === '=') return;
      let len = 1;
      while (ch[s + len] === '=') len++;
      (P.lines[line][s] ||= []).push([len, { kind: c, v: VEL[c] ?? 0.8 }]);
    });
  }
  P.feel = F;
}

// ---------- sounds ----------
// keys and gtr: a genre's keyboard and guitar sounds; the instrument switch picks the family that is not yours.
const CHORD_SOUNDS = {
  piano: { name: 'Piano', voice: 'piano', sound: 'grand', fam: 'keys' },
  epiano: { name: 'Electric piano', voice: 'epiano', fam: 'keys' },
  organ: { name: 'Organ', voice: 'organ', fam: 'keys' },
  strings: { name: 'Strings', voice: 'strings', fam: 'keys' },
  steel: { name: 'Steel acoustic guitar', voice: 'guitar', sound: 'steel', fam: 'gtr' },
  nylon: { name: 'Nylon guitar', voice: 'guitar', sound: 'nylon', fam: 'gtr' },
  clean: { name: 'Clean electric guitar', voice: 'guitar', sound: 'clean', fam: 'gtr' },
  drive: { name: 'Overdriven guitar', voice: 'guitar', sound: 'drive', fam: 'gtr' },
};
const BASS_SOUNDS = {
  finger: { name: 'Fingerstyle bass', voice: 'bass', sound: 'finger' },
  pick: { name: 'Picked bass', voice: 'bass', sound: 'pick' },
  upright: { name: 'Upright bass', voice: 'upright' },
  synth: { name: 'Synth bass', voice: 'synthbass' },
  piano: { name: 'Piano left hand', voice: 'piano', sound: 'grand', up: 12, gain: 0.28 },
  cello: { name: 'Low strings', voice: 'strings', up: 12, gain: 0.3 },
};
function chordInst(p, G) {
  if (CHORD_SOUNDS[p.chordSound]) return CHORD_SOUNDS[p.chordSound];
  return CHORD_SOUNDS[(p.family || G.prefer) === 'keys' ? G.keys : G.gtr];
}
const bassInst = (p, G) => BASS_SOUNDS[p.bassSound] || BASS_SOUNDS[G.bs];

// Keyboard chords move to the nearest inversion, as a player's hand would.
function keysVoicing(pcs, prev) {
  let best = null, cost = Infinity;
  for (let r = 0; r < pcs.length; r++) {
    const order = [...pcs.slice(r), ...pcs.slice(0, r)];
    for (let lo = 50; lo <= 61; lo++) {
      if (lo % 12 !== order[0]) continue;
      const ns = [lo];
      for (const q of order.slice(1)) { let m = ns[ns.length - 1] + 1; while (m % 12 !== q) m++; ns.push(m); }
      const c = prev ? ns.reduce((a, m) => a + Math.min(...prev.map(x => Math.abs(x - m))), 0) + prev.reduce((a, x) => a + Math.min(...ns.map(m => Math.abs(x - m))), 0) : Math.abs(ns[0] - 55);
      if (c < cost) { cost = c; best = ns; }
    }
  }
  return best;
}
// Guitar chords as barre shapes: E shape low on the neck, A shape higher.
function guitarVoicing(root, iv) {
  const [, t, f, sev] = [0, ...iv.slice(1)];
  return root < 45 ? [root, root + f, root + (sev ?? 12), root + t + 12, root + f + 12, root + 24] : [root, root + f, root + (sev ?? 12), root + t + 12, root + f + 12];
}
const jit = ms => (Math.random() - 0.5) * ms / 500; // up to ±ms/2 milliseconds, in seconds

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
    case 'b3': return 3;
    case '4': return 5;
    case 'b5': return 6;
    case '2': return 2;
    case 'L5': return -5;
    case 'L6': return c.qual === 'm' || c.qual === 'm7' ? -4 : -3;
    case 'L7': return -2;
    default: return 0;
  }
}

// ---------- recommended jams for each scale ----------
// [genre, progression]; the first is the main suggestion.
const RECS = {
  major: [['pop', 'pop4'], ['ballad', '50s'], ['classical', 'cad'], ['jazz', '251']],
  majpent: [['motown', '50s'], ['country', 'country'], ['soul', 'reggae'], ['rock', 'rock']],
  nminor: [['rock', 'min1'], ['shred', 'min3'], ['disco', 'disco'], ['ballad', 'min3']],
  hminor: [['bossa', 'andal'], ['classical', 'harm'], ['metal', 'andal']],
  mminor: [['jazz', 'mblues'], ['classical', 'harm'], ['bossa', 'harm']],
  minpent: [['bluesrock', 'blues'], ['funk', 'onem'], ['shuffle', 'blues'], ['heavy', 'min3']],
  blues: [['shuffle', 'blues'], ['jazz', 'mblues'], ['funk', 'onem']],
  dorian: [['funk', 'dorian'], ['bossa', 'dorian'], ['rnb', 'dorian']],
  mixo: [['bluesrock', 'mixo'], ['funk', 'one'], ['shred', 'mixo']],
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
  if (!data.prefs.jam) data.prefs.jam = { style: 'rock', prog: 'pop4', tonic: 'A', bpm: 110, drums: true, bass: true, chords: true, chordSound: 'auto', bassSound: 'auto' };
  const p = data.prefs.jam;
  if (!GENRES[p.style]) p.style = 'rock';
  if (!PROGS.some(x => x.id === p.prog)) p.prog = 'pop4';
  if (!METERS[p.meter]) p.meter = GENRES[p.style].meter;
  if (FEELS[p.style] && !FEELS[p.style][p.feel]) p.feel = Object.keys(FEELS[p.style])[0];
  if (!TONICS.includes(p.tonic)) p.tonic = jamTonic(p.tonic) || 'A';
  if (!TONICS.includes(p.tonic)) p.tonic = 'A';
  if ('chordVoice' in p) { delete p.chordVoice; p.chordSound = 'auto'; }
  if (!CHORD_SOUNDS[p.chordSound]) p.chordSound = 'auto';
  if (p.follow && p.family === undefined) p.family = p.follow === 'piano' ? 'gtr' : p.follow === 'guitar' ? 'keys' : null;
  if (!BASS_SOUNDS[p.bassSound]) p.bassSound = 'auto';
  return p;
}

const S = { on: false, timer: null, step: 0, next: 0 };

function compile(style, meter, feel) {
  const g = grid(meter);
  const P = { drums: {}, bass: {}, comp: {}, alt: false };
  P.d = (s, h) => { P.drums[s] = (P.drums[s] || '') + h; };
  P.b = (s, tok, len, v = 1) => (P.bass[s] ||= []).push([tok, len, v]);
  P.c = (s, len, o = {}) => (P.comp[s] ||= []).push([len, o]);
  const F = feelOf(style, feel);
  if (F && F.meter === meter) compilePattern(g, P, F);
  else GENRES[style].gen(g, P);
  return { g, P };
}
// Chords high on the neck, as funk, soul and disco players use: 3rd at the bottom, with 7ths and 9ths.
function topVoicing(c, tp) {
  const ivs = { 7: [4, 10, 14], m7: [3, 10, 14], maj7: [4, 11, 14], m: [3, 7, 12], '': [4, 7, 12], dim: [3, 6, 12], hdim: [3, 6, 10] }[c.qual] || [4, 7, 12];
  const r = (tp + c.off) % 12, low = 57 + (((r + ivs[0] - 57) % 12) + 12) % 12, root = low - ivs[0];
  return ivs.map(x => root + x);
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

// ---------- the scale map: the scale on your instrument, with the chord of the bar lit ----------
const MAP_CHOICES = { major: ['majpent', 'major', 'mixo', 'blues'], minor: ['minpent', 'nminor', 'blues', 'dorian', 'hminor'], blues: ['blues', 'minpent', 'majpent', 'mixo', 'dorian'] };
function mapScales(prog) {
  const first = prog.scales || MODE_SCALES[prog.mode || 'major'];
  return [...new Set([...first, ...MAP_CHOICES[prog.mode || 'major']])];
}
const CT = ['R', '♭9', '9', '♭3', '3', '4', '♭5', '5', '♯5', '6', '7', 'maj7'];
const QTYPE = { '': 'maj', m: 'min', 7: '7', m7: 'm7', maj7: 'maj7', dim: 'dim', hdim: 'm7b5' };
const VIEWS = { strip: 'Chords', targets: 'Targets', plan: 'Plan', bass: 'Bass line', recs: 'Scales', live: 'Live' };
function tonesOf(c, tp) {
  const root = c.name.match(/^[A-G][♯♭]?/)[0];
  const names = spellChord(root, QTYPE[c.qual]);
  return c.iv.map((x, j) => ({ pc: (tp + c.off + x) % 12, name: names[j], deg: CT[x % 12] }));
}
const uniq = chords => { const m = new Map(); chords.forEach((c, i) => { if (!m.has(c.name)) m.set(c.name, { c, i }); }); return [...m.values()]; };
// The chord playing in a bar: held, or each chord for a number of bars.
function ci(bar) {
  if (S.hold != null) return S.hold;
  return Math.floor(bar / (prefs().repeat || 1)) % S.chords.length;
}
const nextOf = i => (S.hold != null ? i : (i + 1) % S.chords.length);

function drawMap(i = null, soon = false) {
  const box = $('j-map');
  if (!box || !S.chords) return;
  const p = prefs();
  const inst = data.prefs.instrument;
  const prog = PROGS.find(x => x.id === p.prog);
  const list = mapScales(prog);
  if (!list.includes(p.mapScale)) p.mapScale = list[0];
  const view = VIEWS[p.mapView] ? p.mapView : inst === 'bass' ? 'strip' : 'targets';
  const sc = SCALES.find(x => x.id === p.mapScale);
  const tp = TONICS.indexOf(p.tonic);
  const flats = /♭/.test(p.tonic) || p.tonic === 'F';
  const nm = q => plainName(q, flats);
  const inScale = new Set(sc.iv.map(x => (tp + x) % 12));
  const scaleLabel = `${p.tonic} ${scaleName(sc.id)}`;
  const chordPcs = c => new Set(c.iv.map(x => (tp + c.off + x) % 12));
  const c = i === null ? null : S.chords[i], nxI = i === null ? null : nextOf(i), nx = nxI === null ? null : S.chords[nxI];
  const cur = c ? chordPcs(c) : null, nxt = nx && nx !== c ? chordPcs(nx) : null;
  const keyDeg = q => { const st = (q - tp + 12) % 12; return { cls: degreeClass(st), label: degreeOf(st, sc.iv) }; };
  const t = inst === 'piano' ? null : tuningOf(inst);
  const board = (mark, from = 0, to = 15, lo = 48, hi = 76) => {
    if (inst === 'piano') {
      const marks = new Map();
      for (let m = lo; m <= hi; m++) { const x = mark(m); if (x) marks.set(m, { cls: x.cls.replace(/ (\w+)/g, ' k-$1'), label: x.label }); }
      return keyboard(lo, hi, marks);
    }
    const marks = [];
    t.open.forEach((o, si) => { for (let f = from; f <= to; f++) { const x = mark(o + f, si, f); if (x) marks.push({ s: si, f, cls: x.cls, label: x.label }); } });
    return fretboard(t.open, to, marks, { from });
  };
  // A guitar position around the key note on the lowest string, used by several views.
  let gFrom = t ? ((tp - t.open[0]) % 12 + 12) % 12 : 0;
  if (gFrom < 2) gFrom += 12;
  gFrom -= 1;
  let pic = '', head = '', body = '';
  if (view === 'live') {
    pic = board(m => {
      const q = ((m % 12) + 12) % 12;
      if (!inScale.has(q) && !(cur && cur.has(q))) return null;
      if (!cur) return keyDeg(q);
      const r = (q - (tp + c.off) + 120) % 12;
      if (cur.has(q)) return { cls: degreeClass(r) + (inScale.has(q) ? '' : ' out'), label: CT[r] };
      return { cls: 'dx dim' + (nxt && nxt.has(q) ? ' nx' : ''), label: '' };
    });
    head = c ? `<b>${esc(c.name)}</b> ${soon ? 'coming up' : 'now'}: its notes in colour, the rest of the scale faint${nxt ? `; dashed: <b>${esc(nx.name)}</b>, next` : ''}. Red outline: a chord note outside the scale.` : `${esc(scaleLabel)} on the whole neck. Press Play to see each chord's notes light up.`;
  }
  if (view === 'targets') {
    pic = board(m => {
      const q = ((m % 12) + 12) % 12;
      const hit = cur && cur.has(q);
      if (!inScale.has(q) && !hit) return null;
      if (!cur) return keyDeg(q);
      const k = keyDeg(q);
      return { cls: hit ? `tgt ${inScale.has(q) ? '' : 'out'}`.trim() : 'dx', label: k.label };
    });
    const rows = uniq(S.chords).map(({ c: x, i: j }) => {
      const tones = tonesOf(x, tp);
      return `<li class="${c && x.name === c.name ? 'on' : nx && x.name === nx.name && nxt ? 'nx' : ''}"><b>${esc(x.name)}</b> ${tones.map(o => `<span class="${inScale.has(o.pc) ? '' : 'outn'}">${esc(o.name)}<small>${o.deg}</small></span>`).join(' ')}</li>`;
    }).join('');
    head = `Keep your fingers on <b>${esc(scaleLabel)}</b> the whole time. ${c ? `Gold rings: the notes of <b>${esc(c.name)}</b>${soon ? ' (coming up)' : ''}, the best notes to land on now.` : 'Press Play and the notes of each chord get a gold ring as it comes round.'}`;
    body = `<ul class="jtargets">${rows}</ul><p class="small">Notes in red are in the chord but not in the scale: land on them on purpose, or use another chord note.</p>`;
  }
  if (view === 'strip') {
    let prevR = null;
    const items = uniq(S.chords).map(({ c: x }) => {
      const pcs = chordPcs(x), rootPc = (tp + x.off) % 12;
      const mk = m => { const q = ((m % 12) + 12) % 12; if (!pcs.has(q)) return null; const r = (q - rootPc + 12) % 12; return { cls: degreeClass(r), label: CT[r] }; };
      let svg;
      if (inst === 'piano') {
        const lo = 48 + rootPc;
        const white = m => ![1, 3, 6, 8, 10].includes(m % 12);
        let kLo = lo - 1, kHi = lo + 13;
        while (!white(kLo)) kLo--;
        while (!white(kHi)) kHi++;
        svg = board(m => (m >= lo && m <= lo + 12 ? mk(m) : null), 0, 0, kLo, kHi);
      } else if (inst === 'bass') {
        // root on one of the lowest strings, close to the last chord's position
        const strs = t.open.map((o, si) => si).slice(0, Math.min(3, t.open.length - 1));
        const opts = strs.map(si => { let r = ((rootPc - t.open[si]) % 12 + 12) % 12; if (r === 0) r = 12; return { si, r }; });
        const pick = opts.reduce((b, o) => (Math.abs(o.r - (prevR ?? 5)) < Math.abs(b.r - (prevR ?? 5)) ? o : b));
        prevR = pick.r;
        const from = Math.max(1, pick.r - 1);
        svg = board((m, si, f) => (si >= pick.si && !(si === pick.si && f < pick.r) ? mk(m) : null), from, from + 4);
      } else svg = board(mk, gFrom, gFrom + 4);
      return { x, svg };
    });
    pic = `<div class="jstrip">${items.map(({ x, svg }) => `<div class="jcell ${c && x.name === c.name ? 'on' : nx && x.name === nx.name && nxt ? 'nx' : ''}"><b>${esc(x.name)}</b>${svg}</div>`).join('')}</div>`;
    head = inst === 'bass' ? 'The arpeggio of each chord, from its root, placed close to the one before so your hand hardly moves.'
      : inst === 'guitar' ? `The arpeggio of each chord in one position (frets ${gFrom}–${gFrom + 4}), so you can stay in one place on the neck.`
        : 'Each chord from its root. Play them as broken chords, or pick out one note of each.';
    head += c ? ` <b>${esc(c.name)}</b> is highlighted${soon ? ' (coming up)' : ''}${nxt ? `; ${esc(nx.name)} is next` : ''}.` : '';
  }
  if (view === 'plan') {
    const rows = uniq(S.chords).map(({ c: x, i: j }) => {
      const tones = tonesOf(x, tp), nxx = S.chords[(j + 1) % S.chords.length], nr = (tp + nxx.off) % 12;
      const third = tones[1], sev = tones[3];
      let line;
      if (inst === 'bass') line = `root ${tones[0].name}, 5th ${tones[2].name}, octave ${tones[0].name}${nxx !== x ? `; into ${esc(nxx.name)}: ${nm(nr - 1)} or ${nm(nr + 1)}` : ''}`;
      else if (inst === 'guitar') line = `aim for ${third.name} (${third.deg})${inScale.has(third.pc) ? '' : `, not in ${esc(scaleLabel)}: bend up to it or use ${tones[0].name}`}; also ${tones[0].name}, ${tones[2].name}`;
      else line = `left hand ${tones[0].name}; right hand guide tones ${third.name} (${third.deg})${sev ? ` and ${sev.name} (${sev.deg})` : ` and ${tones[2].name} (5)`}`;
      return `<li class="${c && x.name === c.name ? 'on' : nx && x.name === nx.name && nxt ? 'nx' : ''}"><b>${esc(x.name)}</b> ${line}</li>`;
    }).join('');
    head = inst === 'bass' ? '<b>Your job: hold the band together.</b> Root on beat 1, then the 5th or the octave, and a note a semitone away leading into the next chord.'
      : inst === 'guitar' ? `<b>Your job: melody and fills.</b> Stay in ${esc(scaleLabel)} around frets ${gFrom}–${gFrom + 4}, and aim for the 3rd of each chord as it arrives.`
        : `<b>Your job: harmony and melody.</b> Left hand: the root on beat 1. Right hand: ${esc(scaleLabel)} between middle C and the C above, landing on the guide tones (3rds and 7ths).`;
    body = `<ul class="jplan">${rows}</ul>`;
    if (inst === 'guitar') pic = board(m => (inScale.has(((m % 12) + 12) % 12) ? keyDeg(((m % 12) + 12) % 12) : null), gFrom, gFrom + 4);
  }
  if (view === 'bass') {
    const { g, P } = S.c;
    const beatLab = pos => (pos.o === 0 ? String(pos.i + 1) : pos.L === 4 ? ['', 'e', '&', 'a'][pos.o] : pos.L === 3 ? ['', '&', 'a'][pos.o] : ['', '', '&', '', 'a', ''][pos.o] || '');
    const bt = tuningOf('bass');
    const names = bt.notes.split(' ');
    const cells = uniq(S.chords).map(({ c: x, i: j }) => {
      const nxx = S.chords[(j + 1) % S.chords.length];
      const rootBass = 33 + (((tp + x.off - 33) % 12) + 12) % 12;
      const notes = [];
      for (let k = 0; k < (P.len || g.steps); k++) for (const [tok] of P.bass[k] || []) {
        let m;
        if (tok === 'ap') { const target = 33 + (((tp + nxx.off - 33) % 12) + 12) % 12; m = target - 1 >= rootBass - 2 ? target - 1 : target + 1; }
        else m = rootBass + semis(tok, x);
        notes.push({ m, lab: (k >= g.steps && !notes.some(n => n.bar2) ? '| ' : '') + beatLab(g.pos[k % g.steps]), tok, bar2: k >= g.steps });
      }
      if (!notes.length) return { x, svg: '<p class="small">No bass part in this style.</p>' };
      const placed = placeRun(notes.map(n => n.m), 'bass');
      const svg = tab(names, placed, notes.map(n => n.lab));
      const TOK = { ap: 'approach note', R: 'root', 8: 'octave', 10: '3rd up an octave', b7: '♭7', 3: '3rd', 5: '5th', 6: '6th', 7: '7th', x: 'dead note (muted)', b3: '♭3', 4: '4th', b5: '♭5 (blue note)', 2: '2nd', L5: '5th below', L6: '6th below', L7: '♭7 below' };
      const what = [...new Set(notes.map(n => TOK[n.tok] || n.tok))].join(', ');
      return { x, svg, what };
    });
    pic = `<div class="jbass">${cells.map(({ x, svg, what }) => `<div class="jcell ${c && x.name === c.name ? 'on' : nx && x.name === nx.name && nxt ? 'nx' : ''}"><b>${esc(x.name)}</b>${what ? `<small class="small">${esc(what)}</small>` : ''}<div class="jtab">${svg}</div></div>`).join('')}</div>`;
    head = `The ${esc(GENRES[p.style].name)} bass line for ${S.c.P.len ? 'two bars' : 'one bar'} of each chord, as tab for bass, with the count above each note (1 e & a). Use “Hear the bass line” to listen first, slow the tempo down, then play it yourself.`;
    body = `<div class="jpractice"><label>Hear the bass line <select id="j-demo">${[['off', 'Off'], ['once', 'First time round, then you'], ['always', 'All the way through']].map(([v, l]) => `<option value="${v}" ${v === (p.demo || 'off') ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  }
  if (view === 'recs') {
    const all = uniq(S.chords).map(({ c: x }) => ({ x, tones: tonesOf(x, tp) }));
    const ranked = list.map((id, order) => {
      const set = new Set(SCALES.find(z => z.id === id).iv.map(v => (tp + v) % 12));
      const miss = []; all.forEach(({ x, tones }) => tones.forEach(o => { if (!set.has(o.pc)) miss.push(`${o.name} (${o.deg}) over ${x.name}`); }));
      return { id, order, miss };
    }).sort((a, b) => a.miss.length - b.miss.length || a.order - b.order);
    body = `<ol class="jrecs2">${ranked.map(r => `<li><div><b>${esc(p.tonic)} ${esc(scaleName(r.id))}</b> <span class="small">${r.miss.length ? `Watch: ${esc(r.miss.slice(0, 3).join(', '))}${r.miss.length > 3 ? '…' : ''}` : 'Every chord note is in it: safe everywhere.'}</span></div><button class="golink" data-mapscale="${r.id}">Show</button></li>`).join('')}
      <li><div><b>The arpeggio of each chord</b> <span class="small">The most exact choice: only the notes of the chord playing.</span></div><button class="golink" data-mapview="strip">Show</button></li></ol>`;
    head = 'Scales that suit this progression, the safest first. A scale that leaves out some chord notes can still sound good: just treat those notes with care.';
  }
  const short = {
    strip: inst === 'bass' ? 'Each chord’s arpeggio from its root, close together.' : inst === 'guitar' ? `Each chord’s arpeggio in one position (frets ${gFrom}–${gFrom + 4}).` : 'Each chord from its root.',
    targets: `Stay in ${scaleLabel}; land on the gold rings.`,
    bass: 'The genre’s bass line for each chord, as tab.',
    plan: inst === 'bass' ? 'Your job: hold the band together.' : inst === 'guitar' ? 'Your job: melody and fills.' : 'Your job: harmony and melody.',
    recs: 'Scales for this progression, safest first.',
    live: 'The chord playing now in colour; dashed: next.',
  }[view];
  box.innerHTML = `<div class="jmaphead"><div class="seg small jtabs" id="j-view" role="radiogroup" aria-label="Map view">${Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${k === view}">${esc(v)}</button>`).join('')}</div>
      ${view === 'strip' || view === 'recs' ? '' : `<select id="j-scale" aria-label="Scale">${list.map(id => `<option value="${id}" ${id === sc.id ? 'selected' : ''}>${esc(p.tonic)} ${esc(scaleName(id))}</option>`).join('')}</select>`}</div>
    <p class="small jshort">${esc(short)}${c ? ` ${soon ? 'Coming up' : 'Now'}: <b>${esc(c.name)}</b>` : ''} <button class="info" id="j-info" aria-expanded="${!!S.info}" aria-label="More about this view">i</button>${/b-/.test(pic) ? ` <button data-neck="${inst}" class="neckbtn">Fretboard…</button>` : ''}</p>
    ${S.info ? `<p class="small jlong">${head}</p>` : ''}${pic ? `<div class="jmappic">${pic}</div>` : ''}${body}`;
}

function holdTip() {
  const t = $('j-tip');
  if (t) t.textContent = S.hold != null ? `Staying on ${S.chords[S.hold].name}: tap it again to move on.` : 'Tap a chord to stay on it.';
}

function draw() {
  const p = prefs();
  const prog = PROGS.find(x => x.id === p.prog);
  const G = GENRES[p.style];
  const mode = prog.mode === 'minor' ? 'minor' : 'major';
  const chords = prog.chords.map(r => chordOf(r, p.tonic, prog.mode === 'blues' ? null : G.sev));
  $('j-key').innerHTML = TONICS.map(t => `<option ${t === p.tonic ? 'selected' : ''}>${t}</option>`).join('');
  $('j-style').innerHTML = Object.entries(GENRES).filter(([, s]) => !s.hidden).map(([k, s]) => `<option value="${k}" ${k === p.style ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  const FL = FEELS[p.style];
  $('j-feel').closest('label').hidden = !FL;
  if (FL) $('j-feel').innerHTML = Object.entries(FL).map(([k, f]) => `<option value="${k}" ${k === p.feel ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
  $('j-meter').innerHTML = Object.entries(METERS).map(([k, m]) => `<option value="${k}" ${k === p.meter ? 'selected' : ''}>${esc(m.label || k)}</option>`).join('');
  $('j-prog').innerHTML = PROGS.map(x => `<option value="${x.id}" ${x.id === p.prog ? 'selected' : ''}>${esc(x.name)}${x.mode === 'minor' ? ' (minor)' : ''}</option>`).join('');
  $('j-bpm').value = p.bpm; $('j-bpmv').textContent = p.bpm;
  S.c = compile(p.style, p.meter, p.feel);
  $('j-unit').textContent = S.c.g.compound ? 'dotted crotchets a minute' : 'crotchets a minute';
  for (const k of ['drums', 'bass', 'chords']) $('j-' + k).checked = p[k];
  $('j-drums').disabled = !!G.nodrums;
  $('j-drums').closest('label').classList.toggle('off', !!G.nodrums);
  const ci = chordInst({ ...p, chordSound: 'auto' }, G), bi = BASS_SOUNDS[G.bs];
  const opts = (list, cur, auto) => `<option value="auto" ${cur === 'auto' ? 'selected' : ''}>Auto: ${esc(auto.name)}</option>` + Object.entries(list).map(([k, x]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  $('j-voice').innerHTML = opts(CHORD_SOUNDS, p.chordSound, ci);
  $('j-bsound').innerHTML = opts(BASS_SOUNDS, p.bassSound, bi);
  $('j-chart').innerHTML = chords.map((c, i) => `<button class="jc ${S.hold === i ? 'hold' : ''}" data-i="${i}" aria-pressed="${S.hold === i}">${esc(c.name)}</button>`).join('');
  const keyName = prog.mode === 'blues' ? `${p.tonic} blues` : `${p.tonic} ${mode}`;
  $('j-sum').textContent = `${G.name}${FEELS[p.style] ? ` (${feelOf(p.style, p.feel).name.replace(/ \(.*/, '').toLowerCase()})` : ''} · ${keyName} · ${prog.name} · ${p.meter}`;
  $('j-rep').value = String(p.repeat || 1);
  $('j-early').checked = p.mapEarly !== false;
  holdTip();
  $('j-recs').innerHTML = suggestions();
  S.chords = chords;
  drawMap(S.on ? S.mapBar ?? null : null);
}

// ---------- playing ----------
const ARP = ['R', '5', '8', '10', '8', '5'];
function playLines(F, P, kk, t, c, tp, stepDur, inRange, G, p, inst, pos) {
  const C = chordInst(p, G), fam = C.fam;
  const other = fam === 'gtr' ? 'keys' : 'gtr';
  const jobs = [[fam, C, 1]];
  // a bass player hears both the guitar and the keyboard parts; others hear the part they do not play
  if (inst === 'bass') jobs.push([other, CHORD_SOUNDS[other === 'keys' ? G.keys : G.gtr], 0.75]);
  jobs.push(['horn', { voice: 'horns', fam: 'horn' }, 1], ['pad', { voice: 'strings', fam: 'pad' }, 1]);
  const gs = G.gstyle || 'top';
  if (S.vBar2 !== S.curBar || !S.keys) { S.vBar2 = S.curBar; S.keys = keysVoicing(c.iv.map(x => (tp + c.off + x) % 12), S.keys); }
  for (const [line, I, lv] of jobs) {
    for (const [len, o] of P.lines[line][kk] || []) {
      const at = t + jit(line === 'pad' ? 20 : 8), v = o.v * lv * (0.9 + Math.random() * 0.15);
      const dur = len > 1 ? len * stepDur * 0.95 : stepDur * (o.kind === 'm' ? 0.4 : 0.9);
      const play = (ms, gain, gap = 0, d = dur) => ms.forEach((m, i) => tone(midiToFreq(m), { voice: I.voice, sound: I.sound, when: at + i * gap, dur: Math.max(0.04, d - i * gap), gain: gain * v }));
      if (o.kind === 'a') { S.arp ||= {}; S.arp[line] = ((S.arp[line] ?? -1) + 1) % ARP.length; play([inRange(52, c.off) + semis(ARP[S.arp[line]], c)], 0.2, 0, stepDur * 2.5); continue; }
      if (line === 'horn') {
        const tb = inRange(46, c.off), a = inRange(60, c.off + c.iv[1]), b = a + ((((c.off + c.iv[2] + tp) - a) % 12) + 12) % 12, top = b + (((tp + c.off - b) % 12) + 12) % 12 || b + 12;
        play([tb, a, b, top], 0.14, 0, len > 1 ? dur : 0.24);
        continue;
      }
      if (line === 'pad') { play(S.keys.map(m => m + 12), 0.07, 0); continue; }
      if (I.fam === 'gtr') {
        if (gs === 'pow') { const r = inRange(40, c.off); play([r, r + 7, r + 12], o.kind === 'm' ? 0.08 : 0.15, 0.006, o.kind === 'm' ? 0.07 : dur); continue; }
        if (gs === 'strum' && o.kind !== 'n') {
          const shape = guitarVoicing(inRange(40, c.off), c.iv);
          if (o.kind === 'm') { play(shape.slice(-4), 0.05, 0.004, 0.035); continue; }
          const down = pos.o % 4 === 0 || (pos.o === 2 && len > 1);
          play(down ? shape : shape.slice(-4).reverse(), down ? 0.11 : 0.08, (down ? 0.011 : 0.008) + Math.random() * 0.004, len > 1 ? dur : stepDur * 1.8);
          continue;
        }
        const top = topVoicing(c, tp);
        if (o.kind === 'm') { play(top, 0.05, 0.003, 0.035); continue; }
        if (o.kind === 'n') { play([top[0] + 12, top[top.length - 1]], 0.1, 0.05, stepDur * 1.6); continue; }
        const down = pos.o % 2 === 0;
        play(down ? top : [...top].reverse(), 0.11, 0.007 + Math.random() * 0.003);
      } else {
        if (o.kind === 'm' || o.kind === 'n') continue;
        play(S.keys, I.voice === 'strings' ? 0.11 : I.voice === 'organ' ? 0.1 : 0.14, I.voice === 'piano' ? 0.004 : 0);
      }
    }
  }
}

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
    const L2 = P.len || g.steps, kk = ((S.step % L2) + L2) % L2, F = P.feel;
    if (pos.L === 4) { // swing: off-beat quavers late, towards a triplet
      const sw = F ? F.swing || 0 : G.swing, sw16 = F ? F.swing16 || 0 : G.swing16;
      if (sw && pos.o === 2) t += (sw * stepDur * 2) / 3;
      if (sw && pos.o === 3) t += (sw * stepDur) / 3;
      if (sw16 && pos.o % 2) t += (sw16 * stepDur) / 3;
    }
    if (bar < 0) { // count-in: sticks on the beats
      if (pos.o === 0) drum('r', t, k === 0 ? 1 : 0.75);
    } else {
      const n = S.chords.length;
      const c = S.chords[ci(bar)], nx = S.chords[nextOf(ci(bar))];
      const rootBass = inRange(33, c.off); // A1 to G♯2
      if (p.drums && !G.nodrums) {
        const strong = pos.o === 0;
        // a short snare fill on the last beat of each phrase
        const phrase = (n >= 4 ? n : 4) * (S.hold != null ? 1 : p.repeat || 1);
        const fill = G.fill !== false && (bar + 1) % phrase === 0 && pos.i === g.beats.length - 1;
        if (fill && !F) drum('s', t + jit(3), 0.5 + (0.5 * pos.o) / Math.max(1, pos.L - 1));
        if (F && fill && pos.o % 2 === 0 && g.steps === 16) drum(pos.o ? 's' : 'k', t + jit(3), 0.6 + 0.12 * pos.o);
        for (const [h, v] of P.dv?.[kk] || []) {
          if (F && fill && 'hsgo'.includes(h)) continue;
          const late = (h === 's' || h === 'g' || h === 'p') && F.late ? F.late : 0;
          drum(h, t + late + jit(h === 'k' ? 2 : 5), v * (0.9 + Math.random() * 0.14));
        }
        for (const h of P.drums[k] || '') {
          if (fill && 'hsgrodx'.includes(h)) continue;
          if (h === 'h') drum('h', t + jit(4), (strong ? 0.9 : 0.6) * (0.88 + Math.random() * 0.2));
          else if (h === 'f') drum('f', t, 0.7);
          else if (h === 'q') drum('k', t, 0.45);
          else if (h === 'd') drum('d', t, strong ? 0.9 : 0.65);
          else if (h === 'x') drum('x', t + jit(4), strong ? 0.9 : 0.55);
          else if (h === 'k') drum('k', t, p.style === 'metal' && !strong ? 0.7 : 1);
          else if (h === 's') drum('s', t + jit(3), strong && pos.i % 2 ? 1 : 0.82 + Math.random() * 0.18);
          else drum(h, t, 1);
        }
        if (k === 0 && bar % ((n === 1 ? 4 : n) * (p.repeat || 1)) === 0 && !G.nodrums) drum('c', t, 0.6);
      }
      const demo = p.demo === 'always' || (p.demo === 'once' && bar < n * (p.repeat || 1));
      const B = bassInst(p, G);
      const inst = data.prefs.instrument;
      if (p.bass || demo) for (let [tok, len, v = 1] of P.bass[kk] || []) {
        if (P.alt && bar % 2) tok = tok === 'R' ? '5' : tok === '5' ? 'R' : tok;
        let m;
        if (tok === 'ap') {
          const target = inRange(33, nx.off);
          m = target - 1 >= rootBass - 2 ? target - 1 : target + 1;
        } else m = rootBass + semis(tok === 'x' ? 'R' : tok, c);
        const dead = tok === 'x';
        const acc = (F ? v : 1) * (pos.o === 0 ? 1.06 : 0.94);
        const bt = t + jit(F ? 8 : 6);
        tone(midiToFreq(m + (B.up || 0)), { voice: B.voice, sound: B.sound, when: bt, dur: dead ? 0.05 : len * stepDur * (F ? 0.82 : 0.9), gain: (B.gain || 0.42) * acc * (dead ? 0.4 : 1) * (0.92 + Math.random() * 0.12), line: B.up ? null : 'jam-bass' });
        // riffs: the guitar doubles the bass an octave up, as a power chord on the strong notes
        if (F?.unison && p.chords && inst !== 'guitar') {
          const GS = CHORD_SOUNDS[G.gtr];
          const ns = dead ? [m + 12] : v > 1 ? [m + 12, m + 19, m + 24] : [m + 12, m + 19];
          ns.forEach((n, i) => tone(midiToFreq(n), { voice: GS.voice, sound: GS.sound, when: bt + i * 0.004, dur: dead ? 0.05 : len * stepDur * 0.85, gain: (dead ? 0.05 : 0.11) * (F ? v : 1) }));
        }
      }
      S.curBar = bar;
      if (p.chords && F) playLines(F, P, kk, t, c, tp, stepDur, inRange, G, p, inst, pos);
      if (p.chords && !F && P.comp[k]) {
        const C = chordInst(p, G);
        if (S.vBar !== bar) { // a new bar: work out this chord's voicing once
          S.vBar = bar;
          S.keys = keysVoicing(c.iv.map(x => (tp + c.off + x) % 12), S.keys);
        }
        for (const [len, o] of P.comp[k]) {
          const dur = (o.short || 0.95) * len * stepDur;
          const acc = (pos.o === 0 ? 1.08 : 0.92) * (0.9 + Math.random() * 0.16);
          const at = t + jit(10);
          const play = (ms, gain, gap = 0) => ms.forEach((m, i) => tone(midiToFreq(m), { voice: C.voice, sound: C.sound, when: at + i * gap, dur: dur - i * gap, gain: gain * acc }));
          if (o.n) { play([inRange(52, c.off) + semis(o.n, c)], 0.2); continue; }
          if (o.pow) { const r = inRange(40, c.off); play([r, r + 7, r + 12], 0.17, C.fam === 'gtr' ? 0.006 : 0); continue; }
          if (C.fam === 'gtr') {
            const shape = guitarVoicing(inRange(40, c.off), c.iv).map(m => m + (o.oct || 0));
            const down = pos.o === 0 || o.short > 0.9; // down on the beat, up in between
            const ms = down ? shape : shape.slice(-4).reverse();
            play(ms, down ? 0.12 : 0.1, (down ? 0.011 : 0.008) + Math.random() * 0.004);
          } else {
            let ms = S.keys.map(m => m + (o.oct || 0));
            if (o.add8) ms = [...ms, ms[0] + 12];
            play(ms, C.voice === 'strings' ? 0.13 : 0.15, C.voice === 'piano' ? 0.004 : 0);
          }
        }
      }
      if (k === 0) {
        const at = (t - a.currentTime) * 1000;
        setTimeout(() => showBar(bar), Math.max(0, at));
      }
      if (k === g.beats[g.beats.length - 1].s && p.mapEarly !== false && ci(bar + 1) !== ci(bar)) {
        const at = (t - a.currentTime) * 1000;
        setTimeout(() => { if (S.on) drawMap(ci(bar + 1), true); }, Math.max(0, at));
      }
    }
    S.step++;
    S.next += stepDur;
  }
}

function showBar(bar) {
  if (!S.on) return;
  const i = ci(bar);
  $('j-now').textContent = S.chords[i].name;
  $('j-next').textContent = S.hold != null ? 'staying here' : `next: ${S.chords[nextOf(i)].name}`;
  $('j-bar').textContent = `bar ${bar + 1}`;
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.toggle('on', +x.dataset.i === i));
  S.mapBar = i; drawMap(i);
}

async function start() {
  const p = prefs();
  const G = GENRES[p.style];
  const C = chordInst(p, G), B = bassInst(p, G);
  const F = feelOf(p.style, p.feel), extra = [];
  if (F) {
    if (F.horn) extra.push(soundReady('horns'));
    if (F.pad) extra.push(soundReady('strings'));
    const o = CHORD_SOUNDS[C.fam === 'gtr' ? G.keys : G.gtr];
    if (data.prefs.instrument === 'bass' || F.unison) extra.push(soundReady(o.voice, o.sound), soundReady(CHORD_SOUNDS[G.gtr].voice, CHORD_SOUNDS[G.gtr].sound));
  }
  await Promise.all([soundReady(B.voice, B.sound), soundReady(C.voice, C.sound), soundReady('drums'), ...extra]);
  S.keys = null; S.vBar = null;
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

export const jamOn = () => S.on;
export function stopBacking() {
  if (S.rec) stopJamRec();
  if (!S.on) return;
  S.on = false;
  clearInterval(S.timer);
  $('j-go').textContent = 'Play';
  $('j-go').classList.remove('on');
  $('j-now').textContent = 'Ready'; $('j-next').textContent = ''; $('j-bar').textContent = '';
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.remove('on'));
  S.mapBar = null; drawMap();
}

document.addEventListener('neckchange', () => drawMap(S.on ? S.mapBar ?? null : S.hold));

function restart(fn) {
  const playing = S.on;
  S.hold = null;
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
    else if (id === 'j-style') restart(() => { p.style = v; const G = GENRES[v]; p.bpm = G.bpm; p.meter = G.meter; p.prog = G.prog; const F = feelOf(v); if (F) { p.feel = Object.keys(FEELS[v])[0]; p.bpm = F.bpm; p.meter = F.meter; } });
    else if (id === 'j-feel') restart(() => { p.feel = v; const F = feelOf(p.style, v); p.bpm = F.bpm; p.meter = F.meter; });
    else if (id === 'j-meter') restart(() => { p.meter = v; });
    else if (id === 'j-prog') restart(() => { p.prog = v; });
    else if (id === 'j-scale') { p.mapScale = v; save(); drawMap(S.on ? S.mapBar ?? null : null); }
    else if (id === 'j-rep') { p.repeat = +v; save(); }
    else if (id === 'j-demo') { p.demo = v; save(); }
    else if (id === 'j-early') { p.mapEarly = e.target.checked; save(); }
    else if (['j-drums', 'j-bass', 'j-chords'].includes(id)) { p[id.slice(2)] = e.target.checked; save(); }
    else if (id === 'j-voice' || id === 'j-bsound') {
      p[id === 'j-voice' ? 'chordSound' : 'bassSound'] = v;
      const x = id === 'j-voice' ? chordInst(p, GENRES[p.style]) : bassInst(p, GENRES[p.style]);
      soundReady(x.voice, x.sound); save();
    }
  });
  root.addEventListener('click', e => {
    const jc = e.target.closest('#j-chart .jc');
    if (jc) {
      const i = +jc.dataset.i;
      S.hold = S.hold === i ? null : i;
      document.querySelectorAll('#j-chart .jc').forEach(x => { x.classList.toggle('hold', S.hold === +x.dataset.i); x.setAttribute('aria-pressed', S.hold === +x.dataset.i); });
      holdTip();
      drawMap(S.on ? S.mapBar ?? null : S.hold);
      return;
    }
    const tab = e.target.closest('#j-view [data-v]');
    if (tab) { prefs().mapView = tab.dataset.v; save(); drawMap(S.on ? S.mapBar ?? null : null); return; }
    if (e.target.closest('#j-info')) { S.info = !S.info; drawMap(S.on ? S.mapBar ?? null : null); return; }
    const ms = e.target.closest('[data-mapscale], [data-mapview]');
    if (ms) {
      const p = prefs();
      if (ms.dataset.mapscale) { p.mapScale = ms.dataset.mapscale; p.mapView = 'targets'; } else p.mapView = ms.dataset.mapview;
      save(); drawMap(S.on ? S.mapBar ?? null : null);
      return;
    }
    const b = e.target.closest('[data-jrec]');
    if (!b) return;
    const [type, key, k] = b.dataset.jrec.split('|');
    restart(() => Object.assign(prefs(), recFor(type, key, +k)));
    $('j-set').open = false;
    $('j-go').scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  $('j-bpm').addEventListener('input', e => { prefs().bpm = +e.target.value; $('j-bpmv').textContent = e.target.value; save(); });
  $('j-go').addEventListener('click', () => (S.on ? stopBacking() : start()));
  $('j-rec').addEventListener('click', () => (S.rec ? stopJamRec() : startJamRec()));
}

// ---------- recording yourself over the Jam: your microphone and the backing, mixed ----------
async function startJamRec() {
  if (typeof MediaRecorder === 'undefined') { $('j-recmsg').textContent = 'This browser cannot record audio.'; return; }
  let m;
  try { m = await startMic(); } catch (err) { $('j-recmsg').textContent = micError(err); return; }
  const a = audio();
  const dest = a.createMediaStreamDestination();
  // the backing reaches the microphone late by the output and input latency: delay it to match
  const lat = Math.min(0.5, (a.outputLatency || a.baseLatency || 0.01) + (m.stream.getAudioTracks()[0]?.getSettings?.().latency || 0.01));
  const delay = a.createDelay(1); delay.delayTime.value = lat;
  const back = a.createGain(); back.gain.value = 0.8;
  appOutput().connect(delay).connect(back).connect(dest);
  const src = a.createMediaStreamSource(m.stream), mg = a.createGain(); mg.gain.value = 1.6;
  src.connect(mg).connect(dest);
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(dest.stream, type ? { mimeType: type } : undefined);
  const chunks = [], t0 = performance.now();
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    try { delay.disconnect(); src.disconnect(); } catch { /* gone */ }
    stopMic();
    const dur = (performance.now() - t0) / 1000;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    if (dur < 1 || !blob.size) { $('j-recmsg').textContent = ''; return; }
    const p = prefs();
    try { await saveTake(blob, dur, `Jam: ${GENRES[p.style].name} in ${p.tonic}`); } catch { /* still playable below */ }
    const url = URL.createObjectURL(blob);
    $('j-take').innerHTML = `<audio controls src="${url}"></audio>`;
    $('j-recmsg').textContent = 'Listen back: is your timing with the drums, and do your notes land on the chords? The take is also kept in Tools, Record.';
  };
  rec.start(1000);
  S.rec = rec;
  $('j-rec').textContent = 'Stop recording';
  $('j-rec').classList.add('on');
  $('j-recmsg').textContent = 'Recording you and the backing. Headphones give the cleanest result.';
  if (!S.on) start();
}
function stopJamRec() {
  const r = S.rec; S.rec = null;
  if (r && r.state !== 'inactive') r.stop();
  $('j-rec').textContent = 'Record yourself';
  $('j-rec').classList.remove('on');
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
  p.family = inst === 'piano' ? 'gtr' : inst === 'guitar' ? 'keys' : null;
  p.chordSound = 'auto';
  p.follow = inst;
  save();
  if (S.on) { const C = chordInst(p, GENRES[p.style]); soundReady(C.voice, C.sound); }
  if (!S.on) draw();
}

export function refreshBacking() { if (!S.on) draw(); else drawMap(S.mapBar ?? null); }
export const jamFollows = () => prefs().follow;
