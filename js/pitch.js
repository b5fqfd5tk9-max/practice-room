// YIN pitch detection on a block of samples. Returns {freq, clarity} or null.

export function detectPitch(buf, sr, { minF = 38, maxF = 1400, threshold = 0.15, minRms = 0.004 } = {}) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < minRms) return null;

  const tauMin = Math.floor(sr / maxF);
  const tauMax = Math.min(Math.floor(sr / minF), Math.floor(buf.length / 2));
  const W = buf.length - tauMax;
  const d = new Float32Array(tauMax + 1);

  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < W; i++) {
      const x = buf[i] - buf[i + tau];
      sum += x * x;
    }
    d[tau] = sum;
  }

  // Cumulative mean normalised difference.
  let run = 0;
  d[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += d[tau];
    d[tau] = run ? (d[tau] * tau) / run : 1;
  }

  let tau = -1;
  for (let t = Math.max(2, tauMin); t < tauMax; t++) {
    if (d[t] < threshold) {
      while (t + 1 < tauMax && d[t + 1] < d[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;

  // Parabolic interpolation for sub-sample accuracy.
  const a = d[tau - 1], b = d[tau], c = d[tau + 1] ?? b;
  const den = a + c - 2 * b;
  const shift = den ? (a - c) / (2 * den) : 0;
  return { freq: sr / (tau + shift), clarity: 1 - b, rms };
}

// Smooths detections: reports a note only after it holds for a few frames.
export function makeStabiliser(frames = 3) {
  let last = null, count = 0;
  return midi => {
    if (midi === null) { count = 0; last = null; return null; }
    const n = Math.round(midi);
    if (n === last) count++;
    else { last = n; count = 1; }
    return count >= frames ? n : null;
  };
}
