// Shared Web Audio context, instrument sounds (recorded samples, with a synth fallback) and the microphone.
import { data, save } from './store.js';

let ctx = null;

// iOS 17+: 'playback' plays through the speaker even with the silent switch on,
// but blocks the microphone, so switch to 'play-and-record' while it is listening.
function setSession(type) {
  try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) { /* older iOS */ }
}

export function audio() {
  if (!ctx) {
    // iOS 17+: play through the speaker even when the ring/silent switch is on.
    setSession(mic ? 'play-and-record' : 'playback');
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

// ---------- Recorded instrument samples ----------
// FluidR3 GM soundfont (Frank Wen, CC BY 3.0), as rendered by midi-js-soundfonts (Benjamin Gleitzman).
// One recording every three semitones; notes in between are re-pitched by up to a semitone and a half.
export const SOUNDS = {
  piano: [{ id: 'grand', name: 'Grand piano', dir: 'acoustic_grand_piano', lo: 21, hi: 108 }],
  guitar: [
    { id: 'steel', name: 'Steel acoustic', dir: 'acoustic_guitar_steel', lo: 33, hi: 90 },
    { id: 'nylon', name: 'Nylon classical', dir: 'acoustic_guitar_nylon', lo: 33, hi: 90 },
    { id: 'clean', name: 'Clean electric', dir: 'electric_guitar_clean', lo: 33, hi: 90 },
    { id: 'drive', name: 'Overdriven rock', dir: 'overdriven_guitar', lo: 33, hi: 90 },
  ],
  bass: [
    { id: 'finger', name: 'Fingerstyle', dir: 'electric_bass_finger', lo: 21, hi: 69 },
    { id: 'pick', name: 'Picked', dir: 'electric_bass_pick', lo: 21, hi: 69 },
  ],
};
const DEFAULT_SOUND = { piano: 'grand', guitar: 'steel', bass: 'finger' };
const banks = {}; // dir -> {raw: Promise<Map>, buffers: Map|null, decoding: Promise|null}

export function soundFor(voice) {
  const list = SOUNDS[voice];
  if (!list) return null;
  const id = data.prefs.sound?.[voice] || DEFAULT_SOUND[voice];
  return list.find(x => x.id === id) || list[0];
}

export function setSound(voice, id) {
  data.prefs.sound = { ...(data.prefs.sound || {}), [voice]: id };
  save();
  preload(voice);
}

function fetchRaw(s) {
  if (!banks[s.dir]) {
    const raw = (async () => {
      const map = new Map();
      const notes = [];
      for (let m = s.lo; m <= s.hi; m += 3) notes.push(m);
      await Promise.all(notes.map(async m => {
        try {
          const r = await fetch(`sounds/${s.dir}/${m}.mp3`);
          if (r.ok) map.set(m, await r.arrayBuffer());
        } catch (e) { /* offline and not cached yet */ }
      }));
      return map;
    })();
    banks[s.dir] = { raw, buffers: null, decoding: null };
  }
  return banks[s.dir];
}

function decode(s) {
  const b = fetchRaw(s);
  if (b.buffers || b.decoding) return b;
  b.decoding = (async () => {
    const raw = await b.raw;
    const a = audio();
    const out = new Map();
    await Promise.all([...raw].map(async ([m, buf]) => {
      try { out.set(m, await a.decodeAudioData(buf.slice(0))); } catch (e) { /* skip a bad file */ }
    }));
    if (out.size) b.buffers = out;
    b.decoding = null;
  })();
  return b;
}

// Starts downloading a voice's recordings without waking the audio system.
export function preload(voice) { const s = soundFor(voice); if (s) fetchRaw(s); }
// Resolves when a voice's recordings are ready to play.
export async function soundReady(voice) { const s = soundFor(voice); if (!s) return false; const b = decode(s); await b.decoding; return !!b.buffers; }

let master = null;
function out() {
  const a = audio();
  if (!master) {
    master = a.createDynamicsCompressor();
    master.threshold.value = -10; master.knee.value = 8; master.ratio.value = 6;
    master.attack.value = 0.003; master.release.value = 0.2;
    master.connect(a.destination);
  }
  return master;
}

function playSample(buffers, freq, t, dur, gain, voice) {
  const a = audio();
  const midi = 69 + 12 * Math.log2(freq / 440);
  let best = null;
  for (const m of buffers.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
  const src = a.createBufferSource();
  src.buffer = buffers.get(best);
  src.playbackRate.value = 2 ** ((midi - best) / 12);
  const g = a.createGain();
  const level = Math.min(1, gain * 2.2);
  const release = voice === 'piano' ? 0.35 : 0.18;
  const end = t + Math.max(0.15, dur);
  g.gain.setValueAtTime(level, t);
  g.gain.setValueAtTime(level, end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + release);
  src.connect(g).connect(out());
  src.start(t);
  src.stop(end + release + 0.05);
}

// A short tone. voice: 'piano' | 'guitar' | 'bass' | 'click'
export function tone(freq, { voice = 'piano', when = 0, dur = 1.2, gain = 0.35 } = {}) {
  const a = audio();
  const s = soundFor(voice);
  if (s) {
    const b = decode(s);
    if (b.buffers) { playSample(b.buffers, freq, Math.max(a.currentTime, when || a.currentTime), dur, gain, voice); return; }
  }
  const t = Math.max(a.currentTime, when || a.currentTime);
  const out = a.createGain();
  out.connect(a.destination);
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.connect(out);

  const parts = voice === 'piano' ? [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]]
    : voice === 'bass' ? [[1, 'sawtooth', 0.6], [1, 'sine', 0.8]]
    : [[1, 'sawtooth', 0.5], [2, 'triangle', 0.2]];
  lp.frequency.setValueAtTime(voice === 'piano' ? 5000 : voice === 'bass' ? 900 : 3200, t);
  lp.frequency.exponentialRampToValueAtTime(voice === 'piano' ? 1500 : 500, t + dur);

  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  out.gain.exponentialRampToValueAtTime(gain * (voice === 'piano' ? 0.35 : 0.5), t + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  for (const [mult, type, g] of parts) {
    const o = a.createOscillator();
    const og = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq * mult, t);
    og.gain.value = g;
    o.connect(og).connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

export function click(when, accent = 0) {
  const a = audio();
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.value = accent === 2 ? 1760 : accent === 1 ? 1100 : 800;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(accent === 2 ? 0.9 : accent === 1 ? 0.55 : 0.3, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g).connect(a.destination);
  o.start(when);
  o.stop(when + 0.06);
}

// Microphone: one shared stream feeding an analyser.
let mic = null;

export async function startMic() {
  if (mic) return mic;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no microphone access. Open the app in Safari.');
  setSession('play-and-record');
  const a = audio();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (e) {
    setSession('playback');
    throw e;
  }
  const src = a.createMediaStreamSource(stream);
  const an = a.createAnalyser();
  an.fftSize = 4096;
  src.connect(an);
  mic = { stream, an, buf: new Float32Array(an.fftSize), sr: a.sampleRate };
  return mic;
}

export function stopMic() {
  if (!mic) return;
  mic.stream.getTracks().forEach(t => t.stop());
  mic = null;
  setSession('playback');
}

export const micOn = () => !!mic;

// ---------- Drums (synthesised) ----------
let noiseBuf = null;
function noise() {
  const a = audio();
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

// type: 'k' kick, 's' snare, 'h' closed hi-hat, 'o' open hi-hat, 'r' rim / cross-stick, 'c' crash
export function drum(type, when, gain = 1) {
  const a = audio();
  const t = Math.max(a.currentTime, when);
  const dest = out();
  const env = (node, peak, decay) => {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak * gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    node.connect(g).connect(dest);
    return g;
  };
  if (type === 'k') {
    const o = a.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    env(o, 0.95, 0.42);
    o.start(t); o.stop(t + 0.45);
    const c = noise(); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
    c.connect(f); env(f, 0.12, 0.02); c.start(t); c.stop(t + 0.03);
  } else if (type === 's' || type === 'r') {
    const n = noise(); const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = type === 'r' ? 2500 : 1800; f.Q.value = type === 'r' ? 3 : 0.7;
    n.connect(f); env(f, type === 'r' ? 0.35 : 0.6, type === 'r' ? 0.05 : 0.2);
    n.start(t); n.stop(t + 0.25);
    const o = a.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(type === 'r' ? 420 : 200, t); o.frequency.exponentialRampToValueAtTime(type === 'r' ? 380 : 150, t + 0.08);
    env(o, type === 'r' ? 0.25 : 0.45, 0.1); o.start(t); o.stop(t + 0.12);
  } else if (type === 'h' || type === 'o' || type === 'c') {
    const n = noise(); const f = a.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = type === 'c' ? 4000 : 7000;
    n.connect(f); env(f, type === 'c' ? 0.35 : type === 'o' ? 0.22 : 0.16, type === 'c' ? 1.4 : type === 'o' ? 0.32 : 0.05);
    n.start(t); n.stop(t + (type === 'c' ? 1.5 : 0.35));
  }
}
