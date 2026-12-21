// Tuner tab: chromatic, guitar and bass, with a cents meter.
import { tone } from './audio.js';
import { listen, stopListening, listening, micError } from './listen.js';
import { noteName } from './theory.js';
import { data, save } from './store.js';

const A = () => data.prefs.a4 || 440;
import { TUNING_SETS, tuningOf, setTuning } from './tuning.js';

const $ = id => document.getElementById(id);
const S = { inst: 'bass', hist: [], inSince: 0, last: 0 };

function drawMeter() {
  let g = '<path class="zone" d="M 136.4 31.7 A 130 130 0 0 1 163.6 31.7"/>';
  for (let c = -50; c <= 50; c += 10) {
    const a = (c / 50) * 60 * Math.PI / 180;
    const r1 = c === 0 ? 112 : 120, r2 = 136;
    g += `<line class="tick ${c === 0 ? 'mid' : ''}" x1="${150 + r1 * Math.sin(a)}" y1="${160 - r1 * Math.cos(a)}" x2="${150 + r2 * Math.sin(a)}" y2="${160 - r2 * Math.cos(a)}"/>`;
  }
  g += '<text class="lab" x="22" y="150">flat</text><text class="lab" x="278" y="150">sharp</text>';
  g += '<line id="t-needle" class="needle" x1="150" y1="160" x2="150" y2="40"/><circle class="hub" cx="150" cy="160" r="7"/>';
  $('t-svg').innerHTML = g;
}

// The tuner follows the tuning chosen for guitar or bass; capo is ignored here.
function cur() {
  if (S.inst === 'chromatic') return null;
  return { strings: tuningOf(S.inst).strings };
}

function fillSelect() {
  const g = tuningOf('guitar'), b = tuningOf('bass');
  $('t-inst').innerHTML = `<option value="chromatic">Chromatic (any note)</option>`
    + `<optgroup label="Bass">${TUNING_SETS.bass.map(x => `<option value="bass:${x.id}" ${S.inst === 'bass' && x.id === b.id ? 'selected' : ''}>${x.name}: ${x.notes}</option>`).join('')}</optgroup>`
    + `<optgroup label="Guitar">${TUNING_SETS.guitar.map(x => `<option value="guitar:${x.id}" ${S.inst === 'guitar' && x.id === g.id ? 'selected' : ''}>${x.name}: ${x.notes}</option>`).join('')}</optgroup>`;
  if (S.inst === 'chromatic') $('t-inst').value = 'chromatic';
}

function drawStrings(near = -1, ok = false) {
  const t = cur();
  $('t-strings').innerHTML = t ? t.strings.map((m, i) =>
    `<button data-m="${m}" class="${i === near ? (ok ? 'ok' : 'near') : ''}" aria-label="Play ${noteName(m)} string">${noteName(m)}</button>`).join('') : '';
}

const freqOf = m => A() * 2 ** ((m - 69) / 12);

function show(r) {
  const needle = $('t-needle');
  if (!r || r.clarity < 0.74) {
    if (performance.now() - S.last > 1200) {
      needle.style.transform = 'rotate(0deg)';
      needle.classList.remove('in');
      $('t-note').classList.remove('in');
    }
    return;
  }
  S.last = performance.now();
  // median of the last 5 readings to steady the needle
  S.hist.push(r.freq);
  if (S.hist.length > 5) S.hist.shift();
  const f = [...S.hist].sort((a, b) => a - b)[Math.floor(S.hist.length / 2)];
  const exact = 69 + 12 * Math.log2(f / A());
  let target = Math.round(exact), near = -1;
  const t = cur();
  if (t) {
    let best = 1e9;
    t.strings.forEach((m, i) => { const d = Math.abs(exact - m); if (d < best) { best = d; near = i; } });
    target = t.strings[near];
    if (best > 1.2) { target = Math.round(exact); near = -1; } // not close to any string: show the note itself
  }
  const cents = Math.max(-50, Math.min(50, (exact - target) * 100));
  const inTune = Math.abs(cents) < 5;
  needle.style.transform = `rotate(${(cents / 50) * 60}deg)`;
  needle.classList.toggle('in', inTune);
  $('t-note').textContent = noteName(target) + (Math.floor(target / 12) - 1);
  $('t-note').classList.toggle('in', inTune);
  const off = Math.round((exact - target) * 100);
  $('t-freq').textContent = `${f.toFixed(1)} Hz · ${inTune ? 'in tune' : Math.abs(off) > 50 ? (off > 0 ? 'far too sharp' : 'far too flat') : `${Math.abs(off)} cents ${off > 0 ? 'sharp, tune down' : 'flat, tune up'}`}`;
  if (inTune && !S.inSince) S.inSince = performance.now();
  if (!inTune) S.inSince = 0;
  drawStrings(near, inTune && performance.now() - S.inSince > 600);
}

async function toggle() {
  if (listening()) { stopTuner(); return; }
  try {
    S.hist = []; S.last = 0;
    const low = S.inst === 'chromatic' ? 26 : 0.85 * A() * 2 ** ((Math.min(...cur().strings) - 69) / 12);
    await listen(show, { minF: S.inst === 'chromatic' ? 26 : low, maxF: S.inst === 'chromatic' ? 2100 : 1000, minRms: 0.0025 });
    $('t-start').textContent = 'Stop listening';
    $('t-msg').textContent = '';
    $('t-freq').textContent = 'Listening… play one string or note at a time';
  } catch (err) {
    $('t-msg').textContent = micError(err);
  }
}

export function refreshTuner() { fillSelect(); drawStrings(); }
// The instrument switch: guitar and bass use their tuning, piano the chromatic tuner.
export function tunerFor(inst) {
  S.inst = inst === 'piano' ? 'chromatic' : inst;
  refreshTuner();
}

export function stopTuner() {
  stopListening();
  $('t-start').textContent = 'Start listening';
  $('t-freq').textContent = 'Tap Start, then play a note';
  $('t-note').textContent = '–';
  $('t-note').classList.remove('in');
  const n = $('t-needle');
  if (n) { n.style.transform = 'rotate(0deg)'; n.classList.remove('in'); }
  drawStrings();
}

export function initTuner() {
  drawMeter();
  fillSelect();
  drawStrings();
  $('t-start').addEventListener('click', toggle);
  $('t-inst').addEventListener('change', e => {
    const [inst, id] = e.target.value.split(':');
    S.inst = inst;
    if (id) setTuning(inst, id);
    const was = listening();
    drawStrings();
    if (was) { stopListening(); toggle(); }
  });
  $('t-strings').addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (b) tone(freqOf(+b.dataset.m), { voice: S.inst.startsWith('bass') ? 'bass' : 'guitar', dur: 2.5, gain: 0.3 });
  });
  const setA4 = v => { data.prefs.a4 = Math.max(430, Math.min(450, v)); save(); $('t-a4').textContent = A(); };
  $('t-a4').textContent = A();
  $('t-a4m').addEventListener('click', () => setA4(A() - 1));
  $('t-a4p').addEventListener('click', () => setA4(A() + 1));
}
