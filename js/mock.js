// Mock exam (ABRSM order and marks, piano) and the scales trainer (examiner-style requests, weak keys first).
import { data, save, dayKey } from './store.js';
import { esc } from './draw.js';
import { segSet, segOn } from './ui.js';
import { go } from './links.js';
import { checkSequence, notesPerSecond } from './seqcheck.js';
import { micError } from './listen.js';
import { record, isDue } from './master.js';

// ---------- ABRSM practical marks ----------
// Bands follow ABRSM's published scheme; the descriptions are short summaries, not ABRSM's own wording.
const BANDS = {
  piece: { max: 30, bands: [['Distinction', 27, 30, 'Accurate, fluent and secure; tone and shape well controlled; a vivid, committed performance.'], ['Merit', 24, 26, 'Largely accurate and fluent; tone and shape mostly controlled; a convincing performance.'], ['Pass', 20, 23, 'Generally correct notes and a steady pulse; some sense of tone, shape and character.'], ['Below pass', 10, 19, 'Errors or hesitations that break the flow; little control of tone or shape.']] },
  scales: { max: 21, bands: [['Distinction', 19, 21, 'Fluent and accurate throughout, even and controlled, at or near exam speed.'], ['Merit', 17, 18, 'Mostly fluent and accurate, with only a slip or two.'], ['Pass', 14, 16, 'Generally correct, but uneven or hesitant in places.'], ['Below pass', 7, 13, 'Stops, wrong notes or wrong requests, or well under speed.']] },
  sight: { max: 21, bands: [['Distinction', 19, 21, 'Fluent and accurate, with the musical details in place.'], ['Merit', 17, 18, 'Mostly accurate, with good continuity and some detail.'], ['Pass', 14, 16, 'Notes and rhythm mostly right and the pulse kept going.'], ['Below pass', 7, 13, 'Frequent stops, or many errors in pitch or rhythm.']] },
  aural: { max: 18, bands: [['Distinction', 17, 18, 'Quick, accurate and confident answers.'], ['Merit', 15, 16, 'Mostly accurate, with a little hesitation.'], ['Pass', 12, 14, 'About half secure, or needing some prompting.'], ['Below pass', 6, 11, 'Mostly inaccurate or very uncertain.']] },
};
const STEPS = [
  { id: 'A', kind: 'piece', title: 'Piece 1: list A' },
  { id: 'B', kind: 'piece', title: 'Piece 2: list B' },
  { id: 'C', kind: 'piece', title: 'Piece 3: list C' },
  { id: 'scales', kind: 'scales', title: 'Scales and arpeggios' },
  { id: 'sight', kind: 'sight', title: 'Sight-reading' },
  { id: 'aural', kind: 'aural', title: 'Aural tests' },
];
const result = total => (total >= 130 ? 'Distinction' : total >= 120 ? 'Merit' : total >= 100 ? 'Pass' : 'Not yet a pass');

// ---------- examiner-style requests ----------
// e.hands: HT, HS or contrary; e.art: legato, staccato, or 'legato or staccato' (the examiner chooses).
export function examinerWords(e, r, requestText) {
  const t = requestText(e, r);
  if (e.instrument !== 'piano') return { say: t.main, detail: t.detail };
  const hands = e.request?.hands || e.hands, artIn = e.request?.art || e.art || '';
  const bits = [];
  if (hands === 'HT') bits.push('hands together');
  else if (hands === 'HS') bits.push(Math.random() < 0.5 ? 'right hand' : 'left hand');
  const art = /or/.test(artIn) ? (Math.random() < 0.5 ? 'legato' : 'staccato') : artIn === 'staccato' && !/staccato/.test(t.main) ? 'staccato' : '';
  if (art) bits.push(art);
  let form = '';
  if (e.forms && e.forms.length > 1) form = 'Your choice of minor form.';
  const say = `${t.main.replace(/\s+$/, '')}${bits.length ? ', ' + bits.join(', ') : ''}`;
  return { say: say[0].toUpperCase() + say.slice(1), detail: [form, t.detail.replace(/legato or staccato/, 'the examiner chooses legato or staccato')].filter(Boolean).join(' · ') };
}

// ---------- weak keys come up more often ----------
const stats = () => (data.scaleStats ||= {});
function weight(id) {
  const s = stats()[id];
  const due = isDue(id) ? 3 : 0;
  if (!s) return 1.6 + due; // not asked yet
  const recent = s.last === 'miss' ? 2 : s.last === 'slip' ? 1 : 0;
  return Math.max(0.3, 1 + 2.5 * s.miss + 1.2 * s.slip - 0.6 * s.ok + recent) + due;
}
function weightedPick(items, avoid) {
  const pool = items.length > 1 ? items.filter(x => x.e.id !== avoid) : items;
  const ws = pool.map(x => weight(x.e.id));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= ws[i]) <= 0) return pool[i];
  return pool[pool.length - 1];
}
function mark(id, how) {
  const s = (stats()[id] ||= { ok: 0, slip: 0, miss: 0 });
  s[how]++; s.last = how; s.day = dayKey();
  save();
}

// ---------- shared pieces of UI ----------
// A request: a short pause to think, then play, then say how it went.
function requestCard(id) {
  return `<div class="card quiz" id="${id}">
    <div class="ask" data-ask></div>
    <div class="qstate" data-state></div>
    <div class="btns" data-go><button class="primary big" data-act="ready">Ready</button></div>
    <div class="btns" data-hear hidden><button class="primary" data-act="listen">Listen and mark me</button></div>
    <p class="small center" data-self hidden>Or without the microphone. This only decides what is asked next: it does not make anything secure.</p>
    <div class="btns qmark" data-marks hidden><button data-act="ok">Fluent</button><button data-act="slip">A slip</button><button data-act="miss">Stopped or wrong</button></div>
    <div class="btns center"><button class="linkish" data-act="check">Check it</button></div>
  </div>`;
}

function runRequest(root, x, words, onMarked, openItem, sequence) {
  const ask = root.querySelector('[data-ask]'), st = root.querySelector('[data-state]');
  const goRow = root.querySelector('[data-go]'), marks = root.querySelector('[data-marks]');
  ask.innerHTML = `<b>${esc(words.say)}</b><span>${esc(words.detail)}</span>`;
  st.textContent = 'Think of the key, the starting note and the fingering, then press Ready.';
  const hear = root.querySelector('[data-hear]'), self = root.querySelector('[data-self]');
  goRow.hidden = false; marks.hidden = hear.hidden = self.hidden = true;
  let timer = null, check = null;
  root.onclick = ev => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'check') { check?.cancel(); check = null; openItem(x.e, x.r); return; }
    if (act === 'next') { onMarked(b.dataset.how); return; }
    if (act === 'listen') { if (check) check.stop(); else listen(b); return; }
    if (act === 'ready') {
      goRow.hidden = true;
      let n = 3;
      st.innerHTML = `<b class="count">${n}</b>`;
      clearInterval(timer);
      timer = setInterval(() => {
        n--;
        if (n > 0) { st.innerHTML = `<b class="count">${n}</b>`; return; }
        clearInterval(timer);
        const t0 = Date.now();
        st.innerHTML = '<b class="count go">Play</b> <span data-t>0s</span>';
        marks.hidden = self.hidden = false; hear.hidden = !sequence;
        timer = setInterval(() => { const el = st.querySelector('[data-t]'); if (el) el.textContent = `${Math.round((Date.now() - t0) / 1000)}s`; }, 500);
      }, 800);
      return;
    }
    if (['ok', 'slip', 'miss'].includes(act)) { clearInterval(timer); check?.cancel(); check = null; mark(x.e.id, act); onMarked(act); }
  };
  // The microphone follows the notes and marks the attempt: clean and at exam speed is a pass.
  async function listen(b) {
    const q = sequence(x), tell = t => { st.innerHTML = `<span>${esc(t)}</span>`; };
    clearInterval(timer);
    try {
      check = await checkSequence(q.notes, {
        minF: q.floor,
        onNote: (k, ok) => { if (ok) tell(`${k + 1} of ${q.notes.length}`); },
        onDone(res) {
          check = null;
          const nps = notesPerSecond(res.times), got = nps && q.target ? Math.round((nps * 60) / q.target.per) : null, slips = res.wrong + res.missed;
          const clean = res.complete && slips <= Math.floor(q.notes.length / 16), fast = !q.target || (got && got >= q.target.bpm * 0.92);
          const how = clean && fast ? 'ok' : res.complete && slips <= 3 ? 'slip' : 'miss';
          const said = clean && fast ? record(x.e.id, true) : res.complete && !clean ? record(x.e.id, false) : '';
          mark(x.e.id, how);
          tell(`${how === 'ok' ? 'Fluent.' : clean ? 'Clean, but below exam speed.' : res.complete ? `${res.wrong} wrong, ${res.missed} missed.` : `Stopped after ${res.reached} of ${q.notes.length} notes.`}${got ? ` Speed about ${got} (exam ${q.target.bpm}).` : ''} ${said}`);
          marks.hidden = self.hidden = true;
          hear.innerHTML = `<button class="primary" data-act="next" data-how="${how}">Next request</button>`;
        },
      });
      b.textContent = 'Stop listening';
      marks.hidden = self.hidden = true;
      tell('Listening. Play when you are ready.');
    } catch (err) { tell(micError(err)); }
  }
  hear.innerHTML = '<button class="primary" data-act="listen">Listen and mark me</button>';
  return () => { clearInterval(timer); check?.cancel(); check = null; };
}

function bandPicker(kind, cur) {
  const B = BANDS[kind];
  const band = cur ? B.bands.find(b => cur >= b[1] && cur <= b[2]) : null;
  return `<div class="bands">${B.bands.map(b => `<button class="band ${band === b ? 'on' : ''}" data-band="${b[0]}"><b>${b[0]}</b> <small>${b[1]}–${b[2]}</small><span>${esc(b[3])}</span></button>`).join('')}</div>
    ${band ? `<div class="optrow"><span>Mark</span><div class="seg small marksel">${Array.from({ length: band[2] - band[1] + 1 }, (_, i) => band[1] + i).map(m => `<button data-mark="${m}" aria-pressed="${m === cur}">${m}</button>`).join('')}</div><span class="small">of ${B.max}</span></div>` : ''}`;
}

// ---------- main ----------
let cleanup = () => {};
let tab = 'mock';

export function renderMock(el, inst, g, ctx) {
  cleanup(); cleanup = () => {};
  const piano = inst === 'piano';
  if (!piano) tab = 'scales';
  el.innerHTML = `${piano ? `<div class="seg" id="mk-tab" role="radiogroup" aria-label="Mock exam"><button data-v="mock">Full mock exam</button><button data-v="scales">Scales trainer</button></div>` : '<p class="small">The full mock exam follows ABRSM piano. For guitar and bass, practise the technical work here.</p>'}<div id="mk-body"></div>`;
  if (piano) { segSet('mk-tab', tab); segOn('mk-tab', v => { tab = v; renderMock(el, inst, g, ctx); }); }
  const body = el.querySelector('#mk-body');
  if (tab === 'scales') scalesTrainer(body, inst, g, ctx);
  else mockExam(body, inst, g, ctx);
}
export function leaveMock() { cleanup(); cleanup = () => {}; }

// ---------- scales trainer ----------
function scalesTrainer(body, inst, g, ctx) {
  const items = ctx.items(inst, g);
  if (!items.length) { body.innerHTML = '<p class="small">Nothing to ask at this grade.</p>'; return; }
  const S = { n: 0, ok: 0, slip: 0, miss: 0, last: null };
  body.innerHTML = `<p class="small">Like the examiner, the app asks for something from this grade. Keys you stumble on come up more often until they are secure.</p>
    ${requestCard('mk-req')}<p id="mk-tally" class="small"></p><div class="card" id="mk-weak"></div>`;
  const root = body.querySelector('#mk-req');
  const weak = () => {
    const list = items.map(x => ({ x, s: stats()[x.e.id] })).filter(y => y.s && (y.s.miss || y.s.slip))
      .sort((a, b) => weight(b.x.e.id) - weight(a.x.e.id)).slice(0, 6);
    body.querySelector('#mk-weak').innerHTML = `<h2>Needs work</h2>${list.length ? `<ul class="weak">${list.map(({ x, s }, i) => `<li><button class="golink" data-w="${i}">${esc(ctx.requestText(x.e, x.r).main)}</button> <span class="small">${s.ok} fluent, ${s.slip} slip${s.slip === 1 ? '' : 's'}, ${s.miss} stopped</span></li>`).join('')}</ul>` : '<p class="small">Nothing yet. Answer a few requests and the keys that need work will show here.</p>'}`;
    body.querySelector('#mk-weak').onclick = ev => { const b = ev.target.closest('[data-w]'); if (b) ctx.openItem(list[+b.dataset.w].x.e, list[+b.dataset.w].x.r); };
  };
  const next = () => {
    const x = weightedPick(items, S.last);
    S.last = x.e.id;
    cleanup = runRequest(root, x, examinerWords(x.e, x.r, ctx.requestText), how => {
      S.n++; S[how]++;
      body.querySelector('#mk-tally').textContent = `This session: ${S.n} request${S.n > 1 ? 's' : ''}, ${S.ok} fluent, ${S.slip} with a slip, ${S.miss} stopped.`;
      weak(); next();
    }, ctx.openItem, ctx.sequence);
  };
  weak(); next();
}

// ---------- full mock exam ----------
function mockExam(body, inst, g, ctx) {
  let M = data.mock;
  if (M && (M.inst !== inst || M.grade !== g)) M = null;
  const results = (data.mockResults ||= []).filter(r => r.inst === inst);
  if (!M || M.step === undefined) {
    body.innerHTML = `<div class="card"><h2>Mock exam</h2>
      <p>The sections in the order an ABRSM examiner usually takes them: your three pieces, then scales and arpeggios, sight-reading and aural. Mark each one yourself against the descriptions, as honestly as you can, and get a total out of 150.</p>
      <p class="small">Pass 100 · Merit 120 · Distinction 130. Pieces 30 each, scales and arpeggios 21, sight-reading 21, aural 18. The band descriptions are short summaries; ABRSM's own marking criteria give the full detail.</p>
      <div class="btns"><button class="primary big" id="mk-start">Start the mock exam</button></div></div>
      ${history(results)}`;
    body.querySelector('#mk-start').onclick = () => { data.mock = { inst, grade: g, step: 0, marks: {}, started: dayKey() }; save(); mockExam(body, inst, g, ctx); };
    return;
  }
  if (M.step >= STEPS.length) return finish(body, inst, g, ctx, M);
  const step = STEPS[M.step];
  const pieces = data.plans?.[inst]?.pieces || {};
  const pc = pieces[step.id];
  const progress = `<div class="mkprog">${STEPS.map((s, i) => `<i class="${i < M.step ? 'done' : i === M.step ? 'on' : ''}" title="${esc(s.title)}"></i>`).join('')}</div>`;
  let intro = '';
  if (step.kind === 'piece') intro = `<p>${pc ? `Play <b>${esc(pc.title)}</b>${pc.by ? ` by ${esc(pc.by)}` : ''}` : `Play your list ${step.id} piece`} as a performance: no stopping, from the first note to the last. If you can, record it and mark it from the recording.</p>${pc ? '' : '<p class="small">Add your pieces in Exam, Plan, Edit plan to see their names here.</p>'}`;
  if (step.kind === 'scales') intro = `<p>The examiner asks for a selection. Play each request once, then say how it went.</p>`;
  if (step.kind === 'sight') intro = `<p>You have 30 seconds to look through the piece and try out any of it. Then play it once, keeping going whatever happens.</p>`;
  if (step.kind === 'aural') intro = `<p>Do the aural tests for your grade in Musicianship, Aural, then come back here and mark them. Your mock exam waits for you.</p>`;
  body.innerHTML = `<div class="card mkstep">${progress}<h2>${esc(step.title)}</h2>${intro}<div id="mk-task"></div>
    <h3>Your mark</h3><div id="mk-bands"></div>
    <div class="btns"><button id="mk-back">Back</button><button class="primary" id="mk-next" ${M.marks[step.id] ? '' : 'disabled'}>${M.step === STEPS.length - 1 ? 'See the result' : 'Next section'}</button></div>
    <div class="btns"><button class="linkish" id="mk-quit">Abandon this mock exam</button></div></div>`;
  const task = body.querySelector('#mk-task');
  const bands = () => {
    const box = body.querySelector('#mk-bands');
    box.innerHTML = bandPicker(step.kind === 'piece' ? 'piece' : step.kind, M.marks[step.id]);
    box.onclick = ev => {
      const b = ev.target.closest('[data-band], [data-mark]');
      if (!b) return;
      if (b.dataset.band) { const B = BANDS[step.kind === 'piece' ? 'piece' : step.kind].bands.find(x => x[0] === b.dataset.band); M.marks[step.id] = Math.round((B[1] + B[2]) / 2); }
      else M.marks[step.id] = +b.dataset.mark;
      save(); bands();
      body.querySelector('#mk-next').disabled = false;
    };
  };
  bands();
  if (step.kind === 'scales') {
    const items = ctx.items(inst, g);
    const n = Math.min(items.length, g >= 6 ? 8 : 6);
    const asked = [];
    const log = M.scaleLog ||= [];
    task.innerHTML = `${requestCard('mk-req')}<p class="small" id="mk-sc"></p>`;
    const root = task.querySelector('#mk-req');
    const nextReq = () => {
      if (log.length >= n) {
        const score = log.reduce((a, h) => a + (h === 'ok' ? 1 : h === 'slip' ? 0.6 : 0), 0) / log.length;
        if (!M.marks.scales) { M.marks.scales = Math.max(7, Math.min(21, Math.round(11 + score * 10))); save(); bands(); body.querySelector('#mk-next').disabled = false; }
        root.hidden = true;
        task.querySelector('#mk-sc').textContent = `${log.filter(h => h === 'ok').length} of ${log.length} fluent, ${log.filter(h => h === 'slip').length} with a slip, ${log.filter(h => h === 'miss').length} stopped. The mark below is suggested from that; change it if it seems wrong.`;
        return;
      }
      const x = weightedPick(items.filter(y => !asked.includes(y.e.id)), null);
      asked.push(x.e.id);
      task.querySelector('#mk-sc').textContent = `Request ${log.length + 1} of ${n}.`;
      cleanup = runRequest(root, x, examinerWords(x.e, x.r, ctx.requestText), how => { log.push(how); save(); nextReq(); }, ctx.openItem);
    };
    nextReq();
  }
  if (step.kind === 'sight') {
    task.innerHTML = `<div class="btns"><button class="primary" id="mk-30">Start the 30 seconds</button><b id="mk-30t" class="count"></b></div><div id="mk-sr"></div>`;
    ctx.renderSight(task.querySelector('#mk-sr'), inst, g);
    let t30 = null;
    task.querySelector('#mk-30').onclick = () => {
      let s = 30;
      clearInterval(t30);
      task.querySelector('#mk-30t').textContent = `${s}s`;
      t30 = setInterval(() => { s--; task.querySelector('#mk-30t').textContent = s > 0 ? `${s}s` : 'Play now'; if (s <= 0) clearInterval(t30); }, 1000);
    };
    cleanup = () => { clearInterval(t30); ctx.leaveSight(); };
  }
  if (step.kind === 'aural') {
    task.innerHTML = `<div class="btns"><button class="primary" id="mk-aural">Open the aural tests</button></div>`;
    task.querySelector('#mk-aural').onclick = () => go({ v: 'aural' }, inst);
  }
  body.querySelector('#mk-next').onclick = () => { cleanup(); M.step++; save(); mockExam(body, inst, g, ctx); body.scrollIntoView({ block: 'start' }); };
  body.querySelector('#mk-back').onclick = () => { cleanup(); if (M.step > 0) M.step--; else M.step = undefined; save(); mockExam(body, inst, g, ctx); };
  body.querySelector('#mk-quit').onclick = () => { cleanup(); delete data.mock; save(); mockExam(body, inst, g, ctx); };
}

function finish(body, inst, g, ctx, M) {
  const total = STEPS.reduce((a, s) => a + (M.marks[s.id] || 0), 0);
  const res = result(total);
  if (!M.saved) {
    (data.mockResults ||= []).unshift({ inst, grade: g, day: dayKey(), marks: { ...M.marks }, total });
    data.mockResults = data.mockResults.slice(0, 30);
    M.saved = true; save();
  }
  const weakest = STEPS.map(s => ({ s, pct: (M.marks[s.id] || 0) / BANDS[s.kind === 'piece' ? 'piece' : s.kind].max })).sort((a, b) => a.pct - b.pct)[0];
  body.innerHTML = `<div class="card"><h2>Result: ${total} of 150</h2><p class="mkres ${res.split(' ')[0].toLowerCase()}"><b>${res}</b>${total < 100 ? ` · ${100 - total} more marks for a pass` : total < 120 ? ` · ${120 - total} more for a merit` : total < 130 ? ` · ${130 - total} more for a distinction` : ''}</p>
    <table class="mktable">${STEPS.map(s => `<tr><td>${esc(s.title)}</td><td>${M.marks[s.id] ?? '–'} / ${BANDS[s.kind === 'piece' ? 'piece' : s.kind].max}</td></tr>`).join('')}<tr><th>Total</th><th>${total} / 150</th></tr></table>
    <p class="small">Weakest section this time: ${esc(weakest.s.title.toLowerCase())}. Give it a bigger share of your next few practice sessions.</p>
    <div class="btns"><button class="primary" id="mk-again">Start another mock exam</button></div></div>
    ${history((data.mockResults || []).filter(r => r.inst === inst))}`;
  body.querySelector('#mk-again').onclick = () => { delete data.mock; save(); mockExam(body, inst, g, ctx); };
}

function history(list) {
  if (!list.length) return '';
  return `<div class="card"><h2>Earlier mock exams</h2><ul class="mkhist">${list.slice(0, 10).map(r => `<li><span>${esc(r.day)}</span><b>${r.total}</b><span class="small">${result(r.total)}</span><i style="width:${Math.round((r.total / 150) * 100)}%"></i></li>`).join('')}</ul></div>`;
}
