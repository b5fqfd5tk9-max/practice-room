// Choosing the fretboard, the number of frets and the strings to practise. The choices themselves are kept in js/wood.js.
import { fretboard } from './draw.js';
import { tuningOf } from './tuning.js';
import { openSheet } from './ui.js';
import { BOARDS, LENGTHS, boardOf, setBoard, neckLen, setNeckLen, stringsOf, setStrings } from './wood.js';

const NAME = { guitar: 'guitar', bass: 'bass' };

export function neckPicker(inst) {
  const t = tuningOf(inst);
  return `<div class="boards-h"><h2>Your ${NAME[inst]} neck</h2><div class="optrow"><span>Frets</span><div class="seg small">${LENGTHS.map(n => `<button data-len="${n}" data-for="${inst}" aria-pressed="${n === neckLen(inst)}">${n}</button>`).join('')}</div></div></div>
    <div class="boardpick" role="radiogroup" aria-label="Fretboard">${Object.entries(BOARDS).map(([k, v]) => `<button data-board="${k}" data-for="${inst}" role="radio" aria-checked="${k === boardOf(inst)}">${fretboard(t.strings, 5, [], { board: k }).replace('class="fbd ', 'class="fbs ').replace(/min-width:\d+px/, '')}<span>${v}</span></button>`).join('')}</div>`;
}

// A row of strings, lowest first, for the exercises that ask for notes. All of them are used until one is chosen.
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'];
export function stringPicker(inst) {
  const names = tuningOf(inst).notes.split(' '), n = names.length, on = stringsOf(inst, n), all = on.length === n;
  return `<div class="strpick" role="group" aria-label="Strings to practise"><span>Strings</span><button data-str="all" aria-pressed="${all}">All</button>${names.map((x, i) => `<button data-str="${i}" aria-pressed="${!all && on.includes(i)}" aria-label="${x} string, ${ORD[n - 1 - i]}" title="${x} string (${ORD[n - 1 - i]})">${x}</button>`).join('')}</div>`;
}
// The first string pressed is practised alone; the next ones join it, and pressing one again takes it out.
export function pressString(inst, v) {
  const n = tuningOf(inst).strings.length, on = stringsOf(inst, n), i = +v;
  setStrings(inst, n, v === 'all' ? [] : on.length === n ? [i] : on.includes(i) ? on.filter(x => x !== i) : [...on, i]);
}
// The chosen strings in words, or '' for all of them.
export function stringWords(inst) {
  const names = tuningOf(inst).notes.split(' '), n = names.length, on = stringsOf(inst, n);
  if (on.length === n) return '';
  const w = on.map(i => (names.filter(x => x === names[i]).length > 1 ? `${i === n - 1 ? 'high' : i ? ORD[n - 1 - i] : 'low'} ${names[i]}` : names[i]));
  return `${w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]} string${w.length > 1 ? 's' : ''}`;
}

export function initNecks() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-neck], [data-board], [data-len]');
    if (!b) return;
    if (b.dataset.neck) { openSheet(`<div class="necksheet">${neckPicker(b.dataset.neck)}<p class="small">Used wherever the app draws a ${NAME[b.dataset.neck]} neck.</p></div>`); return; }
    const inst = b.dataset.for;
    if (b.dataset.board) setBoard(inst, b.dataset.board); else setNeckLen(inst, b.dataset.len);
    for (const x of document.querySelectorAll(`[data-board][data-for=${inst}]`)) x.setAttribute('aria-checked', x.dataset.board === boardOf(inst));
    for (const x of document.querySelectorAll(`[data-len][data-for=${inst}]`)) x.setAttribute('aria-pressed', +x.dataset.len === neckLen(inst));
    document.dispatchEvent(new CustomEvent('neckchange', { detail: { inst, frets: !!b.dataset.len } }));
  });
}
