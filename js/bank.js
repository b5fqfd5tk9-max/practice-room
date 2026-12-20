// Turns the syllabus data into rows of practice items with notes to play and check.
import { PIANO, ABRSM_SPEED, GUITAR_TECH, BASS_TECH, TRP } from './syllabus.js';
import {
  parseNote, pretty, spellScale, spellChord, parseChord, chordLabel, CHORD_TYPES, SCALE_TYPES,
  atOrAbove, scaleSeq, arpSeq, dom7Seq, chromaticSeq, parallelSeq, contrarySeq, mod, plainName,
} from './music.js';

const slug = s => s.toLowerCase().replace(/♯/g, 's').replace(/♭/g, 'b').replace(/[^a-z0-9]+/g, '-');
const OCT = n => (n === 1 ? '1 octave' : `${n} octaves`);
const HANDS = { HS: 'hands separately', HT: 'hands together' };

function keyOf(s) {
  // 'B♭ major' -> {tonic:'B♭', minor:false}
  const [t, q] = s.split(' ');
  return { tonic: pretty(t), minor: q === 'minor', pc: parseNote(t).pc };
}

function tempoOf(kind, g, speed) {
  let k = 'scale';
  if (['arp', 'dom7', 'dim7'].includes(kind)) k = 'arp';
  if (['third-apart', 'sixth-apart', 'chromsixth'].includes(kind)) k = 'apart';
  if (speed) k = speed;
  const t = Array.isArray(ABRSM_SPEED[k]) ? ABRSM_SPEED[k][g] : ABRSM_SPEED[k][g];
  if (!t) return null;
  return { bpm: t[0], unit: t[1] === 'h' ? 'minim' : 'crotchet', per: t[1] === 'h' ? 4 : 2 };
}

// ---------- Piano (ABRSM) ----------
function pianoRows(g) {
  const rows = [];
  for (const [kind, title, keys, o] of PIANO[g]) {
    const oct = o.oct || 1;
    const base = oct >= 4 ? 48 : 60;
    const tempo = tempoOf(kind, g, o.speed);
    const specBits = [o.fifth ? 'a 5th' : OCT(oct)];
    if (o.hands) specBits.push(HANDS[o.hands]);
    if (['contrary'].includes(kind)) specBits.push('hands starting on the tonic (unison)');
    if (['third-apart', 'sixth-apart', 'chromsixth'].includes(kind)) specBits.push('hands together');
    if (o.apart && o.apart !== 'unison') specBits.push('hands starting ' + o.apart);
    if (o.apart === 'unison') specBits.push('hands starting on the same note');
    specBits.push(o.art || 'legato');
    const entries = [];
    for (const k of keys) {
      if (Array.isArray(k)) { entries.push(pianoEntry(kind, k, null, o, oct, base, g)); continue; }
      const key = keyOf(k);
      if (key.minor && o.minor === 'both') {
        entries.push(pianoEntry(kind, k, 'harmonic', o, oct, base, g));
        entries.push(pianoEntry(kind, k, 'melodic', o, oct, base, g));
      } else if (key.minor) {
        const forms = o.minor === 'nhm' ? ['natural', 'harmonic', 'melodic'] : o.minor === 'hm' ? ['harmonic', 'melodic'] : ['harmonic'];
        entries.push(pianoEntry(kind, k, forms.length > 1 ? forms : forms[0], o, oct, base, g));
      } else entries.push(pianoEntry(kind, k, null, o, oct, base, g));
    }
    const formNote = o.minor === 'nhm' ? 'Minors: natural, harmonic or melodic, at your choice.' : o.minor === 'hm' ? 'Minors: harmonic or melodic, at your choice.' : o.minor === 'both' ? 'Minors: harmonic and melodic.' : '';
    rows.push({ title, spec: specBits.join(' · '), tempo, note: formNote, src: 'ABRSM', entries });
  }
  return rows;
}

function pianoEntry(kind, k, form, o, octD, baseD, g) {
  const id = `piano:${g}:${kind}:${slug(Array.isArray(k) ? k.join('-') : k)}${typeof form === 'string' ? ':' + form : ''}${o.art === 'staccato' ? ':st' : ''}`;
  const e = { id, kind, hands: o.hands || (kind === 'contrary' || kind.startsWith('chrom') && kind !== 'chromatic' ? 'contrary' : 'HT'), art: o.art || 'legato', instrument: 'piano' };
  const forms = Array.isArray(form) ? form : null;
  e.forms = forms;
  const build = (f, ov = {}) => {
    const oct = ov.octs || octD;
    const base = ov.octs ? (oct >= 3 ? 48 : 60) : baseD;
    if (Array.isArray(k)) { // chromatic contrary / sixth: [lh, rh]
      const lh = atOrAbove(parseNote(k[0]).pc, kind === 'chromsixth' ? 48 : 55);
      const rh = k[0] === k[1] ? lh : atOrAbove(parseNote(k[1]).pc, lh + 1);
      if (kind === 'chromsixth') return { rh: chromaticSeq(rh, oct), lh: chromaticSeq(lh, oct), names: [] };
      const c = contrarySeq(rh, lh, 'chromatic', oct, { chromatic: true });
      return { ...c, names: [] };
    }
    if (['chromatic', 'wholetone', 'dim7'].includes(kind)) {
      const s = atOrAbove(parseNote(k).pc, base);
      const rh = kind === 'chromatic' ? chromaticSeq(s, oct) : kind === 'wholetone' ? scaleSeq(s, 'wholetone', oct) : arpSeq(s, 'dim7', oct);
      return { rh, lh: rh.map(m => m - 12), names: kind === 'dim7' ? spellChord(k, 'dim7') : kind === 'wholetone' ? spellScale(k, 'wholetone') : [] };
    }
    if (kind === 'dom7') {
      const t = parseNote(k);
      const rh = dom7Seq(t.pc, base, oct);
      const domName = pretty(spellScale(k, 'major')[4]);
      return { rh, lh: rh.map(m => m - 12), names: spellChord(domName, '7'), dominant: domName };
    }
    const key = keyOf(k);
    const type = key.minor ? (f || 'harmonic') : 'major';
    const t = atOrAbove(key.pc, base);
    if (kind === 'arp') {
      const tt = o.inv && oct >= 4 ? t - 12 : t;
      const rh = arpSeq(tt, key.minor ? 'min' : 'maj', oct, { inv: o.inv || 0, fifth: o.fifth });
      return { rh, lh: rh.map(m => m - 12), names: spellChord(key.tonic, key.minor ? 'min' : 'maj') };
    }
    if (kind === 'contrary') {
      const c = contrarySeq(t, t, type, oct, { fifth: o.fifth });
      return { ...c, names: spellScale(key.tonic, type) };
    }
    if (kind === 'third-apart') { const p = parallelSeq(t - 12, type, oct, 2); return { lh: p.lo, rh: p.hi, names: spellScale(key.tonic, type) }; }
    if (kind === 'sixth-apart') { const p = parallelSeq(t, type, oct, 5, -5); return { lh: p.lo, rh: p.hi, names: spellScale(key.tonic, type) }; }
    if (kind === 'thirds') { const p = parallelSeq(t, type, oct, 2); return { lh: p.lo, rh: p.hi, oneHand: true, names: spellScale(key.tonic, type) }; }
    if (kind === 'sixths') { const p = parallelSeq(t + 12, type, oct, 5, -5); return { lh: p.lo, rh: p.hi, oneHand: true, names: spellScale(key.tonic, type) }; }
    const rh = scaleSeq(t, type, oct, { fifth: o.fifth });
    return { rh, lh: rh.map(m => m - 12), names: spellScale(key.tonic, type), namesDown: type === 'melodic' ? spellScale(key.tonic, 'natural') : null };
  };
  e.build = build;
  if (!o.fifth) e.octs = octD;
  e.maxOcts = 4;
  const kname = Array.isArray(k) ? (k[0] === k[1] ? `starting on ${pretty(k[0])}` : `LH ${pretty(k[0])}, RH ${pretty(k[1])}`) : k;
  e.label = kind === 'dom7' ? `in the key of ${pretty(k)}` : ['chromatic', 'wholetone', 'dim7'].includes(kind) ? `starting on ${pretty(k)}` : kname + (typeof form === 'string' ? ` (${form})` : '');
  e.short = e.label;
  e.request = requestText(kind, e, o);
  e.twoVoice = !['scale', 'staccato', 'arp', 'chromatic', 'wholetone', 'dim7', 'dom7'].includes(kind);
  e.checkHint = e.twoVoice ? 'For the microphone check, play the right hand only.' : '';
  e.tempo = tempoOf(kind, g, o.speed);
  return e;
}

function requestText(kind, e, o) {
  const what = { scale: 'scale', staccato: 'staccato scale', contrary: 'contrary-motion scale', chromatic: 'chromatic scale', chromcontrary: 'chromatic contrary-motion scale',
    chromsixth: 'chromatic scale a major sixth apart', wholetone: 'whole-tone scale', 'third-apart': 'scale a third apart', 'sixth-apart': 'scale a sixth apart',
    thirds: 'scale in thirds', sixths: 'scale in sixths', arp: 'arpeggio', dom7: 'dominant seventh', dim7: 'diminished seventh' }[kind];
  return { what, hands: o.hands, art: o.art };
}

// ---------- Guitar (Trinity Acoustic) ----------
const WORDS = [
  ['jazz melodic minor', 'jazzmel'], ['natural minor', 'natural'], ['harmonic minor', 'harmonic'], ['melodic minor', 'melodic'],
  ['major pentatonic', 'majpent'], ['pentatonic major', 'majpent'], ['minor pentatonic', 'minpent'], ['dorian', 'dorian'], ['mixolydian', 'mixolydian'],
  ['blues', 'blues'], ['major', 'major'], ['minor', 'natural'],
];
const scaleWord = rest => WORDS.find(([w]) => rest === w)?.[1];

function guitarRows(g) {
  const T = GUITAR_TECH[g];
  const per = g <= 2 ? 1 : 2;
  const scales = [], arps = [], studies = [];
  for (const [kind, label, range, extra] of T.rows) {
    if (kind === 'seq') continue;
    const id = `guitar:${g}:${kind}:${slug(label)}:${range}${extra ? ':' + slug(extra) : ''}`;
    if (kind === 'study') { studies.push({ id, label, study: true, instrument: 'guitar' }); continue; }
    const tonic = pretty(label.split(' ')[0]);
    const rest = label.split(' ').slice(1).join(' ');
    const octs = typeof range === 'number' ? range : 1;
    const opts = { fifth: range === 'fifth', toTwelfth: range === '12th' };
    const start = atOrAbove(parseNote(tonic).pc, 40);
    const e = { id, kind, instrument: 'guitar', hands: 'one', tempo: { bpm: kind === 'scale' ? T.scale : T.arp, unit: 'crotchet', per } };
    if (typeof range === 'number') e.octs = octs;
    e.maxOcts = 3;
    e.movable = true;
    const rangeText = range === 'fifth' ? 'to the 5th' : range === '12th' ? 'to the 12th' : OCT(octs);
    if (kind === 'scale') {
      const type = scaleWord(rest);
      e.build = (f, ov = {}) => ({ rh: scaleSeq(ov.start ?? start, type, ov.octs || octs, opts), names: spellScale(tonic, type), namesDown: type === 'melodic' ? spellScale(tonic, 'natural') : null });
      e.label = `${tonic} ${SCALE_TYPES[type].name}${extra ? ' (' + extra + ')' : ''}`;
      e.sub = rangeText;
      e.request = { what: SCALE_TYPES[type].name + ' scale' };
      scales.push(e);
    } else {
      let type = 'maj', root = tonic, name;
      if (kind === 'arp' || kind === 'broken') { type = rest === 'minor' ? 'min' : 'maj'; name = `${tonic} ${rest}`; }
      if (kind === 'arpType') { type = rest; name = `${tonic} ${CHORD_TYPES[type].name}`; }
      if (kind === 'dom7on') { type = '7'; name = `${tonic}7 (${extra})`; }
      if (kind === 'dim7') { type = 'dim7'; name = `diminished 7th starting and finishing on ${tonic}`; }
      const s2 = atOrAbove(parseNote(root).pc, 40);
      e.build = (f, ov = {}) => {
        const st = ov.start ?? s2, n = ov.octs || octs;
        let rh = arpSeq(st, type, n, opts);
        if (kind === 'broken') rh = brokenChord(st, type, n, opts.toTwelfth);
        return { rh, names: spellChord(root, type) };
      };
      e.label = (kind === 'broken' ? 'Broken chord: ' : kind === 'dim7' || kind === 'dom7on' ? '' : 'Arpeggio: ') + name;
      e.sub = rangeText + (kind === 'broken' ? ' · pattern shown is a common one; follow the Trinity book' : '');
      e.request = { what: kind === 'broken' ? 'broken chord' : 'arpeggio' };
      arps.push(e);
    }
  }
  const rows = [];
  const tempoTxt = (bpm) => ({ bpm, unit: 'crotchet', per });
  if (scales.length) rows.push({ title: 'Scales', spec: 'from memory · ascending and descending', tempo: tempoTxt(T.scale), src: 'Trinity Acoustic', entries: scales });
  if (arps.length) rows.push({ title: 'Arpeggios and broken chords', spec: 'from memory', tempo: tempoTxt(T.arp), src: 'Trinity Acoustic', entries: arps });
  if (studies.length) rows.push({ title: 'Exercises and studies', spec: 'printed in Trinity’s Guitar Scales, Arpeggios & Studies book', src: 'Trinity Acoustic', entries: studies });
  return rows;
}

function brokenChord(root, type, octs, toTwelfth) {
  const tones = [];
  const iv = CHORD_TYPES[type].iv;
  for (let o = 0; o <= octs; o++) for (const i of iv) tones.push(root + 12 * o + i);
  const top = toTwelfth ? root + 19 : root + 12 * octs;
  const t = tones.filter(m => m <= top + 7);
  const up = [];
  for (let i = 0; i + 2 < t.length && t[i] < top; i++) up.push(t[i], t[i + 1], t[i + 2], t[i + 1]);
  up.push(top);
  return [...up, ...up.slice(0, -1).reverse()];
}

// ---------- Bass (RSL) ----------
function bassRows(g) {
  const rows = [];
  for (const [title, spec, bpm, types] of BASS_TECH[g]) {
    const isChords = title.toLowerCase().includes('chord');
    const per = /quaver/.test(spec) ? 2 : 1;
    const entries = [];
    for (const [tname, code, roots] of types) {
      for (const r of roots) {
        const root = pretty(r);
        const id = `bass:${g}:${slug(title)}:${code}:${slug(r)}`;
        const base = roots.length === 10 ? 31 : 28;
        const start = atOrAbove(parseNote(root).pc, base);
        const e = { id, instrument: 'bass', hands: 'one', tempo: { bpm, unit: 'crotchet', per } };
        const octs = /2 octaves/.test(spec) || code === 'major2' || code === 'major' && tname.includes('2 octaves') ? 2 : 1;
        if (code.startsWith('chord:') || code.startsWith('arp:')) {
          const type = code.split(':')[1];
          const high = title.startsWith('High');
          const s = high ? atOrAbove(parseNote(root).pc, 43) : start;
          e.chord = code.startsWith('chord:');
          e.build = (f, ov = {}) => (e.chord ? { chord: CHORD_TYPES[type].iv.map(i => s + i), rh: arpSeq(s, type, 1), names: spellChord(root, type) }
            : { rh: arpSeq(ov.start ?? s, type, ov.octs || 1), names: spellChord(root, type) });
          if (!e.chord) { e.octs = 1; e.maxOcts = 3; e.movable = true; }
          e.label = `${root} ${tname}`;
          e.request = { what: e.chord ? 'chord' : 'arpeggio' };
        } else {
          const type = code === 'major2' ? 'major' : code;
          e.build = (f, ov = {}) => ({ rh: scaleSeq(ov.start ?? start, type, ov.octs || octs), names: spellScale(root, type) });
          e.octs = octs; e.maxOcts = 3; e.movable = true;
          e.label = `${root} ${tname}`;
          e.request = { what: 'scale' };
        }
        e.tempo = isChords ? null : e.tempo;
        entries.push(e);
      }
    }
    rows.push({ title, spec, tempo: isChords ? null : { bpm, unit: 'crotchet', per }, src: 'RSL', entries, chordRow: isChords });
  }
  return rows;
}

export function techRows(inst, g) {
  if (inst === 'piano') return pianoRows(g);
  if (inst === 'guitar') return guitarRows(g);
  return bassRows(g).filter(r => !r.chordRow);
}

// ---------- Chords ----------
const MAJ_DEG = { I: [0, 'maj'], ii: [2, 'min'], iii: [4, 'min'], IV: [5, 'maj'], V: [7, 'maj'], vi: [9, 'min'], V7: [7, '7'], Imaj7: [0, 'maj7'], IVmaj7: [5, 'maj7'], iim7: [2, 'm7'], iiim7: [4, 'm7'], vim7: [9, 'm7'] };
const MIN_DEG = { I: [0, 'min', 'i'], ii: null, iii: [3, 'maj', 'III'], IV: [5, 'min', 'iv'], V: [7, 'maj', 'V'], vi: [8, 'maj', 'VI'], V7: [7, '7', 'V7'], Imaj7: [0, 'm7', 'im7'], IVmaj7: [5, 'm7', 'ivm7'], iim7: [2, 'm7b5', 'iiø7'], iiim7: [3, 'maj7', 'IIImaj7'], vim7: [8, 'maj7', 'VImaj7'] };

function degreeChord(key, deg) {
  const k = keyOf(key);
  const d = (k.minor ? MIN_DEG : MAJ_DEG)[deg];
  if (!d) return null;
  const names = spellScale(k.tonic, k.minor ? 'natural' : 'major');
  const idx = [0, 2, 3, 4, 5, 7, 8, 9].indexOf(d[0]);
  const rootName = k.minor
    ? ({ 0: names[0], 2: names[1], 3: names[2], 5: names[3], 7: names[4], 8: names[5] })[d[0]]
    : ({ 0: names[0], 2: names[1], 4: names[2], 5: names[3], 7: names[4], 9: names[5] })[d[0]];
  void idx;
  return { root: rootName, type: d[1], roman: k.minor ? d[2] : deg };
}

export function keysFor(inst, g) {
  if (inst === 'piano') {
    const set = [];
    for (let i = 0; i <= g; i++) for (const [kind, , keys] of PIANO[i]) if (['scale', 'arp'].includes(kind)) for (const k of keys) if (typeof k === 'string' && !set.includes(k)) set.push(k);
    return set;
  }
  const t = TRP[inst].improv;
  const set = [];
  for (let i = 0; i <= g; i++) for (const k of t[i]) if (k !== 'any' && !set.includes(k)) set.push(k);
  if (t[g][0] === 'any') for (const k of ['C major', 'G major', 'D major', 'A major', 'E major', 'B major', 'F major', 'B♭ major', 'E♭ major', 'A♭ major', 'A minor', 'E minor', 'B minor', 'D minor', 'G minor', 'C minor', 'F minor', 'F♯ minor', 'C♯ minor']) if (!set.includes(k)) set.push(k);
  return set;
}

function chordEntry(inst, c, idPrefix, extra = {}) {
  const label = chordLabel(c);
  return { id: `${idPrefix}:${slug(label)}`, label, chordInfo: c, instrument: inst, isChord: true, ...extra };
}

// Chord rows for a grade in a chosen key.
export function chordRows(inst, g, key) {
  const rows = [];
  if (inst === 'guitar') {
    const seqs = GUITAR_TECH[g].rows.filter(r => r[0] === 'seq');
    if (seqs.length) rows.push({ title: 'Chord sequences and cadences', spec: 'exam technical work', src: 'Trinity Acoustic',
      entries: seqs.map(([, label, chords]) => ({ id: `guitar:${g}:seq:${slug(label)}`, label, seq: chords.map(parseChord), instrument: 'guitar', isSeq: true })) });
  }
  if (inst === 'bass') {
    for (const r of bassRows(g).filter(r => r.chordRow)) rows.push(r);
  }
  if (inst === 'piano') return pianoChordRows(g, key);
  // Trinity Rock & Pop chord types, cumulative, in the chosen key.
  for (let i = g; i >= 0; i--) {
    const lvl = TRP.chords[i];
    const list = [];
    for (const d of lvl.degrees || []) { const c = degreeChord(key, d); if (c) list.push(chordEntry(inst, c, `${inst}:trp:${i}:${slug(key)}`, { roman: c.roman })); }
    if (!lvl.degrees && lvl.types) {
      for (const deg of ['I', 'IV', 'V']) {
        const base = degreeChord(key, deg);
        for (const t of lvl.types) {
          if (i === 0 && ((t === 'min') !== (CHORD_TYPES[base.type].iv[1] === 3))) continue;
          list.push(chordEntry(inst, { root: base.root, type: t }, `${inst}:trp:${i}:${slug(key)}`));
        }
      }
    }
    if (lvl.slash) {
      for (const deg of ['I', 'IV', 'V']) {
        const c = degreeChord(key, deg);
        const third = spellChord(c.root, c.type)[1];
        list.push(chordEntry(inst, { ...c, bass: third }, `${inst}:trp:${i}:${slug(key)}`));
      }
    }
    const seen = new Set();
    const uniq = list.filter(e => !seen.has(e.label) && seen.add(e.label));
    if (!uniq.length) continue;
    rows.push({ title: (i === g ? 'New at this grade: ' : `From ${i === 0 ? 'Initial' : 'Grade ' + i}: `) + lvl.text, spec: `in ${key}`, src: 'Trinity Rock & Pop', entries: uniq });
  }
  return rows;
}

function pianoChordRows(g, key) {
  const rows = [];
  const k = keyOf(key);
  const prim = ['I', 'IV', 'V'].map(d => degreeChord(key, d));
  rows.push({ title: 'Primary triads', spec: `in ${key} · root position`, src: 'Suggested', entries: prim.map(c => chordEntry('piano', c, `piano:ch:${slug(key)}`, { roman: c.roman })) });
  if (g >= 3) {
    const t = prim[0];
    rows.push({ title: 'Tonic triad inversions', spec: 'root position, first and second inversion', src: 'Suggested',
      entries: [0, 1, 2].map(inv => chordEntry('piano', { ...t, inv }, `piano:ch:${slug(key)}:inv${inv}`, { label: chordLabel(t) + [' (root)', ' (1st inv.)', ' (2nd inv.)'][inv] })) });
  }
  if (g >= 5) {
    const v7 = degreeChord(key, 'V7');
    const lt = plainName(k.pc + 11, false);
    rows.push({ title: 'Sevenths', spec: 'dominant and diminished', src: 'Suggested',
      entries: [chordEntry('piano', v7, `piano:ch:${slug(key)}`, { roman: 'V7' }), chordEntry('piano', { root: lt, type: 'dim7' }, `piano:ch:${slug(key)}`)] });
  }
  if (g >= 6) {
    const cad = [['Perfect (V–I)', ['V', 'I']], ['Imperfect (I–V)', ['I', 'V']]];
    if (g >= 7) cad.push(['Interrupted (V–vi)', ['V', 'vi']]);
    if (g >= 8) cad.push(['Plagal (IV–I)', ['IV', 'I']]);
    rows.push({ title: 'Cadences', spec: 'the cadences used in the aural tests at this grade', src: 'ABRSM aural',
      entries: cad.map(([n, degs]) => ({ id: `piano:cad:${slug(key)}:${slug(n)}`, label: n, seq: degs.map(d => degreeChord(key, d)), instrument: 'piano', isSeq: true })) });
  }
  return rows;
}

export { degreeChord, keyOf };
