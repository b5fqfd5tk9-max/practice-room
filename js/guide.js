// Today's session: the app decides what to practise and in what order, opens each part, and keeps the time.
// Checks that are due come first, then reading or ear training in turn, then pieces. With an exam plan, the plan's own parts are used.
import { data, save, dayKey, parseDay, newId } from './store.js';
import { esc } from './draw.js';
import { $, segSet, closeSheet } from './ui.js';
import { go } from './links.js';
import { isDue, lately } from './master.js';
import { planParts, planTick } from './plan.js';
import { techItems, itemName } from './grades.js';
import { auralWeak } from './aural.js';

const LEN = [10, 20, 30, 45];
let timer = null, finish = () => {}, startClock = () => {};
const inst = () => data.prefs.instrument;
const clock = s => `${s < 0 ? '+' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, '0')}`;
const running = () => (data.guide?.on && data.guide.day === dayKey() ? data.guide : null);
const daysSince = k => (k ? Math.round((parseDay(dayKey()) - parseDay(k)) / 864e5) : 999);

// Scales and arpeggios: due for a check, slipped lately, passed once on an earlier day, then new ones in the syllabus order.
function technique(i, n) {
  const st = data.scaleStats || {}, all = techItems(i).filter(x => !x.e.isChord), slipped = id => st[id] && 2 * st[id].miss + st[id].slip > st[id].ok;
  const rank = x => (isDue(x.e.id) ? 0 : slipped(x.e.id) ? 1 : data.tests?.[x.e.id]?.b === 1 && data.tests[x.e.id].day !== dayKey() ? 2 : !data.secure[x.e.id] && data.tests?.[x.e.id]?.day !== dayKey() ? 3 : 9);
  const why = ['Secure, and due for a check', 'Slipped in the scales trainer', 'Passed once: a second day makes it secure', 'Next to learn'];
  return all.map(x => ({ x, r: rank(x) })).filter(y => y.r < 9).sort((a, b) => a.r - b.r).slice(0, n).map(y => ({ k: 'sc:' + y.x.e.id, t: itemName(y.x), why: why[y.r], go: { v: 'grades', sec: 'tech', id: y.x.e.id }, focus: 'Technique' }));
}

export function build(i, m) {
  const plan = planParts(i);
  if (plan) return plan.map(b => ({ ...b, plan: true }));
  const g = data.grades[i] ?? 1, day = Math.floor(parseDay(dayKey()) / 864e5), out = [];
  const mt = Math.max(3, Math.round(m * 0.3)), tech = technique(i, Math.max(1, Math.round(mt / 4)));
  tech.forEach((x, k) => out.push({ ...x, min: Math.floor(mt / tech.length) + (k < mt % tech.length ? 1 : 0) }));
  // reading and listening: one of each, or by turns in a short session
  const notes = Object.keys(data.readStats || {}).filter(k => k.startsWith(i + ':')).map(k => lately('readStats', k)).filter(x => x.n >= 2 && x.ok / x.n < 0.7).length;
  const read = [{ k: 'sight', t: 'Sight-reading: two short pieces', why: 'Look first, then play without stopping', go: { v: 'grades', sec: 'reading', rsub: 'sight' } }, { k: 'notes', t: 'Note reading', why: notes ? `${notes} note${notes === 1 ? '' : 's'} to work on` : 'Quick and exact', go: { v: 'grades', sec: 'reading', rsub: 'notes' } }, { k: 'rhythm', t: 'Rhythm reading', why: 'Count aloud before you tap', go: { v: 'grades', sec: 'reading', rsub: 'rhythm' } }][notes >= 3 ? 1 : day % 3];
  const weak = auralWeak(i, g), ear = weak || day % 3 ? { k: 'aural', t: `Aural: ${weak ? weak.name.toLowerCase() : 'tests at your grade'}`, why: weak ? `${weak.ok} of the last ${weak.n} right` : 'Sing or clap before you answer', go: { v: 'aural' } } : { k: 'theory', t: 'Theory questions', why: 'Weaker topics come up more often', go: { v: 'grades', sec: 'theory' } };
  const each = m >= 20 ? Math.round(m * 0.17) : 2, both = m >= 20 ? [read, ear] : [day % 2 ? ear : read];
  both.forEach(x => out.push({ ...x, min: each, focus: x === read ? 'Reading' : 'Ear and tuning' }));
  let left = m - out.reduce((a, x) => a + x.min, 0);
  const jam = i !== 'piano' && m >= 30 ? Math.round(m * 0.15) : 0; left -= jam;
  // pieces: the one left longest, and a second in a long session
  const mine = (data.pieces || []).filter(p => p.inst === i).sort((a, b) => daysSince(b.last) - daysSince(a.last)).slice(0, left >= 16 ? 2 : 1);
  if (mine.length) mine.forEach((p, k) => out.push({ k: 'pc:' + p.id, piece: p.id, t: p.title, why: (p.stage || 0) < 2 ? 'Hardest bars first, slowly; then join them up' : 'Play it through, then mend the weakest passage', min: Math.floor(left / mine.length) + (k ? 0 : left % mine.length), go: { v: 'grades', sec: 'pieces' }, focus: 'Pieces and songs' }));
  else out.push({ k: 'pc', t: i === 'piano' ? 'A piece you are learning' : 'A song you are learning', why: 'Add it to Pieces, and the app will take turns with them', min: left, go: { v: 'grades', sec: 'pieces' }, focus: 'Pieces and songs' });
  if (jam) out.push({ k: 'jam', t: 'Improvise over a backing track', why: 'Use today’s scale', min: jam, go: { v: 'tools', sub: 'backing', jam: {} }, focus: 'Improvising' });
  return out;
}

export function renderGuide() {
  const el = $('p-guide'), G = running(), m = data.prefs.guide || 20;
  const steps = G ? G.steps : build(inst(), m), total = steps.reduce((a, x) => a + (x.min || 0), 0), over = data.guide?.day === dayKey() && data.guide.done;
  el.innerHTML = `<div class="trow-h"><h2>Today's session</h2><span class="small">${total} minutes${steps[0]?.plan ? ', from your exam plan' : ''}</span></div>
    ${G || steps[0]?.plan ? '' : `<div class="seg small" id="gd-len" role="radiogroup" aria-label="Minutes">${LEN.map(n => `<button data-v="${n}">${n} min</button>`).join('')}</div>`}
    <ol class="gsteps">${steps.map((x, k) => `<li class="${G && k < G.i ? 'done' : G && k === G.i ? 'now' : ''}"><span class="gn">${G && k < G.i ? '✓' : k + 1}</span><span><b>${esc(x.t)}</b><small>${esc(x.why || '')}</small></span><em>${x.min} min</em></li>`).join('')}</ol>
    ${over && !G ? '<p class="small">One session finished today. You can do another.</p>' : ''}
    <div class="btns">${G ? '<button class="primary big" data-g="open">Carry on</button><button data-g="stop">Stop here</button>' : '<button class="primary big" data-g="start">Start practising</button>'}</div>`;
  if ($('gd-len')) segSet('gd-len', m);
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { data.prefs.guide = +b.dataset.v; save(); renderGuide(); }
    if (b.dataset.g === 'start') { data.guide = { id: newId(), on: true, day: dayKey(), inst: inst(), i: 0, steps, at: Date.now() }; startClock(); save(); open(); }
    if (b.dataset.g === 'open') open();
    if (b.dataset.g === 'stop') end(false);
  };
  bar();
}

function open() {
  const G = running(); if (!G) return;
  const x = G.steps[G.i];
  closeSheet(); bar(); renderGuide();
  go(x.go, G.inst);
}

function next() {
  const G = running(); if (!G) return;
  const x = G.steps[G.i];
  if (x.plan) planTick(G.inst, x.k);
  const p = x.piece && (data.pieces || []).find(y => y.id === x.piece);
  if (p && p.last !== dayKey()) { p.count = (p.count || 0) + 1; p.last = dayKey(); }
  G.i++; G.at = Date.now();
  if (G.i >= G.steps.length) return end(true);
  save(); open();
}

function end(all) {
  const G = data.guide, did = G.steps.slice(0, G.i).map(x => x.t);
  G.on = false; if (all) G.done = true;
  save(); closeSheet(); bar();
  location.hash = 'today';
  finish(did.join('; '), G.inst, all);
  renderGuide();
}

// The strip at the top of every page while a session is running.
function bar() {
  const G = running(), el = $('gbar');
  el.hidden = !G; document.body.classList.toggle('guided', !!G);
  clearInterval(timer);
  if (!G) return;
  const x = G.steps[G.i], last = G.i === G.steps.length - 1, left = () => x.min * 60 - (Date.now() - G.at) / 1000;
  el.innerHTML = `<button class="gb-t" data-g="open"><b>${esc(x.t)}</b><small>Part ${G.i + 1} of ${G.steps.length} · <span id="gb-c"></span></small></button><button class="primary" data-g="next">${last ? 'Finish' : 'Next'}</button>`;
  const show = () => { const s = left(), c = $('gb-c'); if (c) { c.textContent = s >= 0 ? `${clock(s)} left` : `${clock(s)} over`; el.classList.toggle('over', s < 0); } };
  show(); timer = setInterval(show, 1000);
  el.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.g === 'next') next(); if (b?.dataset.g === 'open') open(); };
}

export function initGuide(hooks) {
  finish = hooks.finish; startClock = hooks.start;
  if (data.guide?.on && data.guide.day !== dayKey()) { data.guide.on = false; save(); } // left open on an earlier day
  renderGuide();
}
