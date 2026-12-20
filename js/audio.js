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
// Piano: Salamander Grand Piano (Alexander Holm, CC BY 3.0), one recording every three semitones.
// Guitar and bass: Musyng Kite soundfont (CC BY-SA 3.0) as rendered by midi-js-soundfonts, one every two semitones.
// Notes in between are re-pitched by a semitone or less.
export const SOUNDS = {
  piano: [{ id: 'grand', name: 'Grand piano', dir: 'salamander', lo: 21, hi: 108, step: 3 }],
  guitar: [
    { id: 'steel', name: 'Steel acoustic', dir: 'mk/acoustic_guitar_steel', lo: 34, hi: 90, step: 2 },
    { id: 'nylon', name: 'Nylon classical', dir: 'mk/acoustic_guitar_nylon', lo: 34, hi: 90, step: 2 },
    { id: 'clean', name: 'Clean electric', dir: 'mk/electric_guitar_clean', lo: 34, hi: 90, step: 2 },
    { id: 'drive', name: 'Overdriven rock', dir: 'mk/overdriven_guitar', lo: 34, hi: 90, step: 2 },
  ],
  bass: [
    { id: 'finger', name: 'Fingerstyle', dir: 'mk/electric_bass_finger', lo: 22, hi: 70, step: 2 },
    { id: 'pick', name: 'Picked', dir: 'mk/electric_bass_pick', lo: 22, hi: 70, step: 2 },
  ],
  drums: [{ id: 'kit', name: 'Drum kit', dir: 'drums', files: ['kick', 'snare1', 'snare2', 'snare3', 'ghost', 'stick', 'hat1', 'hat2', 'hat3', 'open', 'crash', 'ride1', 'ride2', 'bell', 'shaker1', 'shaker2', 'tamb1', 'tamb2', 'clave', 'clap1', 'clap2', 'cowbell'] }],
  // Jam only: more Musyng Kite instruments, fetched the first time a genre uses them
  epiano: [{ id: 'ep', name: 'Electric piano', dir: 'mk/electric_piano_1', lo: 36, hi: 88, step: 2 }],
  organ: [{ id: 'organ', name: 'Organ', dir: 'mk/drawbar_organ', lo: 36, hi: 88, step: 2 }],
  strings: [{ id: 'strings', name: 'Strings', dir: 'mk/string_ensemble_1', lo: 36, hi: 88, step: 2 }],
  upright: [{ id: 'upright', name: 'Upright bass', dir: 'mk/acoustic_bass', lo: 24, hi: 60, step: 2 }],
  synthbass: [{ id: 'synth', name: 'Synth bass', dir: 'mk/synth_bass_1', lo: 24, hi: 60, step: 2 }],
};
const DEFAULT_SOUND = { piano: 'grand', guitar: 'steel', bass: 'finger', drums: 'kit' };
const banks = {}; // dir -> {raw: Promise<Map>, buffers: Map|null, decoding: Promise|null}

export function soundFor(voice, pick) {
  const list = SOUNDS[voice];
  if (!list) return null;
  const id = pick || data.prefs.sound?.[voice] || DEFAULT_SOUND[voice];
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
      if (s.files) notes.push(...s.files);
      else for (let m = s.lo; m <= s.hi; m += s.step || 3) notes.push(m);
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
export async function soundReady(voice, pick) { const s = soundFor(voice, pick); if (!s) return false; const b = decode(s); await b.decoding; return !!b.buffers; }

// Output: each voice has its own tone shaping and a send to a small-room reverb, then a gentle limiter.
let master = null, verb = null;
const voiceBus = {};
const SEND = { piano: 0.2, guitar: 0.16, bass: 0.03, drums: 0.07, epiano: 0.2, organ: 0.14, strings: 0.32, upright: 0.05, synthbass: 0.02, other: 0.1 };
// Where each part sits, left (-1) to right (1); drum pieces are placed one by one in drum().
const PAN = { piano: -0.22, epiano: -0.25, organ: -0.2, strings: 0, guitar: 0.28, bass: 0, upright: 0, synthbass: 0, drums: 0 };
const RELEASE = { piano: 0.45, epiano: 0.4, organ: 0.06, strings: 0.6, guitar: 0.14, bass: 0.07, upright: 0.12, synthbass: 0.05 };

function roomImpulse(a, secs = 1.4) {
  const len = Math.floor(a.sampleRate * secs);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / a.sampleRate;
      // early reflections, then a smooth decay that darkens as it goes
      const early = t < 0.08 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.9 : 0;
      const k = Math.min(0.92, 0.25 + t * 0.6);
      lp = lp * k + (Math.random() * 2 - 1) * (1 - k);
      d[i] = (early + lp * 2.2) * Math.exp(-t * 4.2);
    }
  }
  return ir;
}

function out(voice = 'other') {
  const a = audio();
  if (!master) {
    master = a.createDynamicsCompressor();
    master.threshold.value = -16; master.knee.value = 12; master.ratio.value = 4;
    master.attack.value = 0.002; master.release.value = 0.25;
    // a soft safety limiter so loud moments round off rather than crackle
    const trim = a.createGain(); trim.gain.value = 0.72;
    const soft = a.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(1.4 * x) / Math.tanh(1.4); }
    soft.curve = curve;
    master.connect(trim).connect(soft).connect(a.destination);
    verb = a.createConvolver();
    verb.buffer = roomImpulse(a);
    const wet = a.createGain(); wet.gain.value = 0.9;
    verb.connect(wet).connect(master);
  }
  if (!voiceBus[voice]) {
    const input = a.createGain();
    let last = input;
    const eq = (type, f, gain = 0, q = 0.7) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; last.connect(b); last = b; };
    if (voice === 'bass') { eq('highpass', 32); eq('peaking', 240, -3.5, 1); eq('peaking', 900, 1.5, 1); }
    if (voice === 'guitar') { eq('highpass', 75); eq('peaking', 320, -2.5, 1); }
    if (voice === 'piano') { eq('highpass', 28); eq('peaking', 350, -1.5, 0.8); }
    if (voice === 'epiano') { eq('highpass', 60); eq('peaking', 400, -2, 0.8); }
    if (voice === 'organ') { eq('highpass', 70); eq('peaking', 300, -3, 0.9); eq('highshelf', 5000, -3); }
    if (voice === 'strings') { eq('highpass', 90); eq('peaking', 250, -2.5, 0.8); }
    if (voice === 'upright') { eq('highpass', 35); eq('peaking', 220, -2, 1); eq('peaking', 1200, 2, 1); }
    if (voice === 'synthbass') { eq('highpass', 30); eq('peaking', 300, -2, 1); }
    if (PAN[voice] && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = PAN[voice]; last.connect(pn); last = pn; }
    last.connect(master);
    const send = a.createGain(); send.gain.value = SEND[voice] ?? SEND.other;
    last.connect(send).connect(verb);
    voiceBus[voice] = input;
  }
  return voiceBus[voice];
}

// Notes scheduled while collecting are kept, so a Stop button can silence them all at once.
let collecting = null;
export function collect(list) { collecting = list; }
export function silence(list, fade = 0.04) {
  const t = audio().currentTime;
  for (const { g, srcs } of list) {
    try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, fade / 3); } catch (e) { /* gone */ }
    for (const x of srcs) { try { x.stop(t + fade + 0.05); } catch (e) { /* not started or stopped */ } }
  }
  list.length = 0;
}

// Single-line playing: a new note on the same line stops the one before, as a player's hand would.
const lines = {};
function choke(key, node, t) {
  const prev = lines[key];
  if (prev && prev.end > t) {
    try {
      prev.g.gain.cancelScheduledValues(t);
      prev.g.gain.setTargetAtTime(0.0001, t, 0.018);
      prev.src.stop(t + 0.15);
    } catch (e) { /* already stopped */ }
  }
  lines[key] = node;
}

function playSample(buffers, freq, t, dur, gain, voice, line, pan) {
  const a = audio();
  const midi = 69 + 12 * Math.log2(freq / 440);
  let best = null;
  for (const m of buffers.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
  const src = a.createBufferSource();
  src.buffer = buffers.get(best);
  src.playbackRate.value = 2 ** ((midi - best) / 12);
  const g = a.createGain();
  const level = Math.min(1, gain * 2.2);
  const release = RELEASE[voice] ?? 0.14;
  const end = t + Math.max(0.12, dur);
  g.gain.setValueAtTime(level, t);
  g.gain.setValueAtTime(level, end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + release);
  if (pan && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = pan; src.connect(g).connect(pn).connect(out(voice)); }
  else src.connect(g).connect(out(voice));
  src.start(t);
  src.stop(end + release + 0.05);
  collecting?.push({ g, srcs: [src] });
  if (line) choke(line, { g, src, end: end + release }, t);
}

// A short tone. voice: 'piano' | 'guitar' | 'bass' | 'click'
// line: notes sharing a line are played one at a time (a new one cuts off the last).
// sound: one of the voice's recordings by id, in place of the one chosen in Settings. pan: an extra nudge left or right.
export function tone(freq, { voice = 'piano', when = 0, dur = 1.2, gain = 0.35, line = null, sound = null, pan = 0 } = {}) {
  const a = audio();
  const s = soundFor(voice, sound);
  if (s) {
    const b = decode(s);
    if (b.buffers) { playSample(b.buffers, freq, Math.max(a.currentTime, when || a.currentTime), dur, gain, voice, line, pan); return; }
  }
  if (!['piano', 'guitar', 'bass'].includes(voice)) voice = /bass|upright/.test(voice) ? 'bass' : 'piano'; // still loading: a synth stand-in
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

  const oscs = [];
  collecting?.push({ g: out, srcs: oscs });
  for (const [mult, type, g] of parts) {
    const o = a.createOscillator();
    oscs.push(o);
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
  collecting?.push({ g, srcs: [o] });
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

// Recorded kit from the Versilian Community Sample Library (CC0), with the synthesised kit as a fallback.
// type: 'k' kick, 's' snare, 'g' ghost note, 'h' closed hi-hat, 'o' open hi-hat, 'r' cross-stick, 'c' crash, 'd' ride, 'x' shaker (the last two synthesised)
const KIT = { k: ['kick'], s: ['snare1', 'snare2', 'snare3'], g: ['ghost'], r: ['stick'], h: ['hat1', 'hat2', 'hat3'], o: ['open'], c: ['crash'],
  d: ['ride1', 'ride2'], b: ['bell'], x: ['shaker1', 'shaker2'], t: ['tamb1', 'tamb2'], v: ['clave'], p: ['clap1', 'clap2'], w: ['cowbell'] };
const LEVEL = { k: 0.95, s: 0.62, g: 0.3, r: 0.5, h: 0.32, o: 0.3, c: 0.4, d: 0.34, b: 0.3, x: 0.3, t: 0.3, v: 0.32, p: 0.38, w: 0.26 };
// as heard from the drummer's stool, a little narrowed
const DRUM_PAN = { h: 0.3, o: 0.3, d: -0.35, b: -0.35, c: -0.25, x: 0.45, t: 0.4, v: -0.4, w: -0.3, p: 0.1 };
let rr = 0;
export function drum(type, when, gain = 1) {
  const a = audio();
  const t = Math.max(a.currentTime, when);
  const bank = decode(soundFor('drums'));
  const names = KIT[type];
  if (bank.buffers && names) {
    const buf = bank.buffers.get(names[rr++ % names.length]);
    if (buf) {
      const src = a.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.02;
      const g = a.createGain();
      const level = LEVEL[type] * gain * (0.92 + Math.random() * 0.08);
      g.gain.setValueAtTime(level, t);
      if (DRUM_PAN[type] && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = DRUM_PAN[type]; src.connect(g).connect(pn).connect(out('drums')); }
      else src.connect(g).connect(out('drums'));
      src.start(t);
      const end = t + buf.duration;
      // a closed hi-hat stops an open one ringing
      if (type === 'h' || type === 'o') choke('hihat', { g, src, end }, t);
      // the recorded bass drum is orchestral, so add the punch of the synthesised kick
      if (type === 'k') synthDrum('k', t, gain * 0.55);
      return;
    }
  }
  const alias = { g: 's', b: 'd', t: 'x', v: 'r', p: 's', w: 'r' };
  synthDrum(alias[type] || type, t, type === 'g' ? gain * 0.3 : gain);
}

function synthDrum(type, when, gain = 1) {
  const a = audio();
  const t = Math.max(a.currentTime, when);
  const dest = out('drums');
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
  } else if (type === 'd') { // ride: a bright ping over a wash
    const n = noise(); const f = a.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 6000;
    n.connect(f); env(f, 0.1, 0.5); n.start(t); n.stop(t + 0.55);
    for (const fr of [3150, 4720]) {
      const o = a.createOscillator(); o.type = 'square'; o.frequency.value = fr;
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 8;
      o.connect(bp); env(bp, 0.05, 0.7); o.start(t); o.stop(t + 0.75);
    }
  } else if (type === 'x') { // shaker or tambourine
    const n = noise(); const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 7500; f.Q.value = 1.2;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(f).connect(g).connect(dest); n.start(t); n.stop(t + 0.09);
  }
}
