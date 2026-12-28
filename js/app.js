// Start-up, tab routing, toast messages and offline support.
import { initPractice, renderPractice } from './practice.js';
import { initNecks } from './necks.js';
import { initPiano, leavePiano, openPiano } from './piano.js';
import { initChords, gotoExplore } from './chords.js';
import { initMetronome, setMetronome, metronomeOn } from './metronome.js';
import { initTuner, stopTuner, refreshTuner, tunerFor } from './tuner.js';
import { initGrades, renderGrades, leaveGrades, allProgress, gotoGrades, showSec, gradesSec } from './grades.js';
import { initAural, renderAural, leaveAural } from './aural.js';
import { initSheet, closeSheet, segSet, segOn, isPlaying } from './ui.js';
import { data, save, INSTRUMENTS } from './store.js';
import { SOUNDS, soundFor, setSound, preload, soundReady, tone, micOn } from './audio.js';
import { GRADE_NAMES } from './syllabus.js';
import { initSettings, renderSettings, reminderDue } from './settings.js';
import { initRemind, renderRemind, checkRemind } from './remind.js';
import { renderFretGame, leaveFretGame } from './fretgame.js';
import { renderTheoryHome, leaveTheoryHome, takeArg } from './theoryhome.js';
import { initSlow, stopSlow, renderSlow, slowOn } from './slowdown.js';
import { initBacking, stopBacking, refreshBacking, setJam, jamFollow, jamFollows, jamOn } from './backing.js';
import { initRecorder, renderRecorder, stopRec } from './rec.js';
import { midiToFreq } from './theory.js';
import { initSide, syncSide } from './side.js';
import * as Sync from './sync.js';
import '../shared/update.js';
import { adopt } from './master.js';
import { initFit } from './fit.js';

const $ = id => document.getElementById(id);
const VIEWS = ['today', 'grades', 'aural', 'explore', 'tools', 'settings', 'theory'];
// The five tabs. Each page is [id, label, view, section]: the views underneath are unchanged.
const TABS = {
  today: { name: 'Today' },
  exam: { name: 'Exam', pages: [['plan', 'Plan', 'grades', 'plan'], ['pieces', 'Pieces', 'grades', 'pieces'], ['mock', 'Mock exam', 'grades', 'quiz']] },
  tech: { name: 'Technique', pages: [['scales', 'Scales', 'grades', 'tech'], ['chords', 'Chords', 'grades', 'chords'], ['ref', 'Reference', 'explore', 'chords']] },
  mus: { name: 'Musicianship', pages: [['reading', 'Reading', 'grades', 'reading'], ['aural', 'Aural', 'aural'], ['keys', 'Keyboard', 'explore', 'piano'], ['neck', 'Fretboard', 'explore', 'neck']] },
  theory: { name: 'Theory', pages: [['home', 'Today', 'theory', 'home'], ['learn', 'Lessons', 'theory', 'learn'], ['practice', 'Practice', 'theory', 'practice'], ['mock', 'Mock paper', 'theory', 'mock'], ['plan', 'Plan', 'theory', 'plan']] },
  tools: { name: 'Tools', pages: [['metronome', 'Metronome', 'tools', 'metronome'], ['tuner', 'Tuner', 'tools', 'tuner'], ['backing', 'Jam', 'tools', 'backing'], ['record', 'Record', 'tools', 'record'], ['slow', 'Slow down', 'tools', 'slow']] },
  settings: { name: 'Settings' },
};
// Old addresses (bookmarks, the home screen icon) still work.
const ALIAS = { 'mus/theory': 'theory/practice', practice: 'today', grades: 'tech/scales', aural: 'mus/aural', explore: 'tech/ref' };
const lastPage = {};
const sub = { explore: 'chords', tools: 'metronome' };
let current = null, currentKey = null;
// Where each part of the old Grades tab now lives.
const pageFor = (view, sec) => {
  for (const [tab, t] of Object.entries(TABS)) for (const p of t.pages || []) if (p[2] === view && (p[3] === undefined || p[3] === sec)) return `${tab}/${p[0]}`;
  return 'today';
};
let toastTimer = null;

function toast(msg, undo) {
  const t = $('toast');
  t.innerHTML = '';
  t.append(msg);
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.style.cssText = 'margin-left:12px;min-height:32px;padding:2px 10px;background:none;color:inherit;border:1px solid currentColor';
    b.onclick = () => { undo(); t.hidden = true; };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 5000 : 2500);
}

// The picture at the top of Today, for the chosen instrument.
const PICS = { piano: 'piano', guitar: 'guitar', bass: 'bass' };
const BOARD = { piano: 'ABRSM', guitar: 'Trinity Acoustic and Rock & Pop', bass: 'RSL and Trinity Rock & Pop' };
function renderBanner() {
  const i = data.prefs.instrument, name = INSTRUMENTS.find(x => x.id === i).name;
  const g = GRADE_NAMES[i][data.grades[i] ?? 1];
  const p = data.plans?.[i];
  let line = BOARD[i];
  if (p?.exam) {
    const d = Math.round((new Date(p.exam + 'T12:00') - new Date(new Date().toDateString() + ' 12:00')) / 864e5);
    const when = new Date(p.exam + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    line = d > 0 ? `Exam on ${when}: ${d > 13 ? Math.round(d / 7) + ' weeks' : d + (d === 1 ? ' day' : ' days')} to go` : d === 0 ? 'Exam day. Good luck!' : line;
  }
  if (reminderDue()) line = `Not practised yet today · ${line}`;
  const pic = PICS[i];
  const pr = allProgress().find(x => x.inst === i);
  const prog = pr && pr.total ? `<em class="banprog">${pr.done ? `<i style="--w:${(100 * pr.done) / pr.total}%"></i>` : ''}${pr.done} of ${pr.total} scales and arpeggios secure</em>` : '';
  $('p-banner').innerHTML = (pic ? `<img src="img/${pic}.webp" srcset="img/${pic}-s.webp 800w, img/${pic}.webp 1600w" sizes="(min-width: 1024px) 70vw, 100vw" alt="">` : '')
    + `<div class="bantext"><b>${name}</b><span>${g}</span><small>${line}</small>${prog}</div>`;
  $('p-banner').classList.toggle('nopic', !pic);
}

// The three instruments' grades and progress, at the top of Today.
function renderGradeCards() {
  renderBanner();
  $('p-grades').innerHTML = allProgress().map(p => `<a class="gcard${p.inst === data.prefs.instrument ? ' on' : ''}" href="#tech/scales" data-inst="${p.inst}">
    <b>${p.name}</b><span>${GRADE_NAMES[p.inst][p.grade]}</span>
    <div class="bar"><i style="width:${p.total ? (100 * p.done) / p.total : 0}%"></i></div>
    <small>${p.done} of ${p.total} secure</small></a>`).join('');
}

function leave(name) {
  if (name === 'explore') { leavePiano(); leaveFretGame(); }
  if (name === 'tools') { stopTuner(); stopBacking(); stopRec(); stopSlow(); }
  if (name === 'grades') leaveGrades();
  if (name === 'aural') leaveAural();
  if (name === 'theory') leaveTheoryHome();
}

function showSub(view, v) {
  sub[view] = v;
  if (view === 'explore') {
    segSet('x-sub', v);
    $('v-chords').hidden = v !== 'chords';
    $('v-piano').hidden = v !== 'piano';
    if (v !== 'piano') leavePiano(); else openPiano();
    $('v-neck').hidden = v !== 'neck';
    if (v !== 'neck') leaveFretGame(); else renderFretGame($('v-neck'), data.prefs.instrument);
  } else {
    segSet('o-sub', v);
    $('v-metronome').hidden = v !== 'metronome';
    $('v-tuner').hidden = v !== 'tuner';
    $('v-backing').hidden = v !== 'backing';
    if (v !== 'backing') stopBacking(); else refreshBacking();
    $('v-record').hidden = v !== 'record';
    if (v !== 'record') stopRec(); else renderRecorder();
    $('v-slow').hidden = v !== 'slow';
    if (v !== 'slow') stopSlow(); else renderSlow();
    fillSounds();
    if (v !== 'tuner') stopTuner(); else refreshTuner();
  }
}

// The instrument switch in the header: one instrument for the whole app.
function renderInstSwitch() {
  const cur = data.prefs.instrument;
  const onTheory = current === 'theory';
  $('inst-sw').innerHTML = INSTRUMENTS.map(i => {
    const g = GRADE_NAMES[i.id][data.grades[i.id] ?? 1].replace('Debut / ', '');
    return `<button data-v="${i.id}" data-label="${i.name} · ${g}" aria-pressed="${!onTheory && i.id === cur}"><b>${i.name}</b><small>${g}</small></button>`;
  }).join('') + `<button data-v="theory" data-label="Theory · Grade ${data.theory?.grade || Math.max(1, Math.min(5, data.grades.piano ?? 1))}" aria-pressed="${onTheory}"><b>Theory</b><small>Grade ${data.theory?.grade || Math.max(1, Math.min(5, data.grades.piano ?? 1))}</small></button>`;
}
function setInstrument(v) {
  if (v === 'theory') { goTo('theory/home'); return; }
  if (current === 'theory') { data.prefs.instrument = data.prefs.gInst = v; save(); currentKey = null; goTo('today'); return; }
  if (data.prefs.instrument !== v) $('p-inst').querySelector(`[data-v="${v}"]`)?.click();
  data.prefs.instrument = data.prefs.gInst = v;
  save();
  gotoExplore({ inst: v });
  if (current === 'tools' && sub.tools === 'tuner') stopTuner();
  tunerFor(v);
  if (jamFollows() !== v) jamFollow(v);
  renderInstSwitch();
  if (current === 'today') { renderPractice(); renderGradeCards(); }
  if (current === 'grades') renderGrades();
  if (current === 'aural') renderAural();
  if (current === 'explore' && sub.explore === 'neck') renderFretGame($('v-neck'), v);
}

function parseHash() {
  let h = decodeURIComponent(location.hash.slice(1));
  if (ALIAS[h]) h = ALIAS[h];
  let [tab, page] = h.split('/');
  if (!TABS[tab]) tab = 'today';
  const pages = TABS[tab].pages;
  if (pages && !pages.some(p => p[0] === page)) page = lastPage[tab] || pages[0][0];
  return pages ? { tab, page, p: pages.find(p => p[0] === page) } : { tab, p: [tab, '', tab] };
}

function route() {
  const { tab, page, p } = parseHash();
  const key = page ? `${tab}/${page}` : tab;
  if (location.hash.slice(1) !== key) history.replaceState(null, '', '#' + key);
  if (key === currentKey) return;
  currentKey = key;
  if (page) lastPage[tab] = page;
  const view = p[2], sec = p[3];
  const changed = view !== current;
  if (changed) {
    closeSheet();
    if (current) leave(current);
    current = view;
    for (const k of VIEWS) $('v-' + k).hidden = k !== view;
    window.scrollTo(0, 0);
  }
  for (const a of document.querySelectorAll('.tabs a')) {
    if (a.dataset.t === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const ts = $('t-sub');
  ts.hidden = !TABS[tab].pages;
  ts.innerHTML = (TABS[tab].pages || []).map(x => `<button data-v="${tab}/${x[0]}" aria-pressed="${x[0] === page}">${x[1]}</button>`).join('');
  $('inst-sw').hidden = tab === 'settings';
  document.body.dataset.tab = tab;
  renderInstSwitch();
  $('title').textContent = TABS[tab].name;
  $('subtitle').textContent = '';
  if (view === 'today') { renderPractice(); renderGradeCards(); }
  if (view === 'grades') { if (changed || gradesSec() !== sec) showSec(sec); else renderGrades(); }
  if (view === 'aural') renderAural();
  if (view === 'theory') renderTheoryHome(sec, takeArg());
  if (view === 'explore') showSub('explore', sec);
  if (view === 'tools') showSub('tools', sec);
  if (view === 'settings') { renderSettings(); renderRemind(); fillSounds(); }
  if (view === 'settings') $('gear').setAttribute('aria-current', 'page'); else $('gear').removeAttribute('aria-current');
  syncSide();
}

initSheet();
initSide();
initNecks();
initFit();
initPractice(toast);
initPiano();
initChords();
initMetronome();
initTuner();
initGrades();
initAural();
initBacking();
initSlow();
initRecorder();
adopt();
initRemind();
initSettings(v => { const t = document.getElementById('t-a4'); if (t) t.textContent = v; });
segOn('x-sub', v => showSub('explore', v));
segOn('o-sub', v => showSub('tools', v));
$('p-grades').addEventListener('click', e => {
  const a = e.target.closest('[data-inst]');
  if (a) setInstrument(a.dataset.inst);
});
segOn('inst-sw', setInstrument);
segOn('t-sub', v => { location.hash = v; });
if (data.prefs.gInst !== data.prefs.instrument) { data.prefs.gInst = data.prefs.instrument; save(); }
tunerFor(data.prefs.instrument);
if (jamFollows() !== data.prefs.instrument) jamFollow(data.prefs.instrument);
// Sounds: download in the background now, decode at the first touch (audio needs a gesture on iPhone).
for (const v of ['piano', 'guitar', 'bass']) preload(v);
addEventListener('pointerdown', () => { for (const v of ['piano', 'guitar', 'bass']) soundReady(v); }, { once: true, capture: true });
function fillSounds() {
  for (const v of ['guitar', 'bass']) $('s-' + v).innerHTML = SOUNDS[v].map(x => `<option value="${x.id}" ${x.id === soundFor(v).id ? 'selected' : ''}>${x.name}</option>`).join('');
}
fillSounds();
$('o-sounds').addEventListener('change', e => { const v = e.target.id.slice(2); if (SOUNDS[v]) setSound(v, e.target.value); });
$('s-test').addEventListener('click', async () => {
  await Promise.all(['piano', 'guitar', 'bass'].map(soundReady));
  const { audio } = await import('./audio.js');
  const t = audio().currentTime + 0.1;
  [[60, 'piano'], [64, 'piano'], [67, 'piano'], [52, 'guitar'], [59, 'guitar'], [64, 'guitar'], [28, 'bass'], [35, 'bass'], [40, 'bass']]
    .forEach(([m, voice], i) => tone(midiToFreq(m), { voice, when: t + Math.floor(i / 3) * 1.4 + (i % 3) * 0.35, dur: 1.2 }));
});
// Keyboard shortcuts on a computer: 1 to 5 switch tabs, comma opens Settings.
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
  const tabs = ['today', 'exam', 'tech', 'mus', 'tools'];
  if (e.key >= '1' && e.key <= '5') location.hash = tabs[+e.key - 1];
  else if (e.key === ',') location.hash = 'settings';
});
// Links from the Today routine and the exam plan.
function goTo(key) {
  if (location.hash !== '#' + key) location.hash = key;
  route();
}
addEventListener('practice-go', ({ detail: t }) => {
  const inst = t.inst;
  if (inst && inst !== data.prefs.instrument) setInstrument(inst);
  if (t.v === 'theory' || (t.v === 'grades' && t.sec === 'theory')) return goTo('theory/' + (t.sub || 'practice'));
  if (t.v === 'grades') {
    if (gotoGrades(t, inst, () => goTo(pageFor('grades', gradesSec())))) return;
    // Not in this grade: show the scale in the Reference page instead.
    const it = t.item;
    goTo('tech/ref');
    gotoExplore({ inst, kind: it.type === 'arp' ? 'chord' : 'scale', type: it.type === 'arp' ? 'maj' : it.type, key: it.key || (inst === 'piano' ? 'C' : inst === 'bass' ? 'E' : 'A') });
    toast(`Not in your grade, so here it is in Reference`);
    return;
  }
  if (t.v === 'tools') {
    if (t.sub === 'metronome') setMetronome({ bpm: t.bpm, back: !!t.back });
    if (t.sub === 'backing' && t.jam) setJam(t.jam);
    goTo('tools/' + t.sub);
    return;
  }
  if (t.v === 'explore') {
    goTo(t.sub === 'piano' ? 'mus/keys' : 'tech/ref');
    if (t.ex) gotoExplore({ inst, ...t.ex });
    return;
  }
  if (t.v === 'aural') return goTo('mus/aural');
  goTo(t.v === 'today' ? 'today' : t.v);
});
// The exam plan was made, changed or deleted.
addEventListener('plan-changed', () => {
  renderInstSwitch();
  if (current === 'grades') renderGrades();
  if (current === 'today') renderPractice();
  syncSide();
});
addEventListener('hashchange', route);
route();
// Progress from another device: shown at once, but never while something is open or being typed.
Sync.listen(changed => { if (!changed) return; adopt(); currentKey = null; route(); renderPractice(); });
Sync.start(() => !document.hidden && (!$('sheet').hidden || !!data.timer || !!document.activeElement?.closest('input, select, textarea') || !['today', 'settings'].includes(location.hash.slice(1) || 'today')));

// Stop the microphone and sounds when the app goes into the background.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leavePiano(); stopTuner(); stopBacking(); stopRec(); leaveAural(); closeSheet(); }
});

// The "Update ready" button waits for anything that is open, sounding or listening. Away from Today and Settings it also waits
// for a quiet minute, and a mock exam or paper is never interrupted.
const playing = idle => {
  const at = location.hash.slice(1) || 'today';
  return !$('sheet').hidden || !!data.timer || document.body.classList.contains('guided') || micOn() || isPlaying() || metronomeOn() || jamOn() || slowOn()
    || /\/mock$/.test(at) || (!['today', 'settings'].includes(at) && !idle(60));
};
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search === '?sw')) {
  UpdateReady({ busy: playing });
  checkRemind(toast);
}
