// Answers written on the stave, as in the exam: place a note, add accidentals to a scale, add bar lines.
// Each maker returns a question with q.write(el, onChange), which draws the stave and calls onChange(ok)
// whenever the answer changes. q.chosen is 'ok' when the answer on the stave is right.
import { stave } from './theoryq.js';
import { spellScale, parseNote } from './music.js';

const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const REF = { treble: 30, bass: 18, alto: 24, tenor: 22 };
const pick = a => a[Math.floor(Math.random() * a.length)];
const nm = (l, a) => LET[((l % 7) + 7) % 7] + ACC[a];
export const midiOf = (d, a = 0) => 12 * (Math.floor(d / 7) + 1) + NAT[((d % 7) + 7) % 7] + a;

// position (0 = bottom line) from a click on a stave drawn by stave()
function posAt(svg, e) {
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return { pos: Math.max(-6, Math.min(14, Math.round((90 - p.y) / 5))), x: p.x };
}
const accRow = (cur, list = [-1, 0, 1]) => `<div class="wacc" role="group" aria-label="Accidental">${[['none', null], ...list.map(a => [{ '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' }[a], a])].map(([l, a]) => `<button data-acc="${a}" aria-pressed="${cur === a}">${l === 'none' ? 'No sign' : l}</button>`).join('')}</div>`;

// ---------- 1. write a note: a named note, or an interval above a given note ----------
function placeNote({ clef, sig = 0, given = [], target, anyOctave, accs, q }) {
  const st = { d: null, a: null };
  q.answerSvg = () => stave(clef, { sig, notes: [...given, { d: target.d, a: target.a, show: target.a !== 0 || !!accs, cls: 'right' }], minW: 300 });
  q.sound = () => (st.d == null ? [] : [...given.map((n, i) => ({ t: i * 0.7, m: midiOf(n.d, n.a), d: 0.6 })), { t: given.length * 0.7, m: midiOf(st.d, st.a ?? 0), d: 0.9 }]);
  q.write = (el, onChange) => {
    const draw = () => {
      const notes = [...given, st.d == null ? { d: REF[clef] + 4, a: 0, cls: 'ghost' } : { d: st.d, a: st.a ?? 0, show: st.a != null, cls: 'mine' }];
      el.innerHTML = `<div class="wstave">${stave(clef, { sig, notes, minW: 300 })}</div>${accs ? accRow(st.a, accs) : ''}<p class="small">${st.d == null ? 'Tap the stave to place the note; tap again to move it.' : `You wrote ${nm(st.d, st.a ?? 0)}.`}</p>`;
      const svg = el.querySelector('svg');
      svg.onclick = e => { if (q.done) return; st.d = REF[clef] + posAt(svg, e).pos; draw(); report(); };
      el.querySelectorAll('[data-acc]').forEach(b => { b.onclick = () => { if (q.done) return; st.a = b.dataset.acc === 'null' ? null : +b.dataset.acc; draw(); report(); }; });
    };
    const report = () => {
      const a = st.a ?? 0, ok = st.d != null && a === target.a && (anyOctave ? ((st.d - target.d) % 7 + 7) % 7 === 0 : st.d === target.d);
      q.chosen = st.d == null ? null : ok ? 'ok' : nm(st.d, a); onChange(ok);
    };
    draw();
  };
}

// ---------- 2. add accidentals to make a scale ----------
function scaleAccidentals({ clef, tonic, type, q }) {
  const names = spellScale(tonic, type);
  let lo = REF[clef] + ((parseNote(tonic).letter - REF[clef] % 7 + 7) % 7);
  if (lo - REF[clef] > 4) lo -= 7;
  const want = [...names, names[0]].map(n => parseNote(n).acc);
  const ds = want.map((_, i) => lo + i);
  const mine = want.map(() => null); // null = no sign
  const CYC = [null, 1, -1, 0];
  q.answerSvg = () => stave(clef, { notes: ds.map((d, i) => ({ d, a: want[i], show: want[i] !== 0, cls: want[i] !== 0 ? 'right' : '' })) });
  q.sound = () => ds.map((d, i) => ({ t: i * 0.38, m: midiOf(d, (q.done ? want[i] : mine[i]) ?? 0), d: 0.36 }));
  q.write = (el, onChange) => {
    const draw = () => {
      el.innerHTML = `<div class="wstave">${stave(clef, { notes: ds.map((d, i) => ({ d, a: mine[i] ?? 0, show: mine[i] != null, cls: mine[i] != null ? 'mine' : '' })) })}</div><p class="small">Tap a note to give it a sharp, then a flat, then a natural, then nothing.</p>`;
      const svg = el.querySelector('svg');
      svg.onclick = e => {
        if (q.done) return;
        const { x } = posAt(svg, e), i = Math.round((x - 70) / 46);
        if (i < 0 || i >= ds.length) return;
        mine[i] = CYC[(CYC.indexOf(mine[i]) + 1) % CYC.length]; draw(); report();
      };
    };
    const report = () => {
      const ok = want.every((w, i) => (mine[i] ?? 0) === w && (w !== 0 || mine[i] === null || mine[i] === 0));
      q.chosen = mine.some(m => m != null) || want.every(w => w === 0) ? (ok ? 'ok' : 'not yet') : null; onChange(ok);
    };
    draw();
  };
}

// ---------- 3. add the bar lines ----------
// durations in semiquavers: 16 semibreve, 12 dotted minim, 8 minim, 6 dotted crotchet, 4 crotchet, 3 dotted quaver, 2 quaver, 1 semiquaver
function rhythmSvg(ts, durs, bars) {
  const top = 30, G = 10, y = top + 2 * G; // notes on the middle line
  let x = 46, s = '';
  const xs = [];
  for (let i = 0; i < 5; i++) s += `<line x1="4" x2="W" y1="${top + i * G}" y2="${top + i * G}" class="stl"/>`;
  const [n, d] = ts.split('/');
  s += `<text x="22" y="${top + G * 1.75}" class="tsig">${n}</text><text x="22" y="${top + G * 3.75}" class="tsig">${d}</text>`;
  durs.forEach((u, i) => {
    xs.push(x);
    const hollow = u >= 8, dotted = [12, 6, 3].includes(u), base = dotted ? (u * 2) / 3 : u;
    s += `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="4.4" transform="rotate(-20 ${x} ${y})" class="${hollow ? 'sth hol' : 'sth'}"/>`;
    if (base < 16) s += `<line x1="${x + 5.6}" x2="${x + 5.6}" y1="${y - 1}" y2="${y - 32}" class="stem"/>`;
    const flags = base === 2 ? 1 : base === 1 ? 2 : 0;
    for (let f = 0; f < flags; f++) s += `<path d="M${x + 5.6},${y - 32 + f * 7} c 2,6 10,8 7,17 c 1,-6 -3,-10 -7,-11 z" class="flag"/>`;
    if (dotted) s += `<circle cx="${x + 11}" cy="${y - 3}" r="1.9" class="sth"/>`;
    x += 20 + Math.min(30, base * 4);
  });
  const W = x + 14;
  // gaps you can tap, between notes
  const gaps = xs.slice(1).map((gx, i) => (xs[i] + gx) / 2 + 3);
  gaps.forEach((gx, i) => { s += `<rect x="${gx - 9}" y="${top - 8}" width="18" height="${4 * G + 16}" class="gap" data-gap="${i}"/>`; if (bars.includes(i)) s += `<line x1="${gx}" x2="${gx}" y1="${top}" y2="${top + 4 * G}" class="bline mine"/>`; });
  s += `<line x1="${W - 8}" x2="${W - 8}" y1="${top}" y2="${top + 4 * G}" class="stl"/><rect x="${W - 5}" y="${top}" width="3.5" height="${4 * G}" class="sth"/>`;
  return `<svg class="tstave" viewBox="0 0 ${W} 100" role="img" aria-label="Rhythm">${s.replaceAll('x2="W"', `x2="${W - 4}"`)}</svg>`;
}
function barLines(g, q) {
  const T = g === 1 ? [['2/4', 8], ['3/4', 12], ['4/4', 16]] : [['2/4', 8], ['3/4', 12], ['4/4', 16], ['6/8', 12], ['3/8', 6], ['2/2', 16], ...(g >= 3 ? [['9/8', 18], ['12/8', 24]] : [])];
  const [ts, len] = pick(T);
  const compound = /\/8$/.test(ts) && ts !== '3/8';
  const vals = compound ? [12, 6, 3, 2, 1].filter(v => g >= 2 || v >= 2) : [8, 6, 4, 3, 2, ...(g >= 2 ? [1] : [])].concat(len >= 12 ? [12] : []);
  const nb = 4, durs = [], ends = [];
  for (let b = 0; b < nb; b++) {
    let left = len;
    while (left > 0) {
      const ok = vals.filter(v => v <= left && (v !== 1 || left % 2 === 1 || Math.random() < 0.3) && (compound ? left % 3 === 0 ? v % 3 === 0 || v === 2 : true : true));
      let v = pick(ok.length ? ok : [left]);
      if (left - v === 1 && !vals.includes(1)) v = left; // avoid leaving a semiquaver at Grade 1
      if (!vals.includes(v) && ![16, 12, 8, 6, 4, 3, 2, 1].includes(v)) v = 2;
      durs.push(v); left -= v;
    }
    ends.push(durs.length - 1);
  }
  const want = ends.slice(0, -1); // gap index after the last note of each bar except the final one
  const mine = [];
  q.answerSvg = () => rhythmSvg(ts, durs, want).replaceAll('bline mine', 'bline right');
  q.sound = () => { const sec = 0.15; let t = 0; return durs.map(u => { const e = { t, m: 72, d: Math.max(0.12, u * sec * 0.9) }; t += u * sec; return e; }); };
  q.write = (el, onChange) => {
    const draw = () => {
      el.innerHTML = `<div class="wstave">${rhythmSvg(ts, durs, mine)}</div><p class="small">Tap between two notes to add a bar line; tap it again to remove it. The final double bar line is given.</p>`;
      el.querySelectorAll('[data-gap]').forEach(r => { r.onclick = () => { if (q.done) return; const i = +r.dataset.gap, k = mine.indexOf(i); if (k >= 0) mine.splice(k, 1); else mine.push(i); draw(); report(); }; });
    };
    const report = () => { const ok = mine.length === want.length && want.every(w => mine.includes(w)); q.chosen = mine.length ? (ok ? 'ok' : 'not yet') : null; onChange(ok); };
    draw();
  };
  return { ts, len };
}

// ---------- the question makers ----------
const MAJ = { 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', '-1': 'F', '-2': 'B♭', '-3': 'E♭', '-4': 'A♭', '-5': 'D♭' };
const MIN = { 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯', '-1': 'D', '-2': 'G', '-3': 'C', '-4': 'F', '-5': 'B♭' };
const span = g => (g === 1 ? 2 : g === 2 ? 3 : g === 3 ? 4 : 5);
const base = (topic, q, why) => ({ topic, q, why, options: [], answer: 'ok', written: true, done: false });

export const W = {
  note(g) {
    const clef = pick(g >= 5 ? ['treble', 'bass', 'alto', 'tenor'] : g >= 4 ? ['treble', 'bass', 'alto'] : ['treble', 'bass']);
    const l = Math.floor(Math.random() * 7), a = g >= 2 && Math.random() < 0.4 ? pick([-1, 1]) : 0;
    const q = base('notes', `Write ${nm(l, a)} on this ${clef} stave (any octave).`, `${nm(l, a)}: find the letter ${LET[l]}${a ? ', then add the ' + (a > 0 ? 'sharp' : 'flat') + ' before the note' : ''}.`);
    placeNote({ clef, target: { d: l, a }, anyOctave: true, accs: g >= 2 ? [-1, 0, 1] : null, q });
    return q;
  },
  interval(g) {
    const clef = pick(['treble', 'bass']);
    const IV = g >= 4 ? [['minor 3rd', 2, 3], ['major 3rd', 2, 4], ['perfect 4th', 3, 5], ['augmented 4th', 3, 6], ['perfect 5th', 4, 7], ['diminished 5th', 4, 6], ['minor 6th', 5, 8], ['major 6th', 5, 9], ['minor 7th', 6, 10], ['major 7th', 6, 11], ['major 2nd', 1, 2], ['minor 2nd', 1, 1]] : [['major 2nd', 1, 2], ['major 3rd', 2, 4], ['minor 3rd', 2, 3], ['perfect 4th', 3, 5], ['perfect 5th', 4, 7], ['major 6th', 5, 9], ['minor 6th', 5, 8], ['major 7th', 6, 11], ['minor 7th', 6, 10], ['perfect octave', 7, 12]];
    let l, a, iv, a2;
    do { iv = pick(IV); l = Math.floor(Math.random() * 7); a = Math.random() < 0.25 ? pick([-1, 1]) : 0; a2 = NAT[l] + a + iv[2] - (NAT[(l + iv[1]) % 7] + (l + iv[1] >= 7 ? 12 : 0)); } while (Math.abs(a2) > 1);
    const d0 = REF[clef] + 1 + ((l - (REF[clef] + 1) % 7 + 7) % 7);
    const q = base('intervals', `Write the note a ${iv[0]} above this note.`, `${nm(l, a)} up a ${iv[0]} is ${nm(l + iv[1], a2)}: count ${iv[1] + 1} letter names, then make it ${iv[2]} semitones.`);
    placeNote({ clef, given: [{ d: d0, a, show: a !== 0 }], target: { d: d0 + iv[1], a: a2 }, anyOctave: false, accs: [-1, 0, 1], q });
    return q;
  },
  scale(g) {
    const type = g === 1 ? 'major' : pick(['major', 'harmonic', 'melodic', 'natural']);
    const minor = type !== 'major';
    const ks = Object.keys(minor ? MIN : MAJ).map(Number).filter(k => Math.abs(k) <= span(g) && k !== 0);
    const tonic = (minor ? MIN : MAJ)[pick(ks)];
    const clef = pick(['treble', 'bass']);
    const name = `${tonic} ${minor ? `${type} minor` : 'major'}`;
    const q = base('scales', `Add the accidentals needed to make ${name}, going up. There is no key signature.`, `${name}: ${[...spellScale(tonic, type), spellScale(tonic, type)[0]].join(' ')}.`);
    scaleAccidentals({ clef, tonic, type, q });
    return q;
  },
  bars(g) {
    const q = base('time', '', '');
    const { ts, len } = barLines(g, q);
    q.q = `Add the missing bar lines. The time signature is ${ts}.`;
    q.why = `In ${ts} each bar holds ${len / 4 === Math.floor(len / 4) ? `${len / 4} crotchet${len / 4 === 1 ? '' : 's'}` : `${len / 2} quavers`}' worth: add up the notes and draw a line each time a bar is full.`;
    return q;
  },
};
