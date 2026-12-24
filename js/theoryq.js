// Music theory practice, Grades 1 to 5 (the topics of ABRSM's theory exams, in short multiple-choice questions).
import { data, save } from './store.js';
import { esc } from './draw.js';
import { clef as clefGlyph, acc as accGlyph } from './glyphs.js';
import { spellScale, parseNote } from './music.js';
import { makePiece, drawPiece, LADDER, pieceEvents } from './notation.js';
import { W, midiOf } from './theorywrite.js';
import { theoryNote, whyHtml } from './why.js';
import { play } from './ui.js';

const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const nm = (l, a) => LET[((l % 7) + 7) % 7] + ACC[a];

// ---------- the stave ----------
const G = 10; // gap between stave lines
const REF = { treble: 30, bass: 18, alto: 24, tenor: 22 }; // diatonic number of the bottom line
const SHARP_POS = [8, 5, 9, 6, 3, 7, 4], FLAT_POS = [4, 7, 3, 6, 2, 5, 1]; // treble positions (0 = bottom line)
export function stave(clef, { sig = 0, notes = [], minW = 0 } = {}) {
  const top = 50, bottom = top + 4 * G;
  const shift = clef === 'bass' ? -2 : 0;
  const ks = Math.abs(sig);
  const x0 = 46 + ks * 11;
  const W = Math.max(minW, x0 + Math.max(1, notes.length) * 46 + 20);
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="4" x2="${W - 4}" y1="${top + i * G}" y2="${top + i * G}" class="stl"/>`;
  s += clefGlyph(clef, 10, bottom, G);
  const yOf = pos => bottom - pos * (G / 2);
  for (let i = 0; i < ks; i++) s += accGlyph(sig > 0 ? 1 : -1, 46 + i * 11, yOf((sig > 0 ? SHARP_POS : FLAT_POS)[i] + shift), G);
  let lowY = 120;
  notes.forEach((n0, i) => {
    const x = x0 + 24 + i * 46;
    const group = n0.chord || [n0];
    const ps = group.map(n => n.d - REF[clef]);
    const lo = Math.min(...ps), hi = Math.max(...ps);
    for (let p = -2; p >= lo; p -= 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(p)}" y2="${yOf(p)}" class="stl"/>`;
    for (let p = 10; p <= hi; p += 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(p)}" y2="${yOf(p)}" class="stl"/>`;
    group.forEach((n, j) => {
      const pos = n.d - REF[clef], y = yOf(pos);
      // a note a step above its neighbour sits to the right of the stem
      const nx = group.some((m, k) => k !== j && m.d === n.d - 1 && j % 2 === 1) ? x + 12 : x;
      if (n.a !== undefined && n.a !== null && n.show) s += accGlyph(n.a, x - 16 - (group.length > 1 ? 8 * (j % 2) : 0), y, G);
      s += `<ellipse cx="${nx}" cy="${y}" rx="6.2" ry="4.4" transform="rotate(-20 ${nx} ${y})" class="sth ${n.cls || n0.cls || ''}"/>`;
      lowY = Math.max(lowY, y + 14);
    });
    if (n0.label) s += `<text x="${x}" y="${Math.max(bottom + 26, yOf(lo) + 22)}" class="stlab" text-anchor="middle">${n0.label}</text>`;
  });
  const H = Math.max(120, lowY + (notes.some(n => n.label) ? 20 : 0));
  return `<svg class="tstave" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stave">${s}</svg>`;
}

// ---------- keys ----------
const MAJ = { 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F♯', 7: 'C♯', '-1': 'F', '-2': 'B♭', '-3': 'E♭', '-4': 'A♭', '-5': 'D♭', '-6': 'G♭', '-7': 'C♭' };
const MIN = { 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯', 5: 'G♯', 6: 'D♯', 7: 'A♯', '-1': 'D', '-2': 'G', '-3': 'C', '-4': 'F', '-5': 'B♭', '-6': 'E♭', '-7': 'A♭' };
const MAXSIG = [0, 2, 3, 4, 5, 7];
function sigsFor(g, minor = false) {
  const out = [];
  for (let k = -7; k <= 7; k++) {
    if (g === 1 && !(k >= -1 && k <= 2)) continue;
    if (Math.abs(k) > MAXSIG[g]) continue;
    if (minor && g === 2 && !(k >= -1 && k <= 1)) continue;
    out.push(k);
  }
  return out;
}

// ---------- intervals ----------
const NUM = ['unison', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'];
const PERF = [0, 3, 4, 7];
const BASE = [0, 2, 4, 5, 7, 9, 11, 12];
function quality(n, semis) { // n: 0 = unison .. 7 = octave
  const d = semis - BASE[n];
  if (PERF.includes(n)) return { '-1': 'diminished', 0: 'perfect', 1: 'augmented' }[d];
  return { '-2': 'diminished', '-1': 'minor', 0: 'major', 1: 'augmented' }[d];
}

// ---------- terms ----------
const TERMS = [
  [1, 'allegro', 'quick, lively'], [1, 'andante', 'at a walking pace'], [1, 'adagio', 'slow'], [1, 'moderato', 'at a moderate speed'], [1, 'lento', 'slow'],
  [1, 'forte (f)', 'loud'], [1, 'piano (p)', 'quiet'], [1, 'mezzo forte (mf)', 'moderately loud'], [1, 'crescendo (cresc.)', 'gradually getting louder'], [1, 'diminuendo (dim.)', 'gradually getting quieter'],
  [1, 'legato', 'smoothly'], [1, 'staccato', 'detached'], [1, 'rallentando (rall.)', 'gradually getting slower'], [1, 'a tempo', 'back to the original speed'], [1, 'fine', 'the end'], [1, 'da capo (D.C.)', 'repeat from the beginning'],
  [2, 'accelerando (accel.)', 'gradually getting quicker'], [2, 'cantabile', 'in a singing style'], [2, 'dolce', 'sweetly'], [2, 'presto', 'fast'], [2, 'ritardando (rit.)', 'gradually getting slower'], [2, 'poco', 'a little'], [2, 'molto', 'much, very'], [2, 'più', 'more'], [2, 'meno', 'less'], [2, 'dal segno (D.S.)', 'repeat from the sign'],
  [3, 'grazioso', 'gracefully'], [3, 'maestoso', 'majestically'], [3, 'sostenuto', 'sustained'], [3, 'tranquillo', 'calmly'], [3, 'vivace', 'lively, quick'], [3, 'largo', 'slow, stately'], [3, 'con moto', 'with movement'], [3, 'sempre', 'always'], [3, 'subito', 'suddenly'], [3, 'senza', 'without'],
  [4, 'animato', 'animated, lively'], [4, 'giocoso', 'playful, merry'], [4, 'leggiero', 'lightly'], [4, 'pesante', 'heavy'], [4, 'scherzando', 'playfully'], [4, 'tenuto', 'held'], [4, 'rubato', 'with some freedom of time'], [4, 'morendo', 'dying away'], [4, 'sotto voce', 'in an undertone'],
  [5, 'affettuoso', 'tenderly'], [5, 'agitato', 'agitated'], [5, 'calando', 'getting softer and slower'], [5, 'doppio movimento', 'twice as fast'], [5, 'incalzando', 'getting quicker'], [5, 'lacrimoso', 'sadly'], [5, 'smorzando', 'dying away'], [5, 'stringendo', 'gradually getting faster'], [5, 'teneramente', 'tenderly'],
];

// ---------- question makers: each returns { topic, q, svg?, options, answer, why } ----------
export const T = {
  notes(g) {
    const clefs = g >= 5 ? ['treble', 'bass', 'alto', 'tenor'] : g >= 4 ? ['treble', 'bass', 'alto'] : ['treble', 'bass'];
    const clef = pick(clefs);
    const span = g === 1 ? [-1, 9] : g === 2 ? [-4, 12] : [-6, 14];
    const pos = span[0] + Math.floor(Math.random() * (span[1] - span[0] + 1));
    const d = REF[clef] + pos, l = d % 7;
    const a = g >= 2 && Math.random() < 0.35 ? pick([-1, 1]) : 0;
    const ans = nm(l, a);
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(nm(l + pick([-2, -1, 1, 2]), a === 0 ? 0 : pick([a, 0, -a])));
    return { topic: 'notes', notes: [{ d, a }], x: { l }, q: `Name this note (${clef} clef).`, svg: stave(clef, { notes: [{ d, a, show: a !== 0 }] }), options: shuffle([...opts]), answer: ans, why: `It is ${ans}${a ? '' : ''}, on the ${pos % 2 ? 'space' : 'line'} ${pos < 0 ? 'below' : pos > 8 ? 'above' : 'of'} the stave.` };
  },
  keys(g) {
    const minor = g >= 2 && Math.random() < 0.45;
    const k = pick(sigsFor(g, minor));
    const clef = pick(['treble', 'bass']);
    const tbl = minor ? MIN : MAJ;
    const ans = `${tbl[k]} ${minor ? 'minor' : 'major'}`;
    const pool = sigsFor(g, minor).filter(x => x !== k).map(x => `${tbl[x]} ${minor ? 'minor' : 'major'}`);
    if (minor) pool.push(`${MAJ[k]} major`); else if (g >= 2 && MIN[k]) pool.push(`${MIN[k]} minor`);
    const opts = [ans, ...shuffle([...new Set(pool)]).slice(0, 3)];
    const n = Math.abs(k);
    return { topic: 'keys', x: { k, minor, MAJ, MIN }, q: `Which ${minor ? 'minor' : 'major'} key has this key signature?`, svg: stave(clef, { sig: k }), options: shuffle(opts), answer: ans, why: n ? `${n} ${k > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''}: ${ans}${minor ? ` (the relative minor of ${MAJ[k]} major)` : ''}.` : `No sharps or flats: ${ans}.` };
  },
  intervals(g) {
    const clef = pick(['treble', 'bass']);
    let lowL, lowA = 0, n, semis;
    if (g <= 2) { // above the key note of a major key, number only
      const k = pick(sigsFor(g));
      const sc = spellScale(MAJ[k], 'major').map(parseNote);
      n = 1 + Math.floor(Math.random() * 7);
      const lo = sc[0], hi = sc[n % 7];
      lowL = lo.letter; lowA = lo.acc;
      const d = REF[clef] + ((lowL - REF[clef] % 7 + 7) % 7);
      const notes = [{ d, a: lowA, show: lowA !== 0 }, { d: d + n, a: hi.acc, show: hi.acc !== 0 }];
      const ans = NUM[n];
      return { topic: 'intervals', notes, x: { scale: spellScale(MAJ[k], 'major') }, q: `In ${MAJ[k]} major, what is the number of this interval?`, svg: stave(clef, { notes }), options: shuffle([ans, ...shuffle(NUM.slice(1).filter(x => x !== ans)).slice(0, 3)]), answer: ans, why: `Count the letter names from the lower note, including both: ${ans}.` };
    }
    const quals = g >= 4 ? ['major', 'minor', 'perfect', 'augmented', 'diminished'] : ['major', 'minor', 'perfect'];
    let q;
    do {
      n = 1 + Math.floor(Math.random() * 7);
      lowL = Math.floor(Math.random() * 7);
      lowA = Math.random() < 0.3 ? pick([-1, 1]) : 0;
      q = pick(quals.filter(x => (PERF.includes(n) ? ['perfect', 'augmented', 'diminished'] : ['major', 'minor', 'augmented', 'diminished']).includes(x)));
      const d = PERF.includes(n) ? { perfect: 0, augmented: 1, diminished: -1 }[q] : { major: 0, minor: -1, augmented: 1, diminished: -2 }[q];
      semis = BASE[n] + d;
    } while (Math.abs((NAT[lowL] + lowA + semis) - (NAT[(lowL + n) % 7] + (lowL + n >= 7 ? 12 : 0))) > 1);
    const hiA = NAT[lowL] + lowA + semis - (NAT[(lowL + n) % 7] + (lowL + n >= 7 ? 12 : 0));
    const d0 = REF[clef] + 1 + ((lowL - (REF[clef] + 1) % 7 + 7) % 7);
    const notes = [{ d: d0, a: lowA, show: lowA !== 0 }, { d: d0 + n, a: hiA, show: hiA !== 0 }];
    const ans = `${q} ${NUM[n]}`;
    const opts = new Set([ans]);
    while (opts.size < 4) {
      const n2 = Math.max(1, Math.min(7, n + pick(n === 7 ? [-2, -1, 0] : [-1, 0, 0, 1]))); // an octave has nothing above it, so look further down
      const q2 = pick(quals.filter(x => (PERF.includes(n2) ? ['perfect', 'augmented', 'diminished'] : ['major', 'minor', 'augmented', 'diminished']).includes(x)));
      opts.add(`${q2} ${NUM[n2]}`);
    }
    return { topic: 'intervals', notes, x: { low: nm(lowL, lowA), n }, q: 'Describe this interval.', svg: stave(clef, { notes }), options: shuffle([...opts]), answer: ans, why: `${nm(lowL, lowA)} up to ${nm(lowL + n, hiA)} is ${semis} semitones: a ${ans}.` };
  },
  values() {
    const V = [['semibreve', 8], ['dotted minim', 6], ['minim', 4], ['dotted crotchet', 3], ['crotchet', 2], ['quaver', 1], ['semiquaver', 0.5]];
    let a, b;
    do { a = pick(V); b = pick(V); } while (!(a[1] > b[1] && Number.isInteger(a[1] / b[1])));
    const ans = String(a[1] / b[1]);
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(String(Math.max(2, +ans + pick([-2, -1, 1, 2, 4]))));
    return { topic: 'values', x: { V, unit: b[1], name: b[0] }, q: `How many ${b[0]}s make one ${a[0]}?`, options: shuffle([...opts]), answer: ans, why: `A ${a[0]} lasts as long as ${ans} ${b[0]}s.` };
  },
  time(g) {
    const S = [['2/4', 'two crotchet'], ['3/4', 'three crotchet'], ['4/4', 'four crotchet']];
    if (g >= 2) S.push(['2/2', 'two minim'], ['3/2', 'three minim'], ['3/8', 'three quaver'], ['6/8', 'two dotted-crotchet'], ['9/8', 'three dotted-crotchet'], ['12/8', 'four dotted-crotchet']);
    if (g >= 3) S.push(['6/4', 'two dotted-minim'], ['6/16', 'two dotted-quaver']);
    if (g >= 5) S.push(['5/4', 'five crotchet'], ['7/8', 'seven quaver']);
    const [ts, beat] = pick(S);
    const ans = ts;
    const opts = [ans, ...shuffle(S.filter(x => x[0] !== ts).map(x => x[0])).slice(0, 3)];
    return { topic: 'time', x: { S }, q: `Which time signature has ${beat} beats in a bar?`, options: shuffle(opts), answer: ans, why: `${ts}: ${beat} beats in each bar${/\/8|6\/4|6\/16/.test(ts) && !['3/8', '7/8'].includes(ts) ? ' (compound time)' : ''}.` };
  },
  terms(g) {
    const pool = TERMS.filter(t => t[0] <= g);
    const [, it, en] = pick(pool);
    const opts = new Set([en]);
    while (opts.size < 4) opts.add(pick(pool)[2]);
    return { topic: 'terms', x: { pool }, q: `What does “${it}” mean?`, options: shuffle([...opts]), answer: en, why: `${it}: ${en}.` };
  },
  degrees(g) {
    const NAMES = ['tonic', 'supertonic', 'mediant', 'subdominant', 'dominant', 'submediant', 'leading note'];
    const k = pick(sigsFor(g));
    const sc = spellScale(MAJ[k], 'major');
    const i = Math.floor(Math.random() * 7);
    const ans = sc[i];
    const opts = [ans, ...shuffle(sc.filter(x => x !== ans)).slice(0, 3)];
    return { topic: 'degrees', x: { sc, key: MAJ[k] }, q: `In ${MAJ[k]} major, which note is the ${NAMES[i]}?`, options: shuffle(opts), answer: ans, why: `The ${NAMES[i]} is degree ${i + 1} of the scale: ${ans}.` };
  },
  chords(g) {
    if (g >= 5 && Math.random() < 0.35) {
      const C = [['V – I', 'perfect'], ['IV – I', 'plagal'], ['I – V (or II – V, IV – V)', 'imperfect'], ['V – VI', 'interrupted']];
      const [prog, ans] = pick(C);
      return { topic: 'chords', x: { C }, q: `Which cadence is ${prog}?`, options: shuffle(C.map(c => c[1])), answer: ans, why: `${prog} is a ${ans} cadence.` };
    }
    const k = pick(sigsFor(g));
    const sc = spellScale(MAJ[k], 'major');
    const chords = g >= 5 ? [0, 1, 3, 4] : [0];
    const deg = pick(chords);
    const tri = j => [sc[j % 7], sc[(j + 2) % 7], sc[(j + 4) % 7]].join(' ');
    const ans = tri(deg);
    const opts = new Set([ans]);
    for (const j of shuffle([0, 1, 2, 3, 4, 5, 6])) { if (opts.size < 4) opts.add(tri(j)); }
    const R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return { topic: 'chords', x: { sc, key: MAJ[k] }, q: g >= 5 ? `Which notes make chord ${R[deg]} in ${MAJ[k]} major?` : `Which notes make the tonic triad of ${MAJ[k]} major?`, options: shuffle([...opts]), answer: ans, why: `Root, 3rd and 5th from ${sc[deg]}: ${ans}.` };
  },
};

// ---------- more question makers (scales, transposing, ornaments, instruments, a score, and Grades 6 to 8) ----------
const R7 = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const keyFor = (g, minor = false) => { const k = pick(sigsFor(Math.min(g, 5), minor)); return { k, tonic: (minor ? MIN : MAJ)[k], minor }; };
// diatonic number for a spelt note in an octave
const dOf = (name, oct) => parseNote(name).letter + 7 * oct;
const ORN = [['trill (tr)', 'rapid alternation of the written note and the note above'], ['upper mordent', 'the written note, the note above, then the written note again, quickly'], ['lower mordent', 'the written note, the note below, then the written note again, quickly'], ['turn', 'the note above, the written note, the note below, the written note'], ['acciaccatura', 'a crushed grace note, played as quickly as possible'], ['appoggiatura', 'a leaning grace note that takes part of the main note’s value']];
const INSTR = [
  [4, 'Which family does the oboe belong to?', 'woodwind', ['brass', 'strings', 'percussion']],
  [4, 'Which family does the French horn belong to?', 'brass', ['woodwind', 'strings', 'percussion']],
  [4, 'Which clef does the viola mostly read?', 'alto clef', ['treble clef', 'bass clef', 'tenor clef']],
  [4, 'Which clef does the cello use for its higher notes (besides treble)?', 'tenor clef', ['alto clef', 'bass clef only', 'percussion clef']],
  [4, 'Which of these is a transposing instrument?', 'clarinet in B♭', ['flute', 'violin', 'trombone']],
  [4, 'Which is the lowest-sounding string instrument of the orchestra?', 'double bass', ['cello', 'viola', 'harp']],
  [4, 'What does “pizz.” tell a string player to do?', 'pluck the string', ['use the bow', 'play muted', 'play near the bridge']],
  [4, 'What does “arco” mean?', 'play with the bow', ['pluck the string', 'very loud', 'with a mute']],
  [5, 'A clarinet in B♭ sounds…', 'a major 2nd lower than written', ['as written', 'a perfect 5th lower than written', 'an octave higher than written']],
  [5, 'A horn in F sounds…', 'a perfect 5th lower than written', ['a major 2nd lower than written', 'as written', 'an octave lower than written']],
  [5, 'Which instrument has a double reed?', 'bassoon', ['clarinet', 'flute', 'saxophone']],
  [5, 'What does “con sord.” mean?', 'with a mute', ['without a mute', 'with the bow', 'sustained']],
  [5, 'Which of these is an untuned percussion instrument?', 'snare drum', ['timpani', 'xylophone', 'glockenspiel']],
  [5, 'Which brass instrument uses a slide?', 'trombone', ['trumpet', 'tuba', 'French horn']],
  [6, 'The double bass sounds…', 'an octave lower than written', ['as written', 'an octave higher than written', 'a 5th lower than written']],
  [6, 'The piccolo sounds…', 'an octave higher than written', ['as written', 'an octave lower than written', 'a 4th higher than written']],
  [7, 'A trumpet in B♭ sounds…', 'a major 2nd lower than written', ['as written', 'a minor 3rd higher than written', 'a perfect 4th lower than written']],
  [7, 'A clarinet in A sounds…', 'a minor 3rd lower than written', ['a major 2nd lower than written', 'as written', 'a major 6th lower than written']],
];
const TERMS2 = [[6, 'attacca', 'go straight on to the next movement'], [6, 'ad libitum (ad lib.)', 'at the performer’s choice'], [6, 'mesto', 'sad'], [6, 'perdendosi', 'dying away'], [6, 'sonoro', 'resonant'], [7, 'lusingando', 'coaxing, intimately'], [7, 'tre corde', 'release the soft pedal'], [7, 'una corda', 'use the soft pedal'], [7, 'loco', 'at the normal pitch'], [8, 'lunga', 'long'], [8, 'slentando', 'gradually getting slower'], [8, 'ritenuto (riten.)', 'held back (slower at once)'], [6, 'lent (French)', 'slow'], [6, 'vite (French)', 'quick'], [6, 'langsam (German)', 'slow'], [6, 'schnell (German)', 'fast'], [7, 'cédez (French)', 'give way, slow down'], [7, 'mässig (German)', 'at a moderate speed'], [8, 'innig (German)', 'heartfelt'], [8, 'bewegt (German)', 'with movement']];

Object.assign(T, {
  scales(g) {
    const types = g === 1 ? ['major'] : ['major', 'harmonic', 'melodic', 'natural'];
    const type = pick(types), minor = type !== 'major';
    const { tonic } = keyFor(g, minor);
    const up = spellScale(tonic, type);
    const right = [...up, up[0]].join(' ');
    const wrong = new Set();
    const alt = (i, d) => { const c = [...up]; const p = parseNote(c[i]); c[i] = nm(p.letter, Math.max(-2, Math.min(2, p.acc + d))); return [...c, c[0]].join(' '); };
    if (type === 'harmonic') wrong.add([...spellScale(tonic, 'natural'), up[0]].join(' '));
    if (type === 'melodic') wrong.add([...spellScale(tonic, 'harmonic'), up[0]].join(' '));
    if (type === 'natural') wrong.add([...spellScale(tonic, 'harmonic'), up[0]].join(' '));
    while (wrong.size < 3) { const w = alt(1 + Math.floor(Math.random() * 6), pick([-1, 1])); if (w !== right) wrong.add(w); }
    const name = `${tonic} ${type === 'major' ? 'major' : `${type} minor`}`;
    return { topic: 'scales', q: `Which is ${name}, going up?`, options: shuffle([right, ...[...wrong].slice(0, 3)]), answer: right, why: type === 'harmonic' ? `${name}: the 7th note is raised going up and coming down.` : type === 'melodic' ? `${name}: the 6th and 7th are raised going up (and lowered coming down).` : `${name}: ${right}.` };
  },
  transpose(g) {
    if (g <= 2) {
      const Qs = [['Middle C in the treble clef is on…', 'the first ledger line below the stave', ['the bottom line', 'the first ledger line above the stave', 'the third space']], ['Middle C in the bass clef is on…', 'the first ledger line above the stave', ['the top line', 'the first ledger line below the stave', 'the second space']], ['Written an octave higher, a note moves…', 'up seven letter names (to the same letter)', ['up one line', 'up eight lines', 'to the next space']]];
      const [q, a, w] = pick(Qs);
      return { topic: 'transpose', q, options: shuffle([a, ...w]), answer: a, why: a + '.' };
    }
    const ivs = g >= 5 ? [['a major 2nd', 1, 2], ['a minor 3rd', 2, 3], ['a perfect 4th', 3, 5], ['a perfect 5th', 4, 7], ['an octave', 7, 12]] : g === 4 ? [['a major 2nd', 1, 2], ['an octave', 7, 12], ['a perfect 5th', 4, 7]] : [['an octave', 7, 12], ['a major 2nd', 1, 2]];
    const [iname, steps, semis] = pick(ivs), down = Math.random() < 0.4;
    let l, a, l2, a2;
    do { l = Math.floor(Math.random() * 7); a = Math.random() < 0.3 ? pick([-1, 1]) : 0; l2 = down ? l - steps : l + steps; a2 = (NAT[l] + a + (down ? -semis : semis)) - (NAT[((l2 % 7) + 7) % 7] + 12 * Math.floor(l2 / 7)); } while (Math.abs(a2) > 1);
    const ans = nm(l2, a2), opts = new Set([ans]);
    while (opts.size < 4) opts.add(nm(l2 + pick([-1, 0, 1]), pick([-1, 0, 1])));
    const inst = g >= 5 && semis === 2 && down ? 'A clarinet in B♭ sounds a major 2nd lower than written. ' : '';
    return { topic: 'transpose', q: `${inst}Transpose ${nm(l, a)} ${down ? 'down' : 'up'} ${iname}. Which note do you write?`, options: shuffle([...opts]), answer: ans, why: `${nm(l, a)} ${down ? 'down' : 'up'} ${iname} is ${ans}: count ${steps + 1} letter names, then check the semitones (${semis}).` };
  },
  ornaments() {
    const [name, what] = pick(ORN);
    return { topic: 'ornaments', q: `What is a ${name}?`, options: shuffle([what, ...shuffle(ORN.filter(o => o[1] !== what)).slice(0, 3).map(o => o[1])]), answer: what, why: `A ${name}: ${what}.` };
  },
  instruments(g) {
    const [, q, a, w] = pick(INSTR.filter(x => x[0] <= g));
    return { topic: 'instruments', q, options: shuffle([a, ...w]), answer: a, why: a[0].toUpperCase() + a.slice(1) + '.' };
  },
  score(g) {
    const k = pick(['C major', 'G major', 'F major', 'D major', ...(g >= 2 ? ['A minor', 'E minor', 'D minor'] : []), ...(g >= 3 ? ['B♭ major', 'A major', 'G minor'] : []), ...(g >= 4 ? ['E♭ major', 'E major', 'B minor', 'C minor'] : [])]);
    const L = { ...LADDER[Math.min(g, 5)], hands: 'one', bars: 4 };
    const p = makePiece({ key: k, grade: Math.min(g, 5), inst: 'piano', ladder: L });
    const ev = p.bars.flat().filter(e => !e.rest);
    const hi = ev.reduce((a, e) => (e.midi > a.midi ? e : a)), lo = ev.reduce((a, e) => (e.midi < a.midi ? e : a));
    const last = ev[ev.length - 1];
    const Qs = [
      () => ({ q: 'What key is this melody in?', a: k, w: shuffle(['C major', 'G major', 'F major', 'D major', 'A minor', 'E minor', 'D minor', 'B♭ major', 'A major', 'G minor'].filter(x => x !== k && sigOf(...x.split(' ').map((v, i) => (i ? v === 'minor' : v))) !== sigOf(...k.split(' ').map((v, i) => (i ? v === 'minor' : v))))).slice(0, 3), why: `The key signature and the last note (${last.name}) point to ${k}.` }),
      () => ({ q: 'What is the highest note?', a: hi.name, w: shuffle([...new Set(ev.map(e => e.name))].filter(x => x !== hi.name)).slice(0, 3), why: `The highest note is ${hi.name}.` }),
      () => ({ q: 'What is the lowest note?', a: lo.name, w: shuffle([...new Set(ev.map(e => e.name))].filter(x => x !== lo.name)).slice(0, 3), why: `The lowest note is ${lo.name}.` }),
      () => ({ q: 'How many beats are in each bar?', a: String(p.m.beats), w: ['2', '3', '4', '6'].filter(x => x !== String(p.m.beats)).slice(0, 3), why: `${p.time}: ${p.m.beats} beats in a bar.` }),
      () => ({ q: 'The last note is which degree of the scale?', a: last.name === p.key.tonic ? 'the tonic (1st)' : 'not the tonic', w: [last.name === p.key.tonic ? 'not the tonic' : 'the tonic (1st)', 'the leading note (7th)', 'the subdominant (4th)'].filter((x, i, a) => a.indexOf(x) === i && x !== (last.name === p.key.tonic ? 'the tonic (1st)' : 'not the tonic')), why: `It ends on ${last.name}; the tonic of ${k} is ${p.key.tonic}.` }),
    ];
    let o; do { o = pick(Qs)(); } while (o.w.length < 2);
    return { topic: 'score', piece: p, q: `Music in context. ${o.q}`, score: drawPiece(p, { barsPerLine: 2, width: 340 }), options: shuffle([o.a, ...o.w.slice(0, 3)]), answer: o.a, why: o.why };
  },
  harmony(g) {
    const minor = g >= 7 && Math.random() < 0.4;
    let tonic; do { ({ tonic } = keyFor(5, minor)); } while (Math.abs(sigOf(tonic, minor)) > 4);
    const sc = spellScale(tonic, minor ? 'harmonic' : 'major');
    const deg = pick(minor ? [0, 3, 4, 5] : [0, 1, 3, 4, 5]), inv = pick([0, 1, 2, ...(g >= 6 ? [1] : [])]);
    const seventh = g >= 6 && deg === 4 && Math.random() < 0.35;
    const tones = [0, 2, 4, ...(seventh ? [6] : [])].map(t => sc[(deg + t) % 7]);
    const inv2 = seventh ? Math.min(inv, 3) : inv;
    const order = [...tones.slice(inv2), ...tones.slice(0, inv2)];
    // close position, from the bass up
    let d = dOf(order[0], 3); if (d - 18 > 4) d -= 7; const chord = [];
    order.forEach((n, i) => { if (i) { let dd = dOf(n, 1); while (dd <= d) dd += 7; d = dd; } chord.push({ d, a: parseNote(n).acc, show: parseNote(n).acc !== parseNote(spellScale(tonic, minor ? 'natural' : 'major')[sc.indexOf(n)]).acc }); });
    const lab = `${R7[deg]}${seventh ? '7' : ''}${'abcd'[inv2]}`;
    const opts = new Set([lab]);
    while (opts.size < 4) opts.add(`${R7[pick(minor ? [0, 3, 4, 5] : [0, 1, 3, 4, 5])]}${seventh && Math.random() < 0.5 ? '7' : ''}${'abc'[Math.floor(Math.random() * 3)]}`);
    const FIG = seventh ? ['7', '6/5', '4/3', '4/2'][inv2] : ['5/3', '6 (6/3)', '6/4'][inv2];
    return { topic: 'harmony', notes: [{ chord }], q: `Name this chord in ${tonic} ${minor ? 'minor' : 'major'} (a = root position, b = first inversion, c = second${seventh ? ', d = third' : ''}).`, svg: stave('bass', { sig: sigOf(tonic, minor), notes: [{ chord }] }), options: shuffle([...opts]), answer: lab, why: `${order.join(' ')} from the bass: chord ${R7[deg]}${seventh ? '7' : ''} (${tones.join(' ')}) with ${order[0]} in the bass, so ${lab}; figures ${FIG}.` };
  },
  figured(g) {
    const F = [['6/3 (or just 6)', 'first inversion'], ['6/4', 'second inversion'], ['5/3 (often no figure)', 'root position'], ['7', 'root-position seventh chord'], ['6/5', 'first-inversion seventh'], ['4/3', 'second-inversion seventh'], ['4/2 (or 2)', 'third-inversion seventh'], ['a sharp on its own', 'raise the 3rd above the bass'], ['a dash after a figure', 'keep that note sounding'], ['6/4 then 5/3 over the same bass', 'a cadential 6/4 resolving to V']];
    const pool = g >= 7 ? F : F.slice(0, 7);
    const [fig, mean] = pick(pool);
    return { topic: 'figured', q: `In figured bass, what does ${fig} mean?`, options: shuffle([mean, ...shuffle(pool.filter(x => x[1] !== mean)).slice(0, 3).map(x => x[1])]), answer: mean, why: `${fig}: ${mean}.` };
  },
  cadences(g) {
    const C = [['Ic – V – I', 'perfect (with a cadential 6/4)'], ['IIb – V – I', 'perfect'], ['IV – I', 'plagal'], ['I – V', 'imperfect'], ['V – VI', 'interrupted'], ...(g >= 7 ? [['IVb – V in a minor key', 'Phrygian (imperfect)']] : [])];
    const [prog, ans] = pick(C);
    return { topic: 'cadences', q: `Which cadence is ${prog}?`, options: shuffle([ans, ...shuffle(C.filter(c => c[1] !== ans)).slice(0, 3).map(c => c[1])]), answer: ans, why: `${prog}: ${ans}.` };
  },
  modulation(g) {
    const k = pick([0, 1, 2, -1, -2, -3, 3]), minor = Math.random() < 0.3;
    const home = minor ? `${MIN[k]} minor` : `${MAJ[k]} major`;
    const rel = minor ? [['the relative major', `${MAJ[k]} major`], ['the dominant (minor)', `${MIN[k + 1]} minor`], ['the subdominant (minor)', `${MIN[k - 1]} minor`]]
      : [['the dominant', `${MAJ[k + 1]} major`], ['the subdominant', `${MAJ[k - 1]} major`], ['the relative minor', `${MIN[k]} minor`], ['the relative minor of the dominant', `${MIN[k + 1]} minor`]];
    const [what, ans] = pick(rel.filter(r => !r[1].includes('undefined')));
    const others = [`${MAJ[k + 2]} major`, `${MIN[k - 1]} minor`, `${MAJ[k - 1]} major`, `${MIN[k + 1]} minor`, `${MAJ[k]} major`, `${MIN[k]} minor`].filter(x => x !== ans && x !== home && !x.includes('undefined'));
    return { topic: 'modulation', q: `A piece in ${home} modulates to ${what}. Which key is that?`, options: shuffle([ans, ...shuffle([...new Set(others)]).slice(0, 3)]), answer: ans, why: `${what[0].toUpperCase() + what.slice(1)} of ${home} is ${ans}.` };
  },
  chromatic() {
    const C = [['the Neapolitan 6th in C minor', 'F A♭ D♭ (♭II in first inversion)', ['F A♭ D', 'G B♭ D♭', 'F A D♭']], ['the Neapolitan 6th in A minor', 'D F B♭ (♭II in first inversion)', ['D F B', 'D F♯ B♭', 'C E♭ B♭']], ['an Italian augmented 6th in A minor', 'F A D♯', ['F A D', 'F A♭ D♯', 'F♯ A D♯']], ['a diminished 7th on the leading note of A minor', 'G♯ B D F', ['G B D F', 'G♯ B D♯ F', 'G♯ B♯ D F']], ['a diminished 7th on the leading note of C minor', 'B D F A♭', ['B D F A', 'B♭ D F A♭', 'B D♯ F A♭']], ['a German augmented 6th in C minor', 'A♭ C E♭ F♯', ['A♭ C E♭ F', 'A C E♭ F♯', 'A♭ C♯ E♭ F♯']]];
    const [q, a, w] = pick(C);
    return { topic: 'chromatic', q: `Which notes make ${q}?`, options: shuffle([a, ...w]), answer: a, why: `${q[0].toUpperCase() + q.slice(1)}: ${a}.` };
  },
});
// terms from Grade 6 add a few more, including French and German
const termsBase = T.terms;
T.terms = g => {
  if (g < 6 || Math.random() < 0.5) return termsBase(Math.min(g, 5));
  const pool = TERMS2.filter(t => t[0] <= g);
  const [, it, en] = pick(pool), opts = new Set([en]);
  while (opts.size < 4) opts.add(pick([...pool, ...TERMS.slice(30)])[2]);
  return { topic: 'terms', q: `What does “${it}” mean?`, options: shuffle([...opts]), answer: en, why: `${it}: ${en}.` };
};
for (const k of ['notes', 'keys', 'intervals', 'degrees', 'chords']) { const f = T[k]; T[k] = g => f(Math.min(g, 5)); }

// [name, first grade, last grade]
export const TOPICS = {
  notes: ['Note names and clefs', 1, 8], values: ['Note values and rests', 1, 8], time: ['Time signatures', 1, 8], keys: ['Key signatures', 1, 8],
  scales: ['Scales', 1, 8], intervals: ['Intervals', 1, 8], chords: ['Triads and chords', 1, 5], degrees: ['Scale degrees', 4, 8], transpose: ['Transposing', 1, 8],
  terms: ['Terms and signs', 1, 8], ornaments: ['Ornaments', 4, 8], instruments: ['Instruments', 4, 8], score: ['Music in context', 1, 8],
  harmony: ['Chords and inversions', 6, 8], figured: ['Figured bass', 6, 8], cadences: ['Cadences', 5, 8], modulation: ['Modulation', 7, 8], chromatic: ['Chromatic chords', 8, 8],
};
// ---------- sounds: what each question sounds like (some only after you answer, so they do not give it away) ----------
const seq = (ms, step = 0.6, d = 0.55) => ms.map((m, i) => ({ t: i * step, m, d }));
const fromNotes = notes => notes.flatMap((n, i) => (n.chord ? [{ t: i * 1.1, m: n.chord.map(c => midiOf(c.d, c.a || 0)), d: 1 }] : [{ t: i * 0.6, m: midiOf(n.d, n.a || 0), d: 0.55 }]));
const scaleMidis = (tonic, type) => { const names = spellScale(tonic, type); let last = 59; return [...names, names[0]].map((n, i) => { const p = parseNote(n); let m = 12 * 4 + NAT[p.letter] + p.acc + 12; while (m <= last && i) m += 12; if (!i) m = 60 + ((NAT[p.letter] + p.acc) % 12 + 12) % 12; last = m; return m; }); };
const CAD = { 'perfect': [[55, 59, 62, 67], [48, 60, 64, 67]], 'plagal': [[53, 60, 65, 69], [48, 60, 64, 67]], 'imperfect': [[48, 60, 64, 67], [43, 59, 62, 67]], 'interrupted': [[43, 59, 62, 65], [45, 60, 64, 69]], 'perfect (with a cadential 6/4)': [[43, 60, 64, 67], [43, 59, 62, 65], [48, 60, 64, 67]], 'Phrygian (imperfect)': [[48, 57, 63, 69], [50, 57, 62, 66]] };
function addSound(q, g) {
  if (q.sound || q.written) return q;
  const t = q.topic;
  if (q.notes) q.sound = () => fromNotes(q.notes);
  if (t === 'keys' || t === 'scales') { const m = q.answer.match(/^(\S+) (major|minor|harmonic minor|melodic minor|natural minor)/); if (m) { q.sound = () => seq(scaleMidis(m[1], m[2] === 'major' ? 'major' : m[2] === 'minor' ? 'harmonic' : m[2].split(' ')[0]), 0.32, 0.3); q.soundAfter = true; } }
  if (t === 'intervals' && q.notes) { const [a, b] = q.notes.map(n => midiOf(n.d, n.a || 0)); q.sound = () => [{ t: 0, m: a, d: 0.6 }, { t: 0.7, m: b, d: 0.6 }, { t: 1.5, m: [a, b], d: 1.1 }]; }
  if ((t === 'chords' || t === 'cadences') && CAD[q.answer]) q.sound = () => CAD[q.answer].map((c, i) => ({ t: i * 1.1, m: c, d: 1 }));
  if (t === 'chords' && !CAD[q.answer] && /^[A-G]/.test(q.answer)) { const ms = scaleMidis(q.answer.split(' ')[0], 'major'); q.sound = () => [{ t: 0, m: [ms[0], ms[2], ms[4]], d: 1.2 }]; q.soundAfter = true; }
  if (t === 'score' && q.piece) q.sound = () => pieceEvents(q.piece, 84).ev;
  return q;
}
// some questions in these topics are written on the stave, as in the exam
const WRITE = { notes: [g => W.note(g), 0.4, 1], intervals: [g => W.interval(g), 0.4, 3], scales: [g => W.scale(g), 0.45, 1], time: [g => W.bars(g), 0.45, 1] };
export const topicsFor = g => Object.keys(TOPICS).filter(t => TOPICS[t][1] <= g && g <= TOPICS[t][2]);
export const MARKS = { max: g => (g <= 5 ? 75 : 100), pass: g => (g <= 5 ? 50 : 66), merit: g => (g <= 5 ? 60 : 80), dist: g => (g <= 5 ? 68 : 90), mins: g => (g <= 3 ? 90 : g <= 5 ? 120 : 180) };
export function makeQ(topic, g, { written = true } = {}) {
  const w = WRITE[topic];
  const q = written && w && g >= w[2] && Math.random() < w[1] ? w[0](g) : T[topic](g);
  q.topic = topic; q.done = false;
  return addSound(q, g);
}

// ---------- the page ----------
const st = () => (data.theory ||= { grade: 0, topic: 'mixed', stats: {} });
let Q = null, session = { n: 0, ok: 0 };
function next() {
  const th = st(), g = th.grade || 1;
  const avail = topicsFor(g);
  let topic = th.topic !== 'mixed' && avail.includes(th.topic) ? th.topic : null;
  if (!topic) { // weaker topics come up more often
    const w = avail.map(t => { const s = th.stats[`${g}:${t}`]; return s ? 1 + 2 * (1 - s.ok / s.n) : 1.5; });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    topic = avail[w.findIndex(x => (r -= x) <= 0)] || avail[0];
  }
  Q = makeQ(topic, g);
}

export function renderTheory(el, inst, examGrade, opts = {}) {
  const th = st();
  if (!th.grade) th.grade = Math.max(1, Math.min(5, examGrade || 1));
  if (opts.grade) th.grade = opts.grade;
  const g = th.grade;
  if (!Q || Q.g !== g) { next(); Q.g = g; }
  const avail = topicsFor(g);
  const stat = t => th.stats[`${g}:${t}`];
  el.innerHTML = `<div class="card theory">
    <div class="thhead"><label>Theory grade <select id="th-grade">${[1, 2, 3, 4, 5, 6, 7, 8].map(x => `<option value="${x}" ${x === g ? 'selected' : ''}>Grade ${x}</option>`).join('')}</select></label>
    <label>Topic <select id="th-topic"><option value="mixed">Mixed (weaker topics more often)</option>${avail.map(t => `<option value="${t}" ${th.topic === t ? 'selected' : ''}>${TOPICS[t][0]}</option>`).join('')}</select></label></div>
    <p class="small">${inst === 'piano' ? 'ABRSM asks for Grade 5 Theory (or Practical Musicianship or a jazz grade) before you take piano Grade 6, 7 or 8. ' : ''}Short questions on the topics of ABRSM's theory grades.</p>
    <div class="thq"><p class="thask">${esc(Q.q)}</p>${Q.svg || ''}${Q.score ? `<div class="scorewrap">${Q.score}</div>` : ''}
    ${Q.written ? `<div id="th-write" class="${Q.done ? (Q.chosen === 'ok' ? 'wok' : 'wbad') : ''}"></div>${Q.done ? '' : '<div class="btns"><button id="th-check" class="primary" disabled>Check</button></div>'}`
      : `<div class="thopts">${Q.options.map((o, i) => `<button data-o="${i}" class="${Q.done ? (o === Q.answer ? 'ok' : o === Q.chosen ? 'bad' : '') : ''}" ${Q.done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`}
    ${Q.sound && (!Q.soundAfter || Q.done) ? '<div class="btns"><button id="th-hear" class="hear">▶ Hear it</button></div>' : ''}
    ${Q.done ? `<p class="feedback ${Q.chosen === Q.answer ? 'good' : 'bad'}">${Q.chosen === Q.answer ? 'Right. ' : 'Not quite. '}${esc(Q.why)}${whyHtml(theoryNote(Q, Q.chosen))}</p>${Q.written && Q.chosen !== Q.answer && Q.answerSvg ? `<div class="wstave wanswer"><p class="small">The answer:</p>${Q.answerSvg()}</div>` : ''}<div class="btns"><button id="th-next" class="primary">Next question</button></div>` : ''}</div>
    <p class="small">This session: ${session.ok} of ${session.n} right.</p></div>
    <div class="card"><h2>How you're doing at Grade ${g}</h2><ul class="thstats">${avail.map(t => { const s = stat(t); const pct = s ? Math.round((100 * s.ok) / s.n) : null; return `<li><span>${TOPICS[t][0]}</span><i><b style="width:${pct ?? 0}%"></b></i><small>${s ? `${pct}% of ${s.n}` : 'not tried'}</small></li>`; }).join('')}</ul></div>`;
  if (Q.written) Q.write(el.querySelector('#th-write'), ok => { const c = el.querySelector('#th-check'); if (c) c.disabled = Q.chosen == null; void ok; });
  el.onchange = e => {
    if (e.target.id === 'th-grade') { th.grade = +e.target.value; th.topic = 'mixed'; Q = null; save(); renderTheory(el, inst, examGrade, { ...opts, grade: 0 }); }
    if (e.target.id === 'th-topic') { th.topic = e.target.value; save(); next(); Q.g = g; renderTheory(el, inst, examGrade, { ...opts, grade: 0 }); }
  };
  el.onclick = e => {
    if (e.target.id === 'th-hear') { play(Q.sound(), { voice: 'piano' }); return; }
    const b = e.target.closest('[data-o]') || (e.target.id === 'th-check' ? e.target : null);
    if (b && !Q.done) {
      if (!Q.written) Q.chosen = Q.options[+b.dataset.o];
      Q.done = true;
      const k = `${g}:${Q.topic}`, s = (th.stats[k] ||= { ok: 0, n: 0 });
      s.n++; session.n++;
      if (Q.chosen === Q.answer) { s.ok++; session.ok++; }
      save(); renderTheory(el, inst, examGrade, { ...opts, grade: 0 });
      return;
    }
    if (e.target.id === 'th-next') { next(); Q.g = g; renderTheory(el, inst, examGrade, { ...opts, grade: 0 }); }
  };
}

// Number of sharps (positive) or flats (negative) in a key, e.g. sigOf('E♭', false) = -3.
export function sigOf(tonic, minor) {
  const t = minor ? MIN : MAJ;
  const k = Object.keys(t).find(x => t[x] === tonic);
  return k === undefined ? 0 : +k;
}
