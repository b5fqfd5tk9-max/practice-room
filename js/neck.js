// Places a run of notes on a guitar or bass neck, keeping to one hand position where possible.

// tuning: open-string MIDI numbers, low string first.
// Returns [{s, f, m}] for each note of seq (same order).
export function placeOnNeck(seq, tuning, maxFret = 17, firstString = null) {
  if (!seq.length) return [];
  const peak = seq.indexOf(Math.max(...seq));
  const up = seq.slice(0, peak + 1);
  const placed = new Map();
  // first note: the string that holds it lowest on the neck (the lower string on a tie)
  let s = -1;
  tuning.forEach((o, k) => { const ff = seq[0] - o; if (ff >= 0 && (s < 0 || ff < seq[0] - tuning[s])) s = k; });
  if (s < 0) s = 0;
  if (firstString !== null && seq[0] - tuning[firstString] >= 0) s = firstString;
  let f = seq[0] - tuning[s];
  let pos = Math.max(0, f - 1);
  placed.set(seq[0], { s, f });
  for (const m of up.slice(1)) {
    if (placed.has(m)) continue;
    let best = null;
    for (let k = s; k < tuning.length; k++) {
      const ff = m - tuning[k];
      if (ff < 0) continue;
      if ((ff >= pos && ff <= pos + 4) || (ff === 0 && pos <= 1)) { best = { s: k, f: ff }; break; }
    }
    if (!best) {
      // shift position: on the current or next string, nearest fret to where the hand is
      let opt = null;
      for (let k = s; k < Math.min(tuning.length, s + 2); k++) {
        const ff = m - tuning[k];
        if (ff < 0 || ff > maxFret) continue;
        const cost = Math.abs(ff - pos) + (k - s) * 0.5;
        if (!opt || cost < opt.cost) opt = { s: k, f: ff, cost };
      }
      if (!opt) {
        const k = tuning.length - 1;
        opt = { s: k, f: Math.max(0, m - tuning[k]) };
      }
      best = { s: opt.s, f: opt.f };
      pos = best.f > pos + 4 ? best.f - 3 : Math.max(0, best.f - 1);
    }
    s = best.s;
    placed.set(m, best);
  }
  return seq.map(m => {
    const p = placed.get(m);
    if (p) return { ...p, m };
    // a note met only on the way down (melodic minor): nearest string
    let o = null;
    for (let k = 0; k < tuning.length; k++) {
      const ff = m - tuning[k];
      if (ff < 0 || ff > maxFret) continue;
      const near = [...placed.values()].reduce((d, q) => Math.min(d, Math.abs(q.s - k) * 2 + Math.abs(q.f - ff)), 99);
      if (!o || near < o.near) o = { s: k, f: ff, near };
    }
    return { s: o ? o.s : 0, f: o ? o.f : 0, m };
  });
}
