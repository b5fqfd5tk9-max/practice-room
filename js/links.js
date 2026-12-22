// Routine steps link into the app: worked out from the wording, or chosen by hand.

// Places a step can be linked to by hand.
export const TARGETS = [
  { id: 'scales', label: 'Technique: scales and arpeggios', t: { v: 'grades', sec: 'tech' } },
  { id: 'chords', label: 'Technique: chords', t: { v: 'grades', sec: 'chords' } },
  { id: 'notes', label: 'Musicianship: note reading', t: { v: 'grades', sec: 'reading', rsub: 'notes' } },
  { id: 'sight', label: 'Musicianship: sight-reading', t: { v: 'grades', sec: 'reading', rsub: 'sight' } },
  { id: 'rhythm', label: 'Musicianship: rhythm reading', t: { v: 'grades', sec: 'reading', rsub: 'rhythm' } },
  { id: 'pieces', label: 'Exam: pieces and songs', t: { v: 'grades', sec: 'pieces' } },
  { id: 'quiz', label: 'Exam: mock exam and scales trainer', t: { v: 'grades', sec: 'quiz' } },
  { id: 'plan', label: 'Exam: plan', t: { v: 'grades', sec: 'plan' } },
  { id: 'theory', label: 'Musicianship: theory', t: { v: 'grades', sec: 'theory' } },
  { id: 'aural', label: 'Musicianship: aural tests', t: { v: 'aural' } },
  { id: 'explore', label: 'Technique: chord and scale reference', t: { v: 'explore', sub: 'chords' } },
  { id: 'games', label: 'Musicianship: keyboard games', t: { v: 'explore', sub: 'piano' } },
  { id: 'metronome', label: 'Tools: metronome', t: { v: 'tools', sub: 'metronome' } },
  { id: 'tuner', label: 'Tools: tuner', t: { v: 'tools', sub: 'tuner' } },
  { id: 'jam', label: 'Tools: Jam (backing track)', t: { v: 'tools', sub: 'backing' } },
  { id: 'record', label: 'Tools: record yourself', t: { v: 'tools', sub: 'record' } },
];

// [words, explore scale id, name]
const SCALE_WORDS = [
  [/minor pentatonic|pentatonic minor/, 'minpent', 'minor pentatonic'],
  [/major pentatonic|pentatonic major/, 'majpent', 'major pentatonic'],
  [/pentatonic/, 'minpent', 'minor pentatonic'],
  [/blues scale|\bblues\b/, 'blues', 'blues'],
  [/natural minor/, 'nminor', 'natural minor'],
  [/harmonic minor|minor\b.*\bharmonic|harmonic\b.*\bminor/, 'hminor', 'harmonic minor'],
  [/melodic minor|minor\b.*\bmelodic|melodic\b.*\bminor/, 'mminor', 'melodic minor'],
  [/chromatic/, 'chrom', 'chromatic'],
  [/dorian/, 'dorian', 'dorian'],
  [/mixolydian/, 'mixo', 'mixolydian'],
  [/\bminor\b/, 'nminor', 'minor'],
  [/\bmajor\b/, 'major', 'major'],
];
const NUM = { one: 1, two: 2, three: 3, four: 4, 1: 1, 2: 2, 3: 3, 4: 4 };

function keyIn(text) {
  const m = text.match(/(?:^|[\s(,])([A-G])(♯|♭|#|b)?(?=[\s,).;]|$)/);
  if (!m) return null;
  return m[1] + (m[2] ? (m[2] === '#' || m[2] === '♯' ? '♯' : '♭') : '');
}

// Works out a link from a step's wording, or null.
export function autoLink(text, inst) {
  const s = text.toLowerCase();
  const bpm = +(s.match(/(\d{2,3})\s*bpm/) || [])[1] || null;
  const isArp = /arpeggio/.test(s);
  if (/\bscales?\b|arpeggio|pentatonic|\bbox\b/.test(s) && !/warm-?up/.test(s)) {
    const sw = SCALE_WORDS.find(([re]) => re.test(s));
    const octs = NUM[(s.match(/\b(one|two|three|four|[1-4])\s+octaves?/) || [])[1]] || null;
    const two = /\b(two|2|both)\s+positions\b/.test(s);
    const box = (s.match(/\bbox\s*(\d)/) || [])[1];
    const key = keyIn(text);
    return {
      v: 'grades', sec: 'tech',
      item: { type: isArp ? 'arp' : sw ? sw[1] : 'major', typeName: isArp ? 'arpeggio' : sw ? sw[2] : 'major', key, octs, two, box: box ? +box : null },
    };
  }
  if (/sight[- ]?read/.test(s)) return { v: 'grades', sec: 'reading', rsub: 'sight' };
  if (/rhythm/.test(s) && !/strum/.test(s)) return { v: 'grades', sec: 'reading', rsub: 'rhythm' };
  if (/note reading|reading drill|read(ing)? notes|\breading\b/.test(s)) return { v: 'grades', sec: 'reading', rsub: 'notes' };
  if (/\bchords?\b|cadence/.test(s) && !/strum|improvis|jam|backing/.test(s)) {
    const key = /\bin\s+[A-G]/.test(text) ? keyIn(text.slice(text.search(/\bin\s+[A-G]/) + 2)) : null;
    return { v: 'grades', sec: 'chords', key };
  }
  if (/record/.test(s)) return { v: 'tools', sub: 'record' };
  if (/piece|song|repertoire/.test(s)) return { v: 'grades', sec: 'pieces' };
  if (/strum|improvis|jam|backing|play along|root,? fifth|bass ?line|groove/.test(s)) {
    const jam = { drums: true, bass: true, chords: true };
    if (inst === 'bass') jam.bass = false;
    if (inst === 'guitar' && /strum|chord/.test(s)) jam.chords = false;
    if (/one chord|single chord/.test(s)) jam.prog = 'one';
    else if (/blues/.test(s)) jam.prog = 'blues';
    if (bpm) jam.bpm = bpm;
    return { v: 'tools', sub: 'backing', jam };
  }
  if (/2 and 4|beats 2|lock in|back ?beat/.test(s)) return { v: 'tools', sub: 'metronome', bpm, back: true };
  if (/metronome|click|bpm|warm-?up|finger|1-2-3-4|technique/.test(s)) return { v: 'tools', sub: 'metronome', bpm };
  if (/aural|\bear\b|interval|listening/.test(s)) return { v: 'aural' };
  if (/tun(e|ing|er)/.test(s)) return { v: 'tools', sub: 'tuner' };
  if (/keyboard|note names|five-finger|5-finger/.test(s) && inst === 'piano') return { v: 'explore', sub: 'piano' };
  return null;
}

// The link for a routine step: its own choice, or the automatic one.
export function linkFor(step, inst) {
  if (step.link === 'none') return null;
  if (step.link) { const t = TARGETS.find(x => x.id === step.link); if (t) return t.t; }
  return autoLink(step.t, inst);
}

// A short label for a link.
export function describe(t) {
  if (!t) return '';
  if (t.item) {
    const i = t.item;
    const what = i.type === 'arp' ? 'arpeggio' : `${i.typeName} scale`;
    const txt = `${i.key ? i.key + ' ' : ''}${what}${i.octs ? `, ${i.octs} octave${i.octs > 1 ? 's' : ''}` : ''}`;
    return txt[0].toUpperCase() + txt.slice(1);
  }
  if (t.v === 'grades' && t.sec === 'chords' && t.key) return `Chords in ${t.key}`;
  if (t.v === 'tools' && t.sub === 'metronome') return `Metronome${t.bpm ? ` at ${t.bpm}` : ''}${t.back ? ', 2 and 4' : ''}`;
  if (t.v === 'tools' && t.sub === 'backing') return 'Jam (backing track)';
  const m = TARGETS.find(x => Object.entries(x.t).every(([k, v]) => t[k] === v) && Object.keys(x.t).length === ['v', 'sec', 'rsub', 'sub'].filter(k => t[k] !== undefined).length);
  return m ? m.label.replace(/^Grades: |^Tools: |^Explore: /, '').replace(/^./, c => c.toUpperCase()) : 'Open';
}

// A backing track for a scale link, or null.
const JAMMABLE = ['major', 'majpent', 'nminor', 'hminor', 'mminor', 'minpent', 'blues', 'dorian', 'mixo'];
export function jamLink(t) {
  if (!t?.item || !JAMMABLE.includes(t.item.type)) return null;
  return { v: 'tools', sub: 'backing', jam: { scale: t.item.type, tonic: t.item.key || null } };
}

export function go(t, inst) { dispatchEvent(new CustomEvent('practice-go', { detail: { ...t, inst } })); }
