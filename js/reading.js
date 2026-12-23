// Graded note reading with key signatures. Piano answers on the keyboard; guitar and bass on the neck.
// Guitar music is written an octave above the sound (treble clef); bass likewise in the bass clef.
import { clef as clefG, acc as accG } from './glyphs.js';
import { READING } from './syllabus.js';
import { spellScale, parseNote, LETTERS } from './music.js';
import { keyboard, fretboard, esc } from './draw.js';
import { midiToFreq, freqToMidi, pc } from './theory.js';
import { tuningOf, listenFloor } from './tuning.js';
import { tone } from './audio.js';
import { listen, stopListening, micError } from './listen.js';
import { makeStabiliser } from './pitch.js';
import { data, save } from './store.js';
import { segSet, pick } from './ui.js';
import { missedAccidental, termHtml } from './why.js';
import { note, lately } from './master.js';

const NAT = [0, 2, 4, 5, 7, 9, 11];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];  // B E A D G C F
const T_SHARP = [38, 35, 39, 36, 33, 37, 34];
const T_FLAT = [34, 37, 33, 36, 32, 35, 31];
const stepMidi = step => (Math.floor(step / 7) + 1) * 12 + NAT[step % 7];

let S = null;

function keyInfo(k) {
  const [t, q] = k.split(' ');
  const minor = q === 'minor';
  const names = spellScale(t, minor ? 'natural' : 'major');
  const keyAcc = [0, 0, 0, 0, 0, 0, 0];
  for (const n of names) { const p = parseNote(n); keyAcc[p.letter] = p.acc; }
  return { name: k, tonic: t, minor, names, keyAcc, pc: parseNote(t).pc };
}

function cumulativeKeys(list, g) {
  const out = [];
  for (let i = 0; i <= g; i++) for (const k of list[i].keys) if (!out.includes(k)) out.push(k);
  return out.length ? out : ['C major'];
}

// spelled name + midi -> staff step
function stepOf(name, midi) {
  const p = parseNote(name);
  const natural = midi - p.acc;
  return (Math.floor(natural / 12) - 1) * 7 + p.letter;
}

function noteFromStep(step, acc, clef, key) {
  return { step, acc, clef, key, midi: stepMidi(step) + acc, name: LETTERS[step % 7] + (acc ? ACC[acc] : '') };
}

// ---------- question generators ----------
function pianoQuestion(g) {
  const lv = READING.piano[g];
  const key = keyInfo(pick(cumulativeKeys(READING.piano, g)));
  if (lv.range === 'five' || lv.range === 'octave') {
    const clef = Math.random() < 0.5 ? 'treble' : 'bass';
    const t = 60 + ((key.pc - 0 + 12) % 12) - (key.pc > 7 ? 12 : 0) - (clef === 'bass' ? 12 : 0);
    const iv = spellScale(key.tonic, key.minor ? 'harmonic' : 'major');
    const ivSemis = key.minor ? [0, 2, 3, 5, 7, 8, 11] : [0, 2, 4, 5, 7, 9, 11];
    const top = lv.range === 'five' ? 4 : 7;
    const d = Math.floor(Math.random() * (top + 1));
    const name = iv[d % 7];
    const midi = t + ivSemis[d % 7] + (d === 7 ? 12 : 0);
    const p = parseNote(name);
    return noteFromStep(stepOf(name, midi), p.acc, clef, key);
  }
  const [tl, th, bl, bh] = lv.range;
  const clef = Math.random() < 0.55 ? 'treble' : 'bass';
  const step = clef === 'treble' ? tl + Math.floor(Math.random() * (th - tl + 1)) : bl + Math.floor(Math.random() * (bh - bl + 1));
  let acc = key.keyAcc[step % 7];
  if (lv.acc === 'minor' && key.minor) {
    const deg = (step % 7 - parseNote(key.tonic).letter + 7) % 7;
    if ((deg === 6 || deg === 5) && Math.random() < 0.5) acc += 1;
  } else if (lv.acc === 'chromatic' && Math.random() < 0.25) {
    acc += acc >= 1 ? -1 : acc <= -1 ? 1 : (Math.random() < 0.5 ? 1 : -1);
  }
  return noteFromStep(step, acc, clef, key);
}

function frettedQuestion(inst, g) {
  const lv = READING[inst][g];
  const key = keyInfo(pick(cumulativeKeys(READING[inst], g)));
  const scale = spellScale(key.tonic, key.minor ? 'harmonic' : 'major').concat(key.minor ? spellScale(key.tonic, 'natural') : []);
  const low = Math.min(...tuningOf(inst).open);
  let pool;
  if (lv.notes) pool = lv.notes.filter(m => m >= low);
  else {
    // extra low strings (5- and 6-string bass, 7-string guitar) join in from Grade 2
    const lo = g >= 2 ? Math.min(lv.lo, low) : lv.lo;
    pool = [];
    for (let m = Math.max(lo, low); m <= lv.hi; m++) pool.push(m);
  }
  if (!pool.length) pool = [low + 7];
  const fits = pool.filter(m => scale.some(n => parseNote(n).pc === pc(m)));
  let midi = pick(fits.length ? fits : pool);
  let name = scale.find(n => parseNote(n).pc === pc(midi)) || 'C';
  if (lv.acc && Math.random() < 0.15) {
    const up = Math.random() < 0.5;
    const p = parseNote(name);
    if ((up && p.acc < 1) || (!up && p.acc > -1)) {
      const m2 = midi + (up ? 1 : -1);
      if (m2 >= (lv.lo ?? 40) && m2 <= (lv.hi ?? 84)) { midi = m2; name = LETTERS[p.letter] + ACC[p.acc + (up ? 1 : -1)]; }
    }
  }
  const written = midi + 12;
  const p = parseNote(name.replace('♮', ''));
  const q = noteFromStep(stepOf(name.replace('♮', ''), written), p.acc, inst === 'bass' ? 'bass' : 'treble', key);
  q.midi = midi; // sounding pitch
  return q;
}

// ---------- drawing ----------
// Bottom line of each stave, as a staff step (octave * 7 + letter): G2 bass, F3 alto, D3 tenor, E4 treble.
const REF = { treble: 30, bass: 18, alto: 24, tenor: 22 };
// Key-signature positions relative to the treble clef's (tenor sharps sit lower, as printed).
const KS = {
  treble: { sharp: T_SHARP, flat: T_FLAT },
  bass: { sharp: T_SHARP.map(x => x - 14), flat: T_FLAT.map(x => x - 14) },
  alto: { sharp: T_SHARP.map(x => x - 7), flat: T_FLAT.map(x => x - 7) },
  tenor: { sharp: [24, 28, 25, 29, 26, 30, 27], flat: T_FLAT.map(x => x - 7) },
};
const CLEF_NAME = { treble: 'Treble clef', bass: 'Bass clef', alto: 'Alto clef', tenor: 'Tenor clef', grand: 'Grand stave' };

function clefGlyph(clef, x0, bottom, gap) {
  // C clef: centred on the middle line (alto) or the 4th line (tenor)
  return clefG(clef, x0 + 4, bottom, gap);
}

// A curly brace joining the two staves of the grand stave.
function brace(x, y1, y2) {
  const m = (y1 + y2) / 2, h = y2 - y1;
  return `<path class="bracep" d="M${x + 6} ${y1} C${x - 2} ${y1 + h * 0.08} ${x + 4} ${m - h * 0.12} ${x - 4} ${m} C${x + 4} ${m + h * 0.12} ${x - 2} ${y2 - h * 0.08} ${x + 6} ${y2} C${x + 1} ${y2 - h * 0.1} ${x + 8} ${m + h * 0.1} ${x - 1} ${m} C${x + 8} ${m - h * 0.1} ${x + 1} ${y1 + h * 0.1} ${x + 6} ${y1}Z"/>`;
}

function oneStave(clef, top, x0, w, gap, sig, ksX) {
  const bottom = top + 4 * gap;
  const ref = REF[clef];
  const yOf = st => bottom - (st - ref) * gap / 2;
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="${x0}" x2="${w - 6}" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
  s += clefGlyph(clef, x0, bottom, gap);
  const sharps = sig.filter(a => a > 0).length, flats = sig.filter(a => a < 0).length;
  for (let i = 0; i < (sharps || flats); i++) {
    const st = KS[clef][sharps ? 'sharp' : 'flat'][i];
    s += accG(sharps ? 1 : -1, ksX + i * 11, yOf(st), gap * 0.85, 'acc');
  }
  return { s, yOf, ref, bottom };
}

function staffSvg(q, state = '') {
  const gap = 12, x0 = 10;
  const sig = q.key.keyAcc;
  const n = sig.filter(a => a !== 0).length;
  const ksX = x0 + (q.clef === 'grand' ? 62 : 50);
  const nx = ksX + n * 11 + 46;
  const w = nx + 50;
  let s = '', st;
  if (q.clef === 'grand') {
    const a = oneStave('treble', 70, x0 + 12, w, gap, sig, ksX);
    const b = oneStave('bass', 70 + 4 * gap + 72, x0 + 12, w, gap, sig, ksX);
    s += a.s + b.s;
    s += `<line x1="${x0 + 12}" x2="${x0 + 12}" y1="70" y2="${b.bottom}" class="sl"/>${brace(x0 + 4, 70, b.bottom)}`;
    st = q.staff === 'bass' ? b : a;
  } else {
    st = oneStave(q.clef, 56, x0, w, gap, sig, ksX);
    s += st.s;
  }
  const { yOf, ref } = st;
  const y = yOf(q.step), off = q.step - ref;
  for (let k = -2; k >= off; k -= 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  for (let k = 10; k <= off; k += 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  if (q.acc !== sig[q.step % 7]) s += accG(q.acc, nx - 25, y, gap, `acc ${state}`);
  const up = off < 4;
  s += `<line x1="${up ? nx + 7.5 : nx - 7.5}" x2="${up ? nx + 7.5 : nx - 7.5}" y1="${y}" y2="${up ? y - 36 : y + 36}" class="stem ${state}"/>`;
  s += `<ellipse cx="${nx}" cy="${y}" rx="8.5" ry="6" transform="rotate(-20 ${nx} ${y})" class="nh ${state}"/>`;
  const lo = q.clef === 'grand' ? 70 + 8 * gap + 72 : 56 + 4 * gap;
  const top = Math.min(q.clef === 'grand' ? 40 : 20, y - 50), bot = Math.max(lo + 40, y + 50);
  return `<svg class="staff" viewBox="0 ${top} ${w} ${bot - top}" style="max-width:${Math.round(w * 1.25)}px" role="img" aria-label="${CLEF_NAME[q.clef]}: a note">${s}</svg>`;
}

// ---------- free practice: any clef, ledger lines, accidentals, keys ----------
const freePrefs = () => (data.prefs.readFree ||= { clefs: ['treble', 'bass'], ledger: 2, acc: false, keys: false, exact: false });
const ALL_KEYS = ['C major', 'G major', 'D major', 'A major', 'E major', 'B major', 'F♯ major', 'F major', 'B♭ major', 'E♭ major', 'A♭ major', 'D♭ major', 'A minor', 'E minor', 'B minor', 'F♯ minor', 'C♯ minor', 'D minor', 'G minor', 'C minor', 'F minor'];
function freeQuestion() {
  const fp = freePrefs();
  const clef = pick(fp.clefs.length ? fp.clefs : ['treble']);
  const key = keyInfo(fp.keys ? pick(ALL_KEYS) : 'C major');
  let staff = clef, ref, lo, hi;
  if (clef === 'grand') {
    // from below the bass stave to above the treble stave; middle C can sit on either
    staff = Math.random() < 0.5 ? 'treble' : 'bass';
    ref = REF[staff];
    lo = staff === 'treble' ? 26 : ref - 2 * fp.ledger; // treble down to A3, bass from its ledger lines
    hi = staff === 'treble' ? ref + 8 + 2 * fp.ledger : 30; // bass up to E4
  } else {
    ref = REF[clef];
    lo = ref - 2 * fp.ledger - (fp.ledger ? 1 : 0);
    hi = ref + 8 + 2 * fp.ledger + (fp.ledger ? 1 : 0);
  }
  const step = lo + Math.floor(Math.random() * (hi - lo + 1));
  let acc = key.keyAcc[step % 7];
  if (fp.acc && Math.random() < 0.3) acc += acc >= 1 ? -1 : acc <= -1 ? 1 : (Math.random() < 0.5 ? 1 : -1);
  const q = noteFromStep(step, acc, clef, key);
  q.staff = staff;
  return q;
}

function answerArea() {
  if (S.inst === 'piano') {
    const marks = S.marks || new Map();
    const exact = S.free && freePrefs().exact;
    const [lo, hi] = exact ? [36, 95] : [48, 83];
    return `<div class="scroll kbwrap" data-sl="${exact ? 560 : 0}">${keyboard(lo, hi, marks, { names: exact, nameFn: m => (pc(m) === 0 ? 'C' + (Math.floor(m / 12) - 1) : '') })}</div>`;
  }
  const tn = tuningOf(S.inst);
  const tuning = tn.strings;
  const lv = READING[S.inst][S.g];
  const hi = lv.notes ? Math.max(...lv.notes) : lv.hi;
  const frets = Math.max(5 + tn.capo, Math.min(22, hi - tuning[tuning.length - 1]));
  const marks = [];
  for (let s = 0; s < tuning.length; s++) for (let f = tn.capo; f <= frets; f++) {
    const hit = S.hit && S.hit.s === s && S.hit.f === f;
    marks.push({ s, f, label: hit ? S.hit.label : '', cls: hit ? S.hit.cls : 'ghost' });
  }
  S.ghosts = marks;
  return `<div class="scroll">${fretboard(tuning, frets, marks, { capo: tn.capo })}</div>`;
}

const bestKey = () => (S.free ? S.inst + 'free' : S.inst + S.g);
const gradeWord = (inst, g) => (g === 0 ? 'Initial' : 'Grade ' + g);

// One record for each written note: instrument, stave, position and accidental.
const noteKey = q => `${S.inst}:${q.staff || q.clef}:${q.step}:${q.acc}`;
function weakNotes() {
  const CL = { treble: 'treble', bass: 'bass', alto: 'alto', tenor: 'tenor' };
  return Object.keys(data.readStats || {}).filter(k => k.startsWith(S.inst + ':')).map(k => ({ k, ...lately('readStats', k) })).filter(x => x.n >= 2 && x.ok / x.n < 0.7)
    .sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 5).map(x => { const [, c, step, acc] = x.k.split(':'); return `${LETTERS[step % 7]}${+acc ? ACC[acc] : ''}${Math.floor(step / 7)} (${CL[c] || c})`; });
}

// ---------- flow ----------
function newQ() {
  let q;
  // notes that went wrong lately come up more often
  const make = () => (S.free ? freeQuestion() : S.inst === 'piano' ? pianoQuestion(S.g) : frettedQuestion(S.inst, S.g));
  const pool = Array.from({ length: 6 }, make).filter(x => !S.q || x.midi !== S.q.midi);
  const ws = pool.map(x => { const l = lately('readStats', noteKey(x)); return l.n ? 0.4 + 4 * (1 - l.ok / l.n) : 1; });
  let r = Math.random() * ws.reduce((x, y) => x + y, 0);
  q = pool[ws.findIndex(w => (r -= w) <= 0)] || pool[0] || make();
  S.first = true;
  S.q = q;
  S.locked = false;
  S.marks = null;
  S.hit = null;
  S.shown = performance.now();
  draw();
}

function draw(state = '') {
  const el = S.root;
  el.querySelector('#r-q').innerHTML = staffSvg(S.q, state);
  el.querySelector('#r-key').textContent = `${S.free ? CLEF_NAME[S.q.clef] + ' · ' : ''}Key: ${S.q.key.name}`;
  el.querySelector('#r-ans').innerHTML = answerArea();
  el.querySelectorAll('#r-ans [data-sl]').forEach(x => { if (!x.dataset.done) { x.scrollLeft = +x.dataset.sl; } });
  el.querySelector('#r-right').textContent = S.right;
  el.querySelector('#r-wrong').textContent = S.wrong;
  el.querySelector('#r-streak').textContent = S.streak;
  el.querySelector('#r-best').textContent = data.reading[bestKey()] || 0;
  const weak = weakNotes();
  el.querySelector('#r-weak').textContent = weak.length ? `To work on: ${weak.join(', ')}. These come up more often.` : '';
}

function feedback(t, cls = '') {
  const f = S.root.querySelector('#r-fb');
  f.innerHTML = termHtml(t);
  f.className = 'feedback ' + cls;
}

function hint() {
  if (S.mode === 'mic') feedback(S.inst === 'piano' || S.free ? 'Play the note. Any octave counts.' : 'Play the note at the written pitch. Listening…');
  else feedback(S.inst === 'piano' ? (S.free && freePrefs().exact ? 'Tap the key at the written octave (middle C is C4).' : 'Tap the key. Any octave counts.') : S.free ? 'Tap the note anywhere on the neck. Any octave counts.' : 'Tap where you would play it. Any string counts.');
}

function answer(midi, where, fromMic) {
  if (S.locked) return;
  const q = S.q;
  const exact = S.free && freePrefs().exact && S.inst === 'piano';
  const ok = exact ? midi === q.midi : S.inst === 'piano' || S.free ? pc(midi) === pc(q.midi) : midi === q.midi;
  const flats = q.name.includes('♭') || q.key.keyAcc.some(a => a < 0);
  const nm = m => ['C', flats ? 'D♭' : 'C♯', 'D', flats ? 'E♭' : 'D♯', 'E', 'F', flats ? 'G♭' : 'F♯', 'G', flats ? 'A♭' : 'G♯', 'A', flats ? 'B♭' : 'A♯', 'B'][pc(m)];
  const shown = q.acc === q.key.keyAcc[q.step % 7] && q.acc ? `${q.name} (from the key signature)` : q.name;
  if (S.first && !(!ok && fromMic && performance.now() < S.cool)) { S.first = false; note('readStats', noteKey(q), ok); }
  if (ok) {
    S.locked = true;
    S.right++; S.streak++;
    if (S.streak > (data.reading[bestKey()] || 0)) { data.reading[bestKey()] = S.streak; save(); }
    feedback(`Yes, ${shown}.`, 'good');
    if (S.inst === 'piano') S.marks = new Map([[where ?? 60 + pc(midi), { cls: 'good', label: q.name }]]);
    else if (where) S.hit = { ...where, label: q.name, cls: 'good' };
    draw('good');
    if (!fromMic) tone(midiToFreq(q.midi), { voice: S.inst, dur: 1 });
    setTimeout(newQ, fromMic ? 900 : 800);
  } else {
    if (fromMic && performance.now() < S.cool) return;
    S.cool = performance.now() + 900;
    S.wrong++; S.streak = 0;
    let t = `That was {${nm(midi)}}.`;
    if (missedAccidental(pc(midi), q.step, q.acc)) t += ` The right letter, but look at the {${q.acc === q.key.keyAcc[q.step % 7] ? 'key signature' : 'accidental'}}.`;
    if ((S.inst !== 'piano' || exact) && pc(midi) === pc(q.midi)) t = `Right letter, wrong octave: it ${S.inst === 'piano' ? 'is' : 'sounds'} ${midi > q.midi ? 'lower' : 'higher'} than that.`;
    feedback(t + ' Try again.', 'bad');
    if (S.inst === 'piano') S.marks = new Map([[where ?? 60 + pc(midi), { cls: 'bad', label: nm(midi) }]]);
    else if (where) S.hit = { ...where, label: nm(midi), cls: 'bad' };
    draw();
  }
}

async function setMode(v) {
  S.mode = v;
  segSet(S.root.querySelector('#r-mode'), v);
  if (v === 'mic') {
    const stab = makeStabiliser(3);
    try {
      await listen(r => {
        const n = stab(r && r.clarity > 0.78 ? freqToMidi(r.freq) : null);
        if (n !== null) answer(n, null, true);
      }, { minF: listenFloor(S.inst), maxF: 2000 });
      hint();
    } catch (err) {
      feedback(micError(err), 'bad');
      S.mode = 'tap';
      segSet(S.root.querySelector('#r-mode'), 'tap');
    }
  } else { stopListening(); hint(); }
}

export function renderReading(el, inst, g) {
  const lv = READING[inst][g];
  const keys = cumulativeKeys(READING[inst], g);
  const fresh = lv.keys.length ? lv.keys : [];
  const keyText = fresh.length && g > 0 ? `New keys: ${fresh.join(', ')}, plus ${keys.length - fresh.length} from earlier grades.` : `Keys: ${keys.join(', ')}.`;
  const what = inst === 'piano'
    ? (lv.range === 'five' ? 'Five-finger positions in treble and bass clefs.' : lv.range === 'octave' ? 'One octave from the key note, both clefs.' : 'Both clefs, across the range of this grade.') + (lv.acc === 'chromatic' ? ' Includes accidentals.' : lv.acc === 'minor' ? ' Includes raised 6ths and 7ths in minor keys.' : '')
    : `${inst === 'guitar' ? 'Treble clef, sounding an octave lower than written' : 'Bass clef, sounding an octave lower than written'}. Range: ${lv.pos}${g >= 2 && Math.min(...tuningOf(inst).open) < (lv.lo ?? 99) ? ', plus your extra low string' : ''}. Tuning: ${tuningOf(inst).label}.${lv.acc ? ' Includes accidentals.' : ''}`;
  el.innerHTML = `<div class="card drill">
    <p class="small left">${esc(what)} ${esc(keyText)} ${inst === 'piano' ? 'Keys follow the ABRSM sight-reading table.' : 'Keys follow the Trinity sight-reading tables; the ranges are this app’s own steps.'}</p>
    <div class="seg small" id="r-kind"><button data-v="grade">${esc(gradeWord(inst, g))} reading</button><button data-v="free">Free practice</button></div>
    <div id="r-free" class="freeopts" hidden>
      <div class="chiprow">${['treble', 'bass', 'alto', 'tenor', 'grand'].map(c => `<label class="chipt"><input type="checkbox" data-clef="${c}"> ${CLEF_NAME[c]}</label>`).join('')}</div>
      <div class="optrow"><span>Ledger lines</span><div class="seg small" id="r-ledger"><button data-v="0">None</button><button data-v="1">1</button><button data-v="2">2</button><button data-v="3">3</button><button data-v="4">4</button></div></div>
      <div class="chiprow"><label class="chipt"><input type="checkbox" data-fo="acc"> Accidentals</label><label class="chipt"><input type="checkbox" data-fo="keys"> Key signatures</label>${inst === 'piano' ? '<label class="chipt"><input type="checkbox" data-fo="exact"> Exact octave</label>' : ''}</div>
    </div>
    <div class="drillhead"><b id="r-key"></b><div class="seg small" id="r-mode"><button data-v="tap" aria-pressed="true">Tap</button><button data-v="mic">Listen</button></div></div>
    <div id="r-q" class="question"></div>
    <p id="r-fb" class="feedback" role="status"></p>
    <div class="tally"><div><b id="r-right">0</b><span>right</span></div><div><b id="r-wrong">0</b><span>missed</span></div><div><b id="r-streak">0</b><span>in a row</span></div><div><b id="r-best">0</b><span>best run</span></div></div>
    <p id="r-weak" class="small"></p>
  </div>
  <div class="card kbcard"><div id="r-ans"></div></div>`;
  S = { root: el, inst, g, mode: 'tap', right: 0, wrong: 0, streak: 0, q: null, cool: 0, free: !!data.prefs.readFreeOn };
  const syncFree = () => {
    const fp = freePrefs();
    segSet(el.querySelector('#r-kind'), S.free ? 'free' : 'grade');
    el.querySelector('#r-free').hidden = !S.free;
    el.querySelectorAll('[data-clef]').forEach(x => { x.checked = fp.clefs.includes(x.dataset.clef); });
    el.querySelectorAll('[data-fo]').forEach(x => { x.checked = !!fp[x.dataset.fo]; });
    segSet(el.querySelector('#r-ledger'), fp.ledger);
  };
  el.querySelector('#r-kind').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    S.free = data.prefs.readFreeOn = b.dataset.v === 'free'; save();
    S.right = S.wrong = S.streak = 0; syncFree(); newQ(); hint();
  });
  el.querySelector('#r-free').addEventListener('change', e => {
    const fp = freePrefs();
    if (e.target.dataset.clef) {
      const c = e.target.dataset.clef;
      fp.clefs = e.target.checked ? [...new Set([...fp.clefs, c])] : fp.clefs.filter(x => x !== c);
      if (!fp.clefs.length) { fp.clefs = [c]; e.target.checked = true; }
    } else if (e.target.dataset.fo) fp[e.target.dataset.fo] = e.target.checked;
    save(); newQ(); hint();
  });
  el.querySelector('#r-ledger').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; freePrefs().ledger = +b.dataset.v; save(); syncFree(); newQ(); });
  syncFree();
  el.querySelector('#r-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== S.mode) setMode(b.dataset.v); });
  el.querySelector('#r-ans').addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-midi]');
    if (!k) return;
    e.preventDefault();
    const m = +k.dataset.midi;
    if (S.mode === 'mic') { tone(midiToFreq(m), { voice: S.inst, dur: 0.8 }); return; }
    if (S.inst === 'piano') answer(m, m);
    else {
      const idx = [...k.parentNode.querySelectorAll('.dot')].indexOf(k);
      const g = S.ghosts[idx];
      answer(m, { s: g.s, f: g.f });
    }
  });
  newQ();
  hint();
}

export function leaveReading() {
  if (S && S.mode === 'mic') stopListening();
  S = null;
}
