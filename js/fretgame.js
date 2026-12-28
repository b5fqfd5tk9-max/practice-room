// Fretboard notes: find a note on the neck, find it on one string (tap or play it), or name a note shown.
// Uses the instrument's own tuning, so five-string and seven-string necks and drop tunings work.
import { data, save } from './store.js';
import { esc, fretboard } from './draw.js';
import { tuningOf, listenFloor } from './tuning.js';
import { listen, stopListening, micError } from './listen.js';
import { note, lately } from './master.js';
import { pick } from './ui.js';
import { neckLen, stringsOf } from './wood.js';
import { neckPicker, stringPicker, pressString, stringWords } from './necks.js';

const SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const both = p => (SH[p] === FL[p] ? SH[p] : `${SH[p]}/${FL[p]}`);
const MODES = { every: 'Find every one', string: 'Find it on a string', name: 'Name the note' };
const ranges = n => ({ 5: 'Frets 0 to 5', 12: 'Frets 0 to 12', up: `Frets 12 to ${n}`, 20: `Whole neck, 0 to ${n}` });
// the frets in play
const frets = () => { const o = []; for (let f = F.from; f <= F.max; f++) o.push(f); return o; };
const bestName = () => `${F.inst}:${fp().mode}:${fp().range}${['up', 20].includes(fp().range) && F.max !== 20 ? 'n' + F.max : ''}${F.strs.length < F.open.length ? `:${F.open.length}s${F.strs.join('')}` : ''}`;
const ROUND = 10;
const pcOf = m => ((m % 12) + 12) % 12;

let F = null;
const fp = () => (data.prefs.fret ||= { mode: 'every', range: 12, mic: false });

function stringName(open, s, n) {
  const ord = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][n - 1 - s];
  return `${SH[pcOf(open[s])]} string (${ord})`;
}

// weaker notes come up more often; with "Only my weak notes", just those missed in more than a fifth of the last answers
const weakPcs = inst => SH.map((_, p) => p).filter(p => { const l = lately('fretStats', `${inst}:${p}`); return l.n && l.ok / l.n < 0.8; });
function pickPc(inst) {
  const last = F.q?.p, here = new Set(F.strs.flatMap(s => frets().map(f => pcOf(F.open[s] + f)))), weak = fp().weak ? weakPcs(inst).filter(p => p !== last && here.has(p)) : [];
  const w = SH.map((_, p) => { const l = lately('fretStats', `${inst}:${p}`); return !here.has(p) || (weak.length && !weak.includes(p)) ? 0 : l.n ? 1 + 3 * (1 - l.ok / l.n) : 2; });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  const k = w.findIndex(x => x && (r -= x) <= 0);
  return k < 0 ? w.findIndex(x => x) : k;
}

function question() {
  const { inst, open, max } = F;
  const mode = fp().mode, p = pickPc(inst), spell = Math.random() < 0.5 ? SH : FL;
  if (mode === 'every') {
    const spots = [];
    for (const s of F.strs) for (const f of frets()) if (pcOf(open[s] + f) === p) spots.push(`${s}:${f}`);
    return { p, spell, ask: `Tap every ${spell[p]}${stringWords(inst) && ` on the ${stringWords(inst)}`} from fret ${F.from} to ${max}.`, spots, found: [], wrong: 0 };
  }
  if (mode === 'string') {
    const s = pick(F.strs.filter(x => frets().some(f => pcOf(open[x] + f) === p)));
    const fs = frets().filter(x => pcOf(open[s] + x) === p);
    return { p, s, spell, ask: `Find ${spell[p]} on the ${stringName(open, s, open.length)}.`, spots: fs.map(x => `${s}:${x}`), midis: fs.map(x => open[s] + x), found: [], wrong: 0 };
  }
  const all = F.strs.flatMap(s => frets().filter(f => !fp().weak || pcOf(open[s] + f) === p).map(f => [s, f])), [s, f] = pick(all);
  return { p: pcOf(open[s] + f), s, f, ask: 'Which note is this?', spots: [`${s}:${f}`], found: [], wrong: 0 };
}

function marks() {
  const q = F.q, out = [];
  if (fp().mode === 'name') return q.s === undefined ? [] : [{ s: q.s, f: q.f, cls: q.done ? (q.ok ? 'fgok' : 'fgbad') : 'fgask', label: q.done ? SH[q.p] : '?' }];
  const used = new Set([...q.found, ...(q.done ? q.spots : []), ...(q.bads || [])]);
  if (!F.over) for (const s of F.strs) for (const f of frets()) if (!used.has(`${s}:${f}`)) out.push({ s, f, cls: 'fx', label: '' });
  for (const k of q.found) { const [s, f] = k.split(':').map(Number); out.push({ s, f, cls: 'fgok', label: q.spell[q.p] }); }
  if (q.done) for (const k of q.spots) if (!q.found.includes(k)) { const [s, f] = k.split(':').map(Number); out.push({ s, f, cls: 'fgmiss', label: '' }); }
  for (const k of q.bads || []) { const [s, f] = k.split(':').map(Number); out.push({ s, f, cls: 'fgbad', label: '×' }); }
  return out;
}

function draw() {
  const el = F.el, o = fp(), q = F.q;
  const names = F.open.map(m => SH[pcOf(m)]);
  const best = (data.fretBest || {})[bestName()];
  el.querySelector('#fg-board').innerHTML = fretboard(F.open, F.max, marks(), { names, from: F.from, only: F.strs });
  el.querySelector('#fg-ask').textContent = F.over ? '' : q.ask;
  el.querySelector('#fg-names').hidden = o.mode !== 'name' || F.over;
  el.querySelector('#fg-names').innerHTML = SH.map((_, p) => `<button data-n="${p}" ${q.done ? 'disabled' : ''}>${both(p)}</button>`).join('');
  el.querySelector('#fg-microw').hidden = o.mode !== 'string';
  el.querySelector('#fg-count').textContent = F.over ? '' : `Question ${Math.min(F.n + 1, ROUND)} of ${ROUND} · ${F.mistakes} mistake${F.mistakes === 1 ? '' : 's'}${best ? ` · best ${best.s} s` : ''}`;
  el.querySelector('#fg-next').hidden = !q.done || F.over;
}

function fb(t, cls = '') { const f = F.el.querySelector('#fg-fb'); f.textContent = t; f.className = 'feedback ' + cls; }

function finishQ(ok) {
  const q = F.q;
  q.done = true; q.ok = ok;
  note('fretStats', `${F.inst}:${q.p}`, ok);
  stopListening();
  F.n++;
  if (F.n >= ROUND) return endRound();
  draw();
}

function endRound() {
  const secs = Math.round((performance.now() - F.t0) / 1000), o = fp();
  const key = bestName(), best = (data.fretBest ||= {})[key];
  const rec = !F.mistakes && (!best || secs < best.s);
  if (rec) { data.fretBest[key] = { s: secs, t: Date.now() }; save(); }
  F.over = true;
  const weak = SH.map((n, p) => ({ n: both(p), ...lately('fretStats', `${F.inst}:${p}`) })).filter(x => x.n >= 3 && x.ok / x.n < 0.8).map(x => x.n);
  draw();
  fb(`${ROUND} done in ${secs} s with ${F.mistakes} mistake${F.mistakes === 1 ? '' : 's'}.${rec ? ' A new best (a round only counts with no mistakes).' : ''}${weak.length ? ` Notes to work on: ${weak.join(', ')}; they come up more often.` : ''}`, F.mistakes ? '' : 'good');
  F.el.querySelector('#fg-go').textContent = 'Another round';
}

function newQ() {
  F.q = question();
  fb('');
  draw();
  if (fp().mode === 'string' && fp().mic) startMic();
}

async function startMic() {
  const q = F.q;
  let held = 0, last = null;
  try {
    await listen(r => {
      if (!F || F.q !== q || q.done || !r || !r.freq) { held = 0; return; }
      const m = Math.round(69 + 12 * Math.log2(r.freq / (data.prefs.a4 || 440)));
      if (m === last) held++; else { held = 1; last = m; }
      if (held < 3) return;
      const i = q.midis.indexOf(m);
      if (i >= 0) { q.found.push(q.spots[i]); fb(`Yes: ${SH[q.p]} at fret ${q.spots[i].split(':')[1]}.`, 'good'); finishQ(true); }
      else if (pcOf(m) === q.p) { fb('Right note, but not on that string (or in another octave). Try it on the string named.', ''); held = -6; }
      else { F.mistakes++; fb(`That sounded like ${SH[pcOf(m)]}.`, 'bad'); held = -6; draw(); }
    }, { minF: Math.min(70, listenFloor(F.inst)) });
    fb('Listening: play it on that string.');
  } catch (err) { fb(micError(err), 'bad'); }
}

function tapAt(x, y) {
  const q = F.q;
  if (!q || q.done || F.over || fp().mode === 'name') return;
  let bestD = 1e9, hit = null, tall = 0;
  for (const g of F.el.querySelectorAll('#fg-board .dot.fx')) {
    const r = g.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
    if (d < bestD) { bestD = d; hit = g; tall = Math.abs(r.top + r.height / 2 - y) / r.height; }
  }
  if (!hit || bestD > 34 || tall > 0.65) return;
  const k = hit.dataset.sf, [s, f] = k.split(':').map(Number);
  if (q.found.includes(k)) return;
  if (q.spots.includes(k)) {
    q.found.push(k);
    if (fp().mode === 'string' || q.found.length === q.spots.length) { fb(fp().mode === 'every' ? `All ${q.spots.length} found.` : 'Yes.', 'good'); finishQ(q.wrong === 0); return; }
    fb(`${q.found.length} of ${q.spots.length}.`);
  } else {
    q.wrong++; F.mistakes++; (q.bads ||= []).push(k);
    fb(`That is ${both(pcOf(F.open[s] + f))}.`, 'bad');
  }
  draw();
}

export function renderFretGame(el, inst) {
  leaveFretGame();
  const o = fp();
  if (inst === 'piano') {
    el.innerHTML = '<div class="card"><h2>Fretboard notes</h2><p class="small">This game is for guitar and bass. Choose Guitar or Bass at the top, or try the Keyboard games for piano.</p></div>';
    return;
  }
  const t = tuningOf(inst);
  F = { el, inst, open: t.open, strs: stringsOf(inst, t.open.length), from: o.range === 'up' ? 12 : 0, max: +o.range === 5 || +o.range === 12 ? +o.range : neckLen(inst) - t.capo, n: 0, mistakes: 0, over: true, q: { found: [], spots: [], ask: '' } };
  el.innerHTML = `<div class="card fgame">
    <h2>Fretboard notes</h2>
    <p class="small">${esc(t.label)}. Rounds of ${ROUND}; notes you miss come up more often.</p>
    <div class="grid2">
      <label>Game <select id="fg-mode">${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${o.mode === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Range <select id="fg-range">${Object.entries(ranges(neckLen(inst) - t.capo)).map(([k, v]) => `<option value="${k}" ${String(o.range) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="tog full" id="fg-microw"><input type="checkbox" role="switch" id="fg-mic" ${o.mic ? 'checked' : ''}> Play it instead of tapping (the microphone listens)</label>
      <label class="tog full"><input type="checkbox" role="switch" id="fg-weak" ${o.weak ? 'checked' : ''}> Only my weak notes${o.weak && !weakPcs(inst).length ? ' (none yet, so all notes are asked)' : ''}</label>
    </div>
    ${stringPicker(inst)}
    <p id="fg-ask" class="thask"></p>
    <div id="fg-board" class="fgboard"></div>
    <div id="fg-names" class="fgnames" hidden></div>
    <p id="fg-fb" class="feedback" role="status"></p>
    <p id="fg-count" class="small"></p>
    <div class="btns"><button id="fg-go" class="primary">Start a round</button><button id="fg-next" hidden>Next</button></div>
  </div>
  <div class="card boards">
    ${neckPicker(inst)}
  </div>`;
  draw();
  el.onchange = e => {
    if (e.target.id === 'fg-mode') o.mode = e.target.value;
    if (e.target.id === 'fg-range') o.range = +e.target.value || e.target.value;
    if (e.target.id === 'fg-weak') o.weak = e.target.checked;
    if (e.target.id === 'fg-mic') o.mic = e.target.checked;
    save(); renderFretGame(el, inst);
  };
  el.onclick = e => {
    const b = e.target.closest('button');
    if (b?.dataset.str) { pressString(inst, b.dataset.str); renderFretGame(el, inst); el.querySelector(`[data-str="${b.dataset.str}"]`).focus({ preventScroll: true }); return; }
    if (b?.id === 'fg-go') { F.n = 0; F.mistakes = 0; F.over = false; F.t0 = performance.now(); b.textContent = 'Restart'; newQ(); return; }
    if (b?.id === 'fg-next') { newQ(); return; }
    if (b?.dataset.n !== undefined && !F.q.done) {
      const ok = +b.dataset.n === F.q.p;
      if (!ok) F.mistakes++;
      fb(ok ? `Yes, ${both(F.q.p)}.` : `No: it is ${both(F.q.p)}.`, ok ? 'good' : 'bad');
      finishQ(ok);
      return;
    }
    if (e.target.closest('#fg-board')) tapAt(e.clientX, e.clientY);
  };
}

document.addEventListener('neckchange', e => { if (!F || F.inst !== e.detail.inst) return; if (e.detail.frets) renderFretGame(F.el, F.inst); else draw(); });

// The question on show and the places that can be tapped (for the tests).
export const fretAsked = () => ({ ...F.q, strs: F.strs, frets: frets() });

export function leaveFretGame() { stopListening(); F = null; }
