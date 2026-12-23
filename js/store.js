// Saved data lives in this phone's browser (localStorage).

const KEY = 'practice-room.v1';

export const INSTRUMENTS = [
  { id: 'piano', name: 'Piano' },
  { id: 'guitar', name: 'Guitar' },
  { id: 'bass', name: 'Bass' },
];

export const FOCUS = ['Technique', 'Pieces and songs', 'Scales and chords', 'Reading', 'Ear and tuning', 'Improvising'];

const DEFAULT_ROUTINES = {
  piano: [
    'Five-finger warm-up, hands separately',
    'C, G and F major scales, hands separately',
    'Note reading drill, 5 minutes',
    'Chords I, IV and V in C, then in G',
    'Piece of the week, slowly with the metronome',
  ],
  guitar: [
    'Chromatic 1-2-3-4 warm-up at 60 bpm',
    'Chord changes: one minute on each pair',
    'Minor pentatonic box 1 with the metronome',
    'Strumming pattern on one chord',
    'Song of the week',
  ],
  bass: [
    'Finger independence warm-up, 1-2-3-4',
    'Root, fifth and octave lines with the metronome',
    'Major scale, one octave, two positions',
    'Lock in with the click on beats 2 and 4',
    'Song of the week',
  ],
};

let uid = Date.now();
export const newId = () => (uid++).toString(36);

function fresh() {
  const routines = {};
  for (const [k, v] of Object.entries(DEFAULT_ROUTINES)) routines[k] = v.map(t => ({ id: newId(), t }));
  return {
    sessions: [], routines, ticks: {}, timer: null, drill: {},
    prefs: { instrument: 'piano', focus: FOCUS[0], bpm: 80, gInst: 'piano' },
    grades: { piano: 1, guitar: 1, bass: 1 }, secure: {}, reading: {}, aural: {}, pieces: [], plan: null,
  };
}

export let data = fresh();
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const f = fresh(), o = JSON.parse(raw); data = { ...f, ...o, prefs: { ...f.prefs, ...o.prefs }, grades: { ...f.grades, ...o.grades } }; }
} catch (e) { /* private mode or blocked storage: run without saving */ }

let saved = () => {};
export const onSave = f => { saved = f; };

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  saved();
}

export function replaceAll(obj) {
  const f = fresh();
  data = { ...f, ...obj, prefs: { ...f.prefs, ...obj.prefs }, grades: { ...f.grades, ...obj.grades } };
  save();
}

// Local calendar date as YYYY-MM-DD.
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseDay(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}
