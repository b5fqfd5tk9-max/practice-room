// On a computer nothing scrolls: every page is made to fit the window. In order: drawings (keyboards, necks, staves) take the
// height that is left; then the page is laid out in columns; and what still does not fit goes on a second page, with ‹ › at the top.
// It only sets classes, heights and a sideways position, so the page code stays the same. Phones are left alone.

const $ = id => document.getElementById(id);
const wide = matchMedia('(min-width: 1024px) and (min-height: 560px)');
// The part of each view that can be laid out in columns: the first one on show is used.
const FLOWS = ['#g-plan', '#g-pieces', '#mk-body', '#g-rbody', '#g-body', '.thpractice', '.thgrid', '#v-theory', '#t-flow', '#v-settings', '#v-aural', '#v-explore > .view:not([hidden])', '#v-tools > .view:not([hidden])'];
const BOARDS = 'svg.kb, svg.fbd, svg.tab, svg.runstave, svg.staff, .scorewrap svg, svg.tstave, svg.cbox';
// Largest and smallest scale of each kind of drawing, against its own drawn size.
const SIZE = { fbd: [1.9, 0.95], kb: [1.7, 0.62], tab: [1.15, 0.8], runstave: [1.25, 0.72], staff: [1.25, 0.8], cbox: [1, 0.8] };
const GAP = 16;

let page = null, sheet = null, touched = null, queued = false, busy = false, logAt = 0;
const shown = e => !!e && e.getClientRects().length > 0;

function pager(host, id) {
  let p = $(id);
  if (!p) {
    p = document.createElement('div');
    p.id = id; p.className = 'pager'; p.hidden = true;
    p.innerHTML = '<button type="button" data-pg="-1" aria-label="Previous page">‹</button><span aria-live="polite"></span><button type="button" data-pg="1" aria-label="Next page">›</button>';
    p.addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (b) turn(id === 'pager-sheet' ? sheet : page, +b.dataset.pg); });
    host.append(p);
  }
  return p;
}
const label = (p, at, n) => { p.hidden = n < 2; p.querySelector('span').textContent = `Page ${at + 1} of ${n}`; p.children[0].disabled = at <= 0; p.children[2].disabled = at >= n - 1; };

// ---------- drawings ----------
function boards(root) {
  return [...root.querySelectorAll(BOARDS)].filter(shown).map(el => {
    el.style.height = ''; el.style.maxHeight = '';
    const vb = el.viewBox.baseVal, kind = Object.keys(SIZE).find(k => el.classList.contains(k)), [max, min] = SIZE[kind] || [1.4, 0.62];
    const h = Math.min(el.getBoundingClientRect().height, vb.height * max);
    return { el, h, min: Math.min(h, vb.height * min) };
  });
}
const scale = (list, s) => { for (const b of list) b.el.style.height = `${Math.round(b.min + (b.h - b.min) * s)}px`; };
// The largest drawings with which `fits` is true, or null when even the smallest are too tall.
function shrink(list, fits, last) {
  scale(list, 1);
  if (fits()) return 1;
  if (!list.length) return null;
  scale(list, 0);
  if (!fits()) return null;
  let lo = 0, hi = 1;
  for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; scale(list, m); if (fits()) lo = m; else hi = m; }
  // a new line of text should not make the drawing jump about
  if (last !== undefined && lo > last && lo - last < 0.2) lo = last;
  scale(list, lo);
  return lo;
}

// ---------- columns and pages ----------
function reset(el) {
  if (!el) return;
  for (const x of [el, ...el.querySelectorAll('.flow, .long')]) { x.classList.remove('flow', 'long'); x.style.removeProperty('--h'); x.style.removeProperty('--n'); }
}
function columns(el, H, most) {
  const W = inner(el);
  let n = 0, pages = 1;
  const max = Math.max(1, Math.min(most, Math.floor((W + GAP) / 356)));
  el.classList.add('flow');
  for (n = Math.min(2, max); n <= max; n++) {
    el.style.setProperty('--n', n);
    el.style.setProperty('--h', '99999px');
    for (const c of el.children) c.classList.remove('long');
    for (const c of [...el.children].filter(c => c.offsetHeight > H)) c.classList.add('long');
    el.style.setProperty('--h', `${Math.floor(H)}px`);
    // the furthest thing on show says how many pages there are
    const from = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft) - el.scrollLeft;
    const far = Math.max(...[...el.children].filter(shown).map(c => { const r = c.getClientRects(); return r[r.length - 1].right; }));
    pages = Math.max(1, Math.ceil((far - from - 4) / (W + gap(el))));
    if (pages < 2) break;
  }
  return pages;
}
// One card alone on the page is divided inside, not cut into several cards.
const only = el => { const c = [...el.children].filter(shown); return c.length === 1 && c[0].classList.contains('card') ? c[0] : el; };
const inner = el => { const cs = getComputedStyle(el); return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
const gap = el => parseFloat(getComputedStyle(el).columnGap) || GAP;
const step = it => inner(it.flow) + gap(it.flow);

function turn(now, d) {
  if (!now?.flow) return;
  now.at = Math.max(0, Math.min(now.pages - 1, now.at + d));
  now.flow.scrollLeft = now.at * step(now);
  label(now.pager, now.at, now.pages);
}

// ---------- the parts of a page ----------
function logPages() {
  const ul = $('p-log'), li = [...ul.children], LOG = innerHeight < 900 ? 2 : 3, n = Math.ceil(li.length / LOG);
  let p = $('log-pg');
  if (!p) {
    p = document.createElement('div'); p.id = 'log-pg'; p.className = 'pager';
    p.innerHTML = '<button type="button" aria-label="Newer sessions">‹</button><span></span><button type="button" aria-label="Older sessions">›</button>';
    p.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { logAt += b === p.children[0] ? -1 : 1; logPages(); } });
    ul.after(p);
  }
  logAt = Math.max(0, Math.min(n - 1, logAt));
  li.forEach((x, k) => x.classList.toggle('off', wide.matches && Math.floor(k / LOG) !== logAt));
  label(p, logAt, wide.matches ? n : 1);
}

// Fits one part (the page, or the sheet over it) and says how it went.
function fit(root, old, sheet) {
  const key = `${location.hash}|${sheet ? root.querySelector('h2')?.textContent : document.body.classList.contains('sheet-open')}|${innerWidth}x${innerHeight}`, same = old?.root === root && old.key === key;
  const pg = sheet ? pager($('sheet'), 'pager-sheet') : pager(document.querySelector('.top'), 'pager-page'), last = same ? old.s : undefined;
  const it = { root, key, flow: null, at: same ? old.at : 0, pages: 1, pager: pg, s: undefined };
  let s;
  if (sheet) {
    const box = $('sheet'), fits = () => root.scrollHeight <= root.clientHeight + 1;
    // a long run of notes would be too small in the panel at the side
    const cramped = () => [...root.querySelectorAll('svg.tab, svg.runstave, svg.fbd, svg.kb')].some(x => x.getBoundingClientRect().width < x.viewBox.baseVal.width * 0.78);
    let list = boards(root);
    s = cramped() ? null : shrink(list, fits, last);
    if (s === null) { box.classList.add('full'); list = boards(root); s = shrink(list, fits, last); }
    if (s === null) {
      const cs = getComputedStyle(root);
      it.flow = root.querySelector('.report') || $('it') || root;
      it.pages = columns(it.flow, root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), 3);
    }
  } else {
    let H = innerHeight - root.getBoundingClientRect().top - 18;
    const list = boards(root);
    s = shrink(list, () => root.getBoundingClientRect().height <= H + 1, last);
    if (s === null) {
      const el = only(root);
      if (el !== root) { const cs = getComputedStyle(el); H -= parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2; }
      scale(list, 0.5);
      it.flow = el; it.pages = columns(el, H, el === root ? 4 : 3);
    }
  }
  it.s = s ?? undefined;
  if (it.flow) {
    it.at = Math.min(it.at, it.pages - 1);
    it.flow.scrollLeft = it.at * step(it);
    // stay with what was just opened or pressed
    if (touched && it.flow.contains(touched) && shown(touched)) {
      const d = Math.floor((touched.getBoundingClientRect().left - it.flow.getBoundingClientRect().left + 4) / step(it));
      if (d) it.at = Math.max(0, Math.min(it.pages - 1, it.at + d));
      it.flow.scrollLeft = it.at * step(it);
    }
    label(pg, it.at, it.pages);
  }
  return it;
}

function run() {
  queued = false; busy = true;
  const on = wide.matches && !document.body.classList.contains('printing');
  document.documentElement.classList.toggle('fit', on);
  if (shown($('v-today'))) logPages();
  if (page) reset(page.root);
  if (sheet) { reset(sheet.root); $('sheet').classList.remove('full'); }
  for (const p of document.querySelectorAll('#pager-page, #pager-sheet')) p.hidden = true;
  if (on) {
    scrollTo(0, 0);
    const root = FLOWS.map(q => document.querySelector(q)).find(shown);
    page = root ? fit(root, page, false) : null;
    sheet = $('sheet').hidden ? null : fit($('sheet-body'), sheet, true);
  } else {
    for (const x of document.querySelectorAll(BOARDS)) x.style.height = '';
    page = sheet = null;
  }
  touched = null;
  watch.takeRecords();
  busy = false;
}

// Text that ticks (clocks, the tuner) only needs another look when it no longer fits.
const over = () => (sheet && sheet.root.scrollHeight > sheet.root.clientHeight + 1) || (page && document.documentElement.scrollHeight > innerHeight + 1);
const later = () => { if (!queued) { queued = true; queueMicrotask(run); } };
const watch = new MutationObserver(list => {
  if (busy) return;
  const real = list.some(m => {
    if (m.target.closest?.('.pager, svg, .side-ctx, #gbar, #toast')) return false;
    if (m.type === 'attributes') return true;
    return [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1);
  });
  if (real || over()) later();
});

export function initFit() {
  watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  addEventListener('resize', later);
  addEventListener('click', e => { touched = e.target; }, true);
  // Tab can move to something on another page: follow it.
  document.addEventListener('scroll', e => {
    const it = [page, sheet].find(x => x?.flow && x.flow === e.target);
    if (!busy && it) turn(it, Math.round(it.flow.scrollLeft / step(it)) - it.at);
  }, true);
  addEventListener('keydown', e => {
    const it = sheet || page;
    if (!it?.flow || it.pages < 2 || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea, [role=radiogroup]')) return;
    if (e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); turn(it, 1); }
    if (e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); turn(it, -1); }
  });
  document.fonts?.ready.then(later);
  later();
}
