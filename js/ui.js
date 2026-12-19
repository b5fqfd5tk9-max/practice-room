// Small shared helpers: element lookup, segmented buttons, the bottom sheet and note playback.
import { tone, audio, click, collect, silence } from './audio.js';
import { midiToFreq } from './theory.js';

export const $ = id => document.getElementById(id);

export function segSet(el, v) {
  for (const b of (typeof el === 'string' ? $(el) : el).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === String(v));
}

export function segOn(el, fn) {
  (typeof el === 'string' ? $(el) : el).addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (b) fn(b.dataset.v);
  });
}

// ---------- Bottom sheet ----------
let closeFn = null;

export function openSheet(html, onClose) {
  closeSheet();
  $('sheet-body').innerHTML = html;
  $('sheet').hidden = false;
  $('sheet-back').hidden = false;
  document.body.classList.add('sheet-open');
  $('sheet-body').scrollTop = 0;
  closeFn = onClose || null;
  return $('sheet-body');
}

export function closeSheet() {
  if ($('sheet').hidden) return;
  $('sheet').hidden = true;
  $('sheet-back').hidden = true;
  document.body.classList.remove('sheet-open');
  stopPlayback();
  const f = closeFn;
  closeFn = null;
  if (f) f();
}

export function initSheet() {
  $('sheet-close').addEventListener('click', closeSheet);
  $('sheet-back').addEventListener('click', closeSheet);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
}

// ---------- Playback ----------
// A playback is a list of {t (seconds from start), m (midi or array), d (seconds), g (gain)}.
let playing = null;

export function play(events, { voice = 'piano', onEnd, onNote = null, clickEvery = 0, clickBeats = 0, lead = 0.08 } = {}) {
  stopPlayback();
  const a = audio();
  const t0 = a.currentTime + lead;
  let end = 0;
  const notes = [];
  collect(notes);
  for (const e of events) {
    const ms = Array.isArray(e.m) ? e.m : [e.m];
    const v = e.voice || voice;
    const line = ms.length === 1 && !e.lh && (v === 'guitar' || v === 'bass') ? 'play-' + v : null;
    for (const m of ms) tone(midiToFreq(m), { voice: v, when: t0 + e.t, dur: Math.max(0.25, e.d || 0.6), gain: e.g ?? 0.3, line });
    end = Math.max(end, e.t + (e.d || 0.6));
  }
  if (clickEvery) for (let i = 0, t = 0; t < end - 0.01; i++, t += clickEvery) click(t0 + t, clickBeats && i % clickBeats === 0 ? 1 : 0);
  collect(null);
  // light the notes in time: a timer per note, measured against the audio clock's start
  const timers = onNote ? events.map((e, i) => setTimeout(() => onNote(e, i), Math.max(0, (lead + e.t) * 1000 - 10))) : [];
  const id = setTimeout(() => { if (playing?.id === id) { playing = null; onEnd?.(); } }, (end + lead) * 1000 + 200);
  playing = { id, onEnd, notes, timers, onNote };
  return end;
}

export function stopPlayback() {
  if (!playing) return;
  clearTimeout(playing.id);
  const f = playing.onEnd;
  silence(playing.notes);
  playing.timers.forEach(clearTimeout);
  if (playing.onNote) playing.onNote(null, -1);
  playing = null;
  f?.();
}

export const isPlaying = () => !!playing;

// A simple pulse for practising along: returns a stop function.
export function pulse(bpm, accentEvery = 0) {
  const a = audio();
  let next = a.currentTime + 0.1, n = 0;
  const timer = setInterval(() => {
    while (next < a.currentTime + 0.15) {
      click(next, accentEvery && n % accentEvery === 0 ? 1 : 0);
      next += 60 / bpm;
      n++;
    }
  }, 40);
  return () => clearInterval(timer);
}

export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
