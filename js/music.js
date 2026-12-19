// Spelling and note sequences for scales, arpeggios and chords.

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const mod = (n, m) => ((n % m) + m) % m;

// 'F#', 'F♯', 'Bb', 'B♭', 'Eb' -> {letter: 0..6, acc: -2..2, pc}
export function parseNote(s) {
  const m = String(s).trim().match(/^([A-Ga-g])(𝄪|##|x|♯|#|𝄫|bb|♭|b)?/);
  if (!m) throw new Error('Bad note ' + s);
  const letter = LETTERS.indexOf(m[1].toUpperCase());
  const a = m[2] || '';
  const acc = { '': 0, '♯': 1, '#': 1, '𝄪': 2, '##': 2, x: 2, '♭': -1, b: -1, '𝄫': -2, bb: -2 }[a];
  return { letter, acc, pc: mod(NAT[letter] + acc, 12), len: m[0].length };
}

export const pretty = s => { const p = parseNote(s); return LETTERS[p.letter] + ACC[p.acc]; };

function spellAt(letter, pc) {
  const L = mod(letter, 7);
  let d = mod(pc - NAT[L], 12);
  if (d > 6) d -= 12;
  if (Math.abs(d) > 2) return null;
  return LETTERS[L] + ACC[d];
}

const FLAT_PCS = [1, 3, 5, 8, 10];
function plainName(pc, flats) {
  return (flats ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'])[mod(pc, 12)];
}

// Scale types: ascending intervals, optional descending intervals, letter steps for spelling.
export const SCALE_TYPES = {
  major: { name: 'major', iv: [0, 2, 4, 5, 7, 9, 11] },
  natural: { name: 'natural minor', iv: [0, 2, 3, 5, 7, 8, 10], minor: true },
  harmonic: { name: 'harmonic minor', iv: [0, 2, 3, 5, 7, 8, 11], minor: true },
  melodic: { name: 'melodic minor', iv: [0, 2, 3, 5, 7, 9, 11], down: [0, 2, 3, 5, 7, 8, 10], minor: true },
  jazzmel: { name: 'jazz melodic minor', iv: [0, 2, 3, 5, 7, 9, 11], minor: true },
  dorian: { name: 'dorian', iv: [0, 2, 3, 5, 7, 9, 10], minor: true },
  phrygian: { name: 'phrygian', iv: [0, 1, 3, 5, 7, 8, 10], minor: true },
  lydian: { name: 'lydian', iv: [0, 2, 4, 6, 7, 9, 11] },
  mixolydian: { name: 'mixolydian', iv: [0, 2, 4, 5, 7, 9, 10] },
  majpent: { name: 'major pentatonic', iv: [0, 2, 4, 7, 9], steps: [0, 1, 2, 4, 5] },
  minpent: { name: 'minor pentatonic', iv: [0, 3, 5, 7, 10], steps: [0, 2, 3, 4, 6], minor: true },
  blues: { name: 'blues', iv: [0, 3, 5, 6, 7, 10], steps: [0, 2, 3, 4, 4, 6], minor: true },
  wholetone: { name: 'whole-tone', iv: [0, 2, 4, 6, 8, 10], steps: [0, 1, 2, 3, 4, 5] },
  diminished: { name: 'diminished (whole-half)', iv: [0, 2, 3, 5, 6, 8, 9, 11] },
  altered: { name: 'altered', iv: [0, 1, 3, 4, 6, 8, 10], steps: [0, 1, 1, 2, 3, 5, 6] },
  chromatic: { name: 'chromatic', iv: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
};

// Chord / arpeggio types: intervals and letter steps.
export const CHORD_TYPES = {
  maj: { sym: '', name: 'major', iv: [0, 4, 7], steps: [0, 2, 4] },
  min: { sym: 'm', name: 'minor', iv: [0, 3, 7], steps: [0, 2, 4] },
  dim: { sym: 'dim', name: 'diminished', iv: [0, 3, 6], steps: [0, 2, 4] },
  aug: { sym: 'aug', name: 'augmented', iv: [0, 4, 8], steps: [0, 2, 4] },
  sus2: { sym: 'sus2', name: 'suspended 2nd', iv: [0, 2, 7], steps: [0, 1, 4] },
  sus4: { sym: 'sus4', name: 'suspended 4th', iv: [0, 5, 7], steps: [0, 3, 4] },
  5: { sym: '5', name: 'power chord', iv: [0, 7], steps: [0, 4] },
  6: { sym: '6', name: 'major 6th', iv: [0, 4, 7, 9], steps: [0, 2, 4, 5] },
  m6: { sym: 'm6', name: 'minor 6th', iv: [0, 3, 7, 9], steps: [0, 2, 4, 5] },
  7: { sym: '7', name: 'dominant 7th', iv: [0, 4, 7, 10], steps: [0, 2, 4, 6] },
  maj7: { sym: 'maj7', name: 'major 7th', iv: [0, 4, 7, 11], steps: [0, 2, 4, 6] },
  m7: { sym: 'm7', name: 'minor 7th', iv: [0, 3, 7, 10], steps: [0, 2, 4, 6] },
  dim7: { sym: 'dim7', name: 'diminished 7th', iv: [0, 3, 6, 9], steps: [0, 2, 4, 6] },
  m7b5: { sym: 'm7♭5', name: 'minor 7th flat 5', iv: [0, 3, 6, 10], steps: [0, 2, 4, 6] },
  maj7b5: { sym: 'maj7♭5', name: 'major 7th flat 5', iv: [0, 4, 6, 11], steps: [0, 2, 4, 6] },
  '7b5': { sym: '7♭5', name: 'dominant 7th flat 5', iv: [0, 4, 6, 10], steps: [0, 2, 4, 6] },
  '7#5': { sym: '7♯5', name: 'dominant 7th sharp 5', iv: [0, 4, 8, 10], steps: [0, 2, 4, 6] },
  '7sus4': { sym: '7sus4', name: 'dominant 7th sus 4', iv: [0, 5, 7, 10], steps: [0, 3, 4, 6] },
  m7sus4: { sym: 'm7sus4', name: 'minor 7th sus 4', iv: [0, 5, 7, 10], steps: [0, 3, 4, 6] },
  add9: { sym: 'add9', name: 'added 9th', iv: [0, 4, 7, 14], steps: [0, 2, 4, 1] },
  9: { sym: '9', name: 'dominant 9th', iv: [0, 4, 7, 10, 14], steps: [0, 2, 4, 6, 1] },
  maj9: { sym: 'maj9', name: 'major 9th', iv: [0, 4, 7, 11, 14], steps: [0, 2, 4, 6, 1] },
  m9: { sym: 'm9', name: 'minor 9th', iv: [0, 3, 7, 10, 14], steps: [0, 2, 4, 6, 1] },
  '69': { sym: '6/9', name: '6/9', iv: [0, 4, 7, 9, 14], steps: [0, 2, 4, 5, 1] },
  '7b9': { sym: '7♭9', name: 'dominant 7th flat 9', iv: [0, 4, 7, 10, 13], steps: [0, 2, 4, 6, 1] },
  '7#9': { sym: '7♯9', name: 'dominant 7th sharp 9', iv: [0, 4, 7, 10, 15], steps: [0, 2, 4, 6, 1] },
  13: { sym: '13', name: 'dominant 13th', iv: [0, 4, 7, 10, 14, 21], steps: [0, 2, 4, 6, 1, 5] },
  '13b9': { sym: '13♭9', name: '13th flat 9', iv: [0, 4, 7, 10, 13, 21], steps: [0, 2, 4, 6, 1, 5] },
};

const SUFFIX = [
  ['min7sus4', 'm7sus4'], ['m7sus4', 'm7sus4'], ['min7b5', 'm7b5'], ['m7b5', 'm7b5'], ['maj7b5', 'maj7b5'], ['maj7', 'maj7'], ['maj9', 'maj9'],
  ['min7', 'm7'], ['m7', 'm7'], ['m9', 'm9'], ['m6', 'm6'], ['13b9', '13b9'], ['13', '13'], ['7b9', '7b9'], ['7#9', '7#9'], ['7b5', '7b5'], ['7#5', '7#5'],
  ['7sus4', '7sus4'], ['6/9', '69'], ['dim7', 'dim7'], ['dim', 'dim'], ['aug', 'aug'], ['sus4', 'sus4'], ['sus2', 'sus2'], ['9', '9'], ['7', '7'], ['6', '6'], ['5', '5'], ['m', 'min'], ['', 'maj'],
];

// 'F#m7' -> {root:'F♯', type:'m7', bass?}
export function parseChord(s) {
  const [main, bass] = s.split('/').length === 2 && !/6\/9/.test(s) ? s.split('/') : [s, null];
  const r = parseNote(main);
  const rest = main.slice(r.len);
  const hit = SUFFIX.find(([k]) => rest === k);
  if (!hit) throw new Error('Unknown chord ' + s);
  return { root: LETTERS[r.letter] + ACC[r.acc], type: hit[1], bass: bass ? pretty(bass) : null };
}

export function chordLabel(c) {
  return c.root + CHORD_TYPES[c.type].sym + (c.bass ? '/' + c.bass : '');
}

// Note names for a scale from a tonic, spelled correctly where possible.
export function spellScale(tonic, type) {
  const t = parseNote(tonic), st = SCALE_TYPES[type];
  const steps = st.steps || (st.iv.length === 7 ? [0, 1, 2, 3, 4, 5, 6] : null);
  const flats = t.acc < 0 || (t.acc === 0 && (t.letter === 3 || (st.minor && [0, 1, 4].includes(t.letter))));
  return st.iv.map((iv, i) => (steps && spellAt(t.letter + steps[i], t.pc + iv)) || plainName(t.pc + iv, flats));
}

export function spellChord(root, type) {
  const r = parseNote(root), ct = CHORD_TYPES[type];
  return ct.iv.map((iv, i) => spellAt(r.letter + ct.steps[i], r.pc + iv) || plainName(r.pc + iv, r.acc < 0));
}

// Lowest MIDI note with this pitch class at or above `from`.
export const atOrAbove = (pc, from) => from + mod(pc - from, 12);

// Scale: ascending over n octaves then back down. fifth: only up to the 5th degree.
export function scaleSeq(start, type, octs = 1, { fifth = false } = {}) {
  const st = SCALE_TYPES[type];
  if (fifth) {
    const up = st.iv.slice(0, 5).map(i => start + i);
    return [...up, ...up.slice(0, -1).reverse()];
  }
  const up = [];
  for (let o = 0; o < octs; o++) for (const i of st.iv) up.push(start + 12 * o + i);
  up.push(start + 12 * octs);
  const dn = [];
  const div = st.down || st.iv;
  for (let o = octs - 1; o >= 0; o--) for (let k = div.length - 1; k >= 0; k--) dn.push(start + 12 * o + div[k]);
  return [...up, ...dn];
}

// Arpeggio over n octaves starting from inversion inv (0 root, 1 first, 2 second).
export function arpSeq(root, type, octs = 1, { inv = 0, fifth = false, toTwelfth = false } = {}) {
  const iv = CHORD_TYPES[type].iv.filter(i => i < 12);
  if (fifth) { const u = [root, root + iv[1], root + iv[2]]; return [...u, u[1], u[0]]; }
  const rot = [...iv.slice(inv), ...iv.slice(0, inv).map(i => i + 12)];
  const base = root + rot[0] - rot[0];
  const up = [];
  for (let o = 0; o < octs; o++) for (const i of rot) up.push(base + 12 * o + i);
  up.push(base + 12 * octs + rot[0]);
  let seq = up;
  if (toTwelfth) seq = up.filter(m => m <= root + 19);
  return [...seq, ...seq.slice(0, -1).reverse()];
}

// Dominant seventh in a key: from the dominant, n octaves, then resolving to the tonic.
export function dom7Seq(tonicPc, startFrom, octs) {
  const dom = atOrAbove(tonicPc + 7, startFrom);
  const a = arpSeq(dom, '7', octs);
  return [...a, dom + 5];
}

export function chromaticSeq(start, octs) {
  const up = [];
  for (let i = 0; i <= 12 * octs; i++) up.push(start + i);
  return [...up, ...up.slice(0, -1).reverse()];
}

export function wholeToneSeq(start, octs) {
  return scaleSeq(start, 'wholetone', octs);
}

// Two voices moving in the same direction a fixed number of scale steps apart (thirds, a 3rd apart, a 6th apart).
// fromDeg -5 with steps 5 puts the tonic on top (sixths); fromDeg 0 with steps 2 puts it below (thirds).
export function parallelSeq(tonic, type, octs, steps, fromDeg = 0) {
  const st = SCALE_TYPES[type];
  const n = st.iv.length;
  const deg = k => tonic + 12 * Math.floor(k / n) + st.iv[mod(k, n)];
  const lo = [], hi = [];
  const total = n * octs;
  for (let k = fromDeg; k <= fromDeg + total; k++) { lo.push(deg(k)); hi.push(deg(k + steps)); }
  for (let k = fromDeg + total - 1; k >= fromDeg; k--) { lo.push(deg(k)); hi.push(deg(k + steps)); }
  return { lo, hi };
}

// Contrary motion: right hand up, left hand down, from the same start (or given starts).
export function contrarySeq(rhStart, lhStart, type, octs, { fifth = false, chromatic = false } = {}) {
  const rh = chromatic ? chromaticSeq(rhStart, octs) : scaleSeq(rhStart, type, octs, { fifth });
  const rhUp = rh.slice(0, Math.ceil(rh.length / 2));
  const lh = rh.map((m, i) => {
    const d = m - rh[0];
    return chromatic ? lhStart - d : mirror(lhStart, type, rhUp.indexOf(m), octs, fifth, rh, i);
  });
  return { rh, lh };
}

function mirror(lhStart, type, _idx, octs, fifth, rh, i) {
  // Descend through the scale by the same number of steps the right hand has risen.
  const st = SCALE_TYPES[type];
  const n = st.iv.length;
  const half = Math.ceil(rh.length / 2) - 1;
  const step = i <= half ? i : 2 * half - i;
  const k = -step;
  const desc = st.down || st.iv;
  const ivs = step === 0 ? st.iv : desc;
  return lhStart + 12 * Math.floor(k / n) + ivs[mod(k, n)];
}

export { mod, plainName, LETTERS };
