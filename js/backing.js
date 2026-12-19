// Backing tracks: drums, bass and chords in a chosen key, style and tempo, to play along to.
import { audio, tone, drum, soundReady } from './audio.js';
import { midiToFreq } from './theory.js';
import { spellScale } from './music.js';
import { data, save } from './store.js';
import { esc } from './draw.js';

const $ = id => document.getElementById(id);

// steps: grid steps in a bar; beat: steps per beat; drums: step -> hits; bass: [step, chord-tone semitones, length]; comp: [step, length]
const STYLES = {
  rock: { name: 'Rock', steps: 16, beat: 4, bpm: 110,
    drums: { 0: 'kh', 2: 'h', 4: 'sh', 6: 'h', 8: 'kh', 10: 'kh', 12: 'sh', 14: 'h' },
    bass: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 0, 2]],
    comp: [[0, 6], [6, 2], [8, 6], [14, 2]] },
  pop: { name: 'Pop', steps: 16, beat: 4, bpm: 96,
    drums: { 0: 'kh', 2: 'h', 4: 'sh', 6: 'kh', 8: 'kh', 10: 'h', 12: 'sh', 14: 'h' },
    bass: [[0, 0, 6], [6, 0, 2], [8, 0, 6], [14, 7, 2]],
    comp: [[0, 4], [4, 4], [8, 4], [12, 4]] },
  funk: { name: 'Funk', steps: 16, beat: 4, bpm: 100,
    drums: { 0: 'kh', 1: 'h', 2: 'h', 3: 'kh', 4: 'sh', 5: 'h', 6: 'h', 7: 'g', 8: 'h', 9: 'h', 10: 'kh', 11: 'h', 12: 'sh', 13: 'h', 14: 'o', 15: 'g' },
    bass: [[0, 0, 2], [3, 12, 1], [6, 0, 1], [10, 7, 2], [13, 12, 1], [14, 10, 1]],
    comp: [[2, 1], [6, 1], [10, 1], [14, 1]], short: true },
  shuffle: { name: 'Blues shuffle', steps: 12, beat: 3, bpm: 90,
    drums: { 0: 'kh', 2: 'h', 3: 'sh', 5: 'h', 6: 'kh', 8: 'h', 9: 'sh', 11: 'h' },
    bass: [[0, 0, 2], [2, 0, 1], [3, 4, 2], [5, 4, 1], [6, 7, 2], [8, 7, 1], [9, 9, 2], [11, 10, 1]],
    comp: [[3, 2], [9, 2]] },
  ballad: { name: '6/8 ballad', steps: 6, beat: 3, bpm: 50,
    drums: { 0: 'kh', 1: 'h', 2: 'h', 3: 'sh', 4: 'h', 5: 'h' },
    bass: [[0, 0, 3], [3, 7, 3]],
    comp: [[0, 6]], arp: [0, 7, 12, 16, 12, 7] },
};

const PROGS = [
  { id: 'pop4', name: 'I – V – vi – IV', mode: 'major', chords: ['I', 'V', 'vi', 'IV'] },
  { id: 'rock', name: 'I – IV – V – IV', mode: 'major', chords: ['I', 'IV', 'V', 'IV'] },
  { id: '50s', name: 'I – vi – IV – V', mode: 'major', chords: ['I', 'vi', 'IV', 'V'] },
  { id: 'vi', name: 'vi – IV – I – V', mode: 'major', chords: ['vi', 'IV', 'I', 'V'] },
  { id: '251', name: 'ii – V – I – I', mode: 'major', chords: ['ii', 'V', 'I', 'I'] },
  { id: 'blues', name: '12-bar blues', mode: 'blues', chords: ['I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'] },
  { id: 'min1', name: 'i – VI – III – VII', mode: 'minor', chords: ['i', 'VI', 'III', 'VII'] },
  { id: 'min2', name: 'i – iv – v – i', mode: 'minor', chords: ['i', 'iv', 'v', 'i'] },
  { id: 'min3', name: 'i – VII – VI – VII', mode: 'minor', chords: ['i', 'VII', 'VI', 'VII'] },
  { id: 'one', name: 'One chord (vamp)', mode: 'major', chords: ['I'] },
];
const TONICS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const DEG = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
const MINOR_DEG = { iii: 3, vi: 8, vii: 10 };

function prefs() {
  if (!data.prefs.jam) data.prefs.jam = { style: 'rock', prog: 'pop4', tonic: 'A', bpm: 110, drums: true, bass: true, chords: true, chordVoice: 'piano' };
  return data.prefs.jam;
}

// 'vi' in a key -> {root pc offset, quality: '' | 'm' | '7', name}
function chordOf(roman, tonic, mode) {
  const m = roman.match(/^([ivIV]+)(7?)$/);
  const word = m[1].toLowerCase();
  const minorChord = m[1] === m[1].toLowerCase();
  let off = DEG[word];
  if (mode === 'minor' && MINOR_DEG[word] !== undefined) off = MINOR_DEG[word];
  const qual = m[2] ? '7' : minorChord ? 'm' : '';
  const names = spellScale(tonic, mode === 'minor' ? 'natural' : 'major');
  const idx = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'].indexOf(word);
  return { off, qual, name: names[idx] + qual, iv: qual === 'm' ? [0, 3, 7] : qual === '7' ? [0, 4, 7, 10] : [0, 4, 7] };
}

const S = { on: false, timer: null, step: 0, bar: 0, next: 0, t0: 0, ui: [] };

function scaleTip(p, tonic) {
  if (p.mode === 'blues') return `${tonic} blues or ${tonic} minor pentatonic; ${tonic} major pentatonic for a brighter sound`;
  if (p.mode === 'minor') return `${tonic} minor pentatonic or ${tonic} natural minor`;
  return `${tonic} major pentatonic or ${tonic} major`;
}

function draw() {
  const p = prefs();
  const prog = PROGS.find(x => x.id === p.prog);
  const mode = prog.mode === 'minor' ? 'minor' : 'major';
  const keyName = `${p.tonic} ${mode === 'minor' ? 'minor' : 'major'}`;
  const chords = prog.chords.map(r => chordOf(r, p.tonic, mode));
  $('j-key').innerHTML = TONICS.map(t => `<option ${t === p.tonic ? 'selected' : ''}>${t}</option>`).join('');
  $('j-style').innerHTML = Object.entries(STYLES).map(([k, s]) => `<option value="${k}" ${k === p.style ? 'selected' : ''}>${s.name}</option>`).join('');
  $('j-prog').innerHTML = PROGS.map(x => `<option value="${x.id}" ${x.id === p.prog ? 'selected' : ''}>${esc(x.name)}${x.mode === 'minor' ? ' (minor)' : ''}</option>`).join('');
  $('j-bpm').value = p.bpm; $('j-bpmv').textContent = p.bpm;
  for (const k of ['drums', 'bass', 'chords']) $('j-' + k).checked = p[k];
  $('j-voice').value = p.chordVoice;
  $('j-chart').innerHTML = chords.map((c, i) => `<span class="jc" data-i="${i}">${esc(c.name)}</span>`).join('');
  $('j-tip').textContent = `In ${keyName}. To improvise, try ${scaleTip(prog, p.tonic)}.`;
  S.chords = chords; S.prog = prog;
}

function schedule() {
  const a = audio();
  const p = prefs();
  const st = STYLES[p.style];
  const stepDur = 60 / p.bpm / st.beat;
  while (S.next < a.currentTime + 0.12) {
    const t = S.next;
    const k = S.step % st.steps;
    const bar = Math.floor(S.step / st.steps);
    if (bar < 0) { // count-in: sticks on the beats
      if (k % st.beat === 0) drum('r', t, 0.9);
    } else {
      const c = S.chords[bar % S.chords.length];
      const rootBass = 33 + ((TONICS.indexOf(p.tonic) + c.off - 33) % 12 + 12) % 12; // A1 to G♯2
      if (p.drums) {
        const hits = st.drums[k] || '';
        for (const h of hits) {
          if (h === 'g') drum('g', t, 1);
          else drum(h, t, h === 'h' ? (k % st.beat === 0 ? 0.9 : 0.6) : 1);
        }
        if (k === 0 && bar % (S.chords.length === 1 ? 4 : S.chords.length) === 0) drum('c', t, 0.6);
      }
      if (p.bass) for (const [s0, semis, len] of st.bass) {
        if (s0 !== k) continue;
        // keep the blues walk inside the chord: major 3rd, 5th, 6th, flat 7th
        const iv = semis === 4 ? c.iv[1] : semis === 9 && c.qual === 'm' ? 10 : semis;
        tone(midiToFreq(rootBass + iv), { voice: 'bass', when: t, dur: len * stepDur * 0.9, gain: 0.42, line: 'jam-bass' });
      }
      if (p.chords) {
        const rootC = 52 + ((TONICS.indexOf(p.tonic) + c.off - 52) % 12 + 12) % 12; // E3 to D♯4
        if (st.arp) {
          const note = st.arp[k] === 16 ? c.iv[1] + 12 : st.arp[k];
          tone(midiToFreq(rootC + note), { voice: p.chordVoice, when: t, dur: stepDur * 2.5, gain: 0.2 });
        } else for (const [s0, len] of st.comp) {
          if (s0 !== k) continue;
          const dur = (st.short ? 0.6 : 0.95) * len * stepDur;
          c.iv.forEach((x, i) => tone(midiToFreq(rootC + x), { voice: p.chordVoice, when: t + (p.chordVoice === 'guitar' ? i * 0.012 : 0), dur, gain: 0.16 }));
        }
      }
      if (k === 0) {
        const at = (t - a.currentTime) * 1000;
        setTimeout(() => showBar(bar), Math.max(0, at));
      }
    }
    S.step++;
    S.next += stepDur;
  }
}

function showBar(bar) {
  if (!S.on) return;
  const n = S.chords.length;
  const i = bar % n;
  $('j-now').textContent = S.chords[i].name;
  $('j-next').textContent = `next: ${S.chords[(i + 1) % n].name}`;
  $('j-bar').textContent = `bar ${bar + 1}`;
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.toggle('on', +x.dataset.i === i));
}

async function start() {
  const p = prefs();
  await Promise.all(['bass', p.chordVoice, 'drums'].map(soundReady));
  const a = audio();
  const st = STYLES[p.style];
  S.on = true;
  S.step = -st.steps; // one bar of count-in
  S.next = a.currentTime + 0.1;
  $('j-go').textContent = 'Stop';
  $('j-go').classList.add('on');
  $('j-now').textContent = 'Count-in';
  $('j-next').textContent = `then ${S.chords[0].name}`;
  $('j-bar').textContent = '';
  schedule();
  S.timer = setInterval(schedule, 25);
}

export function stopBacking() {
  if (!S.on) return;
  S.on = false;
  clearInterval(S.timer);
  $('j-go').textContent = 'Play';
  $('j-go').classList.remove('on');
  document.querySelectorAll('#j-chart .jc').forEach(x => x.classList.remove('on'));
}

export function initBacking() {
  draw();
  const root = $('v-backing');
  root.addEventListener('change', e => {
    const p = prefs();
    const id = e.target.id;
    if (id === 'j-key') p.tonic = e.target.value;
    if (id === 'j-style') { p.style = e.target.value; p.bpm = STYLES[p.style].bpm; if (p.style === 'shuffle' && p.prog !== 'blues') p.prog = 'blues'; }
    if (id === 'j-prog') p.prog = e.target.value;
    if (['j-drums', 'j-bass', 'j-chords'].includes(id)) p[id.slice(2)] = e.target.checked;
    if (id === 'j-voice') { p.chordVoice = e.target.value; soundReady(p.chordVoice); }
    save();
    const playing = S.on;
    if (['j-key', 'j-style', 'j-prog'].includes(id)) { stopBacking(); draw(); if (playing) start(); }
  });
  $('j-bpm').addEventListener('input', e => { prefs().bpm = +e.target.value; $('j-bpmv').textContent = e.target.value; save(); });
  $('j-go').addEventListener('click', () => (S.on ? stopBacking() : start()));
}

// Set from a routine link, e.g. leave out the bass part for a bass player.
export function setJam(o) {
  stopBacking();
  const p = prefs();
  if (p.prog === 'one' && !o.prog) p.prog = 'pop4';
  Object.assign(p, o);
  save();
}

export function refreshBacking() { if (!S.on) draw(); }
