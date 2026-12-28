// Chords and scales tab, for piano, guitar and bass.
import { keyboard, fretboard, chordBox, esc } from './draw.js';
import { tone, audio } from './audio.js';
import { CHORDS, SCALES, ROOTS, midiToFreq, noteName, pc, useFlats, intervalName } from './theory.js';
import { neckLen } from './wood.js';
import { tuningOf, chordShapes, shapeMidis, boxFrets, tuningControls, setTuning, setCapo, soundChange } from './tuning.js';
import { INSTRUMENTS, data } from './store.js';
import { go } from './links.js';

// The scale to jam on for a scale or chord in the Reference.
const CHORD_JAM = { maj: 'majpent', min: 'minpent', 7: 'mixo', maj7: 'major', m7: 'dorian', 6: 'majpent', m6: 'dorian', sus2: 'majpent', sus4: 'mixo', add9: 'major' };
const SCALE_JAM = ['major', 'majpent', 'nminor', 'hminor', 'mminor', 'minpent', 'blues', 'dorian', 'mixo'];
const jamScale = () => (S.kind === 'chord' ? CHORD_JAM[S.type] : SCALE_JAM.includes(S.type) ? S.type : null);

const $ = id => document.getElementById(id);
const S = { inst: 'piano', kind: 'chord', root: 0, type: 'maj', label: 'name' };

function seg(id, v) {
  for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === String(v));
}

function current() {
  const list = S.kind === 'chord' ? CHORDS : SCALES;
  return list.find(x => x.id === S.type) || list[0];
}

function fillTypes() {
  const list = S.kind === 'chord' ? CHORDS : SCALES;
  if (!list.some(x => x.id === S.type)) S.type = list[0].id;
  $('c-type').innerHTML = list.map(x => `<option value="${x.id}" ${x.id === S.type ? 'selected' : ''}>${x.name}</option>`).join('');
}

// Notes to play, as MIDI numbers, low to high.
function voicing() {
  const it = current();
  const ivs = S.kind === 'chord' ? [...it.iv].sort((a, b) => a - b) : it.iv;
  const base = (S.inst === 'bass' ? 36 : S.inst === 'guitar' ? 48 : 60) + S.root - (S.root > 6 ? 12 : 0);
  let notes = ivs.map(i => base + i);
  if (S.kind === 'chord' && S.type === 'add9') notes = [base, base + 4, base + 7, base + 14];
  if (S.kind === 'scale') notes.push(base + 12);
  return notes;
}

function render() {
  const it = current();
  const flats = useFlats(S.root, !!it.minor || /^(min|m7|m6|dim)$/.test(it.id));
  const nm = m => noteName(m, flats);
  const rootName = nm(S.root);
  const label = (semi, m) => (S.label === 'iv' ? intervalName(semi, S.kind === 'chord' ? it.id : '') : nm(m));
  const ivs = it.iv;
  const pcs = new Map(ivs.map(i => [pc(S.root + i), i]));

  $('c-name').textContent = S.kind === 'chord' ? `${rootName}${it.sym}` + (it.sym ? '' : ' major') : `${rootName} ${it.name.toLowerCase()}`;
  if (S.kind === 'chord' && it.id === 'min') $('c-name').textContent = `${rootName} minor (${rootName}m)`;
  $('c-jam').hidden = !jamScale();
  $('c-jam').title = `A backing track to play ${$('c-name').textContent} over`;
  $('c-notes').innerHTML = ivs.map((i, n) => `<span class="chip ${n === 0 ? 'root' : ''}">${esc(nm(S.root + i))}<small>${esc(intervalName(i, S.kind === 'chord' ? it.id : ''))}</small></span>`).join('');

  let shapes = '', view = '', tip = '';
  if (S.inst === 'piano') {
    const notes = voicing();
    const lo = notes[0] - pc(notes[0]);
    const hi = Math.max(lo + 23, notes[notes.length - 1] + (11 - pc(notes[notes.length - 1])));
    const marks = new Map(notes.map(m => [m, { cls: m === notes[0] ? 'root' : 'on', label: label(m - notes[0], m) }]));
    view = keyboard(lo, hi, marks);
    tip = S.kind === 'chord'
      ? 'Root position shown. Try the inversions too: move the lowest note up an octave.'
      : 'Play hands separately first, slowly and evenly, then build speed with the metronome.';
  } else {
    const tn = tuningOf(S.inst);
    const tuning = tn.strings;
    const frets = neckLen(S.inst);
    const marks = [];
    tuning.forEach((open, s) => {
      for (let f = tn.capo; f <= frets; f++) {
        const m = open + f, iv = pcs.get(pc(m));
        if (iv !== undefined) marks.push({ s, f, label: label(iv, m), cls: iv === 0 ? 'root' : '' });
      }
    });
    view = fretboard(tuning, frets, marks, { capo: tn.capo }) + `<p class="swipe">Swipe sideways for frets up to ${frets}. ${esc(tn.label)}.</p><button data-neck="${S.inst}" class="neckbtn">Fretboard…</button>`;
    if (S.inst === 'guitar' && S.kind === 'chord') {
      const list = chordShapes(ROOTS[S.root], it.id);
      shapes = list.map((sh, i) => {
        const labs = shapeMidis(sh.frets).map(m => (m === null ? '' : label(pc(m - S.root), m)));
        return `<button class="shape" data-shape="${i}" aria-label="Play ${esc(sh.label)} shape">${chordBox(boxFrets(sh.frets), labs)}<span>${esc(sh.label)}</span></button>`;
      }).join('');
      S.shapes = list;
      tip = 'Tap a chord box to hear it strummed. The fretboard shows every place the chord tones fall.';
    } else if (S.inst === 'bass' && S.kind === 'chord') {
      tip = 'For a bass line, start with the root, then add the fifth and octave. Tap a dot to hear it.';
    } else {
      tip = 'Tap any dot to hear it. Learn one position first, then join positions along the neck.';
    }
  }
  $('c-tun').innerHTML = tuningControls(S.inst, 'c');
  if (S.inst === 'guitar' && S.kind === 'chord' && !shapes) tip = 'No chord box found for this chord in this tuning. The fretboard shows where its notes fall.';
  $('c-shapes').innerHTML = shapes;
  $('c-view').innerHTML = view;
  $('c-tip').textContent = tip;
}

function play() {
  const a = audio();
  const voice = S.inst;
  const t0 = a.currentTime + 0.05;
  const notes = voicing();
  if (S.kind === 'chord') {
    notes.forEach((m, i) => tone(midiToFreq(m), { voice, when: t0 + i * 0.09, dur: 2.2, gain: 0.25 }));
    notes.forEach(m => tone(midiToFreq(m), { voice, when: t0 + notes.length * 0.09 + 0.5, dur: 2.2, gain: 0.2 }));
  } else {
    const run = [...notes, ...notes.slice(0, -1).reverse()];
    run.forEach((m, i) => tone(midiToFreq(m), { voice, when: t0 + i * 0.32, dur: 0.5, gain: 0.3, line: voice === 'piano' ? null : 'run' }));
  }
}

// Opens a scale or chord from a routine link. key is a note name such as "A" or "B♭".
export function gotoExplore({ inst, kind, type, key }) {
  if (inst) S.inst = inst;
  if (kind) S.kind = kind;
  if (type) S.type = type;
  if (key) S.root = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[key[0]] + (key[1] === '♯' ? 1 : key[1] === '♭' ? -1 : 0) + 12) % 12;
  seg('c-inst', S.inst); seg('c-kind', S.kind); seg('c-root', S.root);
  fillTypes(); render();
}

export function initChords() {
  document.addEventListener('neckchange', render);
  if (INSTRUMENTS.some(i => i.id === data.prefs.instrument)) S.inst = data.prefs.instrument;
  $('c-inst').innerHTML = INSTRUMENTS.map(i => `<button data-v="${i.id}" aria-pressed="${i.id === S.inst}">${i.name}</button>`).join('');
  $('c-root').innerHTML = ROOTS.map((r, i) => `<button data-v="${i}" aria-pressed="${i === S.root}">${r}</button>`).join('');
  fillTypes();

  $('c-inst').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.inst = b.dataset.v; seg('c-inst', S.inst); render(); });
  $('c-kind').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.kind = b.dataset.v; seg('c-kind', S.kind); fillTypes(); render(); });
  $('c-root').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.root = +b.dataset.v; seg('c-root', S.root); render(); });
  $('c-type').addEventListener('change', e => { S.type = e.target.value; render(); });
  $('c-label').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.label = b.dataset.v; seg('c-label', S.label); render(); });
  $('c-play').addEventListener('click', play);
  $('c-jam').addEventListener('click', () => { const sc = jamScale(); if (sc) go({ v: 'tools', sub: 'backing', jam: { scale: sc, tonic: ROOTS[S.root] } }, data.prefs.instrument); });
  $('c-tun').addEventListener('change', e => {
    if (e.target.id === 'c-tuning') setTuning(S.inst, e.target.value);
    else if (e.target.id === 'c-capo') setCapo(+e.target.value);
    else if (soundChange(e, S.inst, 'c')) return;
    else return;
    render();
  });

  $('c-shapes').addEventListener('click', e => {
    const b = e.target.closest('[data-shape]');
    if (!b) return;
    const notes = shapeMidis(S.shapes[+b.dataset.shape].frets).filter(m => m !== null);
    const t0 = audio().currentTime + 0.03;
    notes.forEach((m, i) => tone(midiToFreq(m), { voice: 'guitar', when: t0 + i * 0.035, dur: 2.4, gain: 0.2 }));
  });
  $('c-view').addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-midi]');
    if (!k) return;
    tone(midiToFreq(+k.dataset.midi), { voice: S.inst, dur: 1.4 });
    k.classList.add('lit');
    setTimeout(() => k.classList.remove('lit'), 250);
  });
  render();
}
