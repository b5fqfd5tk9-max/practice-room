// Metronome with look-ahead scheduling, tap tempo, accents, swing, silent bars, a cross-rhythm and a speed builder.
import { audio, click } from './audio.js';
import { data, save } from './store.js';

const $ = id => document.getElementById(id);
const MARKS = [[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [999, 'Prestissimo']];
const S = { bpm: 80, running: false, beat: 0, sub: 0, bar: 0, next: 0, timer: null, taps: [], queue: [] };

const opt = () => ({
  beats: +$('m-beats').value, sub: $('m-sub').value === 'sw' ? 2 : +$('m-sub').value, swing: $('m-sub').value === 'sw',
  drop: $('m-drop').value, poly: +$('m-poly').value, accent: $('m-accent').checked, back: $('m-backbeat').checked,
  trainer: $('m-trainer').checked, step: +$('m-step').value || 4, every: +$('m-every').value || 4, target: +$('m-target').value || 120,
});

function setBpm(v) {
  S.bpm = Math.max(30, Math.min(240, Math.round(v)));
  $('m-bpm').textContent = S.bpm;
  $('m-slider').value = S.bpm;
  $('m-mark').textContent = MARKS.find(([lim]) => S.bpm < lim)[1];
  data.prefs.bpm = S.bpm;
  save();
}

// Each beat's level: 2 accent, 1 normal, 0 soft, -1 silent. Tap a dot to change it.
const LV = ['silent', 'soft', 'normal', 'accent'];
function levels(o = opt()) {
  const a = data.prefs.mAcc && data.prefs.mAcc.length === o.beats ? data.prefs.mAcc : Array.from({ length: o.beats }, (_, i) => (i === 0 && o.accent ? 2 : 1));
  return a;
}
function drawDots(now = -1, muted = false) {
  const o = opt(), L = levels(o);
  $('m-dots').innerHTML = L.map((l, i) =>
    `<button type="button" data-b="${i}" class="lv${l} ${i === now ? 'now' : ''} ${muted ? 'mute' : ''}" aria-label="Beat ${i + 1}: ${LV[l + 1]}. Tap to change"></button>`).join('');
}
// silent bars: [bars on, bars off]
const DROP = { off: null, '3-1': [3, 1], '2-2': [2, 2], '4-4': [4, 4], '1-1': [1, 1] };
const silentBar = (o, bar) => { const d = DROP[o.drop]; return d ? bar % (d[0] + d[1]) >= d[0] : false; };

function schedule() {
  const a = audio();
  const o = opt();
  while (S.next < a.currentTime + 0.12) {
    const isBeat = S.sub === 0, L = levels(o), lv = L[S.beat] ?? 1;
    const mute = silentBar(o, S.bar);
    if (isBeat && S.beat === 0 && o.poly && !mute) { // the second rhythm, evenly spread over the bar
      const len = (o.beats * 60) / S.bpm;
      for (let k = 0; k < o.poly; k++) click(S.next + (k * len) / o.poly, 3);
    }
    const level = isBeat ? lv : lv < 0 ? -1 : 0;
    const silent = mute || level < 0 || (o.back && (!isBeat || S.beat % 2 === 0));
    if (!silent) click(S.next, o.back ? 1 : level);
    if (isBeat) S.queue.push({ t: S.next, beat: S.beat, mute });
    const beatLen = 60 / S.bpm;
    S.next += o.swing ? (S.sub === 0 ? beatLen * 2 / 3 : beatLen / 3) : beatLen / o.sub;
    if (++S.sub >= o.sub) {
      S.sub = 0;
      if (++S.beat >= o.beats) {
        S.beat = 0;
        S.bar++;
        if (o.trainer && S.bar % o.every === 0 && S.bpm < o.target) setBpm(Math.min(o.target, S.bpm + o.step));
      }
    }
  }
}

function frame() {
  if (!S.running) return;
  const now = audio().currentTime;
  while (S.queue.length && S.queue[0].t <= now) { const q = S.queue.shift(); drawDots(q.beat, q.mute); }
  requestAnimationFrame(frame);
}

function start() {
  const a = audio();
  S.running = true; S.beat = 0; S.sub = 0; S.bar = 0; S.queue = [];
  S.next = a.currentTime + 0.08;
  schedule();
  S.timer = setInterval(schedule, 25);
  $('m-start').textContent = 'Stop';
  requestAnimationFrame(frame);
}

// Set from a routine link: a speed, and the click on beats 2 and 4.
export function setMetronome({ bpm, back }) {
  if (bpm) setBpm(bpm);
  if (back !== undefined) $('m-backbeat').checked = back;
  drawDots();
}

export const metronomeOn = () => S.running;
export function stopMetronome() {
  S.running = false;
  clearInterval(S.timer);
  $('m-start').textContent = 'Start';
  drawDots();
}

export function initMetronome() {
  setBpm(data.prefs.bpm || 80);
  drawDots();
  $('m-start').addEventListener('click', () => (S.running ? stopMetronome() : start()));
  $('m-minus').addEventListener('click', () => setBpm(S.bpm - 1));
  $('m-plus').addEventListener('click', () => setBpm(S.bpm + 1));
  $('m-slider').addEventListener('input', e => setBpm(+e.target.value));
  for (const id of ['m-beats', 'm-accent']) $(id).addEventListener('change', () => { delete data.prefs.mAcc; save(); drawDots(); });
  for (const id of ['m-sub', 'm-backbeat', 'm-drop', 'm-poly']) $(id).addEventListener('change', () => { data.prefs.mOpt = { sub: $('m-sub').value, drop: $('m-drop').value, poly: $('m-poly').value }; save(); drawDots(); });
  const mo = data.prefs.mOpt;
  if (mo) { $('m-sub').value = mo.sub; $('m-drop').value = mo.drop; $('m-poly').value = mo.poly; }
  $('m-dots').addEventListener('click', e => {
    const b = e.target.closest('[data-b]');
    if (!b) return;
    const L = [...levels()], i = +b.dataset.b;
    L[i] = L[i] === 2 ? 1 : L[i] === 1 ? 0 : L[i] === 0 ? -1 : 2;
    data.prefs.mAcc = L; save(); drawDots();
  });
  $('m-tap').addEventListener('click', () => {
    const t = performance.now();
    S.taps = S.taps.filter(x => t - x < 2500);
    S.taps.push(t);
    if (S.taps.length >= 2) {
      const gaps = S.taps.slice(1).map((x, i) => x - S.taps[i]);
      setBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    }
  });
}
