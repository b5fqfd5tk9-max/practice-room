// Metronome with look-ahead scheduling, tap tempo and a speed builder.
import { audio, click } from './audio.js';
import { data, save } from './store.js';

const $ = id => document.getElementById(id);
const MARKS = [[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [999, 'Prestissimo']];
const S = { bpm: 80, running: false, beat: 0, sub: 0, bar: 0, next: 0, timer: null, taps: [], queue: [] };

const opt = () => ({
  beats: +$('m-beats').value, sub: +$('m-sub').value, accent: $('m-accent').checked, back: $('m-backbeat').checked,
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

function drawDots(now = -1) {
  const o = opt();
  $('m-dots').innerHTML = Array.from({ length: o.beats }, (_, i) =>
    `<i class="${i === 0 && o.accent ? 'acc' : ''} ${i === now ? 'now' : ''}"></i>`).join('');
}

function schedule() {
  const a = audio();
  const o = opt();
  while (S.next < a.currentTime + 0.12) {
    const isBeat = S.sub === 0;
    const level = isBeat ? (S.beat === 0 && o.accent ? 2 : 1) : 0;
    const silent = o.back && (!isBeat || S.beat % 2 === 0);
    if (!silent) click(S.next, o.back ? 1 : level);
    if (isBeat) S.queue.push({ t: S.next, beat: S.beat });
    S.next += 60 / S.bpm / o.sub;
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
  while (S.queue.length && S.queue[0].t <= now) drawDots(S.queue.shift().beat);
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
  for (const id of ['m-beats', 'm-sub', 'm-accent', 'm-backbeat']) $(id).addEventListener('change', () => drawDots());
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
