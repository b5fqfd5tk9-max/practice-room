// The fretboards to choose from, drawn here. Each has its own wood, fret markers and strings; the notes on top are the same on all.
// The vine is this app's own drawing.
import { data, save } from './store.js';

export const BOARDS = { rosewood: 'Rosewood', maple: 'Maple', ebony: 'Ebony', vine: 'Vine inlay', navy: 'Navy' };
export const LENGTHS = [20, 21, 22, 24];
const kindOf = inst => (inst === 'bass' ? 'bass' : 'guitar');
const own = (k, inst, usual) => (data.prefs[k] || {})[kindOf(inst)] ?? usual;
const keep = (k, inst, v) => { (data.prefs[k] ||= {})[kindOf(inst)] = v; save(); };
export const boardOf = inst => (BOARDS[own('board', inst)] ? own('board', inst) : 'rosewood');
export const setBoard = (inst, v) => keep('board', inst, v);
// How many frets the neck has: the owner's guitars have 24 and basses 20.
export const neckLen = inst => (LENGTHS.includes(+own('neckLen', inst)) ? +own('neckLen', inst) : kindOf(inst) === 'bass' ? 20 : 24);
export const setNeckLen = (inst, v) => keep('neckLen', inst, +v);

// The strings to practise, kept for each number of strings: positions counted from the lowest. All of them when none is chosen.
export function stringsOf(inst, n) {
  const on = ((data.prefs.strings || {})[kindOf(inst) + n] || []).filter(i => i >= 0 && i < n);
  return on.length ? on : [...Array(n).keys()];
}
export function setStrings(inst, n, on) { (data.prefs.strings ||= {})[kindOf(inst) + n] = on.length === n ? [] : [...on].sort((a, b) => a - b); save(); }

// How much of the neck the note-reading page shows.
export const rangeOf = inst => own('neckRange', inst, 'auto');
export const setRange = (inst, v) => keep('neckRange', inst, v);
export const rangeNames = inst => ({ auto: 'To suit the notes', 5: '0 to 5', 12: '0 to 12', up: `12 to ${neckLen(inst)}`, all: `0 to ${neckLen(inst)}` });

const LOOK = {
  rosewood: { base: ['#5b3728', '#46281c'], grain: '#2a150d', light: '#7a4e39' },
  maple: { base: ['#ecc98f', '#ddb272'], grain: '#b9853f', light: '#f8e2b6' },
  ebony: { base: ['#2b292c', '#1b1a1d'], grain: '#0c0b0d', light: '#48444a' },
  vine: { base: ['#2b2424', '#1c1718'], grain: '#0d0a0a', light: '#453a39' },
};
const MARKS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const N = n => Math.round(n * 10) / 10;
let made = 0;

function leaf(x, y, len, turn, fill) {
  const w = len * 0.42;
  return `<path transform="translate(${N(x)} ${N(y)}) rotate(${N(turn)})" d="M0 0C${N(len * 0.25)} ${N(-w)} ${N(len * 0.75)} ${N(-w)} ${N(len)} 0C${N(len * 0.7)} ${N(w * 0.7)} ${N(len * 0.25)} ${N(w * 0.6)} 0 0Z" fill="${fill}"/>`;
}
function flower(x, y, r, id) {
  let s = '';
  for (let k = 0; k < 5; k++) { const a = (k * 72 - 90) * Math.PI / 180; s += `<ellipse cx="${N(x + Math.cos(a) * r * 0.62)}" cy="${N(y + Math.sin(a) * r * 0.62)}" rx="${N(r * 0.52)}" ry="${N(r * 0.36)}" transform="rotate(${k * 72 - 90} ${N(x + Math.cos(a) * r * 0.62)} ${N(y + Math.sin(a) * r * 0.62)})" fill="url(#${id}p)"/>`; }
  return s + `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r * 0.24)}" fill="#d9a441"/>`;
}

// x of the left edge, the width of a fret, the first and last fret drawn, the top and the height of the wood
export function wood(kind, { x, fw, first, last, y, h }) {
  const at = f => x + fw * (f - Math.max(1, first) + 0.5), w = fw * (last - Math.max(1, first) + 1), mid = y + h / 2;
  const marks = MARKS.filter(f => f >= Math.max(1, first) && f <= last), L = LOOK[kind], id = 'fw' + ++made;
  const dots = cls => marks.map(f => (f % 12 ? [0] : [-1, 1]).map(d => `<circle cx="${at(f)}" cy="${mid + d * h * 0.24}" r="5.5" class="${cls}"/>`).join('')).join('');
  if (!L) return `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="fb"/>${dots('inlay')}`;
  let s = `<defs><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.base[0]}"/><stop offset="1" stop-color="${L.base[1]}"/></linearGradient><clipPath id="${id}c"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
    <linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7ef"/><stop offset="0.45" stop-color="#a9ddd3"/><stop offset="0.75" stop-color="#d9c3e6"/><stop offset="1" stop-color="#eef3e4"/></linearGradient></defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}b)"/><g clip-path="url(#${id}c)" fill="none">`;
  // the grain: long, slightly bent lines, always in the same places
  for (let k = 0; k < 15; k++) {
    const r = n => { const v = Math.sin((k + 1) * n) * 43758.5; return v - Math.floor(v); }, yy = y + h * ((k + r(12.9)) / 15), b = (r(78.2) - 0.5) * 9;
    s += `<path d="M${x} ${N(yy)}C${N(x + w * 0.3)} ${N(yy + b)} ${N(x + w * 0.6)} ${N(yy - b)} ${N(x + w)} ${N(yy + b / 2)}" stroke="${k % 4 ? L.grain : L.light}" stroke-width="${N(0.6 + r(39.4) * 1.6)}" opacity="${N(0.25 + r(4.1) * 0.3)}"/>`;
  }
  if (kind === 'vine') {
    // one stem along the neck, a leaf on each side as it bends, and flowers where the usual markers are
    const wave = fw * 4, sy = px => mid + Math.sin((px - x) / wave * 2 * Math.PI + 0.6) * h * 0.2, green = ['#7fae8e', '#5f9480', '#a5c7a2'];
    let d = '';
    for (let px = x; px <= x + w; px += 8) d += `${d ? 'L' : 'M'}${N(px)} ${N(sy(px))}`;
    s += `<path d="${d}" stroke="#8fb79a" stroke-width="2.6" stroke-linecap="round"/>`;
    for (let k = 0, px = x + fw * 0.22; px < x + w; k++, px += fw * 0.5) {
      const up = k % 2 ? 1 : -1, y0 = sy(px);
      if (k % 5 === 3) { const c = up * h * 0.16; s += `<path d="M${N(px)} ${N(y0)}q${N(fw * 0.16)} ${N(c)} ${N(fw * 0.32)} ${N(c * 1.1)}q${N(fw * 0.14)} 0 ${N(fw * 0.1)} ${N(-c * 0.4)}q${N(-fw * 0.06)} ${N(-c * 0.2)} ${N(-fw * 0.09)} ${N(c * 0.1)}" stroke="#8fb79a" stroke-width="1.5" stroke-linecap="round"/>`; }
      else s += leaf(px, y0, 15 + (k * 7) % 6, up * (38 + (k * 13) % 25), k % 3 ? green[k % 3] : `url(#${id}p)`);
    }
    for (const f of marks) for (const o of f % 12 ? [0] : [-1, 1]) s += flower(at(f), f % 12 ? mid : mid + o * h * 0.26, 11, id);
  }
  return `${s}</g>${kind === 'vine' ? '' : dots(kind === 'maple' ? 'inlay dark' : 'inlay pearl')}`;
}
