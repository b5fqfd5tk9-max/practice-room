// SVG drawings: piano keyboard, staff, fretboard and chord boxes.
import { clef as clefG, acc as accG } from './glyphs.js';
import { boardOf, wood } from './wood.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BLACK = [1, 3, 6, 8, 10];
const isBlack = m => BLACK.includes(((m % 12) + 12) % 12);

// The keyboard that holds these two pitches, from a C or an F up to a B or an E.
export function keySpan(lo, hi) {
  while (![0, 5].includes(lo % 12)) lo--;
  while (![4, 11].includes(hi % 12)) hi++;
  return [lo, hi];
}

// marks: Map(midi -> {label, cls}) ; cls: 'root' | 'on' | 'good' | 'bad'
export function keyboard(lo, hi, marks = new Map(), { names = false, nameFn = null, fingers = null, fingersBelow = null } = {}) {
  const W = 40, BW = 26, TOP = fingers ? 22 : 0, BOT = fingersBelow ? 22 : 0, H = 170 + TOP, BH = 104 + TOP;
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const xOf = new Map();
  whites.forEach((m, i) => xOf.set(m, i * W));
  let w = '', b = '';
  for (const m of whites) {
    const x = xOf.get(m), mk = marks.get(m);
    w += `<rect data-midi="${m}" x="${x + 1}" y="${TOP + 1}" width="${W - 2}" height="${H - TOP - 2}" rx="5" class="wk ${mk ? 'k-' + mk.cls : ''}"/>`;
    if (fingers?.has(m)) w += `<text x="${x + W / 2}" y="16" class="kf">${esc(fingers.get(m))}</text>`;
    if (fingersBelow?.has(m)) w += `<text x="${x + W / 2}" y="${H + 16}" class="kf kf-l">${esc(fingersBelow.get(m))}</text>`;
    const lab = mk?.label ?? (names && nameFn ? nameFn(m) : '');
    if (lab) w += `<text x="${x + W / 2}" y="${H - 14}" class="kl ${mk ? 'kl-' + mk.cls : ''}">${esc(lab)}</text>`;
  }
  for (let m = lo; m <= hi; m++) {
    if (!isBlack(m) || !xOf.has(m - 1)) continue;
    const x = xOf.get(m - 1) + W - BW / 2, mk = marks.get(m);
    b += `<rect data-midi="${m}" x="${x}" y="${TOP + 1}" width="${BW}" height="${BH - TOP}" rx="4" class="bk ${mk ? 'k-' + mk.cls : ''}"/>`;
    if (fingers?.has(m)) b += `<text x="${x + BW / 2}" y="16" class="kf kf-b">${esc(fingers.get(m))}</text>`;
    if (fingersBelow?.has(m)) b += `<text x="${x + BW / 2}" y="${H + 16}" class="kf kf-l kf-b">${esc(fingersBelow.get(m))}</text>`;
    const lab = mk?.label ?? (names && nameFn ? nameFn(m) : '');
    if (lab) b += `<text x="${x + BW / 2}" y="${BH - 12}" class="kl kl-b ${mk ? 'kl-' + mk.cls : ''}">${esc(lab)}</text>`;
  }
  const width = whites.length * W;
  return `<svg class="kb" viewBox="0 0 ${width} ${H + BOT}" ${whites.length > 15 ? `style="min-width:${whites.length * 30}px"` : ''} role="group" aria-label="Piano keyboard">${w}${b}</svg>`;
}

// note: {step, acc, clef} where step = octave*7 + letter (C=0 .. B=6)
export function staff(note, state = '') {
  const gap = 12, bottom = 104, x0 = 12, w = 240;
  const ref = note.clef === 'bass' ? 18 : 30; // G2 or E4 on the bottom line
  const yOf = s => bottom - (s - ref) * gap / 2;
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="${x0}" x2="${w - 8}" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
  s += clefG(note.clef, x0 + 3, bottom, gap);
  const nx = 150, y = yOf(note.step), off = note.step - ref;
  for (let k = -2; k >= off; k -= 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  for (let k = 10; k <= off; k += 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  if (note.acc) s += accG(note.acc > 0 ? 1 : -1, nx - 26, y, gap, 'acc');
  const up = off < 4;
  s += `<line x1="${up ? nx + 7.5 : nx - 7.5}" x2="${up ? nx + 7.5 : nx - 7.5}" y1="${y}" y2="${up ? y - 36 : y + 36}" class="stem ${state}"/>`;
  s += `<ellipse cx="${nx}" cy="${y}" rx="8.5" ry="6" transform="rotate(-20 ${nx} ${y})" class="nh ${state}"/>`;
  return `<svg class="staff" viewBox="0 18 ${w} 136" role="img" aria-label="Note on the staff">${s}</svg>`;
}

// tuning: low string first. marks: array of {s, f, label, cls}
// from: first fret drawn (0 = from the nut). Frets are counted from the nut.
export function fretboard(tuning, frets, marks, { capo = 0, from = 0, names = null, board = '', only = null } = {}) {
  // only: the strings in use; the others are faint
  const faint = s => (only && !only.includes(s) ? ' faint' : '');
  const look = board || boardOf(Math.max(...tuning) < 52 ? 'bass' : 'guitar');
  const n = tuning.length, sp = 26, top = 24, fw = 56, nut = names ? 58 : 40;
  const first = Math.max(0, from), cols = frets - first + (first ? 1 : 0);
  const H = top * 2 + sp * (n - 1), W = nut + fw * cols + 12;
  // x of the middle of fret f (f = 0: open, left of the nut)
  const xF = f => (f === 0 ? nut - 20 : nut + fw * (f - (first ? first - 1 : 0) - 0.5));
  const xLine = f => nut + fw * (f - (first ? first - 1 : 0));
  const yS = s => top + sp * (n - 1 - s); // high string on top, like tab
  const lastF = frets, H2 = sp * (n - 1) + 12;
  let g = wood(look, { x: nut, fw, first, last: lastF, y: top - 6, h: H2 });
  for (let f = first ? first - 1 : 0; f <= lastF; f++) g += `<line x1="${xLine(f)}" x2="${xLine(f)}" y1="${top - 6}" y2="${top + sp * (n - 1) + 6}" class="${f === 0 ? 'nut' : 'fret'}"/>`;
  for (let s = 0; s < n; s++) g += `<line x1="${nut}" x2="${W - 12}" y1="${yS(s)}" y2="${yS(s)}" class="str${faint(s)}" stroke-width="${1 + (n - 1 - s) * (n > 6 ? 0.3 : 0.35) + (n <= 6 && tuning[0] < 36 ? 0.6 : 0)}"/>`;
  if (names) for (let s = 0; s < n; s++) g += `<text x="12" y="${yS(s) + 4}" class="sname${faint(s)}">${esc(names[s])}</text>`;
  for (let f = Math.max(1, first); f <= lastF; f++) if (first || [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f)) g += `<text x="${xF(f)}" y="${H - 2}" class="fnum">${f}</text>`;
  if (capo > 0 && capo >= first) g += `<rect x="${xLine(capo - 1) + fw * 0.68}" y="${top - 10}" width="9" height="${sp * (n - 1) + 20}" rx="4" class="capo"/>`;
  let side = false;
  for (const m of marks) {
    // an open string is beside the nut, whichever frets are drawn; with a capo it is the capo's own fret
    const open = m.f === 0 || (m.f === capo && capo > 0);
    if (m.f < first && !open) continue;
    const beside = m.f === 0 || (open && first > capo), x = beside ? nut - 20 : xF(m.f);
    if (beside) side = true;
    g += `<g class="dot ${m.cls || ''}${open ? ' f0' : ''}${beside ? ' off-wood' : ''}" data-midi="${tuning[m.s] + m.f}" data-sf="${m.s}:${m.f}"><circle cx="${x}" cy="${yS(m.s)}" r="11"/><text x="${x}" y="${yS(m.s) + 4.5}">${esc(m.label ?? '')}</text></g>`;
  }
  if (side) g += `<text x="${nut - 20}" y="${H - 2}" class="fnum">0</text>`;
  return `<svg class="fbd b-${look}" viewBox="0 0 ${W} ${H}" style="min-width:${Math.min(W, 1400)}px" role="img" aria-label="Fretboard">${g}</svg>`;
}

// TAB: string lines with the fret number of each note in order. names: string names, low first.
// placed: [{s, f}], above: optional text over each note (degree, finger or name).
export function tab(names, placed, above = null) {
  const n = names.length, sp = 16, top = above ? 34 : 14, step = 28, x0 = 30;
  const W = x0 + step * placed.length + 10, H = top + sp * (n - 1) + 14;
  const yS = s => top + sp * (n - 1 - s);
  let g = '';
  for (let s = 0; s < n; s++) {
    g += `<line x1="${x0 - 6}" x2="${W - 4}" y1="${yS(s)}" y2="${yS(s)}" class="tabl"/>`;
    g += `<text x="10" y="${yS(s) + 4}" class="tabs-n">${esc(names[s])}</text>`;
  }
  placed.forEach((p, i) => {
    const x = x0 + step * i + step / 2;
    g += `<g data-k="${i}"><rect x="${x - 9}" y="${yS(p.s) - 7}" width="18" height="14" class="tabbg"/><text x="${x}" y="${yS(p.s) + 4.5}" class="tabf">${p.f}</text>`;
    if (above) g += `<text x="${x}" y="16" class="tabup ${p.cls || ''}">${esc(above[i] ?? '')}</text>`;
    g += '</g>';
  });
  return `<svg class="tab" viewBox="0 0 ${W} ${H}" style="min-width:${W}px" role="img" aria-label="Tab">${g}</svg>`;
}

// A run of notes on a stave (or the grand stave), with optional finger numbers.
// parts: [{clef: 'treble'|'bass', notes: [{step, acc, midi}], fingers: [..], cls: [..]}]
export function runStave(parts, { gap = 10 } = {}) {
  const len = Math.max(...parts.map(p => p.notes.length));
  const step = 30, x0 = 56, w = x0 + step * len + 20;
  const staffH = gap * 4;
  const block = staffH + gap * 10; // room for ledger lines and fingers
  let s = '';
  parts.forEach((part, pi) => {
    const bottom = gap * 6 + pi * block + staffH;
    const ref = part.clef === 'bass' ? 18 : 30;
    const yOf = st => bottom - (st - ref) * gap / 2;
    for (let i = 0; i < 5; i++) s += `<line x1="8" x2="${w - 8}" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
    s += clefG(part.clef, 12, bottom, gap);
    part.notes.forEach((nt, i) => {
      const x = x0 + step * i + step / 2, y = yOf(nt.step), off = nt.step - ref;
      for (let k = -2; k >= off; k -= 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
      for (let k = 10; k <= off; k += 2) s += `<line x1="${x - 11}" x2="${x + 11}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
      if (nt.acc) s += accG(nt.acc, x - 14, y, gap * 0.85, 'acc');
      s += `<g data-k="${i}" data-midi="${nt.midi}" class="sn ${part.cls?.[i] || ''}"><ellipse cx="${x}" cy="${y}" rx="${gap * 0.62}" ry="${gap * 0.44}" transform="rotate(-20 ${x} ${y})" class="nh"/></g>`;
      const f = part.fingers?.[i];
      if (f !== undefined && f !== '') {
        const fy = part.clef === 'bass' ? Math.max(bottom + gap * 1.6, y + gap * 1.8) : Math.min(bottom - staffH - gap * 0.9, y - gap * 1.3);
        s += `<text x="${x}" y="${fy}" class="fing-n">${esc(f)}</text>`;
      }
    });
  });
  const H = gap * 6 + parts.length * block - gap * 4;
  return `<svg class="runstave" viewBox="0 0 ${w} ${H}" style="min-width:${w}px" role="img" aria-label="The notes on the stave">${s}</svg>`;
}

// frets: low string first, null = muted. labels: per-string text under the box.
export function chordBox(frets, labels = []) {
  const n = frets.length, sp = 20, fh = 26, x0 = 22, y0 = 30, rows = 5;
  const played = frets.filter(f => f !== null && f > 0);
  const maxF = Math.max(0, ...played);
  const start = maxF <= rows ? 1 : Math.min(...played);
  let g = '';
  if (start === 1) g += `<rect x="${x0 - 1}" y="${y0 - 5}" width="${sp * (n - 1) + 2}" height="5" class="nutb"/>`;
  else g += `<text x="${x0 - 8}" y="${y0 + fh / 2 + 5}" class="bfret">${start}</text>`;
  for (let r = 0; r <= rows; r++) g += `<line x1="${x0}" x2="${x0 + sp * (n - 1)}" y1="${y0 + r * fh}" y2="${y0 + r * fh}" class="fret"/>`;
  for (let s = 0; s < n; s++) g += `<line x1="${x0 + s * sp}" x2="${x0 + s * sp}" y1="${y0}" y2="${y0 + rows * fh}" class="str"/>`;
  frets.forEach((f, s) => {
    const x = x0 + s * sp;
    if (f === null) g += `<text x="${x}" y="${y0 - 10}" class="ox">×</text>`;
    else if (f === 0) g += `<circle cx="${x}" cy="${y0 - 14}" r="5" class="open"/>`;
    else g += `<circle cx="${x}" cy="${y0 + (f - start + 0.5) * fh}" r="8" class="fing"/>`;
    if (labels[s]) g += `<text x="${x}" y="${y0 + rows * fh + 18}" class="slab">${esc(labels[s])}</text>`;
  });
  return `<svg class="cbox" viewBox="0 0 ${x0 * 2 + sp * (n - 1)} ${y0 + rows * fh + 26}" role="img" aria-label="Chord diagram">${g}</svg>`;
}

export { esc };
