// The Theory section: its own Today, lessons, practice, mock papers and an exam plan (ABRSM, Grades 1 to 8).
// Grades 1 to 5 are marked by the app. At Grades 6 to 8 the writing tasks are checked against a list and
// marked by you, because harmony and composition cannot be marked fairly by an app.
import { data, save, dayKey, newId } from './store.js';
import { esc } from './draw.js';
import { TOPICS, topicsFor, makeQ, MARKS, renderTheory } from './theoryq.js';
import { LESSONS, WRITING, HEAR } from './theorylessons.js';
import { play } from './ui.js';

const $ = id => document.getElementById(id);
const th = () => {
  const t = (data.theory ||= { grade: 0, topic: 'mixed', stats: {} });
  t.read ||= {}; t.mocks ||= [];
  if (!t.grade) t.grade = Math.max(1, Math.min(5, data.grades?.piano ?? 1));
  return t;
};
const G = () => th().grade;
const pct = s => (s && s.n ? Math.round((100 * s.ok) / s.n) : null);
const stat = (g, t) => th().stats[`${g}:${t}`];
const nice = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const band = (g, m) => (m >= MARKS.dist(g) ? 'Distinction' : m >= MARKS.merit(g) ? 'Merit' : m >= MARKS.pass(g) ? 'Pass' : 'Below pass');

// ---------- time spent here counts as theory practice ----------
let lastInput = 0, clock = null, page = null;
function tick() {
  if (document.hidden || $('v-theory')?.hidden || Date.now() - lastInput > 120000) return;
  const t = th(), k = dayKey();
  t.live = t.live?.day === k ? t.live : { day: k, sec: 0 };
  t.live.sec += 15;
  if (t.live.sec % 60 === 0) {
    const id = `theory-${k}`, min = Math.round(t.live.sec / 60);
    const s = data.sessions.find(x => x.id === id);
    if (s) { s.min = Math.max(s.min, min); s.t = Date.now(); } else data.sessions.push({ id, day: k, at: new Date().toTimeString().slice(0, 5), inst: 'theory', focus: 'Theory', min, t: Date.now() });
  }
  save();
}
const todayMin = () => (data.sessions.find(x => x.id === `theory-${dayKey()}`)?.min || 0);

// ---------- what to do today ----------
function weakest(g) {
  const list = topicsFor(g).map(t => ({ t, s: stat(g, t) }));
  const untried = list.find(x => !x.s);
  const weak = list.filter(x => x.s && x.s.n >= 5).sort((a, b) => a.s.ok / a.s.n - b.s.ok / b.s.n)[0];
  return { untried: untried?.t, weak: weak && weak.s.ok / weak.s.n < 0.8 ? weak.t : null };
}
function planWeeks(t, g) {
  const p = t.plan;
  if (!p?.exam) return null;
  const start = new Date(dayKey() + 'T12:00'), exam = new Date(p.exam + 'T12:00');
  const weeks = Math.max(1, Math.ceil((exam - start) / (7 * 864e5)));
  // new topics at this grade first, then the weakest; the last two weeks are mock papers
  const all = topicsFor(g);
  const order = [...all.filter(x => TOPICS[x][1] === g), ...all.filter(x => TOPICS[x][1] < g).sort((a, b) => (pct(stat(g, a)) ?? 0) - (pct(stat(g, b)) ?? 0))];
  const study = Math.max(1, weeks - 2), per = Math.ceil(order.length / study);
  return Array.from({ length: weeks }, (_, w) => {
    const from = new Date(start); from.setDate(start.getDate() + 7 * w);
    const topics = w < study ? order.slice(w * per, (w + 1) * per) : weakest(g).weak ? [weakest(g).weak] : [];
    return { from: dayKey(from), topics, mock: w >= study || (w > 0 && w % 3 === 2) };
  });
}
function todayList(g) {
  const t = th(), out = [], w = planWeeks(t, g)?.[0], { untried, weak } = weakest(g);
  const unread = topicsFor(g).find(x => !t.read[`${g}:${x}`]);
  if (w && w.topics.length) {
    const tp = w.topics.find(x => !t.read[`${g}:${x}`]) || w.topics[0];
    out.push({ go: `learn/${tp}`, t: `Lesson: ${TOPICS[tp][0]}`, why: 'This week in your plan' });
    out.push({ go: `practice/${tp}`, t: `Ten questions on ${TOPICS[tp][0].toLowerCase()}`, why: 'This week in your plan' });
  } else if (unread) out.push({ go: `learn/${unread}`, t: `Lesson: ${TOPICS[unread][0]}`, why: 'Not read yet at this grade' });
  if (weak) out.push({ go: `practice/${weak}`, t: `Ten questions on ${TOPICS[weak][0].toLowerCase()} (${pct(stat(g, weak))}% so far)`, why: 'Your weakest topic' });
  else if (untried) out.push({ go: `practice/${untried}`, t: `Try ${TOPICS[untried][0].toLowerCase()}`, why: 'Not tried yet' });
  out.push({ go: 'practice/mixed', t: 'Ten mixed questions', why: 'Weaker topics come up more often' });
  const lastMock = t.mocks.find(m => m.grade === g);
  if (w?.mock || (!lastMock && Object.keys(t.stats).filter(k => k.startsWith(`${g}:`)).length >= 4)) out.push({ go: 'mock', t: `A mock paper (${MARKS.mins(g)} minutes)`, why: w?.mock ? 'In your plan this week' : 'You have tried most topics: see where you stand' });
  return out.slice(0, 4);
}

// ---------- pages ----------
function gradeSel() {
  return `<label class="thgrade">Theory grade <select id="tg-grade">${[1, 2, 3, 4, 5, 6, 7, 8].map(x => `<option value="${x}" ${x === G() ? 'selected' : ''}>Grade ${x}</option>`).join('')}</select></label>`;
}

function home(el) {
  const t = th(), g = G(), list = todayList(g), plan = t.plan?.exam;
  const days = plan ? Math.round((new Date(plan + 'T12:00') - new Date(dayKey() + 'T12:00')) / 864e5) : null;
  el.innerHTML = `<div class="thbanner"><b>Theory</b><span>ABRSM Grade ${g}</span><small>${plan ? (days >= 0 ? `Exam in ${days} day${days === 1 ? '' : 's'}, ${nice(plan)}` : 'Exam date passed: set the next one in Plan') : 'No exam date yet: add one in Plan'} · ${todayMin()} min today</small></div>
  <div class="thgrid">
    <div class="card"><div class="thhead">${gradeSel()}</div><h2>Today</h2><ul class="thtoday">${list.map(x => `<li><button class="golink" data-go="${x.go}">${esc(x.t)} ›</button><small>${esc(x.why)}</small></li>`).join('')}</ul>
      <p class="small">Time on these pages counts as theory practice and appears in This week on Today.</p></div>
    <div class="card"><h2>Topics at Grade ${g}</h2>${topicBars(g)}</div>
    ${t.mocks.filter(m => m.grade === g).length ? `<div class="card"><h2>Mock papers</h2>${mockHistory(g)}</div>` : ''}
  </div>`;
}

function topicBars(g) {
  return `<ul class="thstats">${topicsFor(g).map(x => { const s = stat(g, x), p = pct(s); return `<li><button class="golink" data-go="learn/${x}">${TOPICS[x][0]}</button><i><b style="width:${p ?? 0}%"></b></i><small>${s ? `${p}% of ${s.n}` : th().read[`${g}:${x}`] ? 'read' : 'not started'}</small></li>`; }).join('')}</ul>`;
}

function learn(el, topic) {
  const t = th(), g = G(), list = topicsFor(g);
  const cur = list.includes(topic) ? topic : null;
  if (!cur) {
    el.innerHTML = `<div class="card"><div class="thhead">${gradeSel()}</div><h2>Lessons for Grade ${g}</h2><p class="small">A short explanation for each topic, with what this grade adds. Then practise it.</p>
      <ul class="thlessons">${list.map(x => `<li><button class="golink" data-go="learn/${x}">${TOPICS[x][0]} ›</button>${TOPICS[x][1] === g ? '<em>new at this grade</em>' : ''}${t.read[`${g}:${x}`] ? '<small>read</small>' : ''}</li>`).join('')}</ul></div>`;
    return;
  }
  const L = LESSONS[cur];
  t.read[`${g}:${cur}`] = Date.now(); save();
  const i = list.indexOf(cur), nxt = list[i + 1];
  setTimeout(() => { const h = $('tl-hear'); if (h) h.onclick = () => play(HEAR[cur][1], { voice: 'piano' }); }, 0);
  el.innerHTML = `<div class="card lesson"><p class="small"><button class="golink" data-go="learn">‹ All lessons</button></p>
    <h2>${TOPICS[cur][0]}</h2><p>${esc(L.intro)}</p>
    <ul>${L.points.filter(p => p[0] <= g).map(p => `<li class="${p[0] === g ? 'newg' : ''}">${p[0] === g && g > 1 ? '<em>New at Grade ' + g + ':</em> ' : ''}${esc(p[1])}</li>`).join('')}</ul>
    ${L.example ? `<div class="lexample">${L.example()}</div>` : ''}
    ${HEAR[cur] ? `<div class="btns"><button class="hear" id="tl-hear">▶ Hear it</button><span class="small">${esc(HEAR[cur][0])}</span></div>` : ''}
    <p class="tip"><b>Tip.</b> ${esc(L.tip)}</p>
    <div class="btns"><button class="primary" data-go="practice/${cur}">Practise ${TOPICS[cur][0].toLowerCase()}</button>${nxt ? `<button data-go="learn/${nxt}">Next: ${TOPICS[nxt][0]} ›</button>` : ''}</div></div>`;
}

function practice(el, topic) {
  const t = th();
  if (topic) t.topic = topic === 'mixed' ? 'mixed' : topic;
  save();
  el.innerHTML = '<div id="tg-practice" class="thpractice"></div>';
  renderTheory($('tg-practice'), 'theory', G());
}

// ---------- mock papers ----------
let M = null, mockTimer = null;
function buildMock(g) {
  const qs = [];
  if (g <= 5) {
    // seven sections in the style of the online exam, 25 questions of 3 marks
    const SECT = [['Rhythm', ['values', 'time'], 4], ['Pitch', ['notes', 'transpose'], 4], ['Keys and scales', ['keys', 'scales', ...(g >= 4 ? ['degrees'] : [])], 4], ['Intervals', ['intervals'], 3], ['Chords', ['chords', ...(g >= 5 ? ['cadences'] : [])], 3], ['Terms, signs and instruments', ['terms', ...(g >= 4 ? ['ornaments', 'instruments'] : [])], 3], ['Music in context', ['score'], 4]];
    for (const [name, tps, n] of SECT) for (let i = 0; i < n; i++) { const q = makeQ(tps[i % tps.length], g); q.sect = name; q.marks = 3; qs.push(q); }
    return { g, qs, writing: [], at: Date.now(), i: 0 };
  }
  const tps = topicsFor(g).filter(x => x !== 'notes' && x !== 'values');
  for (let i = 0; i < 20; i++) { const q = makeQ(tps[i % tps.length], g); q.sect = 'Section A: questions'; q.marks = 2; qs.push(q); }
  return { g, qs, writing: WRITING[g].map(w => ({ ...w, ticks: [], mark: null })), at: Date.now(), i: 0 };
}
function mockHistory(g) {
  return `<ul class="thmocks">${th().mocks.filter(m => m.grade === g).slice(0, 8).map(m => `<li><b>${m.score} / ${MARKS.max(g)}</b> ${band(g, m.score)} <small>${nice(m.day)}${m.self ? ' · writing marked by you' : ''}</small></li>`).join('')}</ul>`;
}
function mock(el) {
  const g = G();
  clearInterval(mockTimer);
  if (!M || M.g !== g) {
    el.innerHTML = `<div class="card"><div class="thhead">${gradeSel()}</div><h2>Mock paper, Grade ${g}</h2>
      <p>${g <= 5 ? `25 questions in seven sections, ${MARKS.max(g)} marks, in the style of ABRSM's online exam. Pass ${MARKS.pass(g)}, merit ${MARKS.merit(g)}, distinction ${MARKS.dist(g)}. Allow ${MARKS.mins(g)} minutes.` : `Section A: 20 questions (40 marks), marked here. Section B: three writing tasks (60 marks), done on manuscript paper and checked against a list; you give the marks. Out of 100: pass ${MARKS.pass(g)}, merit ${MARKS.merit(g)}, distinction ${MARKS.dist(g)}. Allow ${MARKS.mins(g)} minutes.`}</p>
      <p class="small">These are this app's own papers on ABRSM's topics, not past papers. The marks are a guide.</p>
      <div class="btns"><button id="tm-start" class="primary">Start the paper</button></div></div>
      ${th().mocks.filter(m => m.grade === g).length ? `<div class="card"><h2>Earlier papers</h2>${mockHistory(g)}</div>` : ''}`;
    $('tm-start').onclick = () => { M = buildMock(g); mock(el); };
    return;
  }
  const q = M.qs[M.i], total = M.qs.length + M.writing.length, el0 = el;
  const clockTxt = () => { const s = Math.round((Date.now() - M.at) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} of ${MARKS.mins(g)}:00`; };
  if (M.done) return mockResult(el);
  if (q) {
    el.innerHTML = `<div class="card mockq"><div class="mkbar"><span>${esc(q.sect)} · question ${M.i + 1} of ${M.qs.length}</span><span id="tm-clock">${clockTxt()}</span></div>
      <p class="thask">${esc(q.q)}</p>${q.svg || ''}${q.score ? `<div class="scorewrap">${q.score}</div>` : ''}
      ${q.written ? '<div id="tm-write"></div>' : `<div class="thopts ${q.options.some(o => o.length > 24) ? 'long' : ''}">${q.options.map((o, i) => `<button data-mo="${i}" aria-pressed="${q.chosen === o}">${esc(o)}</button>`).join('')}</div>`}
      <div class="btns"><button id="tm-back" ${M.i ? '' : 'disabled'}>Back</button><button id="tm-next" class="primary">${M.i === M.qs.length - 1 ? (M.writing.length ? 'On to Section B' : 'Finish and mark') : 'Next'}</button><button id="tm-quit">Stop the paper</button></div>
      <p class="small">Unanswered questions score nothing. You can go back and change answers until you finish.</p></div>`;
  } else {
    const w = M.writing;
    el.innerHTML = `<div class="card mockq"><div class="mkbar"><span>Section B: writing tasks</span><span id="tm-clock">${clockTxt()}</span></div>
      <p class="small">Do each task on manuscript paper, then tick what your answer does. The suggested mark follows your ticks; change it if you or your teacher see it differently.</p>
      ${w.map((x, i) => `<div class="wtask"><h3>${esc(x.title)} <small>${x.marks} marks</small></h3><p>${esc(x.task)}</p>
        <ul class="wcheck">${x.check.map((c, j) => `<li><label><input type="checkbox" data-w="${i}" data-c="${j}" ${x.ticks.includes(j) ? 'checked' : ''}> ${esc(c)}</label></li>`).join('')}</ul>
        <label>Your mark <input type="number" min="0" max="${x.marks}" data-wm="${i}" value="${x.mark ?? Math.round((x.marks * x.ticks.length) / x.check.length)}"> / ${x.marks}</label></div>`).join('')}
      <div class="btns"><button id="tm-back">Back to Section A</button><button id="tm-next" class="primary">Finish and mark</button></div></div>`;
  }
  if (q?.written) q.write($('tm-write'), () => {});
  mockTimer = setInterval(() => { if ($('tm-clock')) $('tm-clock').textContent = clockTxt(); else clearInterval(mockTimer); }, 1000);
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mo !== undefined) { q.chosen = q.options[+b.dataset.mo]; mock(el0); return; }
    if (b.id === 'tm-back') { M.i = Math.max(0, M.i - 1); if (M.i >= M.qs.length) M.i = M.qs.length - 1; mock(el0); return; }
    if (b.id === 'tm-quit') { M = null; mock(el0); return; }
    if (b.id === 'tm-next') { if (M.i < M.qs.length - 1 || (M.i === M.qs.length - 1 && M.writing.length)) { M.i++; mock(el0); } else { M.done = true; mock(el0); } return; }
    if (b.dataset.go) return;
  };
  el.onchange = e => {
    const c = e.target;
    if (c.dataset.w !== undefined) { const x = M.writing[+c.dataset.w], j = +c.dataset.c; x.ticks = c.checked ? [...x.ticks, j] : x.ticks.filter(y => y !== j); x.mark = null; mock(el0); }
    if (c.dataset.wm !== undefined) { const x = M.writing[+c.dataset.wm]; x.mark = Math.max(0, Math.min(x.marks, Math.round(+c.value || 0))); }
  };
}
function mockResult(el) {
  const g = M.g, t = th();
  if (!M.saved) {
    const auto = M.qs.reduce((a, q) => a + (q.chosen === q.answer ? q.marks : 0), 0);
    const self = M.writing.reduce((a, x) => a + (x.mark ?? Math.round((x.marks * x.ticks.length) / x.check.length)), 0);
    M.auto = auto; M.self = self; M.score = auto + self;
    for (const q of M.qs) { const s = (t.stats[`${g}:${q.topic}`] ||= { ok: 0, n: 0 }); s.n++; if (q.chosen === q.answer) s.ok++; }
    t.mocks.unshift({ id: newId(), day: dayKey(), grade: g, score: M.score, auto, self: M.writing.length ? self : null, t: Date.now() });
    t.mocks = t.mocks.slice(0, 30);
    M.saved = true; save();
  }
  const by = {};
  for (const q of M.qs) { const s = (by[q.sect] ||= { got: 0, of: 0 }); s.of += q.marks; if (q.chosen === q.answer) s.got += q.marks; }
  const wrong = M.qs.filter(q => q.chosen !== q.answer);
  el.innerHTML = `<div class="card"><h2>${M.score} / ${MARKS.max(g)}: ${band(g, M.score)}</h2>
    <p class="small">Pass ${MARKS.pass(g)}, merit ${MARKS.merit(g)}, distinction ${MARKS.dist(g)}.${M.writing.length ? ` Section A ${M.auto} / 40 (marked here); Section B ${M.self} / 60 (your marks).` : ''}</p>
    <table class="rep">${Object.entries(by).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v.got} / ${v.of}</td></tr>`).join('')}</table>
    ${wrong.length ? `<h3>To look at again</h3><ul class="thwrong">${wrong.map(q => `<li><b>${esc(q.q)}</b><br>${q.written ? (q.chosen ? 'Your answer on the stave was not right. ' : 'Not answered. ') + (q.answerSvg ? `<span class="wstave wanswer">${q.answerSvg()}</span>` : '') : q.chosen ? `You chose ${esc(q.chosen)}. ` : 'Not answered. '}${esc(q.why)} <button class="golink" data-go="learn/${q.topic}">Lesson ›</button></li>`).join('')}</ul>` : '<p>Every question in Section A right.</p>'}
    <div class="btns"><button id="tm-again" class="primary">Another paper</button><button data-go="home">Back to Theory today</button></div></div>`;
  $('tm-again').onclick = () => { M = null; mock(el); };
}

function plan(el) {
  const t = th(), g = G(), p = t.plan || {};
  const weeks = planWeeks(t, g);
  el.innerHTML = `<div class="card"><div class="thhead">${gradeSel()}</div><h2>Theory exam plan</h2>
    <p class="small">Set the date of your theory exam. The topics for Grade ${g} are spread over the weeks before it, new topics first, then your weakest; the last two weeks are mock papers and revision.${g <= 5 ? ' Grades 1 to 5 are taken online, booked through ABRSM.' : ' Grades 6 to 8 are written papers at an exam centre, on set dates.'}</p>
    <div class="grid2"><label>Exam date <input type="date" id="tp-date" value="${p.exam || ''}"></label>
    <label>Minutes on practice days <input type="number" id="tp-min" min="5" max="120" step="5" value="${p.minutes || 15}"></label></div>
    ${p.exam ? '<div class="btns"><button id="tp-clear">Remove the date</button></div>' : ''}</div>
    ${weeks ? `<div class="card"><h2>Week by week</h2><ol class="thweeks">${weeks.map((w, i) => `<li class="${i === 0 ? 'now' : ''}"><b>${nice(w.from)}</b> ${w.topics.map(x => `<button class="golink" data-go="learn/${x}">${TOPICS[x][0]}</button>`).join(' ')}${w.mock ? ' <span class="chip">Mock paper</span>' : ''}</li>`).join('')}</ol></div>` : ''}`;
  el.onchange = e => {
    if (e.target.id === 'tp-date') { t.plan = { ...p, exam: e.target.value || null, minutes: +$('tp-min').value || 15 }; save(); plan(el); }
    if (e.target.id === 'tp-min') { t.plan = { ...p, minutes: +e.target.value || 15 }; save(); }
  };
  if ($('tp-clear')) $('tp-clear').onclick = () => { delete t.plan; save(); plan(el); };
}

// sec: 'home' | 'learn' | 'practice' | 'mock' | 'plan'; arg: a topic
export function renderTheoryHome(sec, arg) {
  const el = $('v-theory');
  page = sec;
  if (!clock) {
    clock = setInterval(tick, 15000);
    for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
  }
  lastInput = Date.now();
  $('subtitle').textContent = `ABRSM Grade ${G()}`;
  if (sec === 'learn') learn(el, arg);
  else if (sec === 'practice') practice(el, arg);
  else if (sec === 'mock') { if (M?.done) M = null; mock(el); }
  else if (sec === 'plan') plan(el);
  else home(el);
  if (sec !== 'mock') { el.onclick = null; el.onchange = sec === 'plan' ? el.onchange : null; }
  if (!el.dataset.wired) {
    el.dataset.wired = '1';
    el.addEventListener('change', e => {
      if (e.target.id !== 'tg-grade') return;
      th().grade = +e.target.value; th().topic = 'mixed'; M = null; save();
      dispatchEvent(new CustomEvent('plan-changed'));
      renderTheoryHome(page);
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      const [sec, arg] = b.dataset.go.split('/');
      if (location.hash === `#theory/${sec}`) { renderTheoryHome(sec, arg); scrollTo(0, 0); }
      else { pending = arg; location.hash = `theory/${sec}`; }
    });
  }
}
let pending = null;
export const takeArg = () => { const a = pending; pending = null; return a; };
export function leaveTheoryHome() { clearInterval(mockTimer); tick(); }
