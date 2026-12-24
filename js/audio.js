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
// Real recordings (sounds/real), see sounds/CREDITS.md:
//   piano: Salamander Grand Piano (Alexander Holm, CC BY 3.0), one recording every three semitones.
//   steel guitar: University of Iowa; nylon guitar: Freesound (quartertone); electric guitar: Karoryfer;
//     all as edited by tonejs-instruments (Nicholas Brosowsky, CC BY 3.0).
//   electric basses: Karoryfer Black And Blue Basses (CC0), soft and loud layers.
//   Rhodes: jRhodes3d (Jeff Learman, CC BY 4.0). Strings and plucked double bass: VSCO 2 CE (Versilian, CC0).
//   drums: Virtuosity Drums (CC0), close, overhead and room microphones mixed.
// The older Musyng Kite soundfont sounds stay as choices, and fill in notes beyond a real recording's range.
// notes: the MIDI notes recorded; layers: loudness layers, files named note_layer.mp3; split: the gain from
// which the loud layer is used; fx: 'amp' sends the guitar through an amp and speaker simulation.
const MK = dir => ({ dir: 'mk/' + dir, lo: dir.includes('bass') ? 22 : 34, hi: dir.includes('bass') ? 70 : 90, step: 2 });
export const SOUNDS = {
  piano: [{ id: 'grand', name: 'Grand piano', dir: 'salamander', lo: 21, hi: 108, step: 3 }],
  guitar: [
    { id: 'steel', name: 'Steel acoustic', dir: 'real/guitar_steel', notes: [38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74], fill: 'sf-steel' },
    { id: 'nylon', name: 'Nylon classical', dir: 'real/guitar_nylon', notes: [35, 38, 40, 42, 44, 45, 47, 49, 50, 52, 54, 55, 57, 59, 61, 63, 64, 66, 68, 69, 71, 73, 76, 78, 79, 80, 81, 82], fill: 'sf-nylon' },
    { id: 'clean', name: 'Clean electric', dir: 'real/guitar_electric', notes: [37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84], fill: 'sf-clean' },
    { id: 'drive', name: 'Overdriven rock', dir: 'real/guitar_electric', notes: [37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84], fx: 'amp', fill: 'sf-clean' },
    { id: 'sf-steel', name: 'Steel acoustic (soundfont)', ...MK('acoustic_guitar_steel') },
    { id: 'sf-nylon', name: 'Nylon classical (soundfont)', ...MK('acoustic_guitar_nylon') },
    { id: 'sf-clean', name: 'Clean electric (soundfont)', ...MK('electric_guitar_clean') },
    { id: 'sf-drive', name: 'Overdriven rock (soundfont)', ...MK('overdriven_guitar') },
  ],
  bass: [
    { id: 'finger', name: 'Fingerstyle', dir: 'real/bass_finger', keys: ['23_0', '23_1', '24_0', '24_1', '25_0', '25_1', '26_0', '26_1', '27_0', '27_1', '28_0', '28_1', '29_0', '29_1', '30_0', '30_1', '31_0', '31_1', '32_0', '32_1', '33_0', '33_1', '34_0', '34_1', '35_0', '35_1', '36_0', '36_1', '37_0', '37_1', '38_0', '38_1', '39_0', '39_1', '40_0', '40_1', '41_0', '41_1', '42_0', '42_1', '43_0', '43_1', '44_0', '44_1', '45_0', '45_1', '46_0', '46_1', '47_0', '47_1', '48_0', '48_1', '49_0', '49_1', '50_0', '50_1', '51_0', '51_1', '52_0', '52_1', '53_0', '53_1', '54_0', '54_1', '55_0', '55_1', '56_0', '56_1', '57_0', '57_1', '58_0', '58_1', '59_0', '59_1', '60_0', '60_1', '61_0', '61_1', '62_0', '62_1', '63_0', '63_1', '64_0', '64_1'], split: 0.43, fill: 'sf-finger' },
    { id: 'pick', name: 'Picked', dir: 'real/bass_pick', keys: ['23_0', '23_1', '24_0', '24_1', '25_0', '25_1', '26_0', '26_1', '27_0', '27_1', '28_0', '28_1', '29_0', '29_1', '30_0', '30_1', '31_0', '31_1', '32_0', '32_1', '33_0', '33_1', '34_0', '34_1', '35_0', '35_1', '36_0', '36_1', '37_0', '37_1', '38_0', '38_1', '39_0', '39_1', '40_0', '40_1', '41_0', '41_1', '42_0', '42_1', '43_0', '43_1', '44_0', '44_1', '45_0', '45_1', '46_0', '46_1', '47_0', '47_1', '48_0', '48_1', '49_0', '49_1', '50_0', '50_1', '51_0', '51_1', '52_0', '52_1', '53_0', '53_1', '54_0', '54_1', '55_0', '55_1', '56_0', '56_1', '57_0', '57_1', '58_0', '58_1', '59_0', '59_1', '60_0', '60_1', '61_0', '61_1', '62_0', '62_1', '63_0', '63_1'], split: 0.43, fill: 'sf-pick' },
    { id: 'sf-finger', name: 'Fingerstyle (soundfont)', ...MK('electric_bass_finger') },
    { id: 'sf-pick', name: 'Picked (soundfont)', ...MK('electric_bass_pick') },
  ],
  drums: [{ id: 'kit', name: 'Drum kit', dir: 'real/kit', files: ["kick_0a", "kick_0b", "kick_1a", "kick_1b", "kick_2a", "kick_2b", "snare_0a", "snare_0b", "snare_1a", "snare_1b", "snare_2a", "snare_2b", "ghost_0a", "ghost_0b", "xstick_0a", "xstick_0b", "xstick_1a", "xstick_1b", "hat_0a", "hat_0b", "hat_1a", "hat_1b", "hat_2a", "hat_2b", "open_0a", "open_0b", "open_1a", "open_1b", "pedal_0a", "pedal_1a", "ride_0a", "ride_0b", "ride_1a", "ride_1b", "ride_2a", "ride_2b", "bell_0a", "bell_1a", "crash_0a", "crash_1a", "shaker_0a", "shaker_0b", "shaker_0c", "shaker_0d", "tamb_0a", "tamb_0b", "tamb_0c", "clave_0a", "clave_0b", "cowbell_0a", "cowbell_0b", "stick_0a", "clap_0a", "clap_0b"] }],
  // Jam only, fetched the first time a genre uses them
  epiano: [{ id: 'ep', name: 'Electric piano', dir: 'real/epiano', keys: ['29_0', '29_1', '35_0', '35_1', '40_0', '40_1', '45_0', '45_1', '50_0', '50_1', '55_0', '55_1', '59_0', '59_1', '62_0', '62_1', '65_0', '65_1', '71_0', '71_1', '76_0', '76_1', '81_0', '81_1', '86_0', '86_1', '91_0', '91_1', '96_0', '96_1'], split: 0.17 }],
  organ: [{ id: 'organ', name: 'Organ', dir: 'mk/drawbar_organ', lo: 36, hi: 88, step: 2 }],
  strings: [{ id: 'strings', name: 'Strings', dir: 'real/strings', keys: ['36_0', '36_1', '40_0', '40_1', '43_0', '43_1', '47_0', '47_1', '48_0', '48_1', '50_0', '50_1', '52_0', '52_1', '53_0', '53_1', '55_0', '55_1', '57_0', '57_1', '59_0', '59_1', '60_0', '60_1', '62_0', '62_1', '64_0', '64_1', '65_0', '65_1', '66_0', '66_1', '67_0', '67_1', '69_0', '69_1', '71_0', '71_1', '72_0', '72_1', '74_0', '74_1', '76_0', '76_1', '77_0', '77_1', '79_0', '79_1', '83_0', '83_1', '86_0', '86_1'], split: 0.15 }],
  upright: [{ id: 'upright', name: 'Upright bass', dir: 'real/upright', keys: ['28_0', '28_1', '30_0', '30_1', '31_0', '31_1', '34_0', '34_1', '36_0', '36_1', '38_0', '40_0', '40_1', '42_0', '44_0', '45_0', '49_0', '52_0', '56_0', '59_0'], split: 0.43 }],
  horns: [{ id: 'horns', name: 'Horn section', dir: 'real/horns', keys: ['41_0', '41_1', '46_0', '46_1', '53_0', '53_1', '57_0', '57_1', '58_0', '58_1', '60_0', '60_1', '63_0', '63_1', '65_0', '65_1', '67_0', '67_1', '70_0', '70_1', '74_0', '74_1', '77_0', '77_1', '81_0', '81_1', '84_0', '84_1'], split: 0.15 }],
  synthbass: [{ id: 'synth', name: 'Synth bass', dir: 'mk/synth_bass_1', lo: 24, hi: 60, step: 2 }],
};
// Drum pieces and their loudness layers, each a list of alternate takes.
const KIT_LAYERS = {"kick": [["kick_0a", "kick_0b"], ["kick_1a", "kick_1b"], ["kick_2a", "kick_2b"]], "snare": [["snare_0a", "snare_0b"], ["snare_1a", "snare_1b"], ["snare_2a", "snare_2b"]], "ghost": [["ghost_0a", "ghost_0b"]], "xstick": [["xstick_0a", "xstick_0b"], ["xstick_1a", "xstick_1b"]], "hat": [["hat_0a", "hat_0b"], ["hat_1a", "hat_1b"], ["hat_2a", "hat_2b"]], "open": [["open_0a", "open_0b"], ["open_1a", "open_1b"]], "pedal": [["pedal_0a"], ["pedal_1a"]], "ride": [["ride_0a", "ride_0b"], ["ride_1a", "ride_1b"], ["ride_2a", "ride_2b"]], "bell": [["bell_0a"], ["bell_1a"]], "crash": [["crash_0a"], ["crash_1a"]], "shaker": [["shaker_0a", "shaker_0b", "shaker_0c", "shaker_0d"]], "tamb": [["tamb_0a", "tamb_0b", "tamb_0c"]], "clave": [["clave_0a", "clave_0b"]], "cowbell": [["cowbell_0a", "cowbell_0b"]], "stick": [["stick_0a"]], "clap": [["clap_0a", "clap_0b"]]};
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

// The files a sound is made of: [key, file name]. Notes are keyed note_layer.
function filesOf(s) {
  if (s.files) return s.files.map(f => [f, f]);
  if (s.keys) return s.keys.map(k => [k, k]); // note_layer, where not every note has every layer
  const notes = s.notes || Array.from({ length: Math.floor((s.hi - s.lo) / (s.step || 3)) + 1 }, (_, i) => s.lo + i * (s.step || 3));
  const out = [];
  for (const m of notes) {
    if (s.layers) for (let l = 0; l < s.layers; l++) out.push([`${m}_${l}`, `${m}_${l}`]);
    else out.push([`${m}_0`, `${m}`]);
  }
  return out;
}

function fetchRaw(s) {
  if (!banks[s.dir]) {
    const raw = (async () => {
      const map = new Map();
      await Promise.all(filesOf(s).map(async ([key, f]) => {
        try {
          const r = await fetch(`sounds/${s.dir}/${f}.mp3`);
          if (r.ok) map.set(key, await r.arrayBuffer());
        } catch (e) { /* offline and not cached yet */ }
      }));
      return map;
    })();
    banks[s.dir] = { raw, buffers: null, layers: null, decoding: null };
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
    await Promise.all([...raw].map(async ([k, buf]) => {
      try { out.set(k, await a.decodeAudioData(buf.slice(0))); } catch (e) { /* skip a bad file */ }
    }));
    if (out.size) {
      if (!s.files) { // per layer: note -> recording
        const layers = [];
        for (const [k, buf] of out) { const [m, l] = k.split('_').map(Number); (layers[l] ||= new Map()).set(m, buf); }
        b.layers = layers.filter(Boolean);
      }
      b.buffers = out;
    }
    b.decoding = null;
  })();
  return b;
}

// Starts downloading a voice's recordings without waking the audio system.
export function preload(voice) { const s = soundFor(voice); if (s) fetchRaw(s); }
// Resolves when a voice's recordings are ready to play.
export async function soundReady(voice, pick) { const s = soundFor(voice, pick); if (!s) return false; const b = decode(s); await b.decoding; return !!b.buffers; }

// The recording nearest a note, from the right loudness layer; notes far outside a real recording's range
// come from its soundfont stand-in.
function pickSample(s, b, midi, gain) {
  const L = b.layers.length > 1 && s.split && gain >= s.split ? 1 : 0;
  const near = map => { let best = null; for (const m of map.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m; return best; };
  let map = b.layers[L] || b.layers[0];
  let best = near(map);
  if (Math.abs(best - midi) > 3 && s.fill) {
    const fs = SOUNDS[s.voiceOf]?.find(x => x.id === s.fill);
    const fb = fs && decode(fs);
    if (fb?.layers) { const m2 = near(fb.layers[0]); if (Math.abs(m2 - midi) < Math.abs(best - midi)) { map = fb.layers[0]; best = m2; } }
  }
  return { buf: map.get(best), shift: midi - best };
}
for (const [v, list] of Object.entries(SOUNDS)) for (const x of list) x.voiceOf = v;

// Overdrive: an amp (gain into soft clipping) and a speaker cabinet (band-limited), shared by all its notes.
let ampIn = null;
function amp() {
  if (ampIn) return ampIn;
  const a = audio();
  ampIn = a.createGain(); ampIn.gain.value = 1;
  const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
  const pre = a.createGain(); pre.gain.value = 14;
  const sh = a.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i++) { const x = (i / 2047) * 2 - 1; curve[i] = Math.tanh(2.2 * x + 0.15 * x * x) / Math.tanh(2.2); }
  sh.curve = curve; sh.oversample = '4x';
  const mid = a.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 750; mid.Q.value = 0.8; mid.gain.value = 4;
  const lo = a.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 4200; lo.Q.value = 0.9;
  const lo2 = a.createBiquadFilter(); lo2.type = 'lowpass'; lo2.frequency.value = 6500;
  const post = a.createGain(); post.gain.value = 0.16;
  ampIn.connect(hp).connect(pre).connect(sh).connect(mid).connect(lo).connect(lo2).connect(post).connect(out('guitar'));
  return ampIn;
}

// Output: each voice has its own tone shaping and a send to a small-room reverb, then a gentle limiter.
let master = null, verb = null, post = null;
const voiceBus = {};
const SEND = { piano: 0.2, guitar: 0.16, bass: 0.03, drums: 0.07, epiano: 0.2, organ: 0.14, strings: 0.32, horns: 0.2, upright: 0.05, synthbass: 0.02, other: 0.1 };
// Where each part sits, left (-1) to right (1); drum pieces are placed one by one in drum().
const PAN = { piano: -0.22, epiano: -0.25, organ: -0.2, strings: 0, horns: 0.15, guitar: 0.28, bass: 0, upright: 0, synthbass: 0, drums: 0 };
const RELEASE = { piano: 0.45, epiano: 0.4, organ: 0.06, strings: 0.6, horns: 0.08, guitar: 0.14, bass: 0.07, upright: 0.12, synthbass: 0.05 };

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
    post = soft;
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

function playSample(s, b, freq, t, dur, gain, voice, line, pan) {
  const a = audio();
  const midi = 69 + 12 * Math.log2(freq / 440);
  const { buf, shift } = pickSample(s, b, midi, gain);
  const src = a.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 2 ** (shift / 12);
  const g = a.createGain();
  const level = Math.min(1, gain * 2.2);
  const release = RELEASE[voice] ?? 0.14;
  const end = t + Math.max(0.12, dur);
  g.gain.setValueAtTime(level, t);
  g.gain.setValueAtTime(level, end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + release);
  const dest = s.fx === 'amp' ? amp() : out(voice);
  if (pan && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = pan; src.connect(g).connect(pn).connect(dest); }
  else src.connect(g).connect(dest);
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
    if (b.layers) { playSample(s, b, freq, Math.max(a.currentTime, when || a.currentTime), dur, gain, voice, line, pan); return; }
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
  if (accent === 3) o.type = 'triangle'; // the second rhythm in a cross-rhythm
  o.frequency.value = accent === 3 ? 620 : accent === 2 ? 1760 : accent === 1 ? 1100 : 800;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(accent === 3 ? 0.7 : accent === 2 ? 0.9 : accent === 1 ? 0.55 : 0.3, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g).connect(a.destination);
  o.start(when);
  o.stop(when + 0.06);
  collecting?.push({ g, srcs: [o] });
}

// Microphone: one shared stream feeding an analyser.
let mic = null;
export const MIC_LEVELS = { normal: 3, high: 8, max: 20 };
export const micBoost = () => MIC_LEVELS[data.prefs.mic || 'high'] || 8;
export function setMicBoost(v) { data.prefs.mic = v; save(); if (mic) mic.boost.gain.value = micBoost(); }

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
  // Boost the input: with automatic gain off, phone and laptop mics give a weak signal.
  const boost = a.createGain();
  boost.gain.value = micBoost();
  src.connect(boost).connect(an);
  mic = { stream, an, boost, buf: new Float32Array(an.fftSize), sr: a.sampleRate };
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
// Groove letters -> recorded kit pieces (Virtuosity Drums, plus Versilian claps).
const KIT = { k: 'kick', s: 'snare', g: 'ghost', r: 'xstick', h: 'hat', o: 'open', f: 'pedal', c: 'crash', d: 'ride', b: 'bell', x: 'shaker', t: 'tamb', v: 'clave', p: 'clap', w: 'cowbell' };
const LEVEL = { k: 0.9, s: 0.62, g: 0.24, r: 0.42, h: 0.3, o: 0.27, f: 0.3, c: 0.34, d: 0.3, b: 0.27, x: 0.24, t: 0.27, v: 0.3, p: 0.34, w: 0.22 };
// as heard from the drummer's stool, a little narrowed
const DRUM_PAN = { h: 0.3, o: 0.3, f: 0.3, d: -0.35, b: -0.35, c: -0.25, x: 0.45, t: 0.4, v: -0.4, w: -0.3, p: 0.1 };
const rr = {};
// gain picks the loudness layer (soft, medium, hard), and the take changes each hit.
export function drum(type, when, gain = 1) {
  const a = audio();
  const t = Math.max(a.currentTime, when);
  const bank = decode(soundFor('drums'));
  const layers = KIT_LAYERS[KIT[type]];
  if (bank.buffers && layers) {
    const n = layers.length;
    const li = n === 1 ? 0 : n === 2 ? (gain >= 0.8 ? 1 : 0) : gain < 0.62 ? 0 : gain < 0.92 ? 1 : 2;
    const takes = layers[li];
    rr[type] = ((rr[type] ?? Math.floor(Math.random() * 4)) + 1) % takes.length;
    const buf = bank.buffers.get(takes[rr[type]]);
    if (buf) {
      const src = a.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.012;
      const g = a.createGain();
      const level = LEVEL[type] * (0.55 + 0.45 * Math.min(1.2, gain)) * (0.94 + Math.random() * 0.06);
      g.gain.setValueAtTime(level, t);
      if (DRUM_PAN[type] && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = DRUM_PAN[type]; src.connect(g).connect(pn).connect(out('drums')); }
      else src.connect(g).connect(out('drums'));
      src.start(t);
      // a closed hi-hat or the pedal stops an open one ringing
      if (type === 'h' || type === 'o' || type === 'f') choke('hihat', { g, src, end: t + buf.duration }, t);
      return;
    }
  }
  const alias = { g: 's', b: 'd', t: 'x', v: 'r', p: 's', w: 'r', f: 'h' };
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

// The app's own sound as it leaves the speakers, for recording yourself over the Jam.
export function appOutput() { out('other'); return post; }
