// Sight-reading (a new short piece each time, with a look-through, a count-in and a microphone check)
// and rhythm reading (tap or clap a rhythm in time with a count-in).
import { makePiece, makeRhythm, drawPiece, pieceEvents, LADDER } from './notation.js';
import { READING } from './syllabus.js';
import { tuningOf, listenFloor } from './tuning.js';
import { audio, click, startMic, stopMic } from './audio.js';
import { checkSequence } from './seqcheck.js';
import { micError } from './listen.js';
import { esc } from './draw.js';
import { data, save } from './store.js';
import { segSet, play, stopPlayback, pick } from './ui.js';
import { plainName } from './music.js';
import { termHtml } from './why.js';

const GRADE = g => (g === 0 ? 'Initial' : `Grade ${g}`);
const VOICE = { piano: 'piano', guitar: 'guitar', bass: 'bass' };
let S = null;

function barsPerLine(el) {
  const w = el.clientWidth || 340;
  return w > 900 ? 4 : w > 560 ? 3 : 2;
}

function keysFor(inst, g) {
  const out = [];
  for (let i = 0; i <= g; i++) for (const k of READING[inst][i].keys) if (!out.includes(k)) out.push(k);
  return out.length ? out : ['C major'];
}

function rangeFor(inst, g) {
  if (inst === 'piano') return {};
  const lv = READING[inst][g];
  const low = Math.min(...tuningOf(inst).open);
  let lo = lv.notes ? Math.min(...lv.notes) : lv.lo, hi = lv.notes ? Math.max(...lv.notes) : lv.hi;
  if (g >= 2) lo = Math.min(lo, low);
  return { lo: Math.max(lo, low), hi };
}

function cleanup() {
  if (!S) return;
  S.check?.cancel();
  S.check = null;
  clearInterval(S.timer);
  S.timer = null;
  S.tapStop?.();
  S.tapStop = null;
  showBars();
  stopPlayback();
}

function fb(t, cls = '') { const f = S.root.querySelector('#sr-fb'); f.innerHTML = termHtml(t); f.className = 'feedback ' + cls; }

function markNote(k, cls) {
  S.root.querySelectorAll(`#sr-score [data-k="${k}"]`).forEach(n => { n.classList.remove('good', 'bad', 'now'); if (cls) n.classList.add(cls); });
}

// Hide the bars as I play: a bar goes once its first note is heard, so the eyes have to be on the next one.
function hideTo(k) {
  const all = [...S.root.querySelectorAll('#sr-score .bar')], at = all.findIndex(b => b.querySelector(`[data-k="${k}"]`));
  all.forEach((b, i) => { if (i <= at) b.classList.add('gone'); });
}
const showBars = () => S?.root.querySelectorAll('#sr-score .gone').forEach(b => b.classList.remove('gone'));

// Least-squares fit of played onsets to the written rhythm: how many notes land in time, and the speed.
function rhythmFit(pairs, secPerTick) {
  if (pairs.length < 4) return null;
  const n = pairs.length;
  const mx = pairs.reduce((s, p) => s + p.tick, 0) / n, my = pairs.reduce((s, p) => s + p.time, 0) / n;
  let sxy = 0, sxx = 0;
  for (const p of pairs) { sxy += (p.tick - mx) * (p.time - my); sxx += (p.tick - mx) ** 2; }
  const b = sxy / sxx, a = my - b * mx;
  const tol = Math.max(0.07, 3 * b * 0.7);
  const off = pairs.map(p => p.time - (a + b * p.tick));
  return { inTime: off.filter(o => Math.abs(o) <= tol).length, n, secPerTick: b, off, tol };
}

// ---------- sight-reading that adapts: a level within the grade, from your own ratings ----------
const STEPS = { '-2': 'well below', '-1': 'a little easier than', 0: 'at', 1: 'a little harder than', 2: 'well above' };
const TRIPS = { rhythm: 'Rhythm', notes: 'Note names', leaps: 'Leaps', key: 'Key signature', acc: 'Accidentals', going: 'Keeping going' };
const TIPS = {
  rhythm: 'clap or tap the rhythm before you play, counting aloud',
  notes: 'name the first note of each bar before you start',
  leaps: 'spot the biggest jumps first and find both notes',
  key: 'say the key signature aloud and finger each sharp or flat once',
  acc: 'circle the accidentals in your head; they last to the end of the bar',
  going: 'play slower than you think, and never go back to fix a note',
};
const srd = () => (data.sight ||= { steps: {}, trips: {} });
const stepOf = () => srd().steps[`${S.inst}:${S.g}`] || 0;
function ladderFor(g, step) {
  const base = LADDER[g], lower = LADDER[Math.max(0, g - 1)], upper = LADDER[Math.min(8, g + 1)];
  const L = { ...base };
  if (step <= -2) Object.assign(L, { level: lower.level, leap: lower.leap, chrom: lower.chrom, bpm: Math.round(base.bpm * 0.85), times: base.times.filter(t => !/8$/.test(t)).slice(0, 2) });
  else if (step === -1) Object.assign(L, { bpm: Math.round(base.bpm * 0.92), chrom: 0, leap: Math.max(2, base.leap - 1) });
  else if (step === 1) Object.assign(L, { bpm: Math.round(base.bpm * 1.06), leap: base.leap + 1, chrom: (base.chrom || 0) + 0.03 });
  else if (step >= 2) Object.assign(L, { level: upper.level, leap: upper.leap, chrom: upper.chrom || 0.04, bpm: Math.round(base.bpm * 1.1), times: [...new Set([...base.times, ...upper.times.slice(0, base.times.length + 1)])] });
  if (!L.times.length) L.times = base.times;
  return L;
}
function rateHtml() {
  const st = stepOf(), t = srd().trips;
  const top = Object.entries(t).filter(([k]) => k.startsWith(`${S.inst}:`)).sort((a, b) => b[1] - a[1])[0];
  const tip = top && top[1] >= 2 ? `<p class="small">What has caught you out most: <b>${TRIPS[top[0].split(':')[1]]}</b>. Before you play, ${TIPS[top[0].split(':')[1]]}.</p>` : '';
  return `<p class="small"><b>Level:</b> ${STEPS[st]} ${esc(GRADE(S.g))}. The microphone check adjusts it for you; you can also change it here.</p>
    <div class="srtrips"><span class="small">What caught you out?</span>${Object.entries(TRIPS).map(([k, v]) => `<button data-trip="${k}" aria-pressed="false" class="chip">${v}</button>`).join('')}</div>
    <div class="btns"><button data-rate="1">Too easy</button><button data-rate="0">About right</button><button data-rate="-1">Too hard</button></div>${tip}`;
}
function rate(r) {
  const d = srd(), k = `${S.inst}:${S.g}`;
  S.root.querySelectorAll('[data-trip][aria-pressed="true"]').forEach(b => { const tk = `${S.inst}:${b.dataset.trip}`; d.trips[tk] = (d.trips[tk] || 0) + 1; });
  // trips fade so old ones do not dominate
  for (const tk of Object.keys(d.trips)) if (tk.startsWith(`${S.inst}:`)) d.trips[tk] = Math.round(d.trips[tk] * 0.9 * 100) / 100;
  d.steps[k] = Math.max(-2, Math.min(2, (d.steps[k] || 0) + r));
  save();
  newPiece();
}

// After the microphone has marked a piece: two good readings in a row move the level up, two poor ones move it down.
function heardLevel(good, wrong, fit) {
  const d = srd(), k = `${S.inst}:${S.g}`, run = (d.run ||= {}), poor = wrong > 0.2 || (fit && fit.inTime < fit.n * 0.6);
  const add = t => { d.trips[`${S.inst}:${t}`] = (d.trips[`${S.inst}:${t}`] || 0) + 1; };
  if (wrong > 0.12) add('notes');
  if (fit && fit.inTime < fit.n * 0.75) add('rhythm');
  run[k] = good ? Math.max(0, run[k] || 0) + 1 : poor ? Math.min(0, run[k] || 0) - 1 : 0;
  let said = '';
  if (Math.abs(run[k]) >= 2) {
    const up = run[k] > 0, was = d.steps[k] || 0;
    d.steps[k] = Math.max(-2, Math.min(2, was + (up ? 1 : -1))); run[k] = 0;
    if (d.steps[k] !== was) said = up ? ' Two in a row: the next piece will be a little harder.' : ' The next piece will be a little easier.';
  }
  save();
  return said;
}

// ---------- sight-reading ----------
function newPiece() {
  cleanup();
  const { inst, g } = S;
  const step = stepOf();
  S.piece = makePiece({ key: pick(keysFor(inst, step <= -2 ? Math.max(0, g - 1) : g)), grade: g, inst, ladder: ladderFor(g, step), ...rangeFor(inst, g) });
  S.root.querySelector('#sr-rate').innerHTML = rateHtml();
  drawSight();
  fb(`Look through it first: key, time signature, the highest and lowest notes, any accidentals. ${S.inst === 'piano' && S.piece.lh ? 'The microphone check follows the right hand.' : ''}`);
}

function drawSight() {
  const p = S.piece;
  const bpm = Math.round(p.bpm * S.speed);
  const beatName = p.m.compound ? 'dotted crotchet' : p.m.d === 2 ? 'minim' : p.m.d === 8 ? 'quaver' : 'crotchet';
  S.root.querySelector('#sr-info').textContent = `${p.key.name} · ${p.time} · ${p.bars.length} bars · ${beatName} = ${bpm}`;
  S.root.querySelector('#sr-score').innerHTML = drawPiece(p, { barsPerLine: barsPerLine(S.root), width: barsPerLine(S.root) * 170 });
  segSet(S.root.querySelector('#sr-speed'), S.speed);
}

function lookThrough(btn) {
  if (S.timer) { clearInterval(S.timer); S.timer = null; btn.textContent = '30-second look'; return; }
  let left = 30;
  btn.textContent = `${left} s (stop)`;
  S.timer = setInterval(() => {
    left--;
    btn.textContent = `${left} s (stop)`;
    if (left <= 0) { clearInterval(S.timer); S.timer = null; btn.textContent = '30-second look'; fb('Time to play. Tap “Play it” for a count-in.'); }
  }, 1000);
  fb('Look through and try out any tricky bits. ABRSM gives you 30 seconds.');
}

function hear(btn) {
  if (btn.dataset.on) { stopPlayback(); return; }
  const p = S.piece;
  const bpm = Math.round(p.bpm * S.speed);
  const beat = 60 / bpm;
  const countIn = p.m.beats * beat;
  const { ev } = pieceEvents(p, bpm, countIn);
  btn.dataset.on = '1'; btn.textContent = 'Stop';
  play(ev, { voice: VOICE[S.inst], clickEvery: S.click ? beat : 0, clickBeats: p.m.beats, onEnd: () => { delete btn.dataset.on; btn.textContent = 'Hear it'; } });
  if (!S.click) for (let i = 0; i < p.m.beats; i++) click(audio().currentTime + 0.08 + i * beat, i === 0 ? 1 : 0);
}

async function playIt(btn) {
  if (S.check) { S.check.stop(); return; }
  const p = S.piece;
  const bpm = Math.round(p.bpm * S.speed);
  const beat = 60 / bpm;
  const a = audio();
  S.root.querySelectorAll('#sr-score .n').forEach(n => n.classList.remove('good', 'bad', 'now'));
  const ticks = [];
  let t = 0;
  for (const e of p.bars.flat()) { if (!e.rest) ticks.push(t); t += e.dur; }
  const midis = p.melody.map(e => e.midi);
  const pairs = [];
  let wrongs = 0;
  try {
    S.check = await checkSequence(midis, {
      minF: listenFloor(S.inst),
      onNote(k, ok, heard) {
        if (ok) { if (data.prefs.hideBars) hideTo(k); markNote(k, 'good'); pairs.push({ tick: ticks[k], time: performance.now() / 1000 }); markNote(k + 1, 'now'); }
        else if (heard === null) markNote(k, 'bad');
        else { wrongs++; fb(`Heard {${plainName(heard, p.key.keyAcc.some(x => x < 0))}}: ${S.root.querySelector(`#sr-score .gone [data-k="${k}"]`) ? 'keep going from the next note' : 'look again at the note in red'}.`, 'bad'); S.root.querySelector(`#sr-score [data-k="${k}"]`)?.classList.add('bad'); }
      },
      onDone(res) {
        S.check = null;
        showBars();
        S.tapStop?.(); S.tapStop = null;
        btn.textContent = 'Play it';
        const fit = rhythmFit(pairs, (60 / bpm) / p.m.beat);
        let text = res.complete ? 'Finished. ' : `Stopped after ${res.reached} of ${midis.length} notes. `;
        text += res.wrong || res.missed ? `Pitches: ${res.wrong} wrong, ${res.missed} missed. ` : res.complete ? 'Every pitch right. ' : '';
        if (fit) {
          const playedBpm = Math.round(60 / (fit.secPerTick * p.m.beat));
          text += `Rhythm: ${fit.inTime} of ${fit.n} notes in time. Speed about ${playedBpm} (suggested ${bpm}).`;
        }
        const good = res.complete && !res.wrong && !res.missed && fit && fit.inTime >= fit.n * 0.9;
        const moved = res.complete ? heardLevel(good, (res.wrong + res.missed) / midis.length, fit) : '';
        fb(text + (good ? ' Well read.' : '') + moved, good ? 'good' : res.complete ? '' : 'bad');
      },
    });
    markNote(0, 'now');
    btn.textContent = 'Stop';
    // a bar's count-in, with the click carrying on if it is switched on
    const t0 = a.currentTime + 0.1;
    for (let i = 0; i < p.m.beats; i++) click(t0 + i * beat, i === 0 ? 1 : 0);
    if (S.click) {
      let n = p.m.beats, next = t0 + n * beat;
      const timer = setInterval(() => { while (next < a.currentTime + 0.15) { click(next, n % p.m.beats === 0 ? 1 : 0); next += beat; n++; } }, 40);
      S.tapStop = () => clearInterval(timer);
    }
    fb('Count-in, then play. Listening…');
    void wrongs;
  } catch (err) { fb(micError(err), 'bad'); }
}

export function renderSight(el, inst, g) {
  leaveSight();
  const L = LADDER[g];
  const src = inst === 'piano' ? 'Modelled on the ABRSM sight-reading parameters' : inst === 'guitar' ? 'Keys and range from the Trinity sight-reading tables' : 'Keys and range from the Trinity and RSL sight-reading tables';
  el.innerHTML = `<div class="card drill">
    <p class="small left">${esc(GRADE(g))}: about ${L.bars} bars, ${esc(L.times.join(', '))}. ${esc(src)}; the pieces are generated by this app, so they are practice, not real exam papers.</p>
    <div class="drillhead"><b id="sr-info"></b></div>
    <div id="sr-score" class="scorewrap"></div>
    <div class="tempo"><span>Speed</span><div class="seg small" id="sr-speed"><button data-v="0.75">Slow</button><button data-v="1">Normal</button></div>
      <label class="tog"><input type="checkbox" role="switch" id="sr-click"> Click while I play</label>
      <label class="tog"><input type="checkbox" role="switch" id="sr-hide" ${data.prefs.hideBars ? 'checked' : ''}> Hide the bars as I play</label></div>
    <div class="btns">
      <button id="sr-new">New piece</button>
      <button id="sr-look">30-second look</button>
      <button id="sr-hear">Hear it</button>
      <button id="sr-play" class="primary">Play it</button>
    </div>
    <p id="sr-fb" class="feedback" role="status"></p>
    <div id="sr-rate" class="srrate"></div>
  </div>`;
  S = { root: el, inst, g, speed: 1, click: false };
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !S) return;
    if (b.closest('#sr-speed')) { cleanup(); S.speed = +b.dataset.v; drawSight(); return; }
    if (b.dataset.trip) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); return; }
    if (b.dataset.rate) { rate(+b.dataset.rate); return; }
    if (b.id === 'sr-new') newPiece();
    if (b.id === 'sr-look') lookThrough(b);
    if (b.id === 'sr-hear') hear(b);
    if (b.id === 'sr-play') playIt(b);
  });
  el.addEventListener('change', e => { if (e.target.id === 'sr-click') S.click = e.target.checked; if (e.target.id === 'sr-hide') { data.prefs.hideBars = e.target.checked; save(); if (!e.target.checked) showBars(); } });
  newPiece();
}

// The piece on show, for the tests.
export const showing = () => S?.piece;

export function leaveSight() { cleanup(); S = null; }

// ---------- rhythm reading ----------
let R = null;

function rfb(t, cls = '') { const f = R.root.querySelector('#rr-fb'); f.textContent = t; f.className = 'feedback ' + cls; }

function newRhythm() {
  stopRhythm();
  R.r = makeRhythm(R.g);
  drawRhythm();
  rfb('Count it through, then tap or clap it after the count-in bar.');
}

function drawRhythm() {
  const r = R.r;
  const bpm = Math.round(r.bpm * R.speed);
  const beatName = r.m.compound ? 'dotted crotchet' : r.m.d === 2 ? 'minim' : r.m.d === 8 ? 'quaver' : 'crotchet';
  R.root.querySelector('#rr-info').textContent = `${r.time} · ${r.bars.length} bars · ${beatName} = ${bpm}`;
  R.root.querySelector('#rr-score').innerHTML = drawPiece(r, { barsPerLine: barsPerLine(R.root), width: barsPerLine(R.root) * 170 });
  segSet(R.root.querySelector('#rr-speed'), R.speed);
}

function stopRhythm() {
  if (!R) return;
  R.stop?.();
  R.stop = null;
  stopPlayback();
}

function rhythmPlan() {
  const r = R.r;
  const bpm = Math.round(r.bpm * R.speed);
  const beat = 60 / bpm;
  const sec = beat / r.m.beat;
  const onsets = [];
  let t = 0;
  for (const e of r.bars.flat()) { if (!e.rest) onsets.push(t * sec); t += e.dur; }
  return { beat, sec, onsets, total: t * sec, countIn: r.m.beats * beat };
}

function hearRhythm(btn) {
  if (btn.dataset.on) { stopPlayback(); return; }
  const plan = rhythmPlan();
  const ev = plan.onsets.map(t => ({ t: plan.countIn + t, m: 76, d: 0.15, g: 0.35 }));
  btn.dataset.on = '1'; btn.textContent = 'Stop';
  play(ev, { voice: 'piano', clickEvery: plan.beat, clickBeats: R.r.m.beats, onEnd: () => { delete btn.dataset.on; btn.textContent = 'Hear it'; } });
}

// Starts a take: count-in and click, then collects tap (or clap) times and marks each note.
async function take(mode, btn) {
  if (R.stop) { R.stop(); return; }
  const plan = rhythmPlan();
  const a = audio();
  R.root.querySelectorAll('#rr-score .n').forEach(n => n.classList.remove('good', 'bad', 'now', 'early', 'late'));
  const t0 = a.currentTime + 0.15;
  const start = t0 + plan.countIn;
  const lat = (a.outputLatency || a.baseLatency || 0) + (mode === 'clap' ? 0.03 : 0);
  const taps = [];
  // clicks for the count-in and through the rhythm
  const beats = Math.round((plan.countIn + plan.total) / plan.beat);
  for (let i = 0; i < beats; i++) click(t0 + i * plan.beat, i % R.r.m.beats === 0 ? 1 : 0);
  const onTap = () => { const t = a.currentTime - lat - start; if (t > -plan.beat / 2) taps.push(t); };
  const tapBtn = R.root.querySelector('#rr-tap');
  let micTimer = null;
  const keyH = e => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); onTap(); } };
  const ptrH = e => { e.preventDefault(); onTap(); tapBtn.classList.add('hit'); setTimeout(() => tapBtn.classList.remove('hit'), 90); };
  if (mode === 'tap') {
    tapBtn.hidden = false;
    tapBtn.addEventListener('pointerdown', ptrH);
    addEventListener('keydown', keyH);
  } else {
    try {
      const m = await startMic();
      let quietSince = 0, lastOn = -1, floor = 0.01;
      micTimer = setInterval(() => {
        m.an.getFloatTimeDomainData(m.buf);
        let s = 0; const n = 512;
        for (let i = m.buf.length - n; i < m.buf.length; i++) s += m.buf[i] * m.buf[i];
        const rms = Math.sqrt(s / n);
        const now = a.currentTime;
        if (rms < floor * 2) { floor = floor * 0.95 + rms * 0.05; quietSince++; }
        if (rms > Math.max(0.06, floor * 5) && quietSince >= 2 && now - lastOn > 0.09) { lastOn = now; quietSince = 0; onTap(); }
        else if (rms > floor * 2) quietSince = 0;
      }, 10);
    } catch (err) { rfb(micError(err), 'bad'); return; }
  }
  btn.textContent = 'Stop';
  rfb('Count-in bar, then go.');
  const endTimer = setTimeout(() => R?.stop?.(), (0.15 + plan.countIn + plan.total + plan.beat) * 1000);
  R.stop = () => {
    clearTimeout(endTimer);
    clearInterval(micTimer);
    if (mode === 'clap') stopMic();
    tapBtn.removeEventListener('pointerdown', ptrH);
    removeEventListener('keydown', keyH);
    tapBtn.hidden = true;
    btn.textContent = mode === 'tap' ? 'Tap it' : 'Clap it';
    R.stop = null;
    judge(plan, taps);
  };
}

function judge(plan, taps) {
  const tol = Math.max(0.075, Math.min(0.13, plan.sec * 3 * 0.55));
  const used = new Set();
  let good = 0, early = 0, late = 0, missed = 0;
  plan.onsets.forEach((t, k) => {
    let best = -1, bd = 9;
    taps.forEach((x, i) => { if (!used.has(i) && Math.abs(x - t) < bd) { bd = Math.abs(x - t); best = i; } });
    const cells = R.root.querySelectorAll(`#rr-score [data-k="${k}"]`);
    if (best >= 0 && bd <= tol * 2) {
      used.add(best);
      const d = taps[best] - t;
      if (Math.abs(d) <= tol) { good++; cells.forEach(c => c.classList.add('good')); }
      else if (d < 0) { early++; cells.forEach(c => c.classList.add('bad')); }
      else { late++; cells.forEach(c => c.classList.add('bad')); }
    } else { missed++; cells.forEach(c => c.classList.add('bad')); }
  });
  const extra = taps.length - used.size;
  const n = plan.onsets.length;
  const parts = [`${good} of ${n} in time`];
  if (early) parts.push(`${early} early`);
  if (late) parts.push(`${late} late`);
  if (missed) parts.push(`${missed} missed`);
  if (extra > 0) parts.push(`${extra} extra (check the rests and long notes)`);
  rfb(parts.join(', ') + '.' + (good === n && extra <= 0 ? ' Spot on.' : ''), good === n && extra <= 0 ? 'good' : good >= n * 0.75 ? '' : 'bad');
}

export function renderRhythm(el, inst, g) {
  leaveRhythm();
  el.innerHTML = `<div class="card drill">
    <p class="small left">Rhythms at ${esc(GRADE(g))} level, using the note values and time signatures of the sight-reading at this grade. Tap the button (or the space bar on a computer), or clap into the microphone.</p>
    <div class="drillhead"><b id="rr-info"></b></div>
    <div id="rr-score" class="scorewrap"></div>
    <div class="tempo"><span>Speed</span><div class="seg small" id="rr-speed"><button data-v="0.75">Slow</button><button data-v="1">Normal</button></div></div>
    <div class="btns">
      <button id="rr-new">New rhythm</button>
      <button id="rr-hear">Hear it</button>
      <button id="rr-tapgo" class="primary">Tap it</button>
      <button id="rr-clap">Clap it</button>
    </div>
    <button id="rr-tap" class="tapzone" hidden>Tap</button>
    <p id="rr-fb" class="feedback" role="status"></p>
  </div>`;
  R = { root: el, inst, g, speed: 1 };
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !R || b.id === 'rr-tap') return;
    if (b.closest('#rr-speed')) { stopRhythm(); R.speed = +b.dataset.v; drawRhythm(); return; }
    if (b.id === 'rr-new') newRhythm();
    if (b.id === 'rr-hear') hearRhythm(b);
    if (b.id === 'rr-tapgo') take('tap', b);
    if (b.id === 'rr-clap') take('clap', b);
  });
  newRhythm();
}

export function leaveRhythm() { stopRhythm(); R = null; }
