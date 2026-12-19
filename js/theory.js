// Music theory helpers: note names, frequencies, chords, scales, guitar shapes.
import { data } from './store.js';

const A4 = () => data.prefs.a4 || 440;
export const prefFlats = () => data.prefs.accidentals === 'flats';

export const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

// Roots offered in pickers, spelled the way musicians usually write them.
export const ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export const midiToFreq = m => A4() * 2 ** ((m - 69) / 12);
export const freqToMidi = f => 69 + 12 * Math.log2(f / A4());
export const pc = m => ((m % 12) + 12) % 12;

// Flats for keys that use them; sharps otherwise.
export function useFlats(rootPc, minor = false) {
  if ([1, 3, 5, 8, 10].includes(rootPc)) return true; // Db Eb F Ab Bb
  return minor && [0, 2, 7].includes(rootPc); // C, D and G minor
}

export function noteName(m, flats = prefFlats()) {
  return (flats ? FLATS : SHARPS)[pc(m)];
}

export function noteNameOct(m, flats = prefFlats()) {
  return noteName(m, flats) + (Math.floor(m / 12) - 1);
}

export const CHORDS = [
  { id: 'maj', name: 'Major', sym: '', iv: [0, 4, 7] },
  { id: 'min', name: 'Minor', sym: 'm', iv: [0, 3, 7] },
  { id: '7', name: 'Dominant 7th', sym: '7', iv: [0, 4, 7, 10] },
  { id: 'maj7', name: 'Major 7th', sym: 'maj7', iv: [0, 4, 7, 11] },
  { id: 'm7', name: 'Minor 7th', sym: 'm7', iv: [0, 3, 7, 10] },
  { id: 'sus2', name: 'Suspended 2nd', sym: 'sus2', iv: [0, 2, 7] },
  { id: 'sus4', name: 'Suspended 4th', sym: 'sus4', iv: [0, 5, 7] },
  { id: '6', name: 'Major 6th', sym: '6', iv: [0, 4, 7, 9] },
  { id: 'm6', name: 'Minor 6th', sym: 'm6', iv: [0, 3, 7, 9] },
  { id: 'add9', name: 'Add 9', sym: 'add9', iv: [0, 4, 7, 2] },
  { id: 'dim', name: 'Diminished', sym: 'dim', iv: [0, 3, 6] },
  { id: 'aug', name: 'Augmented', sym: 'aug', iv: [0, 4, 8] },
];

export const SCALES = [
  { id: 'major', name: 'Major', iv: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'nminor', name: 'Natural minor', iv: [0, 2, 3, 5, 7, 8, 10], minor: true },
  { id: 'hminor', name: 'Harmonic minor', iv: [0, 2, 3, 5, 7, 8, 11], minor: true },
  { id: 'mminor', name: 'Melodic minor (up)', iv: [0, 2, 3, 5, 7, 9, 11], minor: true },
  { id: 'majpent', name: 'Major pentatonic', iv: [0, 2, 4, 7, 9] },
  { id: 'minpent', name: 'Minor pentatonic', iv: [0, 3, 5, 7, 10], minor: true },
  { id: 'blues', name: 'Blues', iv: [0, 3, 5, 6, 7, 10], minor: true },
  { id: 'dorian', name: 'Dorian', iv: [0, 2, 3, 5, 7, 9, 10], minor: true },
  { id: 'mixo', name: 'Mixolydian', iv: [0, 2, 4, 5, 7, 9, 10] },
  { id: 'chrom', name: 'Chromatic', iv: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

const IV_NAMES = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];
export function intervalName(semi, chordId) {
  const s = pc(semi);
  if (chordId === 'dim' && s === 6) return '♭5';
  if (chordId === 'aug' && s === 8) return '♯5';
  if (chordId === 'add9' && s === 2) return '9';
  if (s === 8 && chordId !== 'aug') return '♭6';
  return IV_NAMES[s];
}

// Tunings, low string first, as MIDI numbers.
export const TUNINGS = {
  guitar: { name: 'Guitar (standard)', strings: [40, 45, 50, 55, 59, 64] },
  bass: { name: 'Bass (4 string)', strings: [28, 33, 38, 43] },
  bass5: { name: 'Bass (5 string)', strings: [23, 28, 33, 38, 43] },
};

// Open-position guitar chords (low E to high E, null = muted).
const OPEN = {
  'C:maj': [null, 3, 2, 0, 1, 0], 'A:maj': [null, 0, 2, 2, 2, 0], 'G:maj': [3, 2, 0, 0, 0, 3],
  'E:maj': [0, 2, 2, 1, 0, 0], 'D:maj': [null, null, 0, 2, 3, 2],
  'A:min': [null, 0, 2, 2, 1, 0], 'E:min': [0, 2, 2, 0, 0, 0], 'D:min': [null, null, 0, 2, 3, 1],
  'A:7': [null, 0, 2, 0, 2, 0], 'B:7': [null, 2, 1, 2, 0, 2], 'C:7': [null, 3, 2, 3, 1, 0],
  'D:7': [null, null, 0, 2, 1, 2], 'E:7': [0, 2, 0, 1, 0, 0], 'G:7': [3, 2, 0, 0, 0, 1],
  'C:maj7': [null, 3, 2, 0, 0, 0], 'D:maj7': [null, null, 0, 2, 2, 2], 'F:maj7': [null, null, 3, 2, 1, 0],
  'A:maj7': [null, 0, 2, 1, 2, 0], 'E:maj7': [0, null, 1, 1, 0, null],
  'A:m7': [null, 0, 2, 0, 1, 0], 'E:m7': [0, 2, 0, 0, 0, 0], 'D:m7': [null, null, 0, 2, 1, 1],
  'D:sus4': [null, null, 0, 2, 3, 3], 'D:sus2': [null, null, 0, 2, 3, 0],
  'A:sus4': [null, 0, 2, 2, 3, 0], 'A:sus2': [null, 0, 2, 2, 0, 0], 'E:sus4': [0, 2, 2, 2, 0, 0],
  'C:add9': [null, 3, 2, 0, 3, 0], 'G:6': [3, 2, 0, 0, 0, 0], 'A:6': [null, 0, 2, 2, 2, 2],
};

// Movable barre shapes, relative to the root fret on the low E or A string.
const E_SHAPES = {
  maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0], maj7: [0, null, 1, 1, 0, null], sus4: [0, 2, 2, 2, 0, 0],
  m6: [0, null, -1, 0, 0, null], 6: [0, null, -1, 1, 0, null],
  5: [0, 2, 2, null, null, null],
};
const A_SHAPES = {
  maj: [null, 0, 2, 2, 2, 0], min: [null, 0, 2, 2, 1, 0], 7: [null, 0, 2, 0, 2, 0],
  m7: [null, 0, 2, 0, 1, 0], maj7: [null, 0, 2, 1, 2, 0], sus2: [null, 0, 2, 2, 0, 0],
  sus4: [null, 0, 2, 2, 3, 0], 6: [null, 0, 2, 2, 2, 2], m6: [null, 0, 2, 2, 1, 2],
  add9: [null, 0, 2, 4, 2, 0], dim: [null, 0, 1, 2, 1, null], aug: [null, 0, 3, 2, 2, 1],
  5: [null, 0, 2, 2, null, null], 9: [null, 0, -1, 0, 0, 0], maj9: [null, 0, -1, 1, 0, null],
  m9: [null, 0, -2, 0, 0, null], dim7: [null, 0, 1, -1, 1, null],
};

// Returns up to three playable shapes: {frets, label}.
export function guitarShapes(rootPc, chordId) {
  const out = [];
  const keyName = ['C', null, 'D', null, 'E', 'F', null, 'G', null, 'A', null, 'B'][rootPc];
  if (keyName && OPEN[`${keyName}:${chordId}`]) out.push({ frets: OPEN[`${keyName}:${chordId}`], label: 'Open' });
  const add = (tpl, stringPc, name) => {
    if (!tpl) return;
    let r = pc(rootPc - stringPc);
    if (tpl.some(f => f !== null && f + r < 0)) r += 12;
    const frets = tpl.map(f => (f === null ? null : f + r));
    if (frets.some(f => f !== null && f > 15)) return;
    if (out.some(s => s.frets.join() === frets.join())) return;
    out.push({ frets, label: r === 0 ? 'Open' : `${name}, fret ${r}` });
  };
  add(E_SHAPES[chordId], 4, 'E shape');
  add(A_SHAPES[chordId], 9, 'A shape');
  return out.slice(0, 3);
}

export function shapeNotes(frets, tuning = TUNINGS.guitar.strings) {
  return frets.map((f, i) => (f === null ? null : tuning[i] + f));
}
