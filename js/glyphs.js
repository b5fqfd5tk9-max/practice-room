// Clefs and accidentals drawn as shapes, so they sit in the same place on every device.
// (Music font characters are placed differently by each phone's fonts.)
// Sizes are in stave gaps (g = distance between two stave lines).

const f = n => Math.round(n * 100) / 100;

// clef(type, x, bottom, g): x is the left edge, bottom the y of the bottom stave line.
export function clef(type, x, bottom, g, cls = '') {
  const P = (dx, dy, base) => `${f(x + dx * g)},${f(base + dy * g)}`;
  if (type === 'bass') {
    const y = bottom - 3 * g; // the F line, between the two dots
    const body = `M${P(0.15, -0.2, y)} C${P(0.25, -1.35, y)} ${P(2.45, -1.45, y)} ${P(2.4, 0.05, y)} C${P(2.35, 1.35, y)} ${P(1.25, 2.3, y)} ${P(0.05, 2.85, y)} L${P(0, 2.68, y)} C${P(1.0, 2.05, y)} ${P(1.82, 1.25, y)} ${P(1.82, 0.05, y)} C${P(1.82, -0.95, y)} ${P(0.85, -1.05, y)} ${P(0.55, -0.42, y)} Z`;
    return `<g class="gclef ${cls}"><path d="${body}"/><circle cx="${f(x + 0.5 * g)}" cy="${f(y - 0.05 * g)}" r="${f(0.4 * g)}"/><circle cx="${f(x + 2.85 * g)}" cy="${f(y - 0.5 * g)}" r="${f(0.16 * g)}"/><circle cx="${f(x + 2.85 * g)}" cy="${f(y + 0.5 * g)}" r="${f(0.16 * g)}"/></g>`;
  }
  if (type === 'treble') {
    const y = bottom - g; // the G line, where the curl ends
    const cx = x + 1.1 * g;
    const Q = (dx, dy) => `${f(cx + dx * g)},${f(y + dy * g)}`;
    const d = `M${Q(-0.55, 2.2)} C${Q(-0.6, 2.75)} ${Q(0.45, 2.8)} ${Q(0.42, 2.0)} C${Q(0.38, 0.6)} ${Q(-0.15, -1.4)} ${Q(0.05, -2.6)} C${Q(0.2, -3.5)} ${Q(0.8, -3.95)} ${Q(0.82, -3.3)} C${Q(0.85, -2.45)} ${Q(-1.0, -1.65)} ${Q(-1.0, -0.15)} C${Q(-1.0, 0.85)} ${Q(-0.1, 1.15)} ${Q(0.55, 0.95)} C${Q(1.2, 0.7)} ${Q(1.15, -0.4)} ${Q(0.4, -0.55)} C${Q(-0.2, -0.6)} ${Q(-0.5, 0.1)} ${Q(0.0, 0.35)}`;
    return `<g class="gclef ${cls}"><path d="${d}" class="gs" style="stroke-width:${f(0.22 * g)}px"/><circle cx="${f(cx - 0.42 * g)}" cy="${f(y + 2.15 * g)}" r="${f(0.3 * g)}"/></g>`;
  }
  // C clef (alto: middle line; tenor: 4th line from the bottom)
  const y = bottom - (type === 'tenor' ? 3 : 2) * g;
  const top = y - 2 * g, bot = y + 2 * g;
  const R = (dx, dy) => `${f(x + dx * g)},${f(y + dy * g)}`;
  const curl = s => `M${R(0.75, 0)} C${R(1.15, -0.25 * s)} ${R(1.25, -0.7 * s)} ${R(1.35, -1.3 * s)} C${R(1.45, -1.8 * s)} ${R(1.9, -2.0 * s)} ${R(2.25, -1.9 * s)} C${R(2.85, -1.75 * s)} ${R(2.8, -0.75 * s)} ${R(2.15, -0.75 * s)} C${R(1.75, -0.75 * s)} ${R(1.7, -1.15 * s)} ${R(1.95, -1.3 * s)}`;
  return `<g class="gclef ${cls}"><rect x="${f(x)}" y="${f(top)}" width="${f(0.4 * g)}" height="${f(4 * g)}"/><rect x="${f(x + 0.58 * g)}" y="${f(top)}" width="${f(0.13 * g)}" height="${f(4 * g)}"/><path d="${curl(1)} ${curl(-1)}" class="gs" style="stroke-width:${f(0.28 * g)}px"/></g>`;
}

// acc(a, cx, cy, g): a = -2 double flat, -1 flat, 0 natural, 1 sharp, 2 double sharp; centred on (cx, cy).
export function acc(a, cx, cy, g, cls = '') {
  const P = (dx, dy) => `${f(cx + dx * g)},${f(cy + dy * g)}`;
  const bar = (dy, w = 0.5, t = 0.11) => `M${P(-w, dy + 0.12 - t)} L${P(w, dy - 0.12 - t)} L${P(w, dy - 0.12 + t)} L${P(-w, dy + 0.12 + t)} Z`;
  const stem = (dx, y1, y2, t = 0.05) => `M${P(dx - t, y1)} L${P(dx + t, y1)} L${P(dx + t, y2)} L${P(dx - t, y2)} Z`;
  const flat = dx => stem(dx - 0.3, -1.75, 0.65) + ` M${P(dx - 0.25, 0.65)} C${P(dx + 0.85, 0.05)} ${P(dx + 0.75, -0.85)} ${P(dx - 0.25, -0.2)} L${P(dx - 0.25, -0.05)} C${P(dx + 0.4, -0.5)} ${P(dx + 0.55, 0.0)} ${P(dx - 0.25, 0.45)} Z`;
  let d;
  if (a === 1) d = stem(-0.22, -1.1, 1.25) + stem(0.22, -1.25, 1.1) + bar(-0.4) + bar(0.4);
  else if (a === -1) d = flat(0);
  else if (a === -2) d = flat(-0.35) + flat(0.45);
  else if (a === 0) d = stem(-0.25, -1.3, 0.55) + stem(0.25, -0.55, 1.3) + bar(-0.32, 0.25) + bar(0.32, 0.25);
  else d = `M${P(-0.45, -0.45)} L${P(-0.2, -0.45)} L${P(0, -0.2)} L${P(0.2, -0.45)} L${P(0.45, -0.45)} L${P(0.45, -0.2)} L${P(0.2, 0)} L${P(0.45, 0.2)} L${P(0.45, 0.45)} L${P(0.2, 0.45)} L${P(0, 0.2)} L${P(-0.2, 0.45)} L${P(-0.45, 0.45)} L${P(-0.45, 0.2)} L${P(-0.2, 0)} L${P(-0.45, -0.2)} Z`;
  return `<path d="${d}" class="gacc ${cls}"/>`;
}

// rest(dur, cx, y, g): crotchet (12), quaver (6) and semiquaver (3) rests, centred on the middle line y.
export function rest(dur, cx, y, g) {
  const P = (dx, dy) => `${f(cx + dx * g)},${f(y + dy * g)}`;
  const sw = f(0.2 * g);
  if (dur >= 12) {
    const d = `M${P(-0.3, -1.5)} L${P(0.3, -0.75)} C${P(-0.1, -0.4)} ${P(-0.25, -0.2)} ${P(-0.2, -0.05)} L${P(0.35, 0.6)} C${P(-0.25, 0.35)} ${P(-0.45, 0.85)} ${P(-0.05, 1.25)}`;
    return `<g class="grest"><path d="${d}" class="gs" style="stroke-width:${f(0.28 * g)}px"/></g>`;
  }
  const hook = dy => `<circle cx="${f(cx - 0.3 * g)}" cy="${f(y + (dy - 0.05) * g)}" r="${f(0.24 * g)}"/><path d="M${P(-0.35, dy + 0.1)} C${P(-0.05, dy + 0.25)} ${P(0.25, dy + 0.05)} ${P(0.4, dy - 0.25)}" class="gs" style="stroke-width:${sw}px"/>`;
  if (dur >= 6) return `<g class="grest">${hook(-0.5)}<path d="M${P(0.4, -0.75)} L${P(-0.05, 1.0)}" class="gs" style="stroke-width:${sw}px"/></g>`;
  return `<g class="grest">${hook(-0.5)}${hook(0.5)}<path d="M${P(0.45, -0.75)} L${P(-0.15, 1.5)}" class="gs" style="stroke-width:${sw}px"/></g>`;
}
