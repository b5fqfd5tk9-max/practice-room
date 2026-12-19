// Grades tab: graded scales, arpeggios, chords, note reading and an exam-style quiz.
import { techRows, chordRows, keysFor } from './bank.js';
import { GRADE_NAMES, SOURCES } from './syllabus.js';
import { spellChord, CHORD_TYPES, parseNote, atOrAbove, arpSeq, plainName, chordLabel } from './music.js';
import { keyboard, fretboard, chordBox, esc } from './draw.js';
import { pc } from './theory.js';
import { tuningOf, placeRun, runPositions, chordShapes, shapeMidis, tuningControls, setTuning, setCapo, listenFloor, boxFrets, soundChange } from './tuning.js';
import { checkSequence, notesPerSecond } from './seqcheck.js';
import { micError } from './listen.js';
import { data, save, dayKey, INSTRUMENTS } from './store.js';
import { $, segSet, segOn, openSheet, play, stopPlayback, pulse, pick } from './ui.js';
import { renderReading, leaveReading } from './reading.js';
import { renderSight, leaveSight, renderRhythm, leaveRhythm } from './sight.js';
import { renderPieces } from './pieces.js';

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

function progress() {
  const items = allTech(inst(), grade());
  const done = items.filter(x => data.secure[x.e.id]).length;
  return { done, total: items.length };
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
  $('g-count').textContent = `${p.done} of ${p.total} scales and arpeggios marked secure`;
  $('g-tun').innerHTML = tuningControls(i, 'g');
  segSet('g-sec', S.sec);
  $('subtitle').textContent = `${INSTRUMENTS.find(x => x.id === i).name} · ${GRADE_NAMES[i][g]}`;
  leaveAllReading();
  const body = $('g-body');
  if (S.sec === 'tech') body.innerHTML = techHtml(i, g);
  else if (S.sec === 'chords') body.innerHTML = chordsHtml(i, g);
  else if (S.sec === 'quiz') { body.innerHTML = quizHtml(); newQuiz(); }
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
      : `<button class="key ${data.secure[e.id] ? 'ok' : ''}" data-r="${ri}" data-e="${ei}">${esc(e.label)}${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</button>`).join('')}</div>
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
    <div class="keys">${r.entries.map((e, ei) => `<button class="key ${data.secure[e.id] ? 'ok' : ''}" data-cr="${ri}" data-e="${ei}">${esc(e.label)}${e.roman ? `<small>${esc(e.roman)}</small>` : ''}</button>`).join('')}</div>
  </div>`).join('')}`;
}

// ---------- quiz ----------
function quizHtml() {
  return `<div class="card quiz">
    <p class="small">Like the examiner, the app asks for something from this grade at random. Play it from memory, then open it to check.</p>
    <div id="q-ask" class="ask"></div>
    <div class="btns"><button id="q-open" class="primary big">Check it</button><button id="q-next" class="big">Next request</button></div>
    <p id="q-tally" class="small"></p>
  </div>`;
}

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

function newQuiz() {
  const items = allTech(inst(), grade());
  if (!items.length) { $('q-ask').textContent = 'Nothing to ask at this grade.'; return; }
  let x;
  do x = pick(items); while (items.length > 1 && S.quiz && x.e.id === S.quiz.e.id);
  S.quiz = x;
  const t = requestText(x.e, x.r);
  $('q-ask').innerHTML = `<b>${esc(t.main)}</b><span>${esc(t.detail)}</span>`;
  S.quizCount = (S.quizCount || 0) + 1;
  $('q-tally').textContent = `Request ${S.quizCount} this session.`;
}

// ---------- item sheet: scales and arpeggios ----------
function drawItem(e, b, names) {
  const seq = b.rh;
  if (e.instrument === 'piano') {
    const s = Math.min(...seq.slice(0, 2), ...(b.lh && b.oneHand ? b.lh.slice(0, 1) : []));
    const lo = s - pc(s);
    const peak = seq.indexOf(Math.max(...seq));
    const hi = Math.max(lo + 23, Math.min(seq[peak], s + 12) + 11 - pc(Math.min(seq[peak], s + 12)));
    const marks = new Map();
    const tonicPc = b.names?.length ? parseNote(b.names[0]).pc : pc(seq[0]);
    const show = (arr, nm) => arr.forEach((m, k) => {
      if (k > peak || m < lo || m > Math.min(hi, s + 12) || marks.has(m)) return;
      marks.set(m, { cls: pc(m) === tonicPc ? 'root' : 'on', label: nm ? nm[k] : '' });
    });
    show(seq, names);
    if (b.chord) b.chord.forEach(m => { if (m >= lo && m <= hi) marks.set(m, { cls: 'on', label: '' }); });
    return `<div class="scroll kbwrap item-kb">${keyboard(lo, hi, marks)}</div>`;
  }
  const tn = tuningOf(e.instrument);
  const tuning = tn.strings;
  const placed = placeRun(seq, e.instrument, b.firstString ?? null);
  const maxF = Math.max(5, ...placed.map(p => p.f)) + 1;
  const tonicPc = b.names?.length ? parseNote(b.names[0]).pc : pc(seq[0]);
  const seen = new Set();
  const marks = [];
  placed.forEach((p, k) => {
    const key = p.s + ':' + p.f;
    if (seen.has(key)) return;
    seen.add(key);
    marks.push({ s: p.s, f: p.f, label: names[k], cls: pc(p.m) === tonicPc ? 'root' : '' });
  });
  const minF = Math.min(...placed.map(p => p.f));
  return `<div class="scroll" data-sl="${Math.max(0, 40 + 56 * (minF - 1.5))}">${fretboard(tuning, Math.min(maxF, 24), marks, { capo: placed.capoOff ? 0 : tn.capo })}</div><p class="small">${placed.capoOff ? 'This goes below your lowest string with the capo on, so it is shown without the capo. ' : ''}One possible fingering in ${esc(tn.label)}. Your teacher or the syllabus book may use another.</p>`;
}

function openItem(e, r, preset = {}) {
  let form = e.forms ? (e.forms.includes(preset.form) ? preset.form : e.forms[0]) : undefined;
  const target = e.tempo || r.tempo;
  const presetOcts = e.octs && preset.octs >= 1 && preset.octs <= e.maxOcts ? preset.octs : null;
  const sh = { speed: 1, check: null, stopPulse: null, octs: presetOcts || (data.prefs.itemOct || {})[e.id] || e.octs, pos: null };
  const cleanup = () => { sh.check?.cancel(); sh.stopPulse?.(); stopPlayback(); };
  const body = openSheet('<div id="it"></div>', cleanup);

  // Where on the neck this can go, for a given number of octaves.
  const positionsFor = n => {
    const ov = e.octs ? { octs: n } : {};
    const first = e.build(form, ov).rh[0];
    return runPositions(m => e.build(form, { ...ov, start: m }).rh, e.instrument, pc(first));
  };

  const build = () => {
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
      ${octaveRow()}
      ${positionRow(list, pos)}
      ${e.forms ? `<div class="seg small" id="it-form">${e.forms.map(f => `<button data-v="${f}">${f}</button>`).join('')}</div>` : ''}
      <div class="chips seqchips">${(b.chord ? b.names : up).map((n, k) => `<span class="chip ${k === 0 ? 'root' : ''}">${esc(n)}</span>`).join('')}</div>
      ${down ? `<p class="small">Descending: ${down.map(esc).join(' ')}</p>` : ''}
      ${drawItem(e, b, names)}
      <div class="tempo">
        ${target ? `<span>Exam speed ${tempoText(target)}</span>
        <div class="seg small" id="it-speed"><button data-v="0.6">Slow</button><button data-v="0.8">Steady</button><button data-v="1">Exam</button></div>` : ''}
        <div class="bpmset"><button id="it-slower" class="round" aria-label="Slower">−</button><label><input id="it-bpm" type="number" min="30" max="240" value="${bpm}" inputmode="numeric" aria-label="Speed in beats per minute"> bpm</label><button id="it-faster" class="round" aria-label="Faster">+</button></div>
      </div>
      <div class="btns">
        <button id="it-play" class="primary">Hear it at ${bpm}</button>
        <button id="it-click">Click at ${bpm}</button>
        <button id="it-check">Check me</button>
      </div>
      ${e.checkHint ? `<p class="small">${esc(e.checkHint)}</p>` : ''}
      <div id="it-strip" class="strip" hidden>${b.rh.map((m, k) => `<i data-k="${k}">${esc(names[k])}</i>`).join('')}</div>
      <p id="it-msg" class="feedback" role="status"></p>
      <label class="tog secure"><input type="checkbox" id="it-secure" ${data.secure[e.id] ? 'checked' : ''}> Secure: I can play this fluently at exam speed</label>`;
    body.querySelectorAll('[data-sl]').forEach(x => { x.scrollLeft = +x.dataset.sl; });
    if (e.forms) segSet(body.querySelector('#it-form'), form);
    if (e.octs) segSet(body.querySelector('#it-oct'), sh.octs);
    if (target) segSet(body.querySelector('#it-speed'), sh.bpm0 ? null : sh.speed);
    sh.b = b; sh.bpm = bpm;
  };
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
        ev2.push({ t: off + k * step, m: both ? [m, sh.b.lh[k]] : m, d: last ? 1.2 : step * (e.instrument === 'piano' ? 1.15 : 1.6) });
      });
      btn.dataset.on = '1';
      btn.textContent = 'Stop';
      play(ev2, { voice: VOICE[e.instrument], clickEvery: 60 / sh.bpm, onEnd: () => { delete btn.dataset.on; btn.textContent = `Hear it at ${sh.bpm}`; } });
    }
    if (btn.id === 'it-click') {
      if (sh.stopPulse) { sh.stopPulse(); sh.stopPulse = null; btn.textContent = `Click at ${sh.bpm}`; btn.classList.remove('on'); return; }
      sh.stopPulse = pulse(sh.bpm);
      btn.textContent = 'Stop click';
      btn.classList.add('on');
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
            const good = res.complete && !res.wrong && !res.missed && got && target && got >= target.bpm * 0.92;
            msg.className = 'feedback ' + (good ? 'good' : res.complete ? '' : 'bad');
            msg.textContent = text + (good ? ' That is exam standard: tick Secure if it feels reliable.' : '');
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
    if (ev.target.id === 'it-pos') { cleanup(); stopPlayback(); sh.pos = ev.target.value; render(); return; }
    if (ev.target.id !== 'it-secure') return;
    if (ev.target.checked) data.secure[e.id] = dayKey(); else delete data.secure[e.id];
    save();
    renderGrades();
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
    <label class="tog secure"><input type="checkbox" id="it-secure" ${data.secure[e.id] ? 'checked' : ''}> Secure: I know this chord</label>`);
  body.addEventListener('click', ev => {
    const s = ev.target.closest('[data-shape]');
    if (s && v.shapes) { play(chordEvents(i, shapeMidis(v.shapes[+s.dataset.shape].frets).filter(m => m !== null), 0), { voice: VOICE[i] }); return; }
    if (ev.target.closest('#ch-play')) play(chordEvents(i, v.notes, 0, v.arp), { voice: VOICE[i] });
  });
  body.addEventListener('change', ev => {
    if (ev.target.id !== 'it-secure') return;
    if (ev.target.checked) data.secure[e.id] = dayKey(); else delete data.secure[e.id];
    save();
    renderGrades();
  });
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
    } else if (b.id === 'q-next') newQuiz();
    else if (b.id === 'q-open' && S.quiz) openItem(S.quiz.e, S.quiz.r);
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

// Opens a part of the Grades tab. Returns false if a scale is not in this grade.
export function gotoGrades(t, instId, navigate) {
  if (instId) { data.prefs.gInst = instId; save(); }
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

// Progress for every instrument at its chosen grade (for the Today page).
export function allProgress() {
  return INSTRUMENTS.map(x => {
    const g = data.grades[x.id] ?? 1;
    const items = allTech(x.id, g);
    return { inst: x.id, name: x.name, grade: g, done: items.filter(y => data.secure[y.e.id]).length, total: items.length };
  });
}
