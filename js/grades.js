// Grades tab: graded scales, arpeggios, chords, note reading and an exam-style quiz.
import { techRows, chordRows, keysFor } from './bank.js';
import { GRADE_NAMES, SOURCES } from './syllabus.js';
import { spellChord, CHORD_TYPES, parseNote, atOrAbove, arpSeq, plainName, chordLabel } from './music.js';
import { keyboard, fretboard, chordBox, esc, tab, runStave } from './draw.js';
import { pc, midiToFreq } from './theory.js';
import { tone } from './audio.js';
import { neckLen } from './wood.js';
import { tuningOf, placeRun, runPositions, chordShapes, shapeMidis, tuningControls, setTuning, setCapo, listenFloor, boxFrets, soundChange } from './tuning.js';
import { checkSequence, notesPerSecond } from './seqcheck.js';
import { micError } from './listen.js';
import { data, save, dayKey, INSTRUMENTS } from './store.js';
import { $, segSet, segOn, openSheet, closeSheet, play, stopPlayback, pulse, pick } from './ui.js';
import { go } from './links.js';
import { renderReading, leaveReading } from './reading.js';
import { renderSight, leaveSight, renderRhythm, leaveRhythm } from './sight.js';
import { renderPieces } from './pieces.js';
import { renderPlan } from './plan.js';
import { renderMock, leaveMock } from './mock.js';
import { renderTheory, TOPICS as THT } from './theoryq.js';
import { positions, wholeNeck, degreeOf, degreeClass, runPcs, fretFinger, runFingers, pianoFingers } from './shapes.js';
import { parseNote as pn, LETTERS } from './music.js';
import { mark, record, stateLine, isDue } from './master.js';
import { auralWeak } from './aural.js';

const HOW = 'Press Check me and play it cleanly at exam speed.';

const leaveAllReading = () => { leaveReading(); leaveSight(); leaveRhythm(); };

const S = { sec: 'tech', key: {}, quiz: null, rsub: 'notes' };
const inst = () => data.prefs.gInst || 'piano';
const grade = () => data.grades[inst()] ?? 1;
const VOICE = { piano: 'piano', guitar: 'guitar', bass: 'bass' };

// ---------- helpers ----------
function seqNames(b) {
  const seq = b.rh;
  const names = b.names || [];
  const flats = names.length ? names.some(n => n.includes('♭')) : data.prefs.accidentals === 'flats';
  const peak = seq.indexOf(Math.max(...seq));
  return seq.map((m, i) => {
    const list = i > peak && b.namesDown ? [...b.namesDown, ...names] : names;
    const n = list.find(x => parseNote(x).pc === pc(m));
    return n || plainName(m, flats);
  });
}

function allTech(i, g) {
  const out = [];
  for (const r of techRows(i, g)) for (const e of r.entries) if (!e.study) out.push({ e, r });
  if (i === 'bass') for (const r of chordRows('bass', g, 'C major')) if (r.src === 'RSL') for (const e of r.entries) out.push({ e, r });
  return out;
}

export const techItems = i => allTech(i, data.grades[i] ?? 1);
export const itemName = x => { const t = requestText(x.e, x.r); return t.main.trim(); };

function progress() {
  const items = allTech(inst(), grade());
  const done = items.filter(x => data.secure[x.e.id]).length;
  return { done, total: items.length, due: items.filter(x => isDue(x.e.id)).length };
}

function tempoText(t) {
  if (!t) return '';
  return `${t.unit} = ${t.bpm}` + (t.per > 1 ? `, ${t.per} notes per click` : '');
}

const srcTag = s => `<span class="src">${esc(s)}</span>`;

// ---------- main render ----------
export function renderGrades() {
  const i = inst(), g = grade();
  segSet('g-inst', i);
  $('g-grade').innerHTML = GRADE_NAMES[i].map((n, k) => `<option value="${k}" ${k === g ? 'selected' : ''}>${n}</option>`).join('');
  $('g-prev').disabled = g <= 0;
  $('g-next').disabled = g >= 8;
  $('g-src').textContent = SOURCES[i];
  const p = progress();
  $('g-bar').style.width = p.total ? `${(100 * p.done) / p.total}%` : '0';
  $('g-count').textContent = `${p.done} of ${p.total} scales and arpeggios secure${p.due ? `, ${p.due} due for a check` : ''}`;
  $('g-tun').innerHTML = tuningControls(i, 'g');
  segSet('g-sec', S.sec);
  $('subtitle').textContent = `${INSTRUMENTS.find(x => x.id === i).name} · ${GRADE_NAMES[i][g]}`;
  leaveAllReading();
  leaveMock();
  const body = $('g-body');
  if (S.sec === 'tech') body.innerHTML = techHtml(i, g);
  else if (S.sec === 'chords') body.innerHTML = chordsHtml(i, g);
  else if (S.sec === 'quiz') { body.innerHTML = '<div id="g-mock"></div>'; renderMock($('g-mock'), i, g, { items: allTech, requestText, openItem, sequence: x => ({ notes: x.e.build(x.e.forms?.[0], x.e.octs ? { octs: x.e.octs } : {}).rh, target: x.e.tempo || x.r.tempo, floor: listenFloor(x.e.instrument) }), renderSight, leaveSight }); }
  else if (S.sec === 'theory') { body.innerHTML = '<div id="g-theory"></div>'; renderTheory($('g-theory'), i, g); }
  else if (S.sec === 'plan') { body.innerHTML = '<div id="g-plan"></div>'; renderPlan($('g-plan'), i); }
  else if (S.sec === 'pieces') { body.innerHTML = '<div id="g-pieces"></div>'; renderPieces($('g-pieces'), i); }
  else {
    body.innerHTML = `<div class="seg" id="g-rsub" role="radiogroup" aria-label="Reading"><button data-v="notes">Notes</button><button data-v="sight">Sight-reading</button><button data-v="rhythm">Rhythm</button></div><div id="g-rbody"></div>`;
    segSet('g-rsub', S.rsub);
    segOn('g-rsub', v => { if (v === S.rsub) return; S.rsub = v; renderGrades(); });
    const rb = $('g-rbody');
    if (S.rsub === 'sight') renderSight(rb, i, g);
    else if (S.rsub === 'rhythm') renderRhythm(rb, i, g);
    else renderReading(rb, i, g);
  }
}

function techHtml(i, g) {
  const rows = techRows(i, g);
  if (!rows.length) return '<p class="small">No technical work at this grade.</p>';
  return rows.map((r, ri) => `<div class="card trow">
    <div class="trow-h"><h3>${esc(r.title)}</h3>${srcTag(r.src)}</div>
    <p class="small">${esc(r.spec)}${r.tempo ? ' · ' + tempoText(r.tempo) : ''}</p>
    ${r.note ? `<p class="small">${esc(r.note)}</p>` : ''}
    <div class="keys">${r.entries.map((e, ei) => e.study
      ? `<span class="key study">${esc(e.label)}</span>`
      : `<button class="key ${mark(e.id)}" data-r="${ri}" data-e="${ei}">${esc(e.label)}${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</button>`).join('')}</div>
  </div>`).join('');
}

function chordsHtml(i, g) {
  const keys = keysFor(i, g);
  const key = keys.includes(S.key[i]) ? S.key[i] : keys[0];
  S.key[i] = key;
  const rows = chordRows(i, g, key);
  S.chordRows = rows;
  return `<label class="row keypick"><span>Key</span><select id="g-key">${keys.map(k => `<option ${k === key ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
  ${i === 'piano' ? '<p class="small">ABRSM piano exams do not test chords. These are suggested, to support the aural tests and harmony.</p>' : ''}
  ${rows.map((r, ri) => `<div class="card trow">
    <div class="trow-h"><h3>${esc(r.title)}</h3>${srcTag(r.src)}</div>
    <p class="small">${esc(r.spec)}</p>
    <div class="keys">${r.entries.map((e, ei) => `<button class="key ${mark(e.id)}" data-cr="${ri}" data-e="${ei}">${esc(e.label)}${e.roman ? `<small>${esc(e.roman)}</small>` : ''}</button>`).join('')}</div>
  </div>`).join('')}`;
}

// ---------- requests worded as the examiner would ----------
function requestText(e, r) {
  const what = e.request?.what || '';
  let main;
  if (e.instrument === 'piano') main = `${e.label} ${what}`;
  else if (/^(Arpeggio|Broken chord): /.test(e.label)) main = e.label.replace(/^(Arpeggio|Broken chord): (.*)$/, (_, a, b) => `${b} ${a.toLowerCase()}`);
  else main = /scale/.test(what) && !/scale/.test(e.label) ? e.label.replace(/^([^(]*?)( \(.*)?$/, (_, a, b) => `${a} scale${b || ''}`) : e.label;
  let form = '';
  if (e.forms) form = e.forms.length === 3 ? 'natural, harmonic or melodic, at your choice' : 'harmonic or melodic, at your choice';
  return { main, detail: [e.sub, r.spec, form].filter(Boolean).join(' · ') };
}

// ---------- item sheet: scales and arpeggios ----------
// ---------- the picture in a scale's panel ----------
const NATS = [0, 2, 4, 5, 7, 9, 11];
const LABS = { deg: 'Degrees', name: 'Notes', fing: 'Fingers' };
const tonicOf = b => (b.names?.length ? parseNote(b.names[0]).pc : pc(b.rh[0]));
// The spelled name of a note, from the scale's own spelling where it has one.
function nameIn(b, m) {
  const list = [...(b.names || []), ...(b.namesDown || [])];
  const n = list.find(x => parseNote(x).pc === pc(m));
  return n || plainName(m, data.prefs.accidentals === 'flats');
}
function staveNote(name, midi) {
  const p = pn(name);
  const oct = Math.round((midi - NATS[p.letter] - p.acc) / 12) - 1;
  return { step: oct * 7 + p.letter, acc: p.acc, midi };
}
const pianoShow = () => (data.prefs.pianoShow ||= { col: true, fing: true, stave: true, tones: true });

// Positions for a fretted scale, or null where they don't apply (chromatic, contrary motion...).
function fretPositions(e, b) {
  if (e.instrument === 'piano' || b.chord) return null;
  const tpc = tonicOf(b);
  const rel = runPcs(b.rh, tpc).up;
  if (rel.length < 3 || rel.length > 8) return null;
  const tn = tuningOf(e.instrument);
  const caged = e.instrument === 'guitar' && ['std', 'half', 'seven'].includes(tn.id);
  const anchorString = e.instrument === 'guitar' ? tn.open.length - 6 : (/^b[56]/.test(tn.id) && tn.id !== 'b5c' ? 1 : 0);
  const list = positions(tn.open, tpc, rel, { caged, anchorString });
  if (!list.length) return null;
  if (!caged && e.instrument === 'bass') list.forEach(p => { p.name = `Box ${p.num}`; });
  return { list, rel, tpc, tn };
}

function labelFor(lab, m, tpc, rel, name, finger) {
  return lab === 'fing' ? finger : lab === 'name' ? name : degreeOf(m - tpc, rel);
}

function drawItem(e, b, names, sh) {
  const tpc = tonicOf(b);
  const rel = runPcs(b.rh, tpc).up;
  if (e.instrument === 'piano') return drawPiano(e, b, names, sh, tpc, rel);
  const tn = tuningOf(e.instrument);
  const strNames = tn.notes.split(' ');
  if (b.box) {
    // a position (or the whole neck with it picked out)
    const P = b.box, capo = tn.capo;
    const inBox = new Map(P.notes.map(p => [p.s + ':' + p.f, p]));
    const all = sh.whole ? wholeNeck(tn.open, tpc, rel, neckLen(e.instrument) - capo) : P.notes;
    const marks = all.map(p => {
      const boxed = inBox.has(p.s + ':' + p.f);
      return { s: p.s, f: p.f + capo, cls: `${degreeClass(p.m - tpc)} ${sh.whole && !boxed ? 'dim' : ''}`,
        label: labelFor(sh.lab, p.m, tpc, rel, nameIn(b, p.m), boxed ? fretFinger(p.f, P.minF, P.maxF) : '') };
    });
    sh.sfs = b.rh.map(m => { const q = P.notes.find(p => p.m === m); return q ? `${q.s}:${q.f + capo}` : ''; });
    const from = sh.whole ? 0 : Math.max(0, P.minF + capo - 1);
    const to = sh.whole ? neckLen(e.instrument) : P.maxF + capo + 1;
    return `<div class="scroll neck" data-sl="${sh.whole ? Math.max(0, 58 + 56 * (P.minF + capo - 2)) : 0}">${fretboard(tn.strings, to, marks, { capo, from: from === 0 ? 0 : from, names: strNames })}</div>
      <p class="small">${esc(P.name)}, frets ${P.minF + capo} to ${P.maxF + capo}${sh.lab === 'fing' ? ' (one finger per fret)' : ''}. ${sh.whole ? 'The shape is picked out on the whole neck; the other notes of the scale are faded.' : ''}</p>`;
  }
  const placed = placeRun(b.rh, e.instrument, b.firstString ?? null);
  const fingers = runFingers(placed);
  const maxF = Math.max(5, ...placed.map(p => p.f)) + 1;
  const seen = new Set();
  const marks = [];
  placed.forEach((p, k) => {
    const key = p.s + ':' + p.f;
    if (seen.has(key)) return;
    seen.add(key);
    marks.push({ s: p.s, f: p.f, label: labelFor(sh.lab, p.m, tpc, rel, names[k], fingers[k]), cls: degreeClass(p.m - tpc) });
  });
  sh.sfs = placed.map(p => `${p.s}:${p.f}`);
  const minF = Math.min(...placed.map(p => p.f));
  const above = placed.map((p, k) => labelFor(sh.lab, p.m, tpc, rel, names[k], fingers[k]));
  const tabMarks = placed.map(p => ({ ...p, cls: degreeClass(p.m - tpc) }));
  return `<div class="scroll neck" data-sl="${Math.max(0, 40 + 56 * (minF - 1.5))}">${fretboard(tn.strings, Math.min(maxF, 24), marks, { capo: placed.capoOff ? 0 : tn.capo, names: strNames })}</div>
    <div class="scroll tabwrap">${tab(strNames, tabMarks, above)}</div>
    <p class="small">${placed.capoOff ? 'This goes below your lowest string with the capo on, so it is shown without the capo. ' : ''}Suggested fingering in ${esc(tn.label)}. Your teacher or the syllabus book may use another.</p>`;
}

function drawPiano(e, b, names, sh, tpc, rel) {
  const show = pianoShow();
  const rh = b.rh, lh = b.lh || null;
  const all = [...rh, ...(lh || []), ...(b.chord || [])];
  const lo = Math.min(...all) - pc(Math.min(...all));
  let hi = Math.max(...all);
  hi = hi + 11 - pc(hi);
  if (hi - lo < 23) hi = lo + 23;
  const fr = pianoFingers(rh, 'rh'), fl = lh ? pianoFingers(lh, 'lh') : [];
  const marks = new Map(), fingers = new Map(), fingersL = new Map();
  const lab = sh.lab === 'fing' ? 'deg' : sh.lab;
  const add = (m, f, hand) => {
    if (!marks.has(m)) marks.set(m, { cls: show.col ? degreeClass(m - tpc) : (pc(m) === tpc ? 'root' : 'on'), label: lab === 'name' ? nameIn(b, m) : degreeOf(m - tpc, rel) });
    if (show.fing && f !== '' && f !== undefined) {
      const map = hand === 'l' ? fingersL : fingers;
      if (!map.has(m)) map.set(m, String(f));
    }
  };
  rh.forEach((m, k) => add(m, fr[k], 'r'));
  if (lh) lh.forEach((m, k) => add(m, fl[k], 'l'));
  if (b.chord) b.chord.forEach(m => add(m, '', 'r'));
  let html = `<div class="scroll kbwrap item-kb">${keyboard(lo, hi, marks, { fingers: show.fing ? fingers : null, fingersBelow: show.fing && lh ? fingersL : null })}</div>${show.fing && lh ? '<p class="small">Right-hand fingers above the keys, left-hand below.</p>' : ''}`;
  if (show.stave && !b.chord) {
    const parts = [{ clef: Math.min(...rh) >= 55 || !lh ? (Math.min(...rh) < 53 ? 'bass' : 'treble') : 'treble', notes: rh.map(m => staveNote(nameIn(b, m), m)), fingers: show.fing ? fr : null, cls: rh.map(m => (show.col ? degreeClass(m - tpc) : '')) }];
    if (lh) parts.push({ clef: 'bass', notes: lh.map(m => staveNote(nameIn(b, m), m)), fingers: show.fing ? fl : null, cls: lh.map(m => (show.col ? degreeClass(m - tpc) : '')) });
    html += `<div class="scroll stavewrap">${runStave(parts)}</div>`;
  }
  if (show.tones && (e.kind === 'arp' || /arpeggio|broken/i.test(e.label) || b.chord)) {
    const names3 = { d1: 'root', d3: '3rd', d5: '5th', d7: '7th' };
    const tones = [...new Set(rh.map(m => pc(m)))].map(p => ({ p, d: degreeClass(p - tpc) }));
    const inv = degreeClass(rh[0] - tpc);
    html += `<p class="small tones">Chord tones: ${tones.map(t => `<b class="tone ${t.d}">${esc(nameIn(b, t.p + 60))}</b> ${names3[t.d] || degreeOf(t.p - tpc)}`).join(', ')}${inv !== 'd1' ? ` · starts on the ${names3[inv] || ''}, so it is an inversion` : ' · root position'}</p>`;
  }
  if (show.fing) html += `<p class="small">Suggested fingering: thumbs on white keys, the 4th finger on a black key where possible. The ABRSM book may show an alternative.</p>`;
  return html;
}

function openItem(e, r, preset = {}) {
  let form = e.forms ? (e.forms.includes(preset.form) ? preset.form : e.forms[0]) : undefined;
  const target = e.tempo || r.tempo;
  const presetOcts = e.octs && preset.octs >= 1 && preset.octs <= e.maxOcts ? preset.octs : null;
  const sh = { speed: 1, check: null, stopPulse: null, octs: presetOcts || (data.prefs.itemOct || {})[e.id] || e.octs, pos: null, view: data.prefs.neckView || 'exam', lab: data.prefs.dotLabel || 'deg', whole: !!data.prefs.wholeNeck, box: null };
  const cleanup = () => { sh.check?.cancel(); sh.stopPulse?.(); stopPlayback(); };
  const body = openSheet('<div id="it"></div>', cleanup);

  // Where on the neck this can go, for a given number of octaves.
  const positionsFor = n => {
    const ov = e.octs ? { octs: n } : {};
    const first = e.build(form, ov).rh[0];
    return runPositions(m => e.build(form, { ...ov, start: m }).rh, e.instrument, pc(first));
  };

  const build = () => {
    const r0 = build0();
    sh.fp = fretPositions(e, r0.b);
    if (sh.view !== 'pos' || !sh.fp) return r0;
    const list = sh.fp.list;
    let P = list.find(p => p.num === sh.box) || list.find(p => p.num === 1) || list[0];
    sh.box = P.num;
    return { b: { ...r0.b, rh: P.seq, lh: null, firstString: undefined, box: P } };
  };
  const build0 = () => {
    const ov = e.octs ? { octs: sh.octs } : {};
    if (!e.movable) return { b: e.build(form, ov) };
    const list = positionsFor(sh.octs);
    const def = e.build(form, ov);
    const defString = placeRun(def.rh, e.instrument)[0].s;
    let pos = list.find(p => p.sig === sh.pos) || list.find(p => p.start === def.rh[0] && p.string === defString);
    if (!pos) return { b: def, list };
    sh.pos = pos.sig;
    const b = e.build(form, { ...ov, start: pos.start });
    b.firstString = pos.string;
    return { b, list, pos };
  };

  const octaveRow = () => {
    if (!e.octs) return '';
    const ok = n => !e.movable || positionsFor(n).length > 0;
    const btns = Array.from({ length: e.maxOcts }, (_, i) => i + 1)
      .map(n => `<button data-v="${n}" ${ok(n) ? '' : 'disabled title="Does not fit on your neck in this tuning"'}>${n}</button>`).join('');
    return `<div class="optrow"><span>Octaves</span><div class="seg small" id="it-oct">${btns}</div>${sh.octs !== e.octs ? `<span class="small">exam asks for ${e.octs}</span>` : ''}</div>`;
  };
  const positionRow = (list, pos) => (list && list.length > 1
    ? `<label class="optrow"><span>Position</span><select id="it-pos">${list.map((p, i) => `<option value="${p.sig}" ${pos && p.sig === pos.sig ? 'selected' : ''}>${i + 1}. ${esc(p.label)}</option>`).join('')}</select></label>`
    : '');

  const viewRow = () => {
    const labs = e.instrument === 'piano' ? ['deg', 'name'] : ['deg', 'name', 'fing'];
    let h = '';
    if (sh.fp) {
      h += `<div class="seg small" id="it-view"><button data-v="exam">Exam fingering</button><button data-v="pos">Positions</button></div>`;
      if (sh.view === 'pos') h += `<div class="optrow"><span>Shape</span><div class="seg small" id="it-box">${[...sh.fp.list].map(p => `<button data-v="${p.num}" title="${esc(p.name)}">${esc(p.short)}</button>`).join('')}</div><label class="tog mini"><input type="checkbox" role="switch" id="it-whole" ${sh.whole ? 'checked' : ''}> Whole neck</label></div>`;
    }
    h += `<div class="optrow"><span>Show</span><div class="seg small" id="it-lab">${labs.map(l => `<button data-v="${l}">${LABS[l]}</button>`).join('')}</div></div>`;
    if (e.instrument === 'piano') {
      const ps = pianoShow();
      const opt = (k, t) => `<label class="chipt"><input type="checkbox" role="switch" data-ps="${k}" ${ps[k] ? 'checked' : ''}> ${t}</label>`;
      h += `<div class="chiprow">${opt('col', 'Colours')}${opt('fing', 'Fingering')}${opt('stave', 'Stave')}${opt('tones', 'Chord tones')}</div>`;
    }
    return h;
  };
  const legend = () => (e.instrument !== 'piano' || pianoShow().col
    ? `<p class="legend-d"><span class="lg d1">1</span> key note <span class="lg d3">3</span> 3rd <span class="lg d5">5</span> 5th <span class="lg d7">7</span> 7th <span class="lg dx">·</span> other notes</p>` : '');

  const render = () => {
    const { b, list, pos } = build();
    const names = seqNames(b);
    const peak = b.rh.indexOf(Math.max(...b.rh));
    const oct = b.rh.findIndex(m => m >= b.rh[0] + 12);
    const up = names.slice(0, oct > 0 && oct <= peak ? oct + 1 : peak + 1);
    const down = b.namesDown ? names.slice(peak) : null;
    const bpm = sh.bpm0 || (target ? Math.round(target.bpm * sh.speed) : 60);
    const t = requestText(e, r);
    if (e.octs && sh.octs !== e.octs) t.detail = t.detail.replace(/\b\d octaves?\b/, sh.octs === 1 ? '1 octave' : `${sh.octs} octaves`);
    body.querySelector('#it').innerHTML = `
      <div class="trow-h"><h2>${esc(t.main)}</h2>${srcTag(r.src)}</div>
      <p class="small">${esc(t.detail)}</p>
      ${preset.note ? `<p class="small hint">${esc(preset.note)}</p>` : ''}
      ${viewRow()}
      ${b.box ? '' : octaveRow()}
      ${b.box ? '' : positionRow(list, pos)}
      ${e.forms ? `<div class="seg small" id="it-form">${e.forms.map(f => `<button data-v="${f}">${f}</button>`).join('')}</div>` : ''}
      <div class="chips seqchips">${(b.chord || b.box ? b.names : up).map((n, k) => `<span class="chip ${k === 0 ? 'root' : ''}">${esc(n)}</span>`).join('')}</div>
      ${down && !b.box ? `<p class="small">Descending: ${down.map(esc).join(' ')}</p>` : ''}
      ${drawItem(e, b, names, sh)}
      ${legend()}
      <div class="tempo">
        ${target ? `<span>Exam speed ${tempoText(target)}</span>
        <div class="seg small" id="it-speed"><button data-v="0.6">Slow</button><button data-v="0.8">Steady</button><button data-v="1">Exam</button></div>` : ''}
        <div class="bpmset"><button id="it-slower" class="round" aria-label="Slower">−</button><label><input id="it-bpm" type="number" min="30" max="240" value="${bpm}" inputmode="numeric" aria-label="Speed in beats per minute"> bpm</label><button id="it-faster" class="round" aria-label="Faster">+</button></div>
      </div>
      <div class="btns">
        <button id="it-play" class="primary">Hear it at ${bpm}</button>
        <button id="it-click">Click at ${bpm}</button>
        <button id="it-check">Check me</button>
        ${jamTypeOf(e, r, form) ? '<button id="it-jam">Jam with this</button>' : ''}
      </div>
      ${e.checkHint ? `<p class="small">${esc(e.checkHint)}</p>` : ''}
      <div id="it-strip" class="strip" hidden>${b.rh.map((m, k) => `<i data-k="${k}">${esc(names[k])}</i>`).join('')}</div>
      <p id="it-msg" class="feedback" role="status"></p>
      <p class="secure small" id="it-state">${stateLine(e.id, HOW)}</p>`;
    body.querySelectorAll('[data-sl]').forEach(x => { x.scrollLeft = +x.dataset.sl; });
    if (e.forms) segSet(body.querySelector('#it-form'), form);
    if (e.octs && !b.box) segSet(body.querySelector('#it-oct'), sh.octs);
    if (body.querySelector('#it-view')) segSet(body.querySelector('#it-view'), b.box ? 'pos' : 'exam');
    if (body.querySelector('#it-box')) segSet(body.querySelector('#it-box'), sh.box);
    segSet(body.querySelector('#it-lab'), e.instrument === 'piano' && sh.lab === 'fing' ? 'deg' : sh.lab);
    if (target) segSet(body.querySelector('#it-speed'), sh.bpm0 ? null : sh.speed);
    sh.b = b; sh.bpm = bpm;
  };
  // Light the k-th note of the run: its key or dot, its tab number and its note on the stave.
  const light = k => {
    const it = body.querySelector('#it');
    if (!it) return;
    it.querySelectorAll('.lit').forEach(x => x.classList.remove('lit'));
    if (k === undefined || k < 0) return;
    const m = sh.b.rh[k];
    const ms = [m, ...(sh.b.lh && e.instrument === 'piano' ? [sh.b.lh[k]] : [])];
    if (e.instrument === 'piano') ms.forEach(x => it.querySelectorAll(`.kb [data-midi="${x}"]`).forEach(el => el.classList.add('lit')));
    else if (sh.sfs?.[k]) it.querySelectorAll(`.fbd [data-sf="${sh.sfs[k]}"]`).forEach(el => el.classList.add('lit'));
    it.querySelectorAll(`.tab [data-k="${k}"], .runstave [data-k="${k}"]`).forEach(el => el.classList.add('lit'));
  };
  // Tap a key or a dot to hear it.
  body.addEventListener('pointerdown', ev => {
    const k = ev.target.closest('#it .kb [data-midi], #it .fbd [data-midi]');
    if (!k) return;
    const m = +k.dataset.midi;
    tone(midiToFreq(m), { voice: VOICE[e.instrument], dur: 1.2 });
    k.classList.add('lit');
    setTimeout(() => k.classList.remove('lit'), 350);
  });
  const setBpm = v => { sh.bpm0 = Math.max(30, Math.min(240, Math.round(v) || 60)); render(); };
  render();
  body.addEventListener('change', ev => { if (ev.target.id === 'it-bpm') { cleanup(); setBpm(+ev.target.value); } });

  body.addEventListener('click', async ev => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    if (btn.closest('#it-form')) { cleanup(); form = btn.dataset.v; render(); return; }
    if (btn.closest('#it-oct')) {
      cleanup(); stopPlayback(); sh.octs = +btn.dataset.v; sh.pos = null;
      data.prefs.itemOct = data.prefs.itemOct || {};
      if (sh.octs === e.octs) delete data.prefs.itemOct[e.id]; else data.prefs.itemOct[e.id] = sh.octs;
      save(); render(); return;
    }
    if (btn.closest('#it-view')) { cleanup(); sh.view = data.prefs.neckView = btn.dataset.v; save(); render(); return; }
    if (btn.closest('#it-box')) { cleanup(); sh.box = +btn.dataset.v; render(); return; }
    if (btn.closest('#it-lab')) { sh.lab = data.prefs.dotLabel = btn.dataset.v; save(); render(); return; }
    if (btn.closest('#it-speed')) { cleanup(); stopPlayback(); sh.speed = +btn.dataset.v; sh.bpm0 = 0; render(); return; }
    if (btn.id === 'it-slower' || btn.id === 'it-faster') { cleanup(); setBpm(sh.bpm + (btn.id === 'it-faster' ? 2 : -2)); return; }
    if (btn.id === 'it-play') {
      if (btn.dataset.on) { stopPlayback(); return; }
      const per = target ? target.per : 1;
      const step = 60 / (sh.bpm * per);
      const both = e.instrument === 'piano' && sh.b.lh && (e.hands !== 'HS' || sh.b.oneHand);
      const ev2 = sh.b.chord ? [{ t: 0, m: sh.b.chord, d: 1.5 }] : [];
      const off = ev2.length ? 1.8 : 0;
      sh.b.rh.forEach((m, k) => {
        const last = k === sh.b.rh.length - 1;
        ev2.push({ k, t: off + k * step, m: both ? [m, sh.b.lh[k]] : m, d: last ? 1.2 : step * (e.instrument === 'piano' ? 1.15 : 1.6) });
      });
      btn.dataset.on = '1';
      btn.textContent = 'Stop';
      play(ev2, { voice: VOICE[e.instrument], clickEvery: 60 / sh.bpm, onNote: (ev, i) => light(ev ? ev.k : -1), onEnd: () => { delete btn.dataset.on; btn.textContent = `Hear it at ${sh.bpm}`; } });
    }
    if (btn.id === 'it-click') {
      if (sh.stopPulse) { sh.stopPulse(); sh.stopPulse = null; btn.textContent = `Click at ${sh.bpm}`; btn.classList.remove('on'); return; }
      sh.stopPulse = pulse(sh.bpm);
      btn.textContent = 'Stop click';
      btn.classList.add('on');
    }
    if (btn.id === 'it-jam') {
      cleanup(); closeSheet();
      go({ v: 'tools', sub: 'backing', jam: { scale: jamTypeOf(e, r, form), tonic: keyOf(e) } }, e.instrument);
      return;
    }
    if (btn.id === 'it-check') {
      if (sh.check) { sh.check.stop(); return; }
      const strip = body.querySelector('#it-strip');
      const msg = body.querySelector('#it-msg');
      strip.hidden = false;
      strip.querySelectorAll('i').forEach(x => { x.className = ''; });
      strip.querySelector('i').classList.add('next');
      msg.className = 'feedback';
      msg.textContent = 'Listening. Start when you are ready.';
      try {
        sh.check = await checkSequence(sh.b.rh, {
          minF: listenFloor(e.instrument),
          onNote(k, ok, heard) {
            const cell = strip.querySelector(`[data-k="${k}"]`);
            if (ok) {
              light(k);
              cell.className = 'good';
              const nx = strip.querySelector(`[data-k="${k + 1}"]`);
              if (nx) { nx.classList.add('next'); nx.scrollIntoView({ block: 'nearest', inline: 'center' }); }
              msg.className = 'feedback'; msg.textContent = `${k + 1} of ${sh.b.rh.length}`;
            } else if (heard === null) {
              cell.className = 'miss';
            } else {
              cell.classList.add('bad');
              msg.className = 'feedback bad';
              msg.textContent = `Heard ${plainName(heard, cell.textContent.includes('♭'))}, expected ${cell.textContent}.`;
            }
          },
          onDone(res) {
            sh.check = null;
            btn.textContent = 'Check me';
            const nps = notesPerSecond(res.times);
            const per = target ? target.per : 1;
            const got = nps ? Math.round((nps * 60) / per) : null;
            let text = res.complete ? 'Finished. ' : `Stopped after ${res.reached} of ${sh.b.rh.length} notes. `;
            text += res.wrong || res.missed ? `${res.wrong} wrong, ${res.missed} missed. ` : res.complete ? 'Every note right. ' : '';
            if (got && target) text += `Speed about ${got} (exam ${target.bpm}).`;
            const whole = !e.octs || sh.octs >= e.octs, clean = res.complete && res.wrong + res.missed <= Math.floor(sh.b.rh.length / 16);
            const fast = !target || (got && got >= target.bpm * 0.92), good = clean && fast;
            // a pass needs the exam's range and speed; only a finished attempt with real mistakes counts against a check that is due
            const said = good && whole ? record(e.id, true) : res.complete && !clean ? record(e.id, false) : '';
            msg.className = 'feedback ' + (good ? 'good' : res.complete ? '' : 'bad');
            msg.textContent = text + (good ? (whole ? ' Exam standard. ' + said : ` Exam standard for ${sh.octs} octave${sh.octs > 1 ? 's' : ''}: the exam asks for ${e.octs}.`) : clean && target ? ' Clean. Now bring it up to exam speed.' : said ? ' ' + said : '');
            const line = body.querySelector('#it-state'); if (line) line.innerHTML = stateLine(e.id, HOW);
            renderGrades();
          },
        });
        btn.textContent = 'Stop checking';
      } catch (err) {
        msg.className = 'feedback bad';
        msg.textContent = micError(err);
      }
    }
  });
  body.addEventListener('change', ev => {
    if (ev.target.id === 'it-whole') { sh.whole = data.prefs.wholeNeck = ev.target.checked; save(); render(); return; }
    if (ev.target.dataset.ps) { pianoShow()[ev.target.dataset.ps] = ev.target.checked; save(); render(); return; }
    if (ev.target.id === 'it-pos') { cleanup(); stopPlayback(); sh.pos = ev.target.value; render(); return; }
  });
}

// ---------- chord sheets ----------
function pianoVoicing(c) {
  const iv = CHORD_TYPES[c.type].iv;
  const root = atOrAbove(parseNote(c.root).pc, 55);
  let notes = iv.map(x => root + x);
  for (let k = 0; k < (c.inv || 0); k++) { const n = notes.shift(); notes.push(n + 12); }
  if (c.bass) notes = [atOrAbove(parseNote(c.bass).pc, 43), ...notes];
  return notes;
}

function chordView(inst, c, small = false) {
  const names = spellChord(c.root, c.type);
  if (inst === 'piano') {
    const notes = pianoVoicing(c);
    const lo = notes[0] - pc(notes[0]);
    const hi = Math.max(lo + 23, notes[notes.length - 1] + 11 - pc(notes[notes.length - 1]));
    const marks = new Map(notes.map((m, k) => [m, { cls: pc(m) === parseNote(c.root).pc ? 'root' : 'on', label: small ? '' : names.find(n => parseNote(n).pc === pc(m)) || (c.bass && k === 0 ? c.bass : '') }]));
    return { html: `<div class="scroll kbwrap">${keyboard(lo, hi, marks)}</div>`, notes };
  }
  if (inst === 'guitar') {
    const shapes = chordShapes(c.root, c.type, c.bass);
    if (shapes.length) {
      const sh = shapes.slice(0, small ? 1 : 3);
      return {
        html: `<div class="shapes">${sh.map((s, k) => `<button class="shape" data-shape="${k}">${chordBox(boxFrets(s.frets), small ? [] : shapeMidis(s.frets).map(m => (m === null ? '' : names.find(n => parseNote(n).pc === pc(m)) || (c.bass && parseNote(c.bass).pc === pc(m) ? c.bass : ''))))}<span>${esc(s.label)}</span></button>`).join('')}</div>`,
        notes: shapeMidis(sh[0].frets).filter(m => m !== null), shapes: sh,
      };
    }
  }
  const tn = tuningOf(inst);
  const tuning = tn.strings;
  const seq = arpSeq(atOrAbove(parseNote(c.root).pc, Math.max(inst === 'bass' ? 28 : 40, Math.min(...tn.open))), c.type, 1).slice(0, CHORD_TYPES[c.type].iv.length + 1);
  const placed = placeRun(seq, inst);
  const marks = placed.map(p => ({ s: p.s, f: p.f, label: names.find(n => parseNote(n).pc === pc(p.m)) || '', cls: pc(p.m) === parseNote(c.root).pc ? 'root' : '' }));
  const maxF = Math.max(5, ...placed.map(p => p.f)) + 1;
  return { html: `<div class="scroll">${fretboard(tuning, maxF, marks, { capo: tn.capo })}</div>${inst === 'guitar' ? '<p class="small">No chord box for this one yet: the chord tones are shown on the neck.</p>' : ''}`, notes: seq, arp: true };
}

function chordEvents(inst, notes, t, arp) {
  if (inst === 'bass' || arp) return notes.map((m, k) => ({ t: t + k * 0.32, m, d: 0.9 }));
  if (inst === 'guitar') return notes.map((m, k) => ({ t: t + k * 0.035, m, d: 1.6, g: 0.22 }));
  return [{ t, m: notes, d: 1.6, g: 0.22 }];
}

function openChord(e, r) {
  const i = e.instrument;
  const c = e.chordInfo;
  const names = spellChord(c.root, c.type);
  const v = chordView(i, c);
  const body = openSheet(`<div class="trow-h"><h2>${esc(e.label)}</h2>${srcTag(r.src)}</div>
    <p class="small">${esc(CHORD_TYPES[c.type].name)}${c.bass ? `, with ${esc(c.bass)} in the bass` : ''}${e.roman ? ` · ${esc(e.roman)} in ${esc(S.key[i])}` : ''}</p>
    <div class="chips">${names.map((n, k) => `<span class="chip ${k === 0 ? 'root' : ''}">${esc(n)}</span>`).join('')}</div>
    ${v.html}
    <div class="btns"><button id="ch-play" class="primary">Hear it</button></div>
    <div class="secure" id="ch-test"></div>`);
  body.addEventListener('click', ev => {
    const s = ev.target.closest('[data-shape]');
    if (s && v.shapes) { play(chordEvents(i, shapeMidis(v.shapes[+s.dataset.shape].frets).filter(m => m !== null), 0), { voice: VOICE[i] }); return; }
    if (ev.target.closest('#ch-play')) play(chordEvents(i, v.notes, 0, v.arp), { voice: VOICE[i] });
  });
  chordTest(body, e, names, i);
}

// Knowing a chord is tested by its notes: everything that shows them is hidden while the test is open.
function chordTest(body, e, names, inst) {
  const box = body.querySelector('#ch-test'), hide = on => { for (const x of body.children) if (x !== box && !x.classList.contains('trow-h')) x.hidden = on; };
  const flat = names.some(n => n.includes('♭')), std = flat ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const label = std.map((n, k) => names.find(x => ((parseNote(x).pc % 12) + 12) % 12 === k) || n), right = new Set(names.map(x => ((parseNote(x).pc % 12) + 12) % 12));
  const idle = msg => {
    hide(false);
    box.innerHTML = `${msg ? `<p class="feedback ${msg[1]}" role="status">${esc(msg[0])}</p>` : ''}<p class="small">${stateLine(e.id, 'Press Test me and pick its notes without looking.')}</p><div class="btns"><button id="ch-go">Test me</button></div>`;
    box.querySelector('#ch-go').onclick = ask;
  };
  const ask = () => {
    stopPlayback(); hide(true);
    box.innerHTML = `<p>Which ${names.length} notes are in <b>${esc(e.label)}</b>?</p><div class="answers notes12">${label.map((n, k) => `<button data-n="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div><div class="btns"><button id="ch-ok" class="primary">Check</button><button id="ch-stop">Not now</button></div>`;
    box.onclick = ev => { const b = ev.target.closest('[data-n]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); };
    box.querySelector('#ch-stop').onclick = () => idle();
    box.querySelector('#ch-ok').onclick = () => {
      const got = [...box.querySelectorAll('[aria-pressed="true"]')].map(b => +b.dataset.n), ok = got.length === right.size && got.every(k => right.has(k));
      if (!got.length) return;
      const said = record(e.id, ok);
      renderGrades();
      idle([ok ? 'Right. ' + said : `Not this time: it is ${names.join(', ')}. ${said}`, ok ? 'good' : 'bad']);
    };
  };
  idle();
}

function openSeq(e, r) {
  const i = e.instrument;
  const views = e.seq.map(c => ({ c, v: chordView(i, c, true) }));
  const body = openSheet(`<div class="trow-h"><h2>${esc(e.label)}</h2>${srcTag(r.src)}</div>
    <p class="small">${esc(r.spec)}</p>
    <div class="seqgrid">${views.map(({ c, v }) => `<div class="seqitem"><b>${esc(chordLabel(c))}</b>${v.html}</div>`).join('')}</div>
    <div class="btns"><button id="sq-play" class="primary">Hear the sequence</button></div>`);
  body.addEventListener('click', ev => {
    if (!ev.target.closest('#sq-play')) return;
    const evs = [];
    views.forEach(({ v }, k) => evs.push(...chordEvents(i, v.notes, k * 1.5, v.arp && i !== 'bass' ? false : v.arp)));
    play(evs, { voice: VOICE[i] });
  });
}

// ---------- init ----------
export function initGrades() {
  segOn('g-inst', v => { data.prefs.gInst = v; save(); renderGrades(); });
  segOn('g-sec', v => { S.sec = v; renderGrades(); });
  $('g-grade').addEventListener('change', ev => { data.grades[inst()] = +ev.target.value; save(); renderGrades(); });
  $('g-prev').addEventListener('click', () => { data.grades[inst()] = Math.max(0, grade() - 1); save(); renderGrades(); });
  $('g-next').addEventListener('click', () => { data.grades[inst()] = Math.min(8, grade() + 1); save(); renderGrades(); });
  $('g-tun').addEventListener('change', ev => {
    if (ev.target.id === 'g-tuning') setTuning(inst(), ev.target.value);
    else if (ev.target.id === 'g-capo') setCapo(+ev.target.value);
    else if (soundChange(ev, inst(), 'g')) return;
    else return;
    renderGrades();
  });
  $('g-body').addEventListener('change', ev => { if (ev.target.id === 'g-key') { S.key[inst()] = ev.target.value; renderGrades(); } });
  $('g-body').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.r !== undefined) {
      const r = techRows(inst(), grade())[+b.dataset.r];
      openItem(r.entries[+b.dataset.e], r);
    } else if (b.dataset.cr !== undefined) {
      const r = S.chordRows[+b.dataset.cr];
      const e = r.entries[+b.dataset.e];
      if (e.isSeq) openSeq(e, r); else if (e.build) openItem(e, r); else openChord(e, r);
    }
  });
}

// ---------- links from the Today routine ----------
const isArpRow = (e, r) => e.kind === 'arp' || /^Arpeggio/.test(e.label) || (/arpeggio/i.test(r.title) && !/scale/i.test(e.label));
function typeOk(type, e, r) {
  const l = e.label.toLowerCase();
  if (type === 'arp') return isArpRow(e, r);
  if (isArpRow(e, r) || e.study || !e.build) return false;
  if (/contrary/i.test(r.title) || /contrary/.test(e.kind || '')) return false;
  const pent = /pentatonic/.test(l);
  if (type === 'major') return /major$|major\b/.test(l) && !pent && !/blues/.test(l);
  if (type === 'nminor') return /minor/.test(l) && !pent && !/harmonic|melodic|blues/.test(l);
  if (type === 'hminor') return /harmonic minor/.test(l) || (/minor/.test(l) && (e.forms || []).includes('harmonic'));
  if (type === 'mminor') return /melodic minor/.test(l) || (/minor/.test(l) && (e.forms || []).includes('melodic'));
  if (type === 'majpent') return /major pentatonic/.test(l);
  if (type === 'minpent') return /minor pentatonic/.test(l);
  if (type === 'blues') return /blues/.test(l);
  if (type === 'chrom') return /chromatic/.test(l) || /chromatic/i.test(r.title);
  if (type === 'dorian') return /dorian/.test(l);
  if (type === 'mixo') return /mixolydian/.test(l);
  return false;
}
const keyOf = e => (e.label.replace(/^Arpeggio: |^Broken chord: /, '').match(/^[A-G][♯♭]?/) || [])[0];

// The scale an exam item is, for a matching backing track in Jam; null where there is none (chromatic, contrary motion).
const JAMMABLE = ['major', 'majpent', 'nminor', 'hminor', 'mminor', 'minpent', 'blues', 'dorian', 'mixo'];
export function jamTypeOf(e, r, form) {
  if (!keyOf(e) || e.study || !e.build) return null;
  const l = e.label.toLowerCase();
  if (isArpRow(e, r)) return /minor/.test(l) ? 'nminor' : /dominant|7/.test(l) ? 'mixo' : 'major';
  if (/contrary|chromatic/i.test(r.title + ' ' + (e.kind || '') + ' ' + l)) return null;
  if (/minor/.test(l) && !/pentatonic|blues/.test(l) && e.forms) {
    const f = form || e.forms[0];
    return f === 'harmonic' ? 'hminor' : f === 'melodic' ? 'mminor' : 'nminor';
  }
  const t = ['blues', 'majpent', 'minpent', 'dorian', 'mixo', 'hminor', 'mminor', 'nminor', 'major'].find(x => typeOk(x, e, r));
  return JAMMABLE.includes(t) ? t : null;
}

// Each scale in a grade once, as { type, key }, for suggested jams.
export function gradeScales(i, g) {
  const out = [], seen = new Set();
  for (const r of techRows(i, g)) for (const e of r.entries) {
    if (isArpRow(e, r)) continue;
    const type = jamTypeOf(e, r);
    if (!type) continue;
    const key = keyOf(e);
    if (seen.has(type + key)) continue;
    seen.add(type + key);
    out.push({ type, key });
  }
  return out;
}

// Opens a part of the Grades tab. Returns false if a scale is not in this grade.
export function gotoGrades(t, instId, navigate) {
  if (instId) { data.prefs.gInst = data.prefs.instrument = instId; save(); }
  const i = inst(), g = grade();
  if (t.item) {
    const it = t.item;
    const all = [];
    for (const r of techRows(i, g)) for (const e of r.entries) if (typeOk(it.type, e, r)) all.push({ e, r });
    if (!all.length) return false;
    const x = (it.key && all.find(y => keyOf(y.e) === it.key)) || all[0];
    S.sec = 'tech';
    navigate(); renderGrades();
    const notes = [];
    if (it.key && keyOf(x.e) !== it.key) notes.push(`${it.key} is not in this grade, so here is the first one that is.`);
    if (it.two && x.e.movable) notes.push('Two positions: play this one, then pick the next from the Position menu.');
    if (it.two && !x.e.movable && i !== 'piano') notes.push('Two positions: try it again further up the neck.');
    const form = it.type === 'hminor' ? 'harmonic' : it.type === 'mminor' ? 'melodic' : undefined;
    openItem(x.e, x.r, { octs: it.octs, form, note: notes.join(' ') });
    return true;
  }
  if (t.id) {
    const x = allTech(i, g).find(y => y.e.id === t.id);
    S.sec = 'tech'; navigate(); renderGrades();
    if (x) openItem(x.e, x.r);
    return true;
  }
  S.sec = t.sec || 'tech';
  if (t.rsub) S.rsub = t.rsub;
  if (t.key) {
    const k = keysFor(i, g).find(k => k.startsWith(t.key + ' '));
    if (k) S.key[i] = k;
  }
  navigate(); renderGrades();
  return true;
}

export function leaveGrades() { leaveAllReading(); }
// The new tabs choose the section from the page address.
export function showSec(sec) { if (S.sec === 'reading' && sec !== 'reading') leaveAllReading(); S.sec = sec; renderGrades(); }
export const gradesSec = () => S.sec;

// Progress for every instrument at its chosen grade (for the Today page).
export function allProgress() {
  return INSTRUMENTS.map(x => {
    const g = data.grades[x.id] ?? 1;
    const items = allTech(x.id, g);
    return { inst: x.id, name: x.name, grade: g, done: items.filter(y => data.secure[y.e.id]).length, total: items.length };
  });
}

// ---------- suggestions for Today, from what the app knows about your weak spots ----------
const SEC_LINK = { piece: 'pieces', scales: 'quiz', sight: 'sight', aural: 'aural' };
const SEC_NAME = { piece: 'Pieces', scales: 'Scales and arpeggios', sight: 'Sight-reading', aural: 'Aural' };
const MAXM = { piece: 30, scales: 21, sight: 21, aural: 18 };
export function weakSpots(i) {
  const g = data.grades[i] ?? 1, out = [];
  const items = allTech(i, g), st = data.scaleStats || {};
  const name = x => requestText(x.e, x.r).main.replace(/\s+$/, '');
  // 1. the exam is close
  const p = (data.plans || {})[i];
  if (p && p.exam) {
    const days = Math.round((new Date(p.exam) - new Date(dayKey())) / 864e5);
    if (days >= 0 && days <= 21) out.push({ key: 'exam', t: days <= 7 ? `Exam in ${days} day${days === 1 ? '' : 's'}: a full mock exam, then rest the hands` : `Exam in ${days} days: one full mock exam this week`, why: 'From your exam plan', link: 'quiz' });
  }
  // 2. scales that slipped in the trainer
  const weak = items.map(x => ({ x, s: st[x.e.id] })).filter(y => y.s && 2 * y.s.miss + y.s.slip > y.s.ok)
    .sort((a, b) => (2 * b.s.miss + b.s.slip - b.s.ok) - (2 * a.s.miss + a.s.slip - a.s.ok)).slice(0, 3);
  if (weak.length) out.push({ key: 'weak', t: `Scales that slipped: ${weak.map(y => name(y.x)).join('; ')}`, why: 'From your scales trainer marks', link: 'quiz' });
  const due = items.filter(x => isDue(x.e.id));
  if (due.length) out.push({ key: 'due', t: `Check again: ${due.slice(0, 2).map(name).join('; ')}${due.length > 2 ? ` and ${due.length - 2} more` : ''}`, why: 'Secure scales come back now and then, to stay secure', link: 'scales' });
  if (!weak.length) {
    const todo = items.filter(x => !data.secure[x.e.id]);
    if (todo.length) out.push({ key: 'learn', t: `Learn next: ${todo.slice(0, 2).map(name).join('; ')}`, why: `${items.length - todo.length} of ${items.length} secure so far`, link: 'scales' });
  }
  // 3. the weakest section of the last mock exam
  const last = (data.mockResults || []).find(r => r.inst === i);
  if (last) {
    const by = {};
    for (const [k, v] of Object.entries(last.marks || {})) { const kind = ['A', 'B', 'C'].includes(k) ? 'piece' : k; if (!MAXM[kind] || typeof v !== 'number') continue; (by[kind] ||= []).push(v / MAXM[kind]); }
    const low = Object.entries(by).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => a[1] - b[1])[0];
    if (low && low[1] < 0.9) out.push({ key: `mock-${low[0]}`, t: `${SEC_NAME[low[0]]}: your lowest section in the last mock exam (${Math.round(low[1] * 100)}%)`, why: `Mock exam, ${new Date(last.day + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, link: SEC_LINK[low[0]] });
  }
  // 4. sight-reading: what keeps catching you out
  const tr = Object.entries((data.sight || {}).trips || {}).filter(([k]) => k.startsWith(`${i}:`)).sort((a, b) => b[1] - a[1])[0];
  const TR = { rhythm: 'clap the rhythm first', notes: 'name each bar’s first note first', leaps: 'find the big leaps first', key: 'say the key signature first', acc: 'spot the accidentals first', going: 'play slowly and never stop' };
  if (tr && tr[1] >= 2) out.push({ key: 'sight', t: `Sight-read two short pieces: ${TR[tr[0].split(':')[1]]}`, why: 'From what caught you out in sight-reading', link: 'sight' });
  // 5. theory: the weakest topic with enough answers
  const th = data.theory;
  if (th && th.stats) {
    const TN = { notes: 'Note names', keys: 'Key signatures', intervals: 'Intervals', values: 'Note values', time: 'Time signatures', terms: 'Terms and signs', degrees: 'Scale degrees', chords: 'Chords and cadences' };
    const w = Object.entries(th.stats).filter(([k, s]) => k.startsWith(`${th.grade}:`) && s.n >= 5).map(([k, s]) => [k.split(':')[1], s.ok / s.n]).sort((a, b) => a[1] - b[1])[0];
    if (w && w[1] < 0.75) out.push({ key: 'theory', t: `Theory: ten questions on ${(THT[w[0]]?.[0] || w[0]).toLowerCase()} (${Math.round(w[1] * 100)}% so far)`, why: `Grade ${th.grade} theory`, link: 'theory' });
  }
  // 6. aural: the test with the most recent wrong answers
  const au = auralWeak(i, g);
  if (au) out.push({ key: 'aural', t: `Aural: ${au.name.toLowerCase()} (${au.ok} of the last ${au.n} right)`, why: 'From your recent answers', link: 'aural' });
  return out.slice(0, 5);
}

// Names of the scales and arpeggios that became secure on or after a day (for the weekly summary).
export function securedSince(i, since) {
  const g = data.grades[i] ?? 1;
  return allTech(i, g).filter(x => data.secure[x.e.id] && data.secure[x.e.id] >= since).map(x => requestText(x.e, x.r).main.replace(/\s+$/, ''));
}
