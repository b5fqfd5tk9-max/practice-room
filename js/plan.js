// Exam plan: asks how long you have, then lays out a practice schedule for an ABRSM piano grade.
// Built on the ABRSM Piano Practical Grades 2025 & 2026 syllabus:
// - three pieces (lists A, B and C), 30 marks each; scales and arpeggios 21; sight-reading 21; aural 18
// - pass 100, merit 120, distinction 130 out of 150
// - Guided Learning Hours and Total Qualification Time per grade (estimates, "guidance only")
import { PIANO, GRADE_NAMES } from './syllabus.js';
import { PIECES_2025 } from './repertoire.js';
import { data, save, dayKey, parseDay, newId } from './store.js';
import { esc } from './draw.js';
import { go } from './links.js';

export const TQT = [40, 60, 90, 120, 150, 180, 220, 270, 320];
export const GLH = [8, 12, 18, 18, 24, 24, 36, 48, 54];
export const EXAM_MIN = [12, 12, 12, 12, 15, 15, 20, 25, 30];

// Short names for the aural tests at each grade, from the syllabus.
const AURAL = [
  ['A: clap the pulse', 'B: clap back two rhythms', 'C: sing back two phrases', 'D: one feature of a piece'],
  ['A: clap the pulse, two or three time', 'B: sing back three phrases', 'C: where the pitch changes', 'D: dynamics and articulation'],
  ['A: clap the pulse, two or three time', 'B: sing back three phrases', 'C: spot a pitch or rhythm change', 'D: two features of a piece'],
  ['A: clap the pulse, two, three or four time', 'B: sing back three phrases (minor too)', 'C: spot a pitch or rhythm change', 'D: two features of a piece'],
  ['A: sing or play back a melody', 'B: sing five notes from the score', 'C(i): two features, C(ii): clap the rhythm'],
  ['A: sing or play back a melody', 'B: sing six notes from the score', 'C(i): style and period, C(ii): clap the rhythm'],
  ['A: sing back the upper of two parts', 'B: sing a melody with accompaniment', 'C: perfect or imperfect cadence', 'D: features, then clap the rhythm'],
  ['A: sing back the lower of two parts', 'B: sing the upper part from the score', 'C: cadences, chords and modulation', 'D: features, then clap the rhythm'],
  ['A: lowest of three parts, cadence and chords', 'B: sing the lower part from the score', 'C: two modulations', 'D: describe a piece'],
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MINUTES = [15, 20, 25, 30, 40, 45, 60, 75, 90, 120];
const LISTS = ['A', 'B', 'C'];
const LIST_FEEL = { A: 'fast-moving, technical', B: 'lyrical, expressive', C: 'any style or tradition' };

const fmtDate = (k, long) => parseDay(k).toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ---------- scales and arpeggios for a grade, one item per key ----------
function rootOf(k) { return (String(k).match(/^[A-G][♯♭]?/) || [''])[0]; }
export function scaleItems(g) {
  const out = [];
  for (const [kind, title, keys, o] of PIANO[g] || []) {
    for (const k of keys) {
      const key = Array.isArray(k) ? k.join(' and ') : k;
      const r = rootOf(Array.isArray(k) ? k[0] : k);
      const minor = / minor$/.test(key);
      let label;
      if (kind === 'scale') label = `${key} scale`;
      else if (kind === 'staccato') label = `${key} staccato scale`;
      else if (kind === 'contrary') label = `${key} contrary-motion scale`;
      else if (kind === 'chromatic') label = `Chromatic scale on ${key}`;
      else if (kind === 'chromcontrary') label = `Chromatic contrary motion on ${key}`;
      else if (kind === 'chromsixth') label = `Chromatic scale a sixth apart on ${key}`;
      else if (kind === 'wholetone') label = `Whole-tone scale on ${key}`;
      else if (kind === 'arp') label = `${key} arpeggio`;
      else if (kind === 'dom7') label = `Dominant 7th in ${key}`;
      else if (kind === 'dim7') label = `Diminished 7th on ${key}`;
      else if (kind === 'third-apart') label = `${key} a third apart`;
      else if (kind === 'sixth-apart') label = `${key} a sixth apart`;
      else label = `${title}: ${key}`;
      const range = o.fifth ? 'a 5th' : o.oct ? `${o.oct} oct.` : '';
      const hands = o.hands === 'HT' ? 'hands together' : o.hands === 'HS' ? 'hands separately' : '';
      const forms = minor && o.minor ? { nhm: 'natural, harmonic or melodic', hm: 'harmonic or melodic', both: 'harmonic and melodic', h: 'harmonic' }[o.minor] : '';
      const detail = [range, hands, forms, o.art && o.art !== 'legato' ? o.art : ''].filter(Boolean).join(', ');
      let link = { v: 'grades', sec: 'tech' };
      if (kind === 'scale' || kind === 'staccato') link = { v: 'grades', sec: 'tech', item: { type: minor ? (o.minor === 'nhm' ? 'nminor' : 'hminor') : 'major', typeName: minor ? 'minor' : 'major', key: r, octs: o.oct || null } };
      else if (kind === 'arp') link = { v: 'grades', sec: 'tech', item: { type: 'arp', typeName: 'arpeggio', key: r, octs: o.oct || null } };
      else if (kind === 'chromatic') link = { v: 'grades', sec: 'tech', item: { type: 'chrom', typeName: 'chromatic', key: r, octs: o.oct || null } };
      out.push({ label, detail, link, key });
    }
  }
  // Keep each key's scale, arpeggio and contrary motion together.
  const first = {};
  out.forEach((x, j) => { if (!(x.key in first)) first[x.key] = j; });
  return out.map((x, j) => [first[x.key], j, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(r => r[2]);
}

// ---------- the schedule ----------
// Practice dates from the start up to the day before the exam.
let memo = { sig: '', dates: [] };
export function practiceDates(p) {
  const sig = `${p.start}|${p.exam}|${p.days.join(',')}`;
  if (memo.sig === sig) return memo.dates;
  const out = [];
  for (let k = p.start; k < p.exam; k = addDays(k, 1)) if (p.days.includes(parseDay(k).getDay())) out.push(k);
  memo = { sig, dates: out };
  return out;
}

// Phases by share of the practice days. Starting partway shortens the learning phase.
function phases(n, part) {
  const final = n >= 12 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0;
  const rest = n - final;
  const learnShare = part ? 0.3 : 0.45, buildShare = part ? 0.4 : 0.32;
  const learn = Math.round(rest * learnShare), build = Math.round(rest * buildShare);
  return [
    { id: 'learn', name: 'Learn', from: 0, to: learn, aim: 'Learn the notes of all three pieces in sections, and meet every scale and arpeggio.' },
    { id: 'build', name: 'Build', from: learn, to: learn + build, aim: 'Hands together, up to speed, scales from memory in every key.' },
    { id: 'polish', name: 'Polish', from: learn + build, to: rest, aim: 'Performances, weekly mock exams, recordings and weak spots.' },
    { id: 'final', name: 'Exam week', from: rest, to: n, aim: 'Keep it light and confident; no new work.' },
  ].filter(x => x.to > x.from);
}
const phaseAt = (ph, i) => ph.find(x => i >= x.from && i < x.to) || ph[ph.length - 1];

// Minutes for each part of a session, by phase (pieces carry 60% of the marks).
const SPLIT = {
  learn: { pc: 0.55, sc: 0.22, sr: 0.13, au: 0.10 },
  build: { pc: 0.50, sc: 0.20, sr: 0.15, au: 0.15 },
  polish: { pc: 0.45, sc: 0.18, sr: 0.19, au: 0.18 },
  final: { pc: 0.45, sc: 0.20, sr: 0.17, au: 0.18 },
};

function pieceName(p, l) {
  const c = p.pieces?.[l];
  if (!c) return null;
  return c.title + (c.by ? ` (${c.by})` : '');
}

// The plan for one date: null if it is not a practice day.
export function sessionFor(p, k) {
  if (k === p.exam) return { exam: true, blocks: [] };
  const dates = practiceDates(p);
  const i = dates.indexOf(k);
  if (i < 0) return null;
  const n = dates.length, ph = phases(n, p.part === 'part'), cur = phaseAt(ph, i);
  const items = scaleItems(p.grade);
  const m = p.minutes;
  // Mock exam: last practice day of each week in the polish phase, and the last practice day overall.
  const wkOf = d => Math.floor(daysBetween(p.start, d) / 7);
  const lastOfWeek = i === n - 1 || wkOf(dates[i + 1]) !== wkOf(k);
  const mock = (cur.id === 'polish' && lastOfWeek) || (i === n - 1 && n > 4);
  const blocks = [];
  const missing = LISTS.filter(l => !p.pieces?.[l]);

  if (mock) {
    const ex = EXAM_MIN[p.grade];
    blocks.push({ id: 'mk', min: Math.max(ex, Math.round(m * 0.6)), title: 'Mock exam: three pieces in your exam order', detail: `Play straight through as if the examiner is listening, then note what slipped. The real exam is about ${ex} minutes in all.`, link: { v: 'tools', sub: 'record' } });
    blocks.push({ id: 'sc', min: Math.max(3, Math.round(m * 0.15)), title: 'Scales the examiner way', detail: 'Let the quiz ask for scales and arpeggios at random, from memory, first time.', link: { v: 'grades', sec: 'quiz' } });
    blocks.push({ id: 'sr', min: Math.max(2, Math.round(m * 0.12)), title: 'One sight-reading test', detail: 'Half a minute to look and try bits out, then play it once without stopping.', link: { v: 'grades', sec: 'reading', rsub: 'sight' } });
    blocks.push({ id: 'au', min: Math.max(2, Math.round(m * 0.13)), title: 'All the aural tests', detail: AURAL[p.grade].join('; ') + '.', link: { v: 'aural' } });
    return { i, n, phase: cur, phases: ph, mock: true, blocks };
  }

  const sp = SPLIT[cur.id];
  const short = m < 25;
  let mpc = Math.round(m * sp.pc), msc = Math.round(m * sp.sc), msr = Math.round(m * sp.sr), mau = m - mpc - msc - msr;
  // Short sessions: sight-reading and aural take turns.
  if (short) { if (i % 2) { mau += msr; msr = 0; } else { msr += mau; mau = 0; } }

  // Pieces
  const focus = LISTS[i % 3], others = LISTS.filter(l => l !== focus);
  const fName = pieceName(p, focus) || `your list ${focus} piece`;
  let pdetail;
  if (cur.id === 'learn') {
    const sec = Math.min(3, Math.floor(((i - cur.from) / Math.max(1, cur.to - cur.from)) * 3) + 1);
    pdetail = `Section ${sec} of 3 (split the piece into three): hands separately, slowly, with the fingering you will keep. Then once through the sections you already know. ${others.map(l => l).join(' and ')}: a few minutes each on their current sections.`;
  } else if (cur.id === 'build') {
    pdetail = `Hands together. Work the hardest bars first, with the metronome a little under speed; when it is clean twice, go up 4 bpm. Then play ${others.join(' and ')} through once each, stopping only to mark problems.`;
  } else if (cur.id === 'polish') {
    pdetail = `Play all three as performances: no stopping, shape and dynamics first. Spend what is left on the weakest passage of ${focus}. Record one run each week and listen back.`;
  } else {
    pdetail = 'Each piece once, calmly and at exam speed. Fix nothing big now; trust the work you have done.';
  }
  blocks.push({ id: 'pc', min: mpc, title: cur.id === 'learn' || cur.id === 'build' ? `Pieces: focus on ${focus}, ${fName}` : 'Pieces: A, B and C', detail: pdetail, link: { v: 'grades', sec: 'pieces' } });
  if (missing.length && i < 6) blocks.unshift({ id: 'ch', min: 0, title: `Choose your list ${missing.join(', ')} piece${missing.length > 1 ? 's' : ''}`, detail: 'Listen to a few from each list and pick ones you like and can stretch. You can add them to this plan with Edit plan.', link: { v: 'grades', sec: 'plan' } });

  // Scales and arpeggios
  const per = Math.max(2, Math.min(items.length, Math.round(msc / 1.5)));
  let todays = [], scTitle;
  if (cur.id === 'learn') {
    // Everything is met by about two-thirds of the way through the phase, two at a time to begin with.
    const len = Math.max(1, Math.round((cur.to - cur.from) * 0.7)), pos = i - cur.from;
    const introAt = j => Math.floor((Math.max(0, j - 1) * len) / items.length);
    const fresh = items.filter((_, j) => introAt(j) <= pos && introAt(j) > pos - 3);
    const known = items.filter((_, j) => introAt(j) <= pos - 3);
    todays = fresh.slice(-Math.max(2, per - 2));
    for (let j = 0; todays.length < per && j < known.length; j++) todays.push(known[(pos * 2 + j) % known.length]);
    scTitle = 'Scales and arpeggios: new ones slowly, then revise';
  } else {
    const start = (i * per) % items.length;
    for (let j = 0; j < per; j++) todays.push(items[(start + j) % items.length]);
    scTitle = cur.id === 'build' ? 'Scales and arpeggios from memory, at exam speed' : 'Scales and arpeggios: first time, from memory';
  }
  todays = [...new Set(todays)];
  blocks.push({ id: 'sc', min: msc, title: scTitle, detail: 'Legato, even notes, from memory. ' + (cur.id === 'learn' ? 'Check the fingering on the keyboard view first.' : 'Play each once only, as in the exam, then repeat any that wobbled.'), items: todays, link: todays[0]?.link || { v: 'grades', sec: 'tech' } });

  if (msr) blocks.push({ id: 'sr', min: msr, title: 'Sight-reading', detail: cur.id === 'learn' ? 'Two short tests at your grade. Look for the key, time signature and any patterns before you start.' : 'Two or three new tests: half a minute to look, then keep going whatever happens.', link: { v: 'grades', sec: 'reading', rsub: 'sight' } });
  if (mau) {
    const t = AURAL[p.grade];
    const a = t[i % t.length], b = t[(i + 1) % t.length];
    blocks.push({ id: 'au', min: mau, title: 'Aural', detail: `${a}; ${b}.`, link: { v: 'aural' } });
  }
  return { i, n, phase: cur, phases: ph, blocks };
}

// Weeks for the overview.
export function weeks(p) {
  const dates = practiceDates(p);
  const out = [];
  let w = null;
  dates.forEach((k, i) => {
    const wk = Math.floor(daysBetween(p.start, k) / 7);
    if (!w || w.n !== wk) { w = { n: wk, days: [], from: addDays(p.start, wk * 7) }; out.push(w); }
    w.days.push(k);
  });
  return out;
}

export function hours(p) { return Math.round((practiceDates(p).length * p.minutes) / 6) / 10; }

// ---------- state ----------
const plan = () => (data.plan && data.plan.inst === 'piano' ? data.plan : null);
let editing = false;
const done = k => (data.plan?.done?.[k]) || {};

// ---------- setup form ----------
function pieceOptions(g, l, chosen) {
  const list = (PIECES_2025[g] || []).filter(r => r[0] === l);
  return `<option value="">Not chosen yet</option>` + list.map((r, j) => {
    const v = `${r[1]}|${r[2]}`;
    const book = /Piano Exam Pieces 2025/.test(r[3]) ? ' · ABRSM book' : '';
    return `<option value="${j}" ${chosen && chosen.title === r[2] && chosen.by === r[1] ? 'selected' : ''} title="${esc(r[3])}">${esc(r[1])}: ${esc(r[2].replace(/ (primo|secondo) part.*$/, ' (duet)'))}${book}</option>`;
  }).join('');
}

function formHtml() {
  const p = plan();
  const g = p ? p.grade : data.grades.piano ?? 1;
  const today = dayKey();
  const exam = p ? p.exam : addDays(today, 12 * 7);
  const wk = Math.max(1, Math.round(daysBetween(today, exam) / 7));
  const days = p ? p.days : [1, 2, 3, 4, 5, 6];
  return `<div class="card">
    <h2>${p ? 'Change your plan' : 'Make an exam plan'}</h2>
    <p class="small">Answer a few questions and the app sets out a schedule from the ABRSM Piano 2025 &amp; 2026 syllabus: your three pieces, the scales and arpeggios for the grade, sight-reading and aural, with mock exams near the end.</p>
    <form id="pl-form" class="plform">
      <label>Which grade? <select name="grade">${GRADE_NAMES.piano.map((n, i) => `<option value="${i}" ${i === g ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <fieldset><legend>How long do you want to prepare?</legend>
        <div class="seg small" id="pl-mode" role="radiogroup"><button type="button" data-v="weeks" aria-pressed="true">Number of weeks</button><button type="button" data-v="date" aria-pressed="false">Exam date</button></div>
        <div class="plrow" data-mode="weeks"><input type="number" name="weeks" min="1" max="104" value="${wk}" aria-label="Weeks"> <span>weeks</span>
          <span class="chips">${[4, 8, 12, 16, 24].map(n => `<button type="button" class="chip" data-wk="${n}">${n}</button>`).join('')}</span></div>
        <div class="plrow" data-mode="date" hidden><input type="date" name="exam" min="${addDays(today, 3)}" value="${exam}" aria-label="Exam date"></div>
      </fieldset>
      <fieldset><legend>Which days can you practise?</legend>
        <div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="chipt"><input type="checkbox" name="day" value="${d}" ${days.includes(d) ? 'checked' : ''}>${DAY_NAMES[d]}</label>`).join('')}</div>
      </fieldset>
      <label>Minutes on each of those days <select name="minutes">${MINUTES.map(n => `<option ${n === (p ? p.minutes : 30) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Where are you starting from? <select name="part"><option value="new" ${p?.part !== 'part' ? 'selected' : ''}>New to this grade</option><option value="part" ${p?.part === 'part' ? 'selected' : ''}>I already know some of it</option></select></label>
      <fieldset><legend>Your pieces (one from each list; you can leave these for later)</legend>
        <div id="pl-pieces">${piecesFields(g, p)}</div>
        <label class="chipt"><input type="checkbox" name="addlog" checked> Add them to my Pieces list too</label>
      </fieldset>
      <div id="pl-est" class="plest" aria-live="polite"></div>
      <div class="btns"><button class="primary" type="submit">${p ? 'Save plan' : 'Make my plan'}</button>${p ? '<button type="button" data-pl="cancel">Cancel</button>' : ''}</div>
    </form>
  </div>`;
}

function piecesFields(g, p) {
  const same = p && p.grade === g;
  return LISTS.map(l => `<label>List ${l} <small>${LIST_FEEL[l]}</small><select name="p${l}">${pieceOptions(g, l, same ? p.pieces?.[l] : null)}</select></label>`).join('');
}

function readForm(f) {
  const v = new FormData(f);
  const g = +v.get('grade');
  const mode = f.querySelector('#pl-mode [aria-pressed=true]').dataset.v;
  const start = dayKey();
  const exam = mode === 'date' && v.get('exam') ? v.get('exam') : addDays(start, Math.max(1, Math.min(104, +v.get('weeks') || 1)) * 7);
  const days = v.getAll('day').map(Number);
  const pieces = {};
  for (const l of LISTS) {
    const j = v.get('p' + l);
    if (j === '' || j == null) continue;
    const r = (PIECES_2025[g] || []).filter(x => x[0] === l)[+j];
    if (r) pieces[l] = { by: r[1], title: r[2], book: r[3] };
  }
  return { inst: 'piano', grade: g, start, exam, days, minutes: +v.get('minutes'), part: v.get('part'), pieces, addlog: v.get('addlog') === 'on' };
}

function estimate(p) {
  const n = practiceDates(p).length;
  const h = Math.round((n * p.minutes) / 6) / 10;
  const need = TQT[p.grade] - GLH[p.grade];
  const ratio = h / need;
  const wks = Math.max(1, Math.round(daysBetween(p.start, p.exam) / 7));
  const perDay = Math.ceil(((need * 60) / Math.max(1, n)) / 5) * 5;
  let verdict;
  if (!n) verdict = 'Pick at least one practice day before the exam.';
  else if (ratio >= 1) verdict = 'That is in line with ABRSM’s guide for this grade, even starting from scratch.';
  else if (ratio >= 0.6) verdict = `Realistic if you are starting partway or practise well. From scratch, ABRSM’s guide suggests about ${perDay} minutes a day over this time.`;
  else verdict = `Tight. ABRSM’s guide suggests about ${need} hours of your own practice for this grade (about ${perDay} minutes a day over ${plural(wks, 'week')}). A later date or longer sessions would help, unless you already know much of it.`;
  return { n, h, need, ratio, verdict, wks };
}

function estHtml(p) {
  const e = estimate(p);
  return `<div class="plmeter"><i style="width:${Math.min(100, Math.round(e.ratio * 100))}%"></i></div>
    <p><b>${plural(e.n, 'session')}</b> over ${plural(e.wks, 'week')}, about <b>${e.h} hours</b> of practice. ${GRADE_NAMES.piano[p.grade]}: ABRSM estimates ${TQT[p.grade]} hours in total, ${GLH[p.grade]} of them with a teacher.</p>
    <p class="small">${e.verdict}</p>`;
}

// ---------- plan view ----------
function blocksHtml(p, k, s, interactive = true) {
  if (!s) return '<p class="small">No practice planned for this day. Rest is part of the plan.</p>';
  if (s.exam) return `<p><b>Exam day.</b> Warm up gently with a few scales and the opening of each piece. Good luck.</p>`;
  const d = done(k);
  return `<ul class="checks plblocks">${s.blocks.map(b => `<li>
      <label><input type="checkbox" data-plk="${k}" data-plb="${b.id}" ${d[b.id] ? 'checked' : ''} ${interactive ? '' : 'disabled'}><span><b>${esc(b.title)}</b>${b.min ? ` <em class="plmin">${b.min} min</em>` : ''}</span></label>
      <div class="pldetail">${esc(b.detail)}${b.items?.length ? `<ul class="plitems">${b.items.map((it, j) => `<li><button class="golink" data-plgo="${k}|${b.id}|${j}">${esc(it.label)}</button> <span class="small">${esc(it.detail)}</span></li>`).join('')}</ul>` : ''}</div>
      ${b.link && !b.items?.length ? `<div class="golinks"><button class="golink" data-plgo="${k}|${b.id}">Open ›</button></div>` : ''}
    </li>`).join('')}</ul>`;
}

function nextSession(p) {
  const today = dayKey();
  if (today > p.exam) return null;
  for (let k = today; k <= p.exam; k = addDays(k, 1)) { const s = sessionFor(p, k); if (s) return { k, s }; }
  return null;
}

function timeline(p, s) {
  const n = practiceDates(p).length || 1;
  const ph = s?.phases || phases(n, p.part === 'part');
  const at = s && s.i != null ? (s.i + 0.5) / n : (dayKey() > p.exam ? 1 : 0);
  return `<div class="pltime">${ph.map(x => `<span class="ph-${x.id}" style="flex:${x.to - x.from}">${x.name}</span>`).join('')}<i style="left:${Math.round(at * 100)}%"></i></div>`;
}

function viewHtml(p) {
  const today = dayKey();
  const left = daysBetween(today, p.exam);
  const ns = nextSession(p);
  const s = sessionFor(p, today);
  const w = weeks(p);
  const curWeek = Math.floor(daysBetween(p.start, today) / 7);
  const sessDone = practiceDates(p).filter(k => k <= today && Object.keys(done(k)).length).length;
  const sessSoFar = practiceDates(p).filter(k => k <= today).length;
  return `<div class="card">
      <h2>${GRADE_NAMES.piano[p.grade]} piano exam plan</h2>
      <p>${left > 0 ? `Exam on <b>${fmtDate(p.exam, true)}</b>, ${plural(left, 'day')} away.` : left === 0 ? '<b>Exam day today.</b>' : `The exam date (${fmtDate(p.exam, true)}) has passed. Make a new plan for the next grade when you are ready.`}</p>
      <p class="small">${plural(p.minutes, 'minute')} on ${p.days.length === 7 ? 'every day' : p.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DAY_NAMES[d]).join(', ')}. About ${hours(p)} hours in all. ${sessSoFar ? `${sessDone} of ${plural(sessSoFar, "session")} so far ticked off.` : ''}</p>
      ${timeline(p, s || ns?.s)}
      <div class="btns"><button data-pl="edit">Edit plan</button><button data-pl="delete" class="linkish">Delete plan</button></div>
    </div>
    <div class="card">
      <h2>${s ? 'Today' : ns ? `Next session: ${fmtDate(ns.k)}` : 'Today'}</h2>
      ${s && !s.exam ? `<p class="small">${s.phase.name} phase${s.mock ? ', mock exam day' : ''}. ${esc(s.phase.aim)}</p>` : ''}
      ${blocksHtml(p, s ? today : ns?.k, s || ns?.s, !!s)}
    </div>
    <div class="card">
      <h2>Pieces</h2>
      <ul class="plpieces">${LISTS.map(l => { const c = p.pieces?.[l]; return `<li><span class="tag">${l}</span> ${c ? `<b>${esc(c.title)}</b> <span class="small">${esc(c.by)} · ${esc(c.book)}</span>` : `<span class="small">Not chosen yet (${LIST_FEEL[l]}). Choose one with Edit plan.</span>`}</li>`; }).join('')}</ul>
    </div>
    <div class="card">
      <h2>Week by week</h2>
      <div class="plweeks">${w.map(wk => weekHtml(p, wk, wk.n === curWeek)).join('')}</div>
    </div>
    <div class="card">
      <h2>How the time is shared</h2>
      <p class="small">The three pieces carry 90 of the 150 marks (30 each), so they get about half of each session. Scales and arpeggios (21 marks), sight-reading (21) and aural (18) share the rest, and the balance moves towards sight-reading and aural as the exam gets closer. Pass is 100, merit 120 and distinction 130. The hours are ABRSM’s own estimates and are guidance only.</p>
    </div>`;
}

function weekHtml(p, wk, open) {
  const items = scaleItems(p.grade);
  const sess = wk.days.map(k => ({ k, s: sessionFor(p, k) }));
  const names = [...new Set(sess.map(x => x.s.phase.name))].join(' then ');
  const mocks = sess.filter(x => x.s.mock).map(x => fmtDate(x.k));
  const newSc = new Set();
  if (sess[0].s.phase.id === 'learn') for (const x of sess) for (const b of x.s.blocks) if (b.id === 'sc') b.items?.forEach(it => newSc.add(it.label));
  const end = addDays(wk.from, 6);
  const past = end < dayKey();
  const ticked = wk.days.filter(k => Object.keys(done(k)).length).length;
  return `<details ${open ? 'open' : ''} class="plweek ${past ? 'past' : ''}"><summary><b>Week ${wk.n + 1}</b> <span class="small">${fmtDate(wk.from)} to ${fmtDate(end)} · ${names}${past || ticked ? ` · ${ticked}/${wk.days.length} done` : ''}</span></summary>
    <p class="small">${esc(sess[0].s.phase.aim)}</p>
    ${newSc.size ? `<p class="small"><b>Scales this week:</b> ${esc([...newSc].join(', '))}.</p>` : sess[0].s.phase.id !== 'learn' ? `<p class="small"><b>Scales:</b> all ${items.length} in rotation.</p>` : ''}
    ${mocks.length ? `<p class="small"><b>Mock exam:</b> ${mocks.join(', ')}.</p>` : ''}
    <ul class="pldays">${sess.map(x => `<li><b>${fmtDate(x.k)}</b> <span class="small">${x.s.blocks.filter(b => b.min).map(b => `${b.id === 'pc' ? 'Pieces' : b.id === 'sc' ? 'Scales' : b.id === 'sr' ? 'Sight-reading' : b.id === 'au' ? 'Aural' : 'Mock exam'} ${b.min}`).join(' · ')}</span></li>`).join('')}</ul>
  </details>`;
}

// ---------- render and events ----------
export function renderPlan(el, inst) {
  if (inst !== 'piano') {
    el.innerHTML = `<div class="card"><h2>Exam plan</h2><p class="small">Exam plans follow the ABRSM piano syllabus for now.</p><div class="btns"><button data-pl="piano">Switch to piano</button></div></div>`;
  } else {
    const p = plan();
    el.innerHTML = !p || editing ? formHtml() : viewHtml(p);
    if (!p || editing) { const f = el.querySelector('#pl-form'); updateEst(f); }
  }
  el.onclick = e => onClick(e, el, inst);
  el.onchange = e => onChange(e, el, inst);
  el.oninput = e => { if (e.target.name === 'weeks' || e.target.name === 'exam') updateEst(el.querySelector('#pl-form')); };
  el.onsubmit = e => {
    e.preventDefault();
    const np = readForm(e.target);
    if (!np.days.length) { updateEst(e.target); return; }
    const old = data.plan;
    data.plan = { ...np, id: old?.id || newId(), done: old?.done || {} };
    delete data.plan.addlog;
    if (np.addlog) {
      data.pieces ||= [];
      for (const l of LISTS) {
        const c = np.pieces[l];
        if (c && !data.pieces.some(x => x.inst === 'piano' && x.title === c.title)) data.pieces.push({ id: newId(), inst: 'piano', count: 0, last: null, title: c.title, by: c.by, list: l, tempo: null, stage: 0, notes: '' });
      }
    }
    if (data.grades.piano !== np.grade) data.grades.piano = np.grade;
    save();
    editing = false;
    dispatchEvent(new CustomEvent('plan-changed'));
  };
}

function updateEst(f) {
  if (!f) return;
  const p = readForm(f);
  f.querySelector('#pl-est').innerHTML = p.days.length ? estHtml(p) : '<p class="small">Pick at least one practice day.</p>';
}

function onClick(e, el, inst) {
  const b = e.target.closest('button');
  if (!b) return;
  const f = el.querySelector('#pl-form');
  if (b.closest('#pl-mode')) {
    for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
    f.querySelectorAll('.plrow').forEach(r => { r.hidden = r.dataset.mode !== b.dataset.v; });
    if (b.dataset.v === 'date') f.exam.value = addDays(dayKey(), (+f.weeks.value || 1) * 7);
    else f.weeks.value = Math.max(1, Math.round(daysBetween(dayKey(), f.exam.value) / 7));
    updateEst(f);
    return;
  }
  if (b.dataset.wk) { f.weeks.value = b.dataset.wk; updateEst(f); return; }
  if (b.dataset.plgo) { goBlock(b.dataset.plgo); return; }
  const act = b.dataset.pl;
  if (act === 'piano') { data.prefs.gInst = 'piano'; save(); dispatchEvent(new CustomEvent('plan-changed')); }
  if (act === 'edit') { editing = true; renderPlan(el, inst); el.scrollIntoView({ block: 'start' }); }
  if (act === 'cancel') { editing = false; renderPlan(el, inst); }
  if (act === 'delete') {
    if (!confirm('Delete this exam plan? Your practice log and pieces stay.')) return;
    data.plan = null; save(); editing = false; dispatchEvent(new CustomEvent('plan-changed'));
  }
}

function onChange(e, el, inst) {
  const t = e.target;
  if (t.dataset.plk) { tick(t.dataset.plk, t.dataset.plb, t.checked); return; }
  const f = el.querySelector('#pl-form');
  if (!f) return;
  if (t.name === 'grade') el.querySelector('#pl-pieces').innerHTML = piecesFields(+t.value, plan());
  updateEst(f);
}

function tick(k, id, on) {
  const p = data.plan;
  if (!p) return;
  p.done ||= {};
  p.done[k] ||= {};
  if (on) p.done[k][id] = true; else delete p.done[k][id];
  if (!Object.keys(p.done[k]).length) delete p.done[k];
  save();
}

function goBlock(ref) {
  const [k, id, j] = ref.split('|');
  const p = data.plan;
  const s = p && sessionFor(p, k);
  const b = s?.blocks.find(x => x.id === id);
  if (!b) return;
  const link = j !== undefined && b.items?.[+j] ? b.items[+j].link : b.link;
  go(link, 'piano');
}

// ---------- Today page card ----------
export function renderPlanToday(el) {
  const p = plan();
  if (!p) { el.hidden = true; return; }
  const today = dayKey();
  if (today > addDays(p.exam, 7)) { el.hidden = true; return; }
  el.hidden = false;
  const s = sessionFor(p, today);
  const ns = s ? null : nextSession(p);
  const left = daysBetween(today, p.exam);
  el.innerHTML = `<h2>Exam plan <span class="small">${GRADE_NAMES.piano[p.grade]} piano · ${left > 0 ? plural(left, 'day') + ' to go' : left === 0 ? 'exam today' : 'exam done'}</span></h2>
    ${s && !s.exam ? `<p class="small">${s.phase.name} phase${s.mock ? ', mock exam day' : ''}: ${plural(s.blocks.reduce((a, b) => a + b.min, 0), 'minute')}.</p>` : ''}
    ${s ? blocksHtml(p, today, s) : ns ? `<p class="small">No practice planned today. Next session: ${fmtDate(ns.k)}.</p>` : ''}
    <div class="btns"><button data-plopen>Open the whole plan</button></div>`;
  el.onchange = e => { const t = e.target; if (t.dataset.plk) tick(t.dataset.plk, t.dataset.plb, t.checked); };
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.plgo) goBlock(b.dataset.plgo);
    if (b.hasAttribute('data-plopen')) go({ v: 'grades', sec: 'plan' }, 'piano');
  };
}
