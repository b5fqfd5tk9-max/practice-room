// Start-up, tab routing, toast messages and offline support.
import { initPractice, renderPractice } from './practice.js';
import { initPiano, leavePiano } from './piano.js';
import { initChords } from './chords.js';
import { initMetronome, stopMetronome } from './metronome.js';
import { initTuner, stopTuner } from './tuner.js';

const $ = id => document.getElementById(id);
const VIEWS = { practice: 'Practice', piano: 'Piano', chords: 'Chords and scales', metronome: 'Metronome', tuner: 'Tuner' };
let current = null;
let toastTimer = null;

function toast(msg, undo) {
  const t = $('toast');
  t.innerHTML = '';
  t.append(msg);
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.style.cssText = 'margin-left:12px;min-height:32px;padding:2px 10px;background:none;color:inherit;border:1px solid currentColor';
    b.onclick = () => { undo(); t.hidden = true; };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 5000 : 2500);
}

function route() {
  const name = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'practice';
  if (name === current) return;
  if (current === 'piano') leavePiano();
  if (current === 'tuner') stopTuner();
  // the metronome keeps running across tabs, so you can practise along with it
  current = name;
  for (const k of Object.keys(VIEWS)) $('v-' + k).hidden = k !== name;
  for (const a of document.querySelectorAll('.tabs a')) {
    if (a.dataset.t === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('title').textContent = VIEWS[name];
  if (name === 'practice') renderPractice();
  else $('subtitle').textContent = '';
  window.scrollTo(0, 0);
}

initPractice(toast);
initPiano();
initChords();
initMetronome();
initTuner();
addEventListener('hashchange', route);
route();

// Stop the microphone when the app goes into the background.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leavePiano(); stopTuner(); }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

export { stopMetronome };
