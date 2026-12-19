// Graded note reading with key signatures. Piano answers on the keyboard; guitar and bass on the neck.
// Guitar music is written an octave above the sound (treble clef); bass likewise in the bass clef.
import { READING } from './syllabus.js';
import { spellScale, parseNote, LETTERS } from './music.js';
import { keyboard, fretboard, esc } from './draw.js';
import { midiToFreq, freqToMidi, pc } from './theory.js';
import { tuningOf, listenFloor } from './tuning.js';
import { tone } from './audio.js';
import { listen, stopListening, micError } from './listen.js';
import { makeStabiliser } from './pitch.js';
import { data, save } from './store.js';
import { segSet, pick } from './ui.js';

const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];  // B E A D G C F
const T_SHARP = [38, 35, 39, 36, 33, 37, 34];
const T_FLAT = [34, 37, 33, 36, 32, 35, 31];
const stepMidi = step => (Math.floor(step / 7) + 1) * 12 + NAT[step % 7];

let S = null;

function keyInfo(k) {
  const [t, q] = k.split(' ');
  const minor = q === 'minor';
  const names = spellScale(t, minor ? 'natural' : 'major');
  const keyAcc = [0, 0, 0, 0, 0, 0, 0];
  for (const n of names) { const p = parseNote(n); keyAcc[p.letter] = p.acc; }
  return { name: k, tonic: t, minor, names, keyAcc, pc: parseNote(t).pc };
}

function cumulativeKeys(list, g) {
  const out = [];
  for (let i = 0; i <= g; i++) for (const k of list[i].keys) if (!out.includes(k)) out.push(k);
  return out.length ? out : ['C major'];
}

// spelled name + midi -> staff step
function stepOf(name, midi) {
  const p = parseNote(name);
  const natural = midi - p.acc;
  return (Math.floor(natural / 12) - 1) * 7 + p.letter;
}

function noteFromStep(step, acc, clef, key) {
  return { step, acc, clef, key, midi: stepMidi(step) + acc, name: LETTERS[step % 7] + (acc ? ACC[acc] : '') };
}

// ---------- question generators ----------
function pianoQuestion(g) {
  const lv = READING.piano[g];
  const key = keyInfo(pick(cumulativeKeys(READING.piano, g)));
  if (lv.range === 'five' || lv.range === 'octave') {
    const clef = Math.random() < 0.5 ? 'treble' : 'bass';
    const t = 60 + ((key.pc - 0 + 12) % 12) - (key.pc > 7 ? 12 : 0) - (clef === 'bass' ? 12 : 0);
    const iv = spellScale(key.tonic, key.minor ? 'harmonic' : 'major');
    const ivSemis = key.minor ? [0, 2, 3, 5, 7, 8, 11] : [0, 2, 4, 5, 7, 9, 11];
    const top = lv.range === 'five' ? 4 : 7;
    const d = Math.floor(Math.random() * (top + 1));
    const name = iv[d % 7];
    const midi = t + ivSemis[d % 7] + (d === 7 ? 12 : 0);
    const p = parseNote(name);
    return noteFromStep(stepOf(name, midi), p.acc, clef, key);
  }
  const [tl, th, bl, bh] = lv.range;
  const clef = Math.random() < 0.55 ? 'treble' : 'bass';
  const step = clef === 'treble' ? tl + Math.floor(Math.random() * (th - tl + 1)) : bl + Math.floor(Math.random() * (bh - bl + 1));
  let acc = key.keyAcc[step % 7];
  if (lv.acc === 'minor' && key.minor) {
    const deg = (step % 7 - parseNote(key.tonic).letter + 7) % 7;
    if ((deg === 6 || deg === 5) && Math.random() < 0.5) acc += 1;
  } else if (lv.acc === 'chromatic' && Math.random() < 0.25) {
    acc += acc >= 1 ? -1 : acc <= -1 ? 1 : (Math.random() < 0.5 ? 1 : -1);
  }
  return noteFromStep(step, acc, clef, key);
}

function frettedQuestion(inst, g) {
  const lv = READING[inst][g];
  const key = keyInfo(pick(cumulativeKeys(READING[inst], g)));
  const scale = spellScale(key.tonic, key.minor ? 'harmonic' : 'major').concat(key.minor ? spellScale(key.tonic, 'natural') : []);
  const low = Math.min(...tuningOf(inst).open);
  let pool;
  if (lv.notes) pool = lv.notes.filter(m => m >= low);
  else {
    // extra low strings (5- and 6-string bass, 7-string guitar) join in from Grade 2
    const lo = g >= 2 ? Math.min(lv.lo, low) : lv.lo;
    pool = [];
    for (let m = Math.max(lo, low); m <= lv.hi; m++) pool.push(m);
  }
  if (!pool.length) pool = [low + 7];
  const fits = pool.filter(m => scale.some(n => parseNote(n).pc === pc(m)));
  let midi = pick(fits.length ? fits : pool);
  let name = scale.find(n => parseNote(n).pc === pc(midi)) || 'C';
  if (lv.acc && Math.random() < 0.15) {
    const up = Math.random() < 0.5;
    const p = parseNote(name);
    if ((up && p.acc < 1) || (!up && p.acc > -1)) {
      const m2 = midi + (up ? 1 : -1);
      if (m2 >= (lv.lo ?? 40) && m2 <= (lv.hi ?? 84)) { midi = m2; name = LETTERS[p.letter] + ACC[p.acc + (up ? 1 : -1)]; }
    }
  }
  const written = midi + 12;
  const p = parseNote(name.replace('♮', ''));
  const q = noteFromStep(stepOf(name.replace('♮', ''), written), p.acc, inst === 'bass' ? 'bass' : 'treble', key);
  q.midi = midi; // sounding pitch
  return q;
}

// ---------- drawing ----------
function staffSvg(q, state = '') {
  const gap = 12, bottom = 104, x0 = 10;
  const ref = q.clef === 'bass' ? 18 : 30;
  const yOf = s => bottom - (s - ref) * gap / 2;
  const sig = q.key.keyAcc;
  const sharps = sig.filter(a => a > 0).length, flats = sig.filter(a => a < 0).length;
  const n = sharps || flats;
  const ksX = x0 + 44;
  const nx = ksX + n * 11 + 46;
  const w = nx + 50;
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="${x0}" x2="${w - 6}" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
  s += q.clef === 'bass'
    ? `<text x="${x0 + 4}" y="${bottom - 3 * gap + 1}" class="clef cb">𝄢</text>`
    : `<text x="${x0 + 2}" y="${bottom - gap + 1}" class="clef ct">𝄞</text>`;
  const shift = q.clef === 'bass' ? -14 : 0;
  for (let i = 0; i < n; i++) {
    const st = (sharps ? T_SHARP : T_FLAT)[i] + shift;
    s += `<text x="${ksX + i * 11}" y="${yOf(st) + 7}" class="acc ks">${sharps ? '♯' : '♭'}</text>`;
  }
  const y = yOf(q.step), off = q.step - ref;
  for (let k = -2; k >= off; k -= 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  for (let k = 10; k <= off; k += 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  if (q.acc !== sig[q.step % 7]) s += `<text x="${nx - 26}" y="${y + 7}" class="acc ${state}">${ACC[q.acc]}</text>`;
  const up = off < 4;
  s += `<line x1="${up ? nx + 7.5 : nx - 7.5}" x2="${up ? nx + 7.5 : nx - 7.5}" y1="${y}" y2="${up ? y - 36 : y + 36}" class="stem ${state}"/>`;
  s += `<ellipse cx="${nx}" cy="${y}" rx="8.5" ry="6" transform="rotate(-20 ${nx} ${y})" class="nh ${state}"/>`;
  const top = Math.min(18, y - 50), bot = Math.max(154, y + 50);
  return `<svg class="staff" viewBox="0 ${top} ${w} ${bot - top}" style="max-width:${Math.round(w * 1.25)}px" role="img" aria-label="Note on the staff">${s}</svg>`;
}

function answerArea() {
  if (S.inst === 'piano') {
    const marks = S.marks || new Map();
    return `<div class="scroll kbwrap">${keyboard(60, 83, marks)}</div>`;
  }
  const tn = tuningOf(S.inst);
  const tuning = tn.strings;
  const lv = READING[S.inst][S.g];
  const hi = lv.notes ? Math.max(...lv.notes) : lv.hi;
  const frets = Math.max(5 + tn.capo, Math.min(22, hi - tuning[tuning.length - 1]));
  const marks = [];
  for (let s = 0; s < tuning.length; s++) for (let f = tn.capo; f <= frets; f++) {
    const hit = S.hit && S.hit.s === s && S.hit.f === f;
    marks.push({ s, f, label: hit ? S.hit.label : '', cls: hit ? S.hit.cls : 'ghost' });
  }
  S.ghosts = marks;
  return `<div class="scroll">${fretboard(tuning, frets, marks, { capo: tn.capo })}</div>`;
}

// ---------- flow ----------
function newQ() {
  let q;
  let tries = 0;
  do q = S.inst === 'piano' ? pianoQuestion(S.g) : frettedQuestion(S.inst, S.g);
  while (S.q && q.midi === S.q.midi && tries++ < 10);
  S.q = q;
  S.locked = false;
  S.marks = null;
  S.hit = null;
  S.shown = performance.now();
  draw();
}

function draw(state = '') {
  const el = S.root;
  el.querySelector('#r-q').innerHTML = staffSvg(S.q, state);
  el.querySelector('#r-key').textContent = `Key: ${S.q.key.name}`;
  el.querySelector('#r-ans').innerHTML = answerArea();
  el.querySelector('#r-right').textContent = S.right;
  el.querySelector('#r-wrong').textContent = S.wrong;
  el.querySelector('#r-streak').textContent = S.streak;
  el.querySelector('#r-best').textContent = data.reading[S.inst + S.g] || 0;
}

function feedback(t, cls = '') {
  const f = S.root.querySelector('#r-fb');
  f.textContent = t;
  f.className = 'feedback ' + cls;
}

function hint() {
  if (S.mode === 'mic') feedback(S.inst === 'piano' ? 'Play the note. Any octave counts.' : 'Play the note at the written pitch. Listening…');
  else feedback(S.inst === 'piano' ? 'Tap the key. Any octave counts.' : 'Tap where you would play it. Any string counts.');
}

function answer(midi, where, fromMic) {
  if (S.locked) return;
  const q = S.q;
  const ok = S.inst === 'piano' ? pc(midi) === pc(q.midi) : midi === q.midi;
  const flats = q.name.includes('♭') || q.key.keyAcc.some(a => a < 0);
  const nm = m => ['C', flats ? 'D♭' : 'C♯', 'D', flats ? 'E♭' : 'D♯', 'E', 'F', flats ? 'G♭' : 'F♯', 'G', flats ? 'A♭' : 'G♯', 'A', flats ? 'B♭' : 'A♯', 'B'][pc(m)];
  const shown = q.acc === q.key.keyAcc[q.step % 7] && q.acc ? `${q.name} (from the key signature)` : q.name;
  if (ok) {
    S.locked = true;
    S.right++; S.streak++;
    if (S.streak > (data.reading[S.inst + S.g] || 0)) { data.reading[S.inst + S.g] = S.streak; save(); }
    feedback(`Yes, ${shown}.`, 'good');
    if (S.inst === 'piano') S.marks = new Map([[60 + pc(midi) + (where ?? 0), { cls: 'good', label: q.name }]]);
    else if (where) S.hit = { ...where, label: q.name, cls: 'good' };
    draw('good');
    if (!fromMic) tone(midiToFreq(q.midi), { voice: S.inst, dur: 1 });
    setTimeout(newQ, fromMic ? 900 : 800);
  } else {
    if (fromMic && performance.now() < S.cool) return;
    S.cool = performance.now() + 900;
    S.wrong++; S.streak = 0;
    let t = `That was ${nm(midi)}.`;
    if (S.inst !== 'piano' && pc(midi) === pc(q.midi)) t = `Right letter, wrong octave: it sounds ${midi > q.midi ? 'lower' : 'higher'} than that.`;
    feedback(t + ' Try again.', 'bad');
    if (S.inst === 'piano') S.marks = new Map([[60 + pc(midi) + (where ?? 0), { cls: 'bad', label: nm(midi) }]]);
    else if (where) S.hit = { ...where, label: nm(midi), cls: 'bad' };
    draw();
  }
}

async function setMode(v) {
  S.mode = v;
  segSet(S.root.querySelector('#r-mode'), v);
  if (v === 'mic') {
    const stab = makeStabiliser(3);
    try {
      await listen(r => {
        const n = stab(r && r.clarity > 0.85 ? freqToMidi(r.freq) : null);
        if (n !== null) answer(n, null, true);
      }, { minF: listenFloor(S.inst), maxF: 2000 });
      hint();
    } catch (err) {
      feedback(micError(err), 'bad');
      S.mode = 'tap';
      segSet(S.root.querySelector('#r-mode'), 'tap');
    }
  } else { stopListening(); hint(); }
}

export function renderReading(el, inst, g) {
  const lv = READING[inst][g];
  const keys = cumulativeKeys(READING[inst], g);
  const fresh = lv.keys.length ? lv.keys : [];
  const keyText = fresh.length && g > 0 ? `New keys: ${fresh.join(', ')}, plus ${keys.length - fresh.length} from earlier grades.` : `Keys: ${keys.join(', ')}.`;
  const what = inst === 'piano'
    ? (lv.range === 'five' ? 'Five-finger positions in treble and bass clefs.' : lv.range === 'octave' ? 'One octave from the key note, both clefs.' : 'Both clefs, across the range of this grade.') + (lv.acc === 'chromatic' ? ' Includes accidentals.' : lv.acc === 'minor' ? ' Includes raised 6ths and 7ths in minor keys.' : '')
    : `${inst === 'guitar' ? 'Treble clef, sounding an octave lower than written' : 'Bass clef, sounding an octave lower than written'}. Range: ${lv.pos}${g >= 2 && Math.min(...tuningOf(inst).open) < (lv.lo ?? 99) ? ', plus your extra low string' : ''}. Tuning: ${tuningOf(inst).label}.${lv.acc ? ' Includes accidentals.' : ''}`;
  el.innerHTML = `<div class="card drill">
    <p class="small left">${esc(what)} ${esc(keyText)} ${inst === 'piano' ? 'Keys follow the ABRSM sight-reading table.' : 'Keys follow the Trinity sight-reading tables; the ranges are this app’s own steps.'}</p>
    <div class="drillhead"><b id="r-key"></b><div class="seg small" id="r-mode"><button data-v="tap" aria-pressed="true">Tap</button><button data-v="mic">Listen</button></div></div>
    <div id="r-q" class="question"></div>
    <p id="r-fb" class="feedback" role="status"></p>
    <div class="score"><div><b id="r-right">0</b><span>right</span></div><div><b id="r-wrong">0</b><span>missed</span></div><div><b id="r-streak">0</b><span>in a row</span></div><div><b id="r-best">0</b><span>best run</span></div></div>
  </div>
  <div class="card kbcard"><div id="r-ans"></div></div>`;
  S = { root: el, inst, g, mode: 'tap', right: 0, wrong: 0, streak: 0, q: null, cool: 0 };
  el.querySelector('#r-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== S.mode) setMode(b.dataset.v); });
  el.querySelector('#r-ans').addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-midi]');
    if (!k) return;
    e.preventDefault();
    const m = +k.dataset.midi;
    if (S.mode === 'mic') { tone(midiToFreq(m), { voice: S.inst, dur: 0.8 }); return; }
    if (S.inst === 'piano') answer(m, m - 60 - pc(m));
    else {
      const idx = [...k.parentNode.querySelectorAll('.dot')].indexOf(k);
      const g = S.ghosts[idx];
      answer(m, { s: g.s, f: g.f });
    }
  });
  newQ();
  hint();
}

export function leaveReading() {
  if (S && S.mode === 'mic') stopListening();
  S = null;
}
