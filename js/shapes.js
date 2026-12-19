// Scale positions on guitar and bass, scale degrees, and suggested fingering (fretted and piano).
//
// Positions: each scale gets five shapes that join up along the neck. They are built from the
// pentatonic "boxes" (two notes per string, moving across the strings), then filled in with the
// rest of the scale inside the same frets. On a guitar in standard tuning these are the CAGED
// shapes, named by the chord shape inside them; on bass and other tunings they are numbered.

const mod = (n, m) => ((n % m) + m) % m;

// ---------- degrees ----------
const DEG = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
export function degreeOf(semi, pcsFromTonic = null) {
  const s = mod(semi, 12);
  // a sharpened 4th rather than a flattened 5th when the scale also has a perfect 5th and no 4th
  if (s === 6 && pcsFromTonic && pcsFromTonic.includes(7) && !pcsFromTonic.includes(5)) return '♯4';
  // an augmented 5th in a scale with a 6th already
  if (s === 8 && pcsFromTonic && pcsFromTonic.includes(9) && !pcsFromTonic.includes(7)) return '♯5';
  return DEG[s];
}
// Colour class: root, 3rd, 5th, 7th, other.
export function degreeClass(semi) {
  const s = mod(semi, 12);
  if (s === 0) return 'd1';
  if (s === 3 || s === 4) return 'd3';
  if (s === 7) return 'd5';
  if (s === 10 || s === 11) return 'd7';
  return 'dx';
}

// Pitch classes of a run: up to the top note, and on the way down.
export function runPcs(seq, tonicPc) {
  const peak = seq.indexOf(Math.max(...seq));
  const rel = arr => [...new Set(arr.map(m => mod(m - tonicPc, 12)))].sort((a, b) => a - b);
  return { up: rel(seq.slice(0, peak + 1)), down: rel(seq.slice(peak)) };
}

// ---------- positions ----------
const CAGED_MAJOR = { 0: 'E', 2: 'D', 4: 'C', 7: 'A', 9: 'G' };
const CAGED_MINOR = { 0: 'E', 3: 'D', 5: 'C', 7: 'A', 10: 'G' };

// open: open-string MIDI (low first, capo included). rel: semitones from the tonic in the scale.
// Returns up to five shapes ordered up the neck: {name, short, notes:[{s, f, m}], minF, maxF, seq}.
export function positions(open, tonicPc, rel, { caged = false, anchorString = 0, maxFret = 17 } = {}) {
  const has = x => rel.includes(x);
  const minorish = has(3) && !has(4);
  const penta = minorish ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  const inPenta = m => penta.includes(mod(m - tonicPc, 12));
  const inScale = m => rel.includes(mod(m - tonicPc, 12));
  const n = open.length;
  const out = [];
  for (let f0 = 0; f0 <= 11; f0++) {
    const a = open[anchorString] + f0;
    if (!inPenta(a)) continue;
    // two pentatonic notes per string, moving across from the anchor string
    const box = [];
    let s = anchorString, count = 0;
    for (let m = a; box.length < 2 * (n - anchorString) && m < a + 48; m++) {
      if (!inPenta(m)) continue;
      while (s < n - 1 && (count >= 2 || m - open[s] > f0 + 5) && m - open[s + 1] >= Math.max(0, f0 - 2)) { s++; count = 0; }
      const f = m - open[s];
      if (f < 0 || f > maxFret + 2) break;
      box.push({ s, f, m });
      count++;
      if (s === n - 1 && count >= 2) break;
    }
    if (box.length < 4) continue;
    let minF = Math.min(...box.map(p => p.f)), maxF = Math.max(...box.map(p => p.f));
    // fill in the scale inside the same frets, every string (lower strings too, e.g. a 5-string's B)
    const taken = new Set();
    const notes = [];
    for (let k = 0; k < n; k++) {
      for (let f = minF; f <= maxF; f++) {
        const m = open[k] + f;
        if (!inScale(m) || taken.has(m)) continue;
        taken.add(m);
        notes.push({ s: k, f, m });
      }
    }
    // a scale note missing in the middle of the range (e.g. the raised 7th in harmonic minor): one fret outside
    const lo = Math.min(...notes.map(p => p.m)), hi = Math.max(...notes.map(p => p.m));
    for (let m = lo; m <= hi; m++) {
      if (!inScale(m) || taken.has(m)) continue;
      let best = null;
      for (let k = 0; k < n; k++) {
        const f = m - open[k];
        if (f < 0 || f > maxFret + 2) continue;
        const d = f < minF ? minF - f : f > maxF ? f - maxF : 0;
        if (d <= 1 && (!best || d < best.d)) best = { s: k, f, m, d };
      }
      if (best) { taken.add(m); notes.push({ s: best.s, f: best.f, m }); }
    }
    minF = Math.min(...notes.map(p => p.f)); maxF = Math.max(...notes.map(p => p.f));
    notes.sort((x, y) => x.m - y.m);
    const off = mod(a - tonicPc, 12);
    const letter = caged ? (minorish ? CAGED_MINOR : CAGED_MAJOR)[off] : null;
    out.push({ anchorOff: off, f0, notes, minF, maxF, letter });
  }
  // number from the shape that starts on the key note, then up the neck
  const sorted = out.sort((x, y) => x.f0 - y.f0);
  const rootIdx = Math.max(0, sorted.findIndex(p => p.anchorOff === 0));
  sorted.forEach((p, i) => {
    const num = mod(i - rootIdx, sorted.length) + 1;
    p.num = num;
    p.name = p.letter ? `${p.letter} shape` : `Position ${num}`;
    p.short = p.letter || String(num);
    const ms = p.notes.map(x => x.m);
    p.seq = [...ms, ...ms.slice(0, -1).reverse()];
  });
  return sorted;
}

// Every note of the scale on the neck, for the whole-neck view.
export function wholeNeck(open, tonicPc, rel, maxFret = 15) {
  const out = [];
  for (let s = 0; s < open.length; s++) for (let f = 0; f <= maxFret; f++) {
    const m = open[s] + f;
    if (rel.includes(mod(m - tonicPc, 12))) out.push({ s, f, m });
  }
  return out;
}

// One finger per fret inside a position; open strings are 0.
export function fretFinger(f, minF, maxF) {
  if (f === 0) return '0';
  const base = minF === 0 ? 1 : minF;
  const span = maxF - base;
  let x = f - base + 1;
  if (span >= 4 && x >= 3) x -= 1; // a five-fret shape: index or little finger stretches
  return String(Math.max(1, Math.min(4, x)));
}

// Fingers for an exam run placed by placeOnNeck: one finger per fret, following the hand as it
// shifts (up with the first finger, down with the fourth).
export function runFingers(placed) {
  let pos = null, prev = null;
  return placed.map((p, i) => {
    if (p.f === 0) { prev = p; return '0'; }
    if (pos === null) {
      const ahead = placed.slice(i, i + 6).map(q => q.f).filter(f => f > 0 && f >= p.f - 3 && f <= p.f + 3);
      pos = Math.min(p.f, ...ahead);
      if (Math.max(...ahead) > pos + 3) pos = p.f;
    } else if (p.f < pos || p.f > pos + 3) {
      const upward = !prev || p.m >= prev.m;
      pos = upward ? p.f : Math.max(1, p.f - 3);
    }
    prev = p;
    return String(p.f - pos + 1);
  });
}

// ---------- piano fingering ----------
const BLACK = [1, 3, 6, 8, 10];
const isBlack = m => BLACK.includes(mod(m, 12));

// Standard scale fingering, worked out from the usual rules: thumbs only on white keys,
// the thumb on the key note when it is white, the 4th finger on a black key where it can be,
// and the little finger only at the ends. seq: the run (up and down). Returns finger numbers.
export function pianoFingers(seq, hand = 'rh') {
  if (seq.length < 2) return seq.map(() => 1);
  const peak = seq.indexOf(Math.max(...seq));
  const up = seq.slice(0, peak + 1);
  const down = seq.slice(peak);
  const fu = fingerRun(up, hand);
  const fd = fingerRun([...down].reverse(), hand).reverse();
  return [...fu, ...fd.slice(1)];
}

function fingerRun(run, hand) {
  // run ascends. distinct pitch classes in order inside one octave
  const tonic = run[0];
  const degs = [];
  for (const m of run) { const r = mod(m - tonic, 12); if (!degs.includes(r)) degs.push(r); }
  if (degs.length === 12) return chromaticFingers(run, hand);
  if (degs.length !== 7) return arpOrOther(run, hand, degs.length);
  // the repeating unit, ascending: RH 1 2 3 1 2 3 4, LH 4 3 2 1 3 2 1
  const unit = hand === 'rh' ? [1, 2, 3, 1, 2, 3, 4] : [4, 3, 2, 1, 3, 2, 1];
  let best = null;
  for (let r = 0; r < 7; r++) {
    const f = degs.map((_, i) => unit[mod(i + r, 7)]);
    const keys = degs.map(d => tonic + d);
    if (f.some((x, i) => x === 1 && isBlack(keys[i]))) continue;
    let score = 0;
    if (!isBlack(tonic) && f[0] === 1) score += 8;
    if (f.some((x, i) => x === 4 && isBlack(keys[i]))) score += 4;
    // white-key scales: thumbs on the 1st and 4th (RH) or 1st and 5th (LH) degrees
    if (hand === 'rh' && f[0] === 1 && f[3] === 1) score += 1;
    if (hand === 'lh' && f[0] === 1 && f[4] === 1) score += 1;
    if (!best || score > best.score) best = { f, score };
  }
  if (!best) return run.map(() => '');
  // the books' left hand for G♯ minor keeps the 4th finger on F double sharp
  if (hand === 'lh' && mod(tonic, 12) === 8 && degs.includes(3)) best.f = [3, 2, 1, 3, 2, 1, 4];
  const byDeg = new Map(degs.map((d, i) => [d, best.f[i]]));
  const out = run.map(m => byDeg.get(mod(m - tonic, 12)));
  // the ends: RH finishes on 5 where the thumb would come; LH starts on 5 (or 4) likewise
  const last = out.length - 1;
  if (hand === 'rh') {
    if (out[last] === 1) out[last] = Math.min(5, out[last - 1] + 1);
    if (out[0] === 4) out[0] = 2;
  } else {
    if (out[0] === 1) out[0] = Math.min(5, out[1] + 1);
  }
  return out;
}

function chromaticFingers(run, hand) {
  // 3 on black keys, 1 on white, 2 on the white key next to another white (E-F, B-C)
  return run.map((m, i) => {
    if (isBlack(m)) return 3;
    const nb = hand === 'rh' ? run[i - 1] : run[i + 1];
    return nb !== undefined && !isBlack(nb) && Math.abs(nb - m) === 1 ? 2 : 1;
  });
}

function arpOrOther(run, hand, n) {
  if (n !== 3 && n !== 4) return run.map(() => '');
  // root-position arpeggios: RH 1 2 3 (4 for a 7th chord), 5 at the top; LH 5 4 2 1 (5 4 3 2 1 for a 7th)
  const cycleR = n === 3 ? [1, 2, 3] : [1, 2, 3, 4];
  const cycleL = n === 3 ? [4, 2, 1] : [4, 3, 2, 1];
  const out = run.map((_, i) => (hand === 'rh' ? cycleR[i % n] : cycleL[i % n]));
  const last = out.length - 1;
  if (hand === 'rh') out[last] = 5;
  else { out[0] = 5; out[last] = 1; }
  return out;
}
