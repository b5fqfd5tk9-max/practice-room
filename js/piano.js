// Piano tab: note reading drill, find-the-key drill and free play.
import { keyboard, keySpan, staff, esc } from './draw.js';
import { tone } from './audio.js';
import { listen, stopListening, micError } from './listen.js';
import { makeStabiliser } from './pitch.js';
import { midiToFreq, freqToMidi, noteName, noteNameOct, pc, SHARPS, FLATS } from './theory.js';
import { data, save } from './store.js';
import { missedAccidental, termHtml } from './why.js';

const $ = id => document.getElementById(id);
const SEMI = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const st = (letter, oct) => oct * 7 + LETTERS.indexOf(letter);

const LEVELS = [
  { id: 't1', name: 'Treble clef: middle C to G', parts: [['treble', st('C', 4), st('G', 4)]] },
  { id: 't2', name: 'Treble clef: middle C to C', parts: [['treble', st('C', 4), st('C', 5)]] },
  { id: 't3', name: 'Treble clef: whole staff', parts: [['treble', st('C', 4), st('A', 5)]] },
  { id: 'b1', name: 'Bass clef: F to middle C', parts: [['bass', st('F', 3), st('C', 4)]] },
  { id: 'b2', name: 'Bass clef: whole staff', parts: [['bass', st('E', 2), st('C', 4)]] },
  { id: 'g', name: 'Both clefs', parts: [['treble', st('C', 4), st('A', 5)], ['bass', st('E', 2), st('C', 4)]] },
  { id: 'acc', name: 'Both clefs, with sharps and flats', acc: true, parts: [['treble', st('C', 4), st('A', 5)], ['bass', st('E', 2), st('C', 4)]] },
];

const stepMidi = (step, acc = 0) => (Math.floor(step / 7) + 1) * 12 + SEMI[step % 7] + acc;
const letterName = (step, acc) => LETTERS[step % 7] + (acc > 0 ? '♯' : acc < 0 ? '♭' : '');

const S = {
  mode: 'read', answer: 'tap', level: 't1', q: null, shownAt: 0, locked: false,
  right: 0, wrong: 0, streak: 0, times: [], base: 48, names: false, marks: new Map(), cool: 0,
};

function newQuestion() {
  const lv = LEVELS.find(l => l.id === S.level);
  let q;
  do {
    if (S.mode === 'find') {
      const p = Math.floor(Math.random() * 12);
      const name = Math.random() < 0.5 ? SHARPS[p] : FLATS[p];
      q = { pc: p, name, midi: 60 + p };
    } else {
      const [clef, lo, hi] = lv.parts[Math.floor(Math.random() * lv.parts.length)];
      const step = lo + Math.floor(Math.random() * (hi - lo + 1));
      let acc = 0;
      if (lv.acc && Math.random() < 0.45) acc = Math.random() < 0.5 ? 1 : -1;
      const midi = stepMidi(step, acc);
      q = { clef, step, acc, midi, pc: pc(midi), name: letterName(step, acc) };
    }
  } while (S.q && q.midi === S.q.midi);
  S.q = q;
  S.shownAt = performance.now();
  S.locked = false;
  S.marks = new Map();
  $('k-next').classList.remove('on');
  drawQuestion();
  drawKeyboard();
}

function drawQuestion(state = '') {
  const q = S.q;
  $('k-question').innerHTML = S.mode === 'find'
    ? `<div class="bigname ${state}">${esc(q.name)}</div>`
    : staff({ step: q.step, acc: q.acc, clef: q.clef }, state);
}

function drawScore() {
  $('k-right').textContent = S.right;
  $('k-wrong').textContent = S.wrong;
  $('k-streak').textContent = S.streak;
  $('k-time').textContent = S.times.length ? (S.times.reduce((a, b) => a + b, 0) / S.times.length).toFixed(1) : '–';
}

// Exact place (shared with note reading): the written key itself, not the same note in another octave.
const exact = () => S.mode === 'read' && data.prefs.exactPlace !== false;

function range() {
  if (exact()) {
    const lv = LEVELS.find(l => l.id === S.level), a = lv.acc ? 1 : 0;
    return keySpan(stepMidi(Math.min(...lv.parts.map(p => p[1]))) - a, stepMidi(Math.max(...lv.parts.map(p => p[2]))) + a);
  }
  return S.mode === 'free' ? [S.base, S.base + 24] : [60, 72];
}

function drawKeyboard() {
  const [lo, hi] = range();
  $('k-kb').classList.toggle('wide', S.mode === 'free');
  $('k-kb').innerHTML = keyboard(lo, hi, S.marks, { names: S.names || exact(), nameFn: m => (S.mode === 'free' ? noteNameOct(m) : exact() && pc(m) === 0 ? noteNameOct(m) : S.names ? noteName(m) : '') });
}

function answer(midi, fromMic = false) {
  if (!S.q || S.locked) return;
  const same = pc(midi) === S.q.pc, ok = exact() ? midi === S.q.midi : same;
  const [lo] = range();
  const keyOnScreen = m => (exact() ? m : lo + pc(m - lo));
  if (ok) {
    S.locked = true;
    const secs = (performance.now() - S.shownAt) / 1000;
    S.times.push(secs);
    if (S.times.length > 20) S.times.shift();
    S.right++; S.streak++;
    const run = S.level + S.mode + (exact() ? 'x' : ''), best = data.drill[run] || 0;
    if (S.streak > best) { data.drill[run] = S.streak; save(); }
    let msg = `Yes, ${S.q.name}.`;
    if (fromMic && S.mode === 'read' && midi !== S.q.midi) msg += midi > S.q.midi ? ' (You played it an octave higher.)' : ' (You played it an octave lower.)';
    if (S.streak >= 5 && S.streak % 5 === 0) msg += ` ${S.streak} in a row!`;
    setFeedback(msg, 'good');
    S.marks = new Map([[keyOnScreen(midi), { cls: 'good', label: noteName(S.q.midi, S.q.name.includes('♭')) }]]);
    drawQuestion('good');
    drawKeyboard();
    if (!fromMic) tone(midiToFreq(S.q.midi), { voice: 'piano', dur: 1 });
    const q = S.q;
    if (data.prefs.waitForMe) { $('k-next').classList.add('on'); if (!fromMic) $('k-next').focus({ preventScroll: true }); }
    else setTimeout(() => { if (S.q === q && S.mode !== 'free') newQuestion(); }, fromMic ? 900 : 700);
  } else {
    if (fromMic && performance.now() < S.cool) return;
    S.cool = performance.now() + 900;
    S.wrong++; S.streak = 0;
    if (same) setFeedback(`Right letter, wrong octave: it is ${midi > S.q.midi ? 'lower' : 'higher'} than that. Try again.`, 'bad');
    else setFeedback(`That was {${noteName(midi, S.q.name.includes('♭'))}}.${S.mode === 'read' && missedAccidental(pc(midi), S.q.step, S.q.acc) ? ' The right letter, but look at the {accidental}.' : ''} Try again.`, 'bad');
    S.marks = new Map([[keyOnScreen(midi), { cls: 'bad', label: noteName(midi) }]]);
    drawKeyboard();
  }
  drawScore();
}

function setFeedback(text, cls = '') {
  const f = $('k-feedback');
  f.innerHTML = termHtml(text);
  f.className = 'feedback ' + cls;
}

function hint() {
  if (S.mode === 'free') return;
  if (S.answer === 'mic') setFeedback(exact() ? 'Play the note at the written pitch on your piano. Listening…' : 'Play the note on your piano. Listening…');
  else setFeedback(S.mode === 'find' ? 'Tap the key with this name.' : exact() ? 'Tap the exact key: middle C is C4.' : 'Tap the matching key. Any octave counts.');
}

async function setAnswer(v) {
  S.answer = v;
  segSet('k-answer', v);
  if (v === 'mic') {
    const stab = makeStabiliser(3);
    try {
      await listen(r => {
        const n = stab(r && r.clarity > 0.78 ? freqToMidi(r.freq) : null);
        if (n !== null) answer(n, true);
      }, { minF: 25, maxF: 4200 });
      hint();
    } catch (err) {
      setFeedback(micError(err), 'bad');
      S.answer = 'tap';
      segSet('k-answer', 'tap');
    }
  } else {
    stopListening();
    hint();
  }
}

function segSet(id, v) {
  for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === v);
}

function setMode(v) {
  S.mode = v;
  segSet('k-mode', v);
  $('k-drill').hidden = v === 'free';
  $('k-up').hidden = $('k-down').hidden = v !== 'free';
  $('k-waitw').hidden = $('k-next').hidden = v === 'free';
  $('k-level').hidden = $('k-exactw').hidden = v !== 'read';
  if (v === 'free') { stopListening(); S.answer = 'tap'; segSet('k-answer', 'tap'); S.marks = new Map(); drawKeyboard(); return; }
  S.right = S.wrong = S.streak = 0; S.times = []; S.q = null;
  drawScore();
  newQuestion();
  hint();
}

// The two pages share Wait for me and Exact place: shown as they stand when this page opens.
export function openPiano() {
  if ($('k-wait').checked === !!data.prefs.waitForMe && $('k-exact').checked === (data.prefs.exactPlace !== false)) return;
  $('k-wait').checked = !!data.prefs.waitForMe; $('k-exact').checked = data.prefs.exactPlace !== false;
  if (S.mode !== 'free') { newQuestion(); hint(); }
}

export function leavePiano() {
  stopListening();
  if (S.answer === 'mic') { S.answer = 'tap'; segSet('k-answer', 'tap'); hint(); }
}

export function initPiano() {
  $('k-level').innerHTML = LEVELS.map(l => `<option value="${l.id}">${l.name}</option>`).join('');
  $('k-level').addEventListener('change', e => { S.level = e.target.value; setMode(S.mode); });
  $('k-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); });
  $('k-answer').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== S.answer) setAnswer(b.dataset.v); });
  $('k-names').addEventListener('change', e => { S.names = e.target.checked; drawKeyboard(); });
  $('k-wait').checked = !!data.prefs.waitForMe;
  $('k-wait').addEventListener('change', e => { data.prefs.waitForMe = e.target.checked; save(); if (S.locked && S.mode !== 'free') { newQuestion(); hint(); } });
  $('k-next').addEventListener('click', () => { if (S.locked) { newQuestion(); hint(); } });
  $('k-exact').checked = data.prefs.exactPlace !== false;
  $('k-exact').addEventListener('change', e => { data.prefs.exactPlace = e.target.checked; save(); S.streak = 0; drawScore(); newQuestion(); hint(); });
  $('k-up').addEventListener('click', () => { S.base = Math.min(72, S.base + 12); drawKeyboard(); });
  $('k-down').addEventListener('click', () => { S.base = Math.max(24, S.base - 12); drawKeyboard(); });

  // in a drill a finger may be sliding the keyboard along, so a touch counts when it lifts; free play sounds at once
  let touch = false;
  const press = e => {
    if (e.type === 'pointerdown') { touch = e.pointerType === 'touch' && S.mode !== 'free'; if (touch) return; } else if (!touch) return;
    const k = e.target.closest('[data-midi]');
    if (!k) return;
    e.preventDefault();
    const m = +k.dataset.midi;
    if (S.mode === 'free') {
      tone(midiToFreq(m), { voice: 'piano', dur: 1.6 });
      k.classList.add('k-press');
      setTimeout(() => k.classList.remove('k-press'), 180);
    } else if (S.answer === 'tap') {
      answer(m);
    } else {
      tone(midiToFreq(m), { voice: 'piano', dur: 1 });
    }
  };
  $('k-kb').addEventListener('pointerdown', press);
  $('k-kb').addEventListener('click', press);
  setMode('read');
}
