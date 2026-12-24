// Music theory practice, Grades 1 to 5 (the topics of ABRSM's theory exams, in short multiple-choice questions).
import { data, save } from './store.js';
import { esc } from './draw.js';
import { clef as clefGlyph, acc as accGlyph } from './glyphs.js';
import { spellScale, parseNote } from './music.js';
import { theoryNote, whyHtml } from './why.js';

const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const nm = (l, a) => LET[((l % 7) + 7) % 7] + ACC[a];

// ---------- the stave ----------
const G = 10; // gap between stave lines
const REF = { treble: 30, bass: 18, alto: 24, tenor: 22 }; // diatonic number of the bottom line
const SHARP_POS = [8, 5, 9, 6, 3, 7, 4], FLAT_POS = [4, 7, 3, 6, 2, 5, 1]; // treble positions (0 = bottom line)
export function stave(clef, { sig = 0, notes = [] } = {}) {
  const top = 50, bottom = top + 4 * G;
  const shift = clef === 'bass' ? -2 : 0;
  const ks = Math.abs(sig);
  const x0 = 46 + ks * 11;
  const W = x0 + Math.max(1, notes.length) * 46 + 20;
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="4" x2="${W - 4}" y1="${top + i * G}" y2="${top + i * G}" class="stl"/>`;
  s += clefGlyph(clef, 10, bottom, G);
  const yOf = pos => bottom - pos * (G / 2);
  for (let i = 0; i < ks; i++) s += accGlyph(sig > 0 ? 1 : -1, 46 + i * 11, yOf((sig > 0 ? SHARP_POS : FLAT_POS)[i] + shift), G);
  notes.forEach((n, i) => {
    const pos = n.d - REF[clef], x = x0 + 24 + i * 46, y = yOf(pos);
    for (let p = -2; p >= pos; p -= 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(p)}" y2="${yOf(p)}" class="stl"/>`;
    for (let p = 10; p <= pos; p += 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(p)}" y2="${yOf(p)}" class="stl"/>`;
    if (n.a !== undefined && n.a !== null && n.show) s += accGlyph(n.a, x - 16, y, G);
    s += `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="4.4" transform="rotate(-20 ${x} ${y})" class="sth"/>`;
  });
  return `<svg class="tstave" viewBox="0 0 ${W} 120" role="img" aria-label="Stave">${s}</svg>`;
}

// ---------- keys ----------
const MAJ = { 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F♯', 7: 'C♯', '-1': 'F', '-2': 'B♭', '-3': 'E♭', '-4': 'A♭', '-5': 'D♭', '-6': 'G♭', '-7': 'C♭' };
const MIN = { 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯', 5: 'G♯', 6: 'D♯', 7: 'A♯', '-1': 'D', '-2': 'G', '-3': 'C', '-4': 'F', '-5': 'B♭', '-6': 'E♭', '-7': 'A♭' };
const MAXSIG = [0, 2, 3, 4, 5, 7];
function sigsFor(g, minor = false) {
  const out = [];
  for (let k = -7; k <= 7; k++) {
    if (g === 1 && !(k >= -1 && k <= 2)) continue;
    if (Math.abs(k) > MAXSIG[g]) continue;
    if (minor && g === 2 && !(k >= -1 && k <= 1)) continue;
    out.push(k);
  }
  return out;
}

// ---------- intervals ----------
const NUM = ['unison', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'];
const PERF = [0, 3, 4, 7];
const BASE = [0, 2, 4, 5, 7, 9, 11, 12];
function quality(n, semis) { // n: 0 = unison .. 7 = octave
  const d = semis - BASE[n];
  if (PERF.includes(n)) return { '-1': 'diminished', 0: 'perfect', 1: 'augmented' }[d];
  return { '-2': 'diminished', '-1': 'minor', 0: 'major', 1: 'augmented' }[d];
}

// ---------- terms ----------
const TERMS = [
  [1, 'allegro', 'quick, lively'], [1, 'andante', 'at a walking pace'], [1, 'adagio', 'slow'], [1, 'moderato', 'at a moderate speed'], [1, 'lento', 'slow'],
  [1, 'forte (f)', 'loud'], [1, 'piano (p)', 'quiet'], [1, 'mezzo forte (mf)', 'moderately loud'], [1, 'crescendo (cresc.)', 'gradually getting louder'], [1, 'diminuendo (dim.)', 'gradually getting quieter'],
  [1, 'legato', 'smoothly'], [1, 'staccato', 'detached'], [1, 'rallentando (rall.)', 'gradually getting slower'], [1, 'a tempo', 'back to the original speed'], [1, 'fine', 'the end'], [1, 'da capo (D.C.)', 'repeat from the beginning'],
  [2, 'accelerando (accel.)', 'gradually getting quicker'], [2, 'cantabile', 'in a singing style'], [2, 'dolce', 'sweetly'], [2, 'presto', 'fast'], [2, 'ritardando (rit.)', 'gradually getting slower'], [2, 'poco', 'a little'], [2, 'molto', 'much, very'], [2, 'più', 'more'], [2, 'meno', 'less'], [2, 'dal segno (D.S.)', 'repeat from the sign'],
  [3, 'grazioso', 'gracefully'], [3, 'maestoso', 'majestically'], [3, 'sostenuto', 'sustained'], [3, 'tranquillo', 'calmly'], [3, 'vivace', 'lively, quick'], [3, 'largo', 'slow, stately'], [3, 'con moto', 'with movement'], [3, 'sempre', 'always'], [3, 'subito', 'suddenly'], [3, 'senza', 'without'],
  [4, 'animato', 'animated, lively'], [4, 'giocoso', 'playful, merry'], [4, 'leggiero', 'lightly'], [4, 'pesante', 'heavy'], [4, 'scherzando', 'playfully'], [4, 'tenuto', 'held'], [4, 'rubato', 'with some freedom of time'], [4, 'morendo', 'dying away'], [4, 'sotto voce', 'in an undertone'],
  [5, 'affettuoso', 'tenderly'], [5, 'agitato', 'agitated'], [5, 'calando', 'getting softer and slower'], [5, 'doppio movimento', 'twice as fast'], [5, 'incalzando', 'getting quicker'], [5, 'lacrimoso', 'sadly'], [5, 'smorzando', 'dying away'], [5, 'stringendo', 'gradually getting faster'], [5, 'teneramente', 'tenderly'],
];

// ---------- question makers: each returns { topic, q, svg?, options, answer, why } ----------
export const T = {
  notes(g) {
    const clefs = g >= 5 ? ['treble', 'bass', 'alto', 'tenor'] : g >= 4 ? ['treble', 'bass', 'alto'] : ['treble', 'bass'];
    const clef = pick(clefs);
    const span = g === 1 ? [-1, 9] : g === 2 ? [-4, 12] : [-6, 14];
    const pos = span[0] + Math.floor(Math.random() * (span[1] - span[0] + 1));
    const d = REF[clef] + pos, l = d % 7;
    const a = g >= 2 && Math.random() < 0.35 ? pick([-1, 1]) : 0;
    const ans = nm(l, a);
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(nm(l + pick([-2, -1, 1, 2]), a === 0 ? 0 : pick([a, 0, -a])));
    return { topic: 'notes', x: { l }, q: `Name this note (${clef} clef).`, svg: stave(clef, { notes: [{ d, a, show: a !== 0 }] }), options: shuffle([...opts]), answer: ans, why: `It is ${ans}${a ? '' : ''}, on the ${pos % 2 ? 'space' : 'line'} ${pos < 0 ? 'below' : pos > 8 ? 'above' : 'of'} the stave.` };
  },
  keys(g) {
    const minor = g >= 2 && Math.random() < 0.45;
    const k = pick(sigsFor(g, minor));
    const clef = pick(['treble', 'bass']);
    const tbl = minor ? MIN : MAJ;
    const ans = `${tbl[k]} ${minor ? 'minor' : 'major'}`;
    const pool = sigsFor(g, minor).filter(x => x !== k).map(x => `${tbl[x]} ${minor ? 'minor' : 'major'}`);
    if (minor) pool.push(`${MAJ[k]} major`); else if (g >= 2 && MIN[k]) pool.push(`${MIN[k]} minor`);
    const opts = [ans, ...shuffle([...new Set(pool)]).slice(0, 3)];
    const n = Math.abs(k);
    return { topic: 'keys', x: { k, minor, MAJ, MIN }, q: `Which ${minor ? 'minor' : 'major'} key has this key signature?`, svg: stave(clef, { sig: k }), options: shuffle(opts), answer: ans, why: n ? `${n} ${k > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''}: ${ans}${minor ? ` (the relative minor of ${MAJ[k]} major)` : ''}.` : `No sharps or flats: ${ans}.` };
  },
  intervals(g) {
    const clef = pick(['treble', 'bass']);
    let lowL, lowA = 0, n, semis;
    if (g <= 2) { // above the key note of a major key, number only
      const k = pick(sigsFor(g));
      const sc = spellScale(MAJ[k], 'major').map(parseNote);
      n = 1 + Math.floor(Math.random() * 7);
      const lo = sc[0], hi = sc[n % 7];
      lowL = lo.letter; lowA = lo.acc;
      const d = REF[clef] + ((lowL - REF[clef] % 7 + 7) % 7);
      const notes = [{ d, a: lowA, show: lowA !== 0 }, { d: d + n, a: hi.acc, show: hi.acc !== 0 }];
      const ans = NUM[n];
      return { topic: 'intervals', x: { scale: spellScale(MAJ[k], 'major') }, q: `In ${MAJ[k]} major, what is the number of this interval?`, svg: stave(clef, { notes }), options: shuffle([ans, ...shuffle(NUM.slice(1).filter(x => x !== ans)).slice(0, 3)]), answer: ans, why: `Count the letter names from the lower note, including both: ${ans}.` };
    }
    const quals = g >= 4 ? ['major', 'minor', 'perfect', 'augmented', 'diminished'] : ['major', 'minor', 'perfect'];
    let q;
    do {
      n = 1 + Math.floor(Math.random() * 7);
      lowL = Math.floor(Math.random() * 7);
      lowA = Math.random() < 0.3 ? pick([-1, 1]) : 0;
      q = pick(quals.filter(x => (PERF.includes(n) ? ['perfect', 'augmented', 'diminished'] : ['major', 'minor', 'augmented', 'diminished']).includes(x)));
      const d = PERF.includes(n) ? { perfect: 0, augmented: 1, diminished: -1 }[q] : { major: 0, minor: -1, augmented: 1, diminished: -2 }[q];
      semis = BASE[n] + d;
    } while (Math.abs((NAT[lowL] + lowA + semis) - (NAT[(lowL + n) % 7] + (lowL + n >= 7 ? 12 : 0))) > 1);
    const hiA = NAT[lowL] + lowA + semis - (NAT[(lowL + n) % 7] + (lowL + n >= 7 ? 12 : 0));
    const d0 = REF[clef] + 1 + ((lowL - (REF[clef] + 1) % 7 + 7) % 7);
    const notes = [{ d: d0, a: lowA, show: lowA !== 0 }, { d: d0 + n, a: hiA, show: hiA !== 0 }];
    const ans = `${q} ${NUM[n]}`;
    const opts = new Set([ans]);
    while (opts.size < 4) {
      const n2 = Math.max(1, Math.min(7, n + pick(n === 7 ? [-2, -1, 0] : [-1, 0, 0, 1]))); // an octave has nothing above it, so look further down
      const q2 = pick(quals.filter(x => (PERF.includes(n2) ? ['perfect', 'augmented', 'diminished'] : ['major', 'minor', 'augmented', 'diminished']).includes(x)));
      opts.add(`${q2} ${NUM[n2]}`);
    }
    return { topic: 'intervals', x: { low: nm(lowL, lowA), n }, q: 'Describe this interval.', svg: stave(clef, { notes }), options: shuffle([...opts]), answer: ans, why: `${nm(lowL, lowA)} up to ${nm(lowL + n, hiA)} is ${semis} semitones: a ${ans}.` };
  },
  values() {
    const V = [['semibreve', 8], ['dotted minim', 6], ['minim', 4], ['dotted crotchet', 3], ['crotchet', 2], ['quaver', 1], ['semiquaver', 0.5]];
    let a, b;
    do { a = pick(V); b = pick(V); } while (!(a[1] > b[1] && Number.isInteger(a[1] / b[1])));
    const ans = String(a[1] / b[1]);
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(String(Math.max(2, +ans + pick([-2, -1, 1, 2, 4]))));
    return { topic: 'values', x: { V, unit: b[1], name: b[0] }, q: `How many ${b[0]}s make one ${a[0]}?`, options: shuffle([...opts]), answer: ans, why: `A ${a[0]} lasts as long as ${ans} ${b[0]}s.` };
  },
  time(g) {
    const S = [['2/4', 'two crotchet'], ['3/4', 'three crotchet'], ['4/4', 'four crotchet']];
    if (g >= 2) S.push(['2/2', 'two minim'], ['3/2', 'three minim'], ['3/8', 'three quaver'], ['6/8', 'two dotted-crotchet'], ['9/8', 'three dotted-crotchet'], ['12/8', 'four dotted-crotchet']);
    if (g >= 3) S.push(['6/4', 'two dotted-minim'], ['6/16', 'two dotted-quaver']);
    if (g >= 5) S.push(['5/4', 'five crotchet'], ['7/8', 'seven quaver']);
    const [ts, beat] = pick(S);
    const ans = ts;
    const opts = [ans, ...shuffle(S.filter(x => x[0] !== ts).map(x => x[0])).slice(0, 3)];
    return { topic: 'time', x: { S }, q: `Which time signature has ${beat} beats in a bar?`, options: shuffle(opts), answer: ans, why: `${ts}: ${beat} beats in each bar${/\/8|6\/4|6\/16/.test(ts) && !['3/8', '7/8'].includes(ts) ? ' (compound time)' : ''}.` };
  },
  terms(g) {
    const pool = TERMS.filter(t => t[0] <= g);
    const [, it, en] = pick(pool);
    const opts = new Set([en]);
    while (opts.size < 4) opts.add(pick(pool)[2]);
    return { topic: 'terms', x: { pool }, q: `What does “${it}” mean?`, options: shuffle([...opts]), answer: en, why: `${it}: ${en}.` };
  },
  degrees(g) {
    const NAMES = ['tonic', 'supertonic', 'mediant', 'subdominant', 'dominant', 'submediant', 'leading note'];
    const k = pick(sigsFor(g));
    const sc = spellScale(MAJ[k], 'major');
    const i = Math.floor(Math.random() * 7);
    const ans = sc[i];
    const opts = [ans, ...shuffle(sc.filter(x => x !== ans)).slice(0, 3)];
    return { topic: 'degrees', x: { sc, key: MAJ[k] }, q: `In ${MAJ[k]} major, which note is the ${NAMES[i]}?`, options: shuffle(opts), answer: ans, why: `The ${NAMES[i]} is degree ${i + 1} of the scale: ${ans}.` };
  },
  chords(g) {
    if (g >= 5 && Math.random() < 0.35) {
      const C = [['V – I', 'perfect'], ['IV – I', 'plagal'], ['I – V (or II – V, IV – V)', 'imperfect'], ['V – VI', 'interrupted']];
      const [prog, ans] = pick(C);
      return { topic: 'chords', x: { C }, q: `Which cadence is ${prog}?`, options: shuffle(C.map(c => c[1])), answer: ans, why: `${prog} is a ${ans} cadence.` };
    }
    const k = pick(sigsFor(g));
    const sc = spellScale(MAJ[k], 'major');
    const chords = g >= 5 ? [0, 1, 3, 4] : [0];
    const deg = pick(chords);
    const tri = j => [sc[j % 7], sc[(j + 2) % 7], sc[(j + 4) % 7]].join(' ');
    const ans = tri(deg);
    const opts = new Set([ans]);
    for (const j of shuffle([0, 1, 2, 3, 4, 5, 6])) { if (opts.size < 4) opts.add(tri(j)); }
    const R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return { topic: 'chords', x: { sc, key: MAJ[k] }, q: g >= 5 ? `Which notes make chord ${R[deg]} in ${MAJ[k]} major?` : `Which notes make the tonic triad of ${MAJ[k]} major?`, options: shuffle([...opts]), answer: ans, why: `Root, 3rd and 5th from ${sc[deg]}: ${ans}.` };
  },
};
const TOPICS = { notes: ['Note names', 1], keys: ['Key signatures', 1], intervals: ['Intervals', 1], values: ['Note values', 1], time: ['Time signatures', 1], terms: ['Terms and signs', 1], degrees: ['Scale degrees', 4], chords: ['Chords and cadences', 1] };

// ---------- the page ----------
const st = () => (data.theory ||= { grade: 0, topic: 'mixed', stats: {} });
let Q = null, session = { n: 0, ok: 0 };
function next() {
  const th = st(), g = th.grade || 1;
  const avail = Object.keys(TOPICS).filter(t => TOPICS[t][1] <= g);
  let topic = th.topic !== 'mixed' && avail.includes(th.topic) ? th.topic : null;
  if (!topic) { // weaker topics come up more often
    const w = avail.map(t => { const s = th.stats[`${g}:${t}`]; return s ? 1 + 2 * (1 - s.ok / s.n) : 1.5; });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    topic = avail[w.findIndex(x => (r -= x) <= 0)] || avail[0];
  }
  Q = T[topic](g);
  Q.done = false;
}

export function renderTheory(el, inst, examGrade) {
  const th = st();
  if (!th.grade) th.grade = Math.max(1, Math.min(5, examGrade || 1));
  const g = th.grade;
  if (!Q || Q.g !== g) { next(); Q.g = g; }
  const avail = Object.keys(TOPICS).filter(t => TOPICS[t][1] <= g);
  const stat = t => th.stats[`${g}:${t}`];
  el.innerHTML = `<div class="card theory">
    <div class="thhead"><label>Theory grade <select id="th-grade">${[1, 2, 3, 4, 5].map(x => `<option value="${x}" ${x === g ? 'selected' : ''}>Grade ${x}</option>`).join('')}</select></label>
    <label>Topic <select id="th-topic"><option value="mixed">Mixed (weaker topics more often)</option>${avail.map(t => `<option value="${t}" ${th.topic === t ? 'selected' : ''}>${TOPICS[t][0]}</option>`).join('')}</select></label></div>
    <p class="small">${inst === 'piano' ? 'ABRSM asks for Grade 5 Theory (or Practical Musicianship or a jazz grade) before you take piano Grade 6, 7 or 8. ' : ''}Short questions on the topics of ABRSM's theory grades.</p>
    <div class="thq"><p class="thask">${esc(Q.q)}</p>${Q.svg || ''}
    <div class="thopts">${Q.options.map((o, i) => `<button data-o="${i}" class="${Q.done ? (o === Q.answer ? 'ok' : o === Q.chosen ? 'bad' : '') : ''}" ${Q.done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
    ${Q.done ? `<p class="feedback ${Q.chosen === Q.answer ? 'good' : 'bad'}">${Q.chosen === Q.answer ? 'Right. ' : 'Not quite. '}${esc(Q.why)}${whyHtml(theoryNote(Q, Q.chosen))}</p><div class="btns"><button id="th-next" class="primary">Next question</button></div>` : ''}</div>
    <p class="small">This session: ${session.ok} of ${session.n} right.</p></div>
    <div class="card"><h2>How you're doing at Grade ${g}</h2><ul class="thstats">${avail.map(t => { const s = stat(t); const pct = s ? Math.round((100 * s.ok) / s.n) : null; return `<li><span>${TOPICS[t][0]}</span><i><b style="width:${pct ?? 0}%"></b></i><small>${s ? `${pct}% of ${s.n}` : 'not tried'}</small></li>`; }).join('')}</ul></div>`;
  el.onchange = e => {
    if (e.target.id === 'th-grade') { th.grade = +e.target.value; th.topic = 'mixed'; Q = null; save(); renderTheory(el, inst, examGrade); }
    if (e.target.id === 'th-topic') { th.topic = e.target.value; save(); next(); Q.g = g; renderTheory(el, inst, examGrade); }
  };
  el.onclick = e => {
    const b = e.target.closest('[data-o]');
    if (b && !Q.done) {
      Q.chosen = Q.options[+b.dataset.o]; Q.done = true;
      const k = `${g}:${Q.topic}`, s = (th.stats[k] ||= { ok: 0, n: 0 });
      s.n++; session.n++;
      if (Q.chosen === Q.answer) { s.ok++; session.ok++; }
      save(); renderTheory(el, inst, examGrade);
      return;
    }
    if (e.target.id === 'th-next') { next(); Q.g = g; renderTheory(el, inst, examGrade); }
  };
}

// Number of sharps (positive) or flats (negative) in a key, e.g. sigOf('E♭', false) = -3.
export function sigOf(tonic, minor) {
  const t = minor ? MIN : MAJ;
  const k = Object.keys(t).find(x => t[x] === tonic);
  return k === undefined ? 0 : +k;
}
