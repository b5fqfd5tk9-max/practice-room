// On a computer: the sidebar shows the current page's instrument and sections.
// It mirrors the switches already on the page (which are hidden on wide screens), so the page code stays the same.

const $ = id => document.getElementById(id);
// The header's page and instrument switches, mirrored in the sidebar.
const NAMES = { exam: 'Exam', tech: 'Technique', mus: 'Musicianship', tools: 'Tools' };

function group(id, title) {
  const src = $(id);
  if (!src) return '';
  const btns = [...src.querySelectorAll('button[data-v]')];
  if (!btns.length) return '';
  return `<div class="side-group"><h3>${title}</h3>${btns.map(b => `<button data-mirror="${id}" data-v="${b.dataset.v}" aria-pressed="${b.getAttribute('aria-pressed') === 'true'}">${b.dataset.label || b.textContent}</button>`).join('')}</div>`;
}

export function syncSide() {
  const box = $('side-ctx');
  if (!box || !matchMedia('(min-width: 1024px)').matches) return;
  const tab = location.hash.slice(1).split('/')[0] || 'today';
  let html = '';
  if (NAMES[tab] && !$('t-sub').hidden) html += group('t-sub', NAMES[tab]);
  if (!$('inst-sw').hidden) html += group('inst-sw', 'Instrument');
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
