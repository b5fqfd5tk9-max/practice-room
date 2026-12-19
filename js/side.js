// On a computer: the sidebar shows the current page's instrument and sections.
// It mirrors the switches already on the page (which are hidden on wide screens), so the page code stays the same.

const $ = id => document.getElementById(id);
const INST = ['p-inst', 'g-inst', 'a-inst', 'c-inst'];
const SECS = { grades: ['g-sec', 'Sections'], explore: ['x-sub', 'Explore'], tools: ['o-sub', 'Tools'] };

const shown = el => !el.closest('[hidden]');

function group(id, title) {
  const src = $(id);
  if (!src) return '';
  const btns = [...src.querySelectorAll('button[data-v]')];
  if (!btns.length) return '';
  return `<div class="side-group"><h3>${title}</h3>${btns.map(b => `<button data-mirror="${id}" data-v="${b.dataset.v}" aria-pressed="${b.getAttribute('aria-pressed') === 'true'}">${b.textContent}</button>`).join('')}</div>`;
}

export function syncSide() {
  const box = $('side-ctx');
  if (!box || !matchMedia('(min-width: 1024px)').matches) return;
  const view = location.hash.slice(1) || 'today';
  const sec = $('v-' + view);
  let html = '';
  if (SECS[view]) html += group(...SECS[view]);
  const inst = sec && INST.find(id => { const el = $(id); return el && sec.contains(el) && shown(el); });
  if (inst) html += group(inst, 'Instrument');
  if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
}

export function initSide() {
  $('side-ctx').addEventListener('click', e => {
    const b = e.target.closest('[data-mirror]');
    if (!b) return;
    $(b.dataset.mirror).querySelector(`[data-v="${b.dataset.v}"]`)?.click();
    syncSide();
  });
  const later = () => setTimeout(syncSide, 0);
  addEventListener('click', later, true);
  addEventListener('hashchange', later);
  addEventListener('resize', later);
  addEventListener('change', later, true);
  later();
}
