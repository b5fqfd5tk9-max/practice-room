// Says what a wrong answer was, next to the right one: "Major 3rd is 4 semitones: 1 wider than what you heard."
// {braces} mark the musical terms, shown in the app's gold (.term). Returns '' when there is nothing certain to say.
import { parseNote, spellScale } from './music.js';
import { esc } from './draw.js';

const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const mod = (n, m) => ((n % m) + m) % m;
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const an = w => (/^[aeiou]/i.test(w) ? 'an' : 'a');
// a letter and pitch class above a note, spelled on the right letter
function above(note, letters, semis) {
  const p = parseNote(note), l = mod(p.letter + letters, 7);
  let d = mod(p.pc + semis - NAT[l], 12);
  if (d > 6) d -= 12;
  return Math.abs(d) > 2 ? '' : LET[l] + ACC[d];
}

// ---------- aural ----------
const SEMIS = { 'Minor 2nd': 1, 'Major 2nd': 2, 'Minor 3rd': 3, 'Major 3rd': 4, 'Perfect 4th': 5, Tritone: 6, 'Perfect 5th': 7, 'Minor 6th': 8, 'Major 6th': 9, 'Minor 7th': 10, 'Major 7th': 11, Octave: 12 };
const ROMAN = { I: [0, 3], IV: [3, 3], V: [4, 3], V7: [4, 4], vi: [5, 3], Ib: [0, 3], Ic: [0, 3] };
const BASS = { I: 0, IV: 0, V: 0, V7: 0, vi: 0, Ib: 1, Ic: 2 };
const CADENCE = { Perfect: 'goes V – I', Imperfect: 'ends on V', Interrupted: 'goes V – vi', Plagal: 'goes IV – I' };
const BEATS = { '2 time': 'every 2 beats', '3 time': 'every 3 beats', '4 time': 'every 4 beats' };
export function auralNote(id, q, given) {
  const want = q.correct;
  if (given === want) return '';
  if (id === 'intervals') {
    const d = SEMIS[given] - SEMIS[want];
    return `You chose {${given.toLowerCase()}}: ${many(SEMIS[given], 'semitone')}, which is ${Math.abs(d)} ${d > 0 ? 'wider' : 'narrower'} than the {${want.toLowerCase()}} you heard.`;
  }
  if (id === 'chords') {
    const sc = spellScale(q.key.tonic, 'major'), notes = c => Array.from({ length: ROMAN[c][1] }, (_, i) => sc[(ROMAN[c][0] + 2 * i) % 7]);
    const has = c => `{${notes(c).join(' ')}}`, inv = ['in root position', 'in first inversion', 'in second inversion'];
    if (ROMAN[given].join() === ROMAN[want].join()) return `The right chord, but {${given}} is ${inv[BASS[given]]}, with {${notes(given)[BASS[given]]}} in the bass; you heard {${notes(want)[BASS[want]]}} in the bass.`;
    return `{${given}} has the notes ${has(given)}; you heard ${has(want)}${BASS[want] ? `, with {${notes(want)[BASS[want]]}} in the bass` : ''}.`;
  }
  if (id === 'cadence') return `${an(given) === 'an' ? 'An' : 'A'} {${given.toLowerCase()}} cadence ${CADENCE[given]}; this one ${CADENCE[want].replace('goes', 'went').replace('ends', 'ended')}.`;
  if (id === 'modulation') {
    const k = q.key, to = { Dominant: [4, 7, k.minor], Subdominant: [3, 5, k.minor], 'Relative minor': [5, 9, true], 'Relative major': [2, 3, false] }[given];
    const n = above(k.tonic, to[0], to[1]);
    return n ? `The {${given.toLowerCase()}} of ${k.tonic} ${k.minor ? 'minor' : 'major'} would be {${n} ${to[2] ? 'minor' : 'major'}}.` : '';
  }
  if (id === 'majmin') {
    const t = q.key.tonic, maj = above(t, 2, 4), min = above(t, 2, 3), minor = given === 'Minor';
    return maj && min ? `In {${t} ${given.toLowerCase()}} the 3rd above the key note would be {${minor ? min : maj}}; you heard {${minor ? maj : min}}.` : '';
  }
  if (id === 'metre') {
    if (given === '6/8') return '{6/8} has two beats in a bar, each dividing into three; here the beats divided into two.';
    if (want === '6/8') return `In {${given}} the beats divide into two; here there were two beats in a bar, each dividing into {three}.`;
    return `In {${given}} the strong beat comes ${BEATS[given]}; here it came ${BEATS[want]}.`;
  }
  if (id === 'change') {
    const [p, k] = given.toLowerCase().split(' · '), [p2, k2] = want.toLowerCase().split(' · ');
    if (!k) return `You said the {${p}}; the change was near the {${p2}}.`;
    if (p === p2) return `The right place, but the {${k2}} changed, not the {${k}}.`;
    if (k === k2) return `You were right that the {${k}} changed, but it was near the {${p2}}, not the {${p}}.`;
    return `You said the {${k}} near the {${p}}; it was the {${k2}} near the {${p2}}.`;
  }
  return '';
}

// ---------- theory ----------
// q.x holds what the question was made from.
const NUM = ['unison', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'], WIDTH = [0, 2, 4, 5, 7, 9, 11, 12], PERFECT = [0, 3, 4, 7];
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], DEGREES = ['tonic', 'supertonic', 'mediant', 'subdominant', 'dominant', 'submediant', 'leading note'];
export function theoryNote(q, given) {
  const x = q.x;
  if (!x || given === q.answer) return '';
  if (q.topic === 'notes') {
    const p = parseNote(given);
    if (p.letter === mod(x.l, 7)) return `{${given}} is on the right line or space: look again at the {accidental}.`;
    let d = mod(p.letter - x.l, 7);
    if (d > 3) d -= 7;
    return `{${LET[p.letter]}} is ${Math.abs(d) === 1 ? 'the next note' : 'two notes'} ${d > 0 ? 'higher' : 'lower'} on the stave.`;
  }
  if (q.topic === 'keys') {
    const [t, mode] = given.split(' '), k = Object.keys(mode === 'minor' ? x.MIN : x.MAJ).find(s => (mode === 'minor' ? x.MIN : x.MAJ)[s] === t);
    if (k === undefined) return '';
    if (+k === x.k) return `{${given}} has the same signature, but the question asks for the {${x.minor ? 'minor' : 'major'}} key.`;
    return `{${given}} has ${+k ? `{${many(Math.abs(k), +k > 0 ? 'sharp' : 'flat')}}` : 'no sharps or flats'}.`;
  }
  if (q.topic === 'intervals') {
    if (x.scale) return `${an(given) === 'an' || given === '8th' ? 'An' : 'A'} {${given}} above {${x.scale[0]}} would be {${given === 'octave' ? x.scale[0] : x.scale[NUM.indexOf(given)]}}.`;
    const [qual, num] = given.split(' '), n = NUM.indexOf(num), w = WIDTH[n] + (PERFECT.includes(n) ? { perfect: 0, augmented: 1, diminished: -1 } : { major: 0, minor: -1, augmented: 1, diminished: -2 })[qual];
    const hi = above(x.low, n, w);
    return `${an(given) === 'an' ? 'An' : 'A'} {${given}} above {${x.low}} would be ${hi ? `{${hi}}` : 'a different note'}, ${many(w, 'semitone')} up${n === x.n ? ': the number is right, the quality is not' : ''}.`;
  }
  if (q.topic === 'values') {
    const total = +given * x.unit, hit = x.V.find(v => v[1] === total);
    return hit ? `${given} ${x.name}s make a {${hit[0]}}.` : `${given} ${x.name}s would be too ${+given > +q.answer ? 'long' : 'short'}.`;
  }
  if (q.topic === 'time') { const hit = x.S.find(s => s[0] === given); return hit ? `{${given}} has {${hit[1]}} beats in a bar.` : ''; }
  if (q.topic === 'terms') { const hit = x.pool.filter(t => t[2] === given).map(t => `{${t[1]}}`).slice(0, 2); return hit.length ? `“${given}” is the meaning of ${hit.join(' or ')}.` : ''; }
  if (q.topic === 'degrees') { const i = x.sc.indexOf(given); return i < 0 ? '' : `{${given}} is the {${DEGREES[i]}} of ${x.key} major, degree ${i + 1}.`; }
  if (q.topic === 'chords') {
    if (x.C) { const hit = x.C.find(c => c[1] === given); return hit ? `${an(given) === 'an' ? 'An' : 'A'} {${given}} cadence is {${hit[0]}}.` : ''; }
    const root = given.split(' ')[0], i = x.sc.indexOf(root);
    return i < 0 ? '' : `{${given}} is chord {${ROM[i]}} in ${x.key} major, built on the ${DEGREES[i]}.`;
  }
  return '';
}

// ---------- notes played ----------
// A wrong note on the right letter is nearly always a missed sharp or flat.
export const missedAccidental = (pc, step, acc) => acc !== 0 && mod(pc, 12) === NAT[mod(step, 7)];
// How far a played note was from the one wanted, whatever the octave.
const GAP = ['', 'a {semitone}', 'a {tone}', 'a {minor 3rd}', 'a {major 3rd}', 'a {perfect 4th}'];
export function gapNote(heard, want) {
  let d = mod(Math.round(heard) - want, 12);
  if (d > 6) d -= 12;
  return d === 0 ? '' : Math.abs(d) === 6 ? 'a {tritone} away' : `${GAP[Math.abs(d)]} too ${d > 0 ? 'high' : 'low'}`;
}

export const termHtml = s => esc(s).replace(/\{([^}]*)\}/g, '<b class="term">$1</b>');
export const whyHtml = s => (s ? `<span class="why-note">${termHtml(s)}</span>` : '');
