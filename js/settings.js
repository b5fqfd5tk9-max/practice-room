// Settings: look, note names, tuning pitch. (Sounds and backup controls live here too, wired elsewhere.)
import { data, save } from './store.js';
import { segSet, segOn } from './ui.js';
import { setMicBoost } from './audio.js';

const $ = id => document.getElementById(id);

export const a4 = () => data.prefs.a4 || 440;

export function applyTheme() {
  const t = data.prefs.theme || 'auto';
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

export function renderSettings() {
  segSet('st-theme', data.prefs.theme || 'auto');
  segSet('st-acc', data.prefs.accidentals || 'sharps');
  $('st-a4').textContent = a4();
  segSet('st-mic', data.prefs.mic || 'high');
}

export function initSettings(onA4) {
  applyTheme();
  segOn('st-theme', v => { data.prefs.theme = v; save(); applyTheme(); segSet('st-theme', v); });
  segOn('st-mic', v => { setMicBoost(v); segSet('st-mic', v); });
  segOn('st-acc', v => { data.prefs.accidentals = v; save(); segSet('st-acc', v); });
  const setA4 = v => {
    data.prefs.a4 = Math.max(430, Math.min(450, v));
    save();
    $('st-a4').textContent = a4();
    onA4?.(a4());
  };
  $('st-a4m').addEventListener('click', () => setA4(a4() - 1));
  $('st-a4p').addEventListener('click', () => setA4(a4() + 1));
  $('st-a4r').addEventListener('click', () => setA4(440));
}
