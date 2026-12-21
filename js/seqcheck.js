// Listens to a scale, arpeggio or melody through the microphone and follows it note by note.
// Notes are matched by pitch class, so any octave counts.
import { startMic, stopMic } from './audio.js';
import { detectPitch } from './pitch.js';
import { freqToMidi } from './theory.js';

const pcOf = m => ((Math.round(m) % 12) + 12) % 12;

// expected: array of MIDI numbers. Callbacks:
//   onNote(index, ok, heardMidi)  - index is the expected position the note was matched against
//   onDone({ times, wrong, missed })
export async function checkSequence(expected, { onNote, onDone, onLevel, minF = 38, maxF = 2000 } = {}) {
  const m = await startMic();
  let i = 0, last = null, count = 0, emitted = null, silent = 0, wrong = 0, missed = 0, stopped = false;
  const times = [];
  const timer = setInterval(() => {
    if (stopped) return;
    m.an.getFloatTimeDomainData(m.buf);
    const r = detectPitch(m.buf, m.sr, { minF, maxF, minRms: 0.003 });
    const midi = r && r.clarity > 0.76 ? Math.round(freqToMidi(r.freq)) : null;
    onLevel?.(midi);
    if (midi === null) { silent++; last = null; count = 0; if (silent >= 4) emitted = null; return; }
    silent = 0;
    if (midi === last) count++; else { last = midi; count = 1; }
    if (count !== 2 || midi === emitted) return;
    emitted = midi;
    const now = performance.now() / 1000;
    const p = pcOf(midi);
    if (p === pcOf(expected[i])) {
      times.push(now); onNote?.(i, true, midi); i++;
    } else if (i > 0 && p === pcOf(expected[i - 1])) {
      return; // the previous note ringing on, or played again
    } else if (i + 1 < expected.length && p === pcOf(expected[i + 1])) {
      missed++; onNote?.(i, false, null); i++;
      times.push(now); onNote?.(i, true, midi); i++;
    } else {
      wrong++; onNote?.(i, false, midi);
    }
    if (i >= expected.length) finish();
  }, 30);

  function finish() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    stopMic();
    onDone?.({ times, wrong, missed, complete: i >= expected.length, reached: i });
  }

  return { stop: finish, cancel() { stopped = true; clearInterval(timer); stopMic(); } };
}

// Speed from note onsets: median gap between notes, as notes per second.
export function notesPerSecond(times) {
  if (times.length < 4) return null;
  const gaps = [];
  for (let k = 1; k < times.length; k++) gaps.push(times[k] - times[k - 1]);
  gaps.sort((a, b) => a - b);
  const med = gaps[Math.floor(gaps.length / 2)];
  return med > 0 ? 1 / med : null;
}
