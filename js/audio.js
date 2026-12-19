// Shared Web Audio context, simple instrument voices and the microphone.

let ctx = null;

export function audio() {
  if (!ctx) {
    // iOS 17+: play through the speaker even when the ring/silent switch is on.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

// A short tone. voice: 'piano' | 'guitar' | 'bass' | 'click'
export function tone(freq, { voice = 'piano', when = 0, dur = 1.2, gain = 0.35 } = {}) {
  const a = audio();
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
  const a = audio();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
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
}

export const micOn = () => !!mic;
