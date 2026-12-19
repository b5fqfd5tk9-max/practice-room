// SVG drawings: piano keyboard, staff, fretboard and chord boxes.

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BLACK = [1, 3, 6, 8, 10];
const isBlack = m => BLACK.includes(((m % 12) + 12) % 12);

// marks: Map(midi -> {label, cls}) ; cls: 'root' | 'on' | 'good' | 'bad'
export function keyboard(lo, hi, marks = new Map(), { names = false, nameFn = null } = {}) {
  const W = 40, H = 170, BW = 26, BH = 104;
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const xOf = new Map();
  whites.forEach((m, i) => xOf.set(m, i * W));
  let w = '', b = '';
  for (const m of whites) {
    const x = xOf.get(m), mk = marks.get(m);
    w += `<rect data-midi="${m}" x="${x + 1}" y="1" width="${W - 2}" height="${H - 2}" rx="5" class="wk ${mk ? 'k-' + mk.cls : ''}"/>`;
    const lab = mk?.label ?? (names && nameFn ? nameFn(m) : '');
    if (lab) w += `<text x="${x + W / 2}" y="${H - 14}" class="kl ${mk ? 'kl-' + mk.cls : ''}">${esc(lab)}</text>`;
  }
  for (let m = lo; m <= hi; m++) {
    if (!isBlack(m) || !xOf.has(m - 1)) continue;
    const x = xOf.get(m - 1) + W - BW / 2, mk = marks.get(m);
    b += `<rect data-midi="${m}" x="${x}" y="1" width="${BW}" height="${BH}" rx="4" class="bk ${mk ? 'k-' + mk.cls : ''}"/>`;
    const lab = mk?.label ?? (names && nameFn ? nameFn(m) : '');
    if (lab) b += `<text x="${x + BW / 2}" y="${BH - 12}" class="kl kl-b ${mk ? 'kl-' + mk.cls : ''}">${esc(lab)}</text>`;
  }
  const width = whites.length * W;
  return `<svg class="kb" viewBox="0 0 ${width} ${H}" role="group" aria-label="Piano keyboard">${w}${b}</svg>`;
}

// note: {step, acc, clef} where step = octave*7 + letter (C=0 .. B=6)
export function staff(note, state = '') {
  const gap = 12, bottom = 104, x0 = 12, w = 240;
  const ref = note.clef === 'bass' ? 18 : 30; // G2 or E4 on the bottom line
  const yOf = s => bottom - (s - ref) * gap / 2;
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="${x0}" x2="${w - 8}" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
  s += note.clef === 'bass'
    ? `<text x="${x0 + 4}" y="${bottom - 3 * gap + 1}" class="clef cb">𝄢</text>`
    : `<text x="${x0 + 2}" y="${bottom - gap + 1}" class="clef ct">𝄞</text>`;
  const nx = 150, y = yOf(note.step), off = note.step - ref;
  for (let k = -2; k >= off; k -= 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  for (let k = 10; k <= off; k += 2) s += `<line x1="${nx - 16}" x2="${nx + 16}" y1="${yOf(ref + k)}" y2="${yOf(ref + k)}" class="sl"/>`;
  if (note.acc) s += `<text x="${nx - 28}" y="${y + 7}" class="acc">${note.acc > 0 ? '♯' : '♭'}</text>`;
  const up = off < 4;
  s += `<line x1="${up ? nx + 7.5 : nx - 7.5}" x2="${up ? nx + 7.5 : nx - 7.5}" y1="${y}" y2="${up ? y - 36 : y + 36}" class="stem ${state}"/>`;
  s += `<ellipse cx="${nx}" cy="${y}" rx="8.5" ry="6" transform="rotate(-20 ${nx} ${y})" class="nh ${state}"/>`;
  return `<svg class="staff" viewBox="0 18 ${w} 136" role="img" aria-label="Note on the staff">${s}</svg>`;
}

// tuning: low string first. marks: array of {s, f, label, cls}
export function fretboard(tuning, frets, marks, { capo = 0 } = {}) {
  const n = tuning.length, sp = 26, top = 24, fw = 56, nut = 40;
  const H = top * 2 + sp * (n - 1), W = nut + fw * frets + 12;
  const xF = f => (f === 0 ? nut / 2 : nut + fw * (f - 0.5));
  const yS = s => top + sp * (n - 1 - s); // high string on top, like tab
  let g = `<rect x="${nut}" y="${top - 6}" width="${fw * frets}" height="${sp * (n - 1) + 12}" class="fb"/>`;
  for (const f of [3, 5, 7, 9, 15, 17]) if (f <= frets) g += `<circle cx="${nut + fw * (f - 0.5)}" cy="${top + sp * (n - 1) / 2}" r="5" class="inlay"/>`;
  if (frets >= 12) for (const d of [-1, 1]) g += `<circle cx="${nut + fw * 11.5}" cy="${top + sp * (n - 1) / 2 + d * sp}" r="5" class="inlay"/>`;
  for (let f = 0; f <= frets; f++) g += `<line x1="${nut + fw * f}" x2="${nut + fw * f}" y1="${top - 6}" y2="${top + sp * (n - 1) + 6}" class="${f === 0 ? 'nut' : 'fret'}"/>`;
  for (let s = 0; s < n; s++) g += `<line x1="${nut}" x2="${W - 12}" y1="${yS(s)}" y2="${yS(s)}" class="str" stroke-width="${1 + (n - 1 - s) * (n > 6 ? 0.3 : 0.35) + (n <= 6 && tuning[0] < 36 ? 0.6 : 0)}"/>`;
  for (let f = 1; f <= frets; f++) if ([3, 5, 7, 9, 12, 15].includes(f)) g += `<text x="${xF(f)}" y="${H - 2}" class="fnum">${f}</text>`;
  if (capo > 0) g += `<rect x="${nut + fw * (capo - 1) + fw * 0.68}" y="${top - 10}" width="9" height="${sp * (n - 1) + 20}" rx="4" class="capo"/>`;
  for (const m of marks) {
    g += `<g class="dot ${m.cls}" data-midi="${tuning[m.s] + m.f}"><circle cx="${xF(m.f)}" cy="${yS(m.s)}" r="11"/><text x="${xF(m.f)}" y="${yS(m.s) + 4.5}">${esc(m.label)}</text></g>`;
  }
  return `<svg class="fbd" viewBox="0 0 ${W} ${H}" style="min-width:${W}px" role="img" aria-label="Fretboard">${g}</svg>`;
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
