// Graded technical requirements, taken from the published syllabuses:
// - ABRSM Piano Practical Grades (scales from 2021; unchanged in the 2023-24, 2025-26 and 2027-28 syllabuses)
// - Trinity College London Acoustic Guitar (from 2020): technical work, both sets
// - Trinity College London Rock & Pop Guitar and Bass (from 2018): session skills keys and chord types
// - RSL Rockschool Bass (2018/2024 syllabus): technical exercises
// Grade 0 is Initial (ABRSM, Trinity) or Debut (RSL).

export const GRADE_NAMES = {
  piano: ['Initial', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
  guitar: ['Initial', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
  bass: ['Debut / Initial', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
};

export const SOURCES = {
  piano: 'ABRSM Piano scales and arpeggios (from 2021, unchanged to 2028)',
  guitar: 'Trinity Acoustic Guitar technical work (from 2020) with Trinity Rock & Pop keys and chords (from 2018)',
  bass: 'RSL Rockschool Bass technical exercises with Trinity Rock & Pop keys and chords (from 2018)',
};

// ---------- ABRSM piano ----------
// Tempo guide (four even quavers per beat). unit 'q' crotchet, 'h' minim.
export const ABRSM_SPEED = {
  scale: [[54, 'q'], [60, 'q'], [66, 'q'], [80, 'q'], [100, 'q'], [60, 'h'], [72, 'h'], [80, 'h'], [88, 'h']],
  arp: [[52, 'q'], [58, 'q'], [63, 'q'], [72, 'q'], [80, 'q'], [44, 'h'], [50, 'h'], [56, 'h'], [66, 'h']],
  apart: { 7: [60, 'h'], 8: [60, 'h'] },
  legato3: { 7: [46, 'h'], 8: [52, 'h'] },
  stacc36: { 7: [54, 'h'], 8: [54, 'h'] },
};

// Row: [kind, title, keys, options]
// kinds: scale, staccato, contrary, chromatic, chromcontrary, chromsixth, wholetone, third-apart, sixth-apart,
//        thirds, sixths, arp, dom7, dim7
// minor forms: 'nhm' natural/harmonic/melodic at choice, 'hm' harmonic or melodic at choice, 'both' harmonic and melodic, 'h' harmonic
export const PIANO = [
  /* Initial */ [
    ['scale', 'Scales', ['C major', 'D minor'], { oct: 1, hands: 'HS', minor: 'nhm' }],
    ['contrary', 'Contrary-motion scale', ['C major'], { fifth: true }],
    ['arp', 'Arpeggios (broken chord pattern)', ['C major', 'D minor'], { fifth: true, hands: 'HS' }],
  ],
  /* Grade 1 */ [
    ['scale', 'Scales', ['C major'], { oct: 1, hands: 'HT' }],
    ['scale', 'Scales', ['G major', 'F major', 'A minor', 'D minor'], { oct: 2, hands: 'HS', minor: 'nhm' }],
    ['contrary', 'Contrary-motion scale', ['C major'], { oct: 1 }],
    ['arp', 'Arpeggios', ['G major', 'A minor'], { oct: 1, hands: 'HS' }],
  ],
  /* Grade 2 */ [
    ['scale', 'Scales', ['G major', 'F major', 'A minor', 'D minor'], { oct: 2, hands: 'HT', minor: 'nhm' }],
    ['scale', 'Scales', ['D major', 'A major', 'E minor', 'G minor'], { oct: 2, hands: 'HS', minor: 'nhm' }],
    ['contrary', 'Contrary-motion scale', ['C major'], { oct: 2 }],
    ['chromatic', 'Chromatic scale', ['D'], { oct: 1, hands: 'HS' }],
    ['arp', 'Arpeggios', ['D major', 'A major', 'E minor', 'G minor'], { oct: 2, hands: 'HS' }],
  ],
  /* Grade 3 */ [
    ['scale', 'Scales', ['D major', 'A major', 'E minor', 'G minor'], { oct: 2, hands: 'HT', minor: 'hm' }],
    ['scale', 'Scales', ['B♭ major', 'E♭ major', 'B minor', 'C minor'], { oct: 2, hands: 'HS', minor: 'hm' }],
    ['contrary', 'Contrary-motion scale', ['E major'], { oct: 2 }],
    ['chromcontrary', 'Chromatic contrary-motion scale', [['D', 'D']], { oct: 1, apart: 'unison' }],
    ['arp', 'Arpeggios', ['D major', 'A major', 'E minor', 'G minor'], { oct: 2, hands: 'HT' }],
    ['arp', 'Arpeggios', ['B♭ major', 'E♭ major', 'B minor', 'C minor'], { oct: 2, hands: 'HS' }],
  ],
  /* Grade 4 */ [
    ['scale', 'Scales', ['B♭ major', 'E♭ major', 'B minor', 'C minor'], { oct: 2, hands: 'HT', minor: 'hm' }],
    ['scale', 'Scales', ['B major', 'F♯ major', 'A♭ major', 'F♯ minor', 'F minor'], { oct: 2, hands: 'HS', minor: 'hm' }],
    ['contrary', 'Contrary-motion scales', ['E♭ major', 'C minor'], { oct: 2, minor: 'h' }],
    ['chromatic', 'Chromatic scale', ['F♯'], { oct: 2, hands: 'HT' }],
    ['arp', 'Arpeggios', ['B♭ major', 'E♭ major', 'B minor', 'C minor'], { oct: 2, hands: 'HT' }],
    ['arp', 'Arpeggios', ['B major', 'F♯ major', 'A♭ major', 'F♯ minor', 'F minor'], { oct: 2, hands: 'HS' }],
  ],
  /* Grade 5 */ [
    ['scale', 'Scales', ['A major', 'E major', 'B major', 'F♯ major', 'D♭ major', 'F♯ minor', 'C♯ minor', 'G♯ minor', 'E♭ minor', 'B♭ minor'], { oct: 2, hands: 'HT', minor: 'hm', art: 'legato' }],
    ['staccato', 'Staccato scales', ['A♭ major', 'F minor'], { oct: 2, hands: 'HS', minor: 'hm', art: 'staccato' }],
    ['contrary', 'Contrary-motion scales', ['D♭ major', 'C♯ minor'], { oct: 2, minor: 'h' }],
    ['chromcontrary', 'Chromatic contrary-motion scale', [['F♯', 'A♯']], { oct: 2, apart: 'a major 3rd apart (LH F♯, RH A♯)' }],
    ['arp', 'Arpeggios', ['A major', 'E major', 'B major', 'F♯ major', 'A♭ major', 'D♭ major', 'F♯ minor', 'C♯ minor', 'G♯ minor', 'E♭ minor', 'F minor', 'B♭ minor'], { oct: 2, hands: 'HT' }],
    ['dim7', 'Diminished seventh', ['B'], { oct: 2, hands: 'HS' }],
  ],
  /* Grade 6 */ [
    ['scale', 'Scales', ['D major', 'F major', 'A♭ major', 'B major', 'D minor', 'F minor', 'G♯ minor', 'B minor'], { oct: 4, hands: 'HT', minor: 'both', art: 'legato or staccato' }],
    ['contrary', 'Contrary-motion scales', ['D major', 'F major', 'A♭ major', 'B major', 'D minor', 'F minor', 'G♯ minor', 'B minor'], { oct: 2, minor: 'h' }],
    ['chromatic', 'Chromatic scales', ['G♯', 'B'], { oct: 4, hands: 'HT', art: 'legato or staccato' }],
    ['arp', 'Arpeggios (root position)', ['D major', 'F major', 'A♭ major', 'B major', 'D minor', 'F minor', 'G♯ minor', 'B minor'], { oct: 4, hands: 'HT' }],
    ['dom7', 'Dominant sevenths (resolving on the tonic)', ['D', 'F', 'A♭', 'B'], { oct: 4, hands: 'HT' }],
    ['dim7', 'Diminished sevenths', ['G♯', 'B'], { oct: 4, hands: 'HT' }],
  ],
  /* Grade 7 */ [
    ['scale', 'Scales', ['D♭ major', 'E major', 'G major', 'B♭ major', 'C♯ minor', 'E minor', 'G minor', 'B♭ minor'], { oct: 4, hands: 'HT', minor: 'both', art: 'legato or staccato' }],
    ['third-apart', 'Scales a third apart', ['D♭ major', 'E major', 'G major', 'B♭ major', 'C♯ minor', 'E minor', 'G minor', 'B♭ minor'], { oct: 4, minor: 'h', art: 'legato or staccato' }],
    ['contrary', 'Contrary-motion scales', ['D♭ major', 'E major', 'G major', 'B♭ major', 'C♯ minor', 'E minor', 'G minor', 'B♭ minor'], { oct: 2, minor: 'h', art: 'legato or staccato' }],
    ['thirds', 'Legato scale in thirds', ['G major'], { oct: 2, hands: 'HS', art: 'legato', speed: 'legato3' }],
    ['thirds', 'Staccato scale in thirds', ['G major'], { oct: 2, hands: 'HS', art: 'staccato', speed: 'stacc36' }],
    ['chromcontrary', 'Chromatic contrary-motion scale', [['C♯', 'E']], { oct: 2, apart: 'a minor 3rd apart (LH C♯, RH E)', art: 'legato or staccato' }],
    ['arp', 'Arpeggios (first inversion only)', ['D♭ major', 'E major', 'G major', 'B♭ major', 'C♯ minor', 'E minor', 'G minor', 'B♭ minor'], { oct: 4, hands: 'HT', inv: 1 }],
    ['dom7', 'Dominant sevenths (resolving on the tonic)', ['D♭', 'E', 'G', 'B♭'], { oct: 4, hands: 'HT' }],
    ['dim7', 'Diminished sevenths', ['B♭', 'E'], { oct: 4, hands: 'HT' }],
  ],
  /* Grade 8 */ [
    ['scale', 'Scales', ['C major', 'E♭ major', 'F♯ major', 'A major', 'C minor', 'E♭ minor', 'F♯ minor', 'A minor'], { oct: 4, hands: 'HT', minor: 'both', art: 'legato or staccato' }],
    ['sixth-apart', 'Scales a sixth apart', ['C major', 'E♭ major', 'F♯ major', 'A major', 'C minor', 'E♭ minor', 'F♯ minor', 'A minor'], { oct: 4, minor: 'h', art: 'legato or staccato' }],
    ['contrary', 'Contrary-motion scales', ['C major', 'E♭ major', 'F♯ major', 'A major', 'C minor', 'E♭ minor', 'F♯ minor', 'A minor'], { oct: 2, minor: 'h', art: 'legato or staccato' }],
    ['thirds', 'Legato scale in thirds', ['E♭ major'], { oct: 2, hands: 'HS', art: 'legato', speed: 'legato3' }],
    ['sixths', 'Staccato scale in sixths', ['C major'], { oct: 2, hands: 'HS', art: 'staccato', speed: 'stacc36' }],
    ['chromsixth', 'Chromatic scale a major sixth apart', [['E♭', 'C']], { oct: 4, art: 'legato or staccato' }],
    ['wholetone', 'Whole-tone scales', ['E♭', 'C'], { oct: 4, hands: 'HT', art: 'legato or staccato' }],
    ['arp', 'Arpeggios (second inversion only)', ['C major', 'E♭ major', 'F♯ major', 'A major', 'C minor', 'E♭ minor', 'F♯ minor', 'A minor'], { oct: 4, hands: 'HT', inv: 2 }],
    ['dom7', 'Dominant sevenths (resolving on the tonic)', ['C', 'E♭', 'F♯', 'A'], { oct: 4, hands: 'HT' }],
    ['dim7', 'Diminished sevenths', ['E♭', 'C'], { oct: 4, hands: 'HT' }],
  ],
];

// ---------- Trinity Acoustic Guitar technical work (Sets A and B combined) ----------
// [kind, label, octaves or 'fifth'|'12th', extra]
// kinds: scale (label 'C major', 'A natural minor', 'G pentatonic major', 'E dorian', 'Eb blues'...), arp, dom7on (dominant 7th arpeggio on a note),
//        dim7, broken, study (from the Trinity book, no audio), seq (chord sequence)
export const GUITAR_TECH = [
  { scale: 60, arp: 60, rows: [
    ['scale', 'C major', 'fifth'], ['scale', 'G major', 'fifth'], ['scale', 'D natural minor', 'fifth'],
    ['arp', 'G major', 'fifth'], ['arp', 'C major', 'fifth'], ['arp', 'D minor', 'fifth'],
  ] },
  { scale: 72, arp: 72, rows: [
    ['scale', 'C major', 1], ['scale', 'G major', 1], ['scale', 'A natural minor', 1],
    ['arp', 'G major', 1], ['arp', 'C major', 1], ['arp', 'A minor', 1],
    ['seq', 'I–V7–I in C major', ['C', 'G7', 'C']],
  ] },
  { scale: 88, arp: 88, rows: [
    ['scale', 'D major', 1, 'open position'], ['scale', 'D major', 1, 'closed position'], ['scale', 'B♭ major', 2],
    ['scale', 'E harmonic minor', 2], ['scale', 'A jazz melodic minor', 2],
    ['arp', 'D major', 1], ['broken', 'E minor', 2], ['broken', 'A minor', '12th'],
    ['seq', 'ii–V7–I in C major', ['Dm', 'G7', 'C']], ['seq', 'ii–V–I in D major', ['Em', 'A', 'D']],
  ] },
  { scale: 60, arp: 60, rows: [
    ['scale', 'C major', 2], ['scale', 'A major', 2], ['scale', 'B harmonic minor', 2], ['scale', 'G melodic minor', 2], ['scale', 'G major pentatonic', 2],
    ['arp', 'C major', 2], ['study', 'B♭ major: ascending slurs'], ['study', 'G minor: half barré study'],
    ['seq', 'ii–V7–I in G major', ['Am', 'D7', 'G']],
  ] },
  { scale: 68, arp: 68, rows: [
    ['scale', 'E major', 2, 'open position'], ['scale', 'E major', 2, 'closed position'], ['scale', 'F♯ harmonic minor', 2], ['scale', 'A natural minor', 2],
    ['dom7on', 'E', 2, 'dominant 7th in the key of A'], ['study', 'F major: IV–V–I'], ['study', 'D major: slurred'], ['study', 'F♯ minor: half barré study'],
    ['seq', 'D–B7–Em7–A7', ['D', 'B7', 'Em7', 'A7']],
  ] },
  { scale: 80, arp: 80, rows: [
    ['scale', 'B major', 2], ['scale', 'G natural minor', 2], ['scale', 'F harmonic minor', 2], ['scale', 'F melodic minor', 2], ['scale', 'E dorian', 2],
    ['dim7', 'C', 2], ['seq', 'I–vi–ii–V7–I in G major', ['G', 'Em', 'Am', 'D7', 'G']], ['study', 'A major: paired slurs'],
    ['seq', 'F♯m7–Bm7–Em9–A7', ['F#m7', 'Bm7', 'Em9', 'A7']],
  ] },
  { scale: 92, arp: 60, rows: [
    ['scale', 'A major', 3], ['scale', 'E major', 3], ['scale', 'A melodic minor', 3], ['scale', 'A jazz melodic minor', 3],
    ['scale', 'E♭ major', 2], ['scale', 'C harmonic minor', 2], ['scale', 'G major', 2], ['scale', 'C dorian', 2],
    ['arp', 'E major', 3], ['arp', 'F major', 3], ['arp', 'F minor', 3], ['arp', 'E minor', 3], ['arp', 'C minor', 2], ['arp', 'E♭ major', 2],
    ['dom7on', 'B', 2, 'dominant 7th in E major, starting and finishing on B'], ['arpType', 'D maj7', '12th'],
    ['seq', 'Dm7–G7–Cmaj7', ['Dm7', 'G7', 'Cmaj7']], ['seq', 'B♭maj7–Gm7–Cm7–F9', ['Bbmaj7', 'Gm7', 'Cm7', 'F9']],
  ] },
  { scale: 118, arp: 90, rows: [
    ['scale', 'E major', 3], ['scale', 'E harmonic minor', 3], ['scale', 'E mixolydian', 2], ['arp', 'E major', 3], ['dom7on', 'E', 3, 'dominant 7th starting and finishing on E'],
    ['scale', 'E♭ major', 2], ['scale', 'E♭ melodic minor', 2], ['scale', 'E♭ blues', 2], ['arp', 'E♭ minor', 2],
    ['scale', 'G major', 3], ['scale', 'G harmonic minor', 3], ['scale', 'G mixolydian', 2], ['arp', 'G major', 3], ['dom7on', 'G', 3, 'dominant 7th starting and finishing on G'],
    ['scale', 'C major', 2], ['scale', 'C melodic minor', 2], ['scale', 'C blues', 2], ['arp', 'C minor', 2],
    ['arpType', 'A maj7', '12th'],
    ['seq', 'Fm7sus4–B♭9–B♭6/9', ['Fm7sus4', 'Bb9', 'Bb6/9']], ['seq', 'Am9–D13–Gmaj7', ['Am9', 'D13', 'Gmaj7']],
    ['seq', 'Dm7♭5–G7–Cm7', ['Dm7b5', 'G7', 'Cm7']], ['seq', 'Fmaj7–Dm7–Gm7–C9–Fmaj7', ['Fmaj7', 'Dm7', 'Gm7', 'C9', 'Fmaj7']],
  ] },
  { scale: 132, arp: 100, rows: [
    ['scale', 'F major', 3], ['scale', 'F harmonic minor', 3], ['scale', 'F jazz melodic minor', 3], ['arp', 'F major', 3], ['dom7on', 'F', 3, 'dominant 7th starting and finishing on F'],
    ['scale', 'F♯ major', 2], ['scale', 'F♯ melodic minor', 2], ['scale', 'F♯ major pentatonic', 2], ['arp', 'F♯ minor', 2],
    ['scale', 'B♭ major', 3], ['scale', 'B♭ harmonic minor', 3], ['scale', 'B♭ jazz melodic minor', 3], ['arp', 'B♭ major', 3], ['dom7on', 'B♭', 3, 'dominant 7th starting and finishing on B♭'],
    ['scale', 'D major', 2], ['scale', 'D melodic minor', 2], ['scale', 'D major pentatonic', 2], ['arp', 'D minor', 2],
    ['dim7', 'E', 2], ['arpType', 'D m7', '12th'],
    ['seq', 'Bm7–E7–Amaj7', ['Bm7', 'E7', 'Amaj7']], ['seq', 'E♭m7–A♭9–D♭maj7', ['Ebm7', 'Ab9', 'Dbmaj7']],
    ['seq', 'Gmaj7–Em7–Am7–D13♭9–G6', ['Gmaj7', 'Em7', 'Am7', 'D13b9', 'G6']],
    ['seq', 'D♯m7♭5–G♯7–C♯m7', ['D#m7b5', 'G#7', 'C#m7']], ['seq', 'C6–Am7–Dm7–G7–Cmaj7', ['C6', 'Am7', 'Dm7', 'G7', 'Cmaj7']],
  ] },
];

// ---------- RSL Rockschool Bass technical exercises ----------
// groups: [title, spec, tempo, [[typeLabel, scaleOrChordType, roots]]]
const E_TO_E = ['G', 'G♯', 'A', 'A♯', 'B', 'C', 'C♯', 'D', 'D♯', 'E'];
export const BASS_TECH = [
  [['Scales', '1 octave', 70, [['major', 'major', ['E', 'A']], ['minor pentatonic', 'minpent', ['E', 'A']]]],
   ['Chords (open position, strummed once)', '', 70, [['major', 'chord:maj', ['E', 'A']], ['minor', 'chord:min', ['E', 'A']]]]],
  [['Scales', '1 octave', 70, [['major', 'major', ['E', 'A', 'G']], ['natural minor', 'natural', ['E', 'A', 'G']], ['minor pentatonic', 'minpent', ['E', 'A', 'G']], ['major pentatonic', 'majpent', ['E', 'A', 'G']]]],
   ['Arpeggios', '1 octave', 70, [['major', 'arp:maj', ['E', 'A', 'G']], ['minor', 'arp:min', ['E', 'A', 'G']]]]],
  [['Scales', '1 octave', 80, [['major', 'major', ['C', 'G', 'A']], ['natural minor', 'natural', ['C', 'G', 'A']], ['minor pentatonic', 'minpent', ['C', 'G', 'A']], ['major pentatonic', 'majpent', ['C', 'G', 'A']]]],
   ['Arpeggios', '1 octave', 80, [['major', 'arp:maj', ['C', 'G', 'A']], ['minor', 'arp:min', ['C', 'G', 'A']]]]],
  [['Scales', '2 octaves, crotchets', 90, [['major', 'major', ['G', 'A', 'B']], ['natural minor', 'natural', ['G', 'A', 'B']], ['minor pentatonic', 'minpent', ['G', 'A', 'B']], ['major pentatonic', 'majpent', ['G', 'A', 'B']], ['blues', 'blues', ['G', 'A', 'B']]]],
   ['Arpeggios', '1 octave, crotchets', 90, [['major', 'arp:maj', ['G', 'A', 'B']], ['minor', 'arp:min', ['G', 'A', 'B']], ['dominant 7th', 'arp:7', ['G', 'A', 'B']]]]],
  [['Scales', '1 octave, quavers', 80, [['major', 'major', ['F', 'B♭']], ['natural minor', 'natural', ['A', 'B', 'C', 'D']], ['minor pentatonic', 'minpent', ['A', 'B', 'C', 'D']], ['major pentatonic', 'majpent', ['F', 'B♭']], ['blues', 'blues', ['A', 'B', 'C', 'D']]]],
   ['Arpeggios', '1 octave, quavers', 80, [['major', 'arp:maj', ['A', 'B', 'C', 'D']], ['minor', 'arp:min', ['A', 'B', 'C', 'D']], ['dominant 7th', 'arp:7', ['A', 'B', 'C', 'D']]]]],
  [['Scales', '2 octaves, quavers', 80, [['major', 'major', ['G', 'B♭', 'C', 'D']], ['natural minor', 'natural', ['G', 'B♭', 'C', 'D']], ['minor pentatonic', 'minpent', ['G', 'B♭', 'C', 'D']], ['major pentatonic', 'majpent', ['G', 'B♭', 'C', 'D']], ['blues', 'blues', ['G', 'B♭', 'C', 'D']], ['harmonic minor', 'harmonic', ['G', 'B♭', 'C', 'D']]]],
   ['Arpeggios', '1 octave, crotchets', 80, [['major', 'arp:maj', ['G', 'B♭', 'C', 'D']], ['minor', 'arp:min', ['G', 'B♭', 'C', 'D']], ['dominant 7th', 'arp:7', ['G', 'B♭', 'C', 'D']], ['major 7th', 'arp:maj7', ['G', 'B♭', 'C', 'D']], ['minor 7th', 'arp:m7', ['G', 'B♭', 'C', 'D']]]]],
  [['Scales and modes', '1 octave, quavers', 100, [['minor pentatonic (all five positions)', 'minpent', ['G', 'B']], ['dorian (two positions)', 'dorian', ['E', 'F', 'G', 'A']], ['mixolydian (two positions)', 'mixolydian', ['E', 'F', 'G', 'A']]]],
   ['Arpeggios', '1 octave, quavers', 100, [['major 7th flat 5', 'arp:maj7b5', ['E', 'F', 'G', 'A']], ['diminished', 'arp:dim7', ['E', 'F', 'G', 'A']]]],
   ['Chords', '', 100, [['dominant 7th', 'chord:7', ['F', 'G']], ['minor 7th', 'chord:m7', ['F', 'G']]]]],
  [['Scales and modes', 'quavers', 100, [['major (2 octaves)', 'major2', ['G']], ['lydian', 'lydian', ['F', 'B♭', 'D', 'E♭']], ['phrygian', 'phrygian', ['F', 'B♭', 'D', 'E♭']], ['jazz melodic minor', 'jazzmel', ['F', 'B♭', 'D', 'E♭']]]],
   ['Arpeggios', '1 octave, quavers', 100, [['major 9th', 'arp:maj9', ['F', 'B♭', 'D', 'E♭']], ['minor 9th', 'arp:m9', ['F', 'B♭', 'D', 'E♭']], ['dominant 9th', 'arp:9', ['F', 'B♭', 'D', 'E♭']]]],
   ['High register chords', '', 100, [['dominant 7th', 'chord:7', ['E', 'A']], ['major 7th', 'chord:maj7', ['E', 'A']], ['minor 7th', 'chord:m7', ['E', 'A']]]]],
  [['Scales and modes', '2 octaves, quavers, two positions (E string from G to B, A string from C to E)', 100, [['whole-tone', 'wholetone', E_TO_E], ['diminished', 'diminished', E_TO_E], ['altered', 'altered', E_TO_E]]],
   ['Arpeggios', '1 octave, quavers, two positions', 100, [['dominant 7♯5', 'arp:7#5', E_TO_E], ['dominant 7♭5', 'arp:7b5', E_TO_E], ['minor 7♭5', 'arp:m7b5', E_TO_E], ['dominant 7♯9', 'arp:7#9', E_TO_E], ['dominant 7♭9', 'arp:7b9', E_TO_E], ['diminished', 'arp:dim7', E_TO_E]]],
   ['Chords (strummed, then picked)', '', 100, [['dominant 7♯5', 'chord:7#5', E_TO_E], ['dominant 7♭5', 'chord:7b5', E_TO_E], ['dominant 7♯9', 'chord:7#9', E_TO_E], ['dominant 7♭9', 'chord:7b9', E_TO_E]]]],
];

// ---------- Trinity Rock & Pop session skills (cumulative) ----------
const ANY = 'any';
export const TRP = {
  guitar: {
    playback: [['D major', 'E minor'], ['G major', 'A minor'], ['C major', 'D minor'], ['F major', 'B minor'], ['A major', 'C minor'], ['E major', 'G minor'], ['B major', 'up to 4 sharps or flats'], ['up to 5 sharps or flats'], [ANY]],
    improv: [['D major', 'A minor'], ['C major', 'E minor'], ['A major', 'D minor'], ['F major', 'G major'], ['E major', 'C minor'], ['B major', 'F minor'], [ANY], [ANY], [ANY]],
  },
  bass: {
    playback: [['A minor', 'E minor'], ['C major', 'G major'], ['F major', 'D minor'], ['D major', 'B minor'], ['A major', 'C minor'], ['E major', 'G minor'], ['B major', 'up to 4 sharps or flats'], ['up to 5 sharps or flats'], [ANY]],
    improv: [['D major', 'E minor'], ['C major', 'G major'], ['F major', 'D minor'], ['B minor', 'G minor'], ['E major', 'C minor'], ['B major', 'F minor'], [ANY], [ANY], [ANY]],
  },
  // Chord types introduced at each grade (Improvising tables, both instruments).
  chords: [
    { text: 'I, IV and V chords (simple major and minor)', degrees: ['I', 'IV', 'V'] },
    { text: 'Diatonic chords on any degree (not diminished or augmented)', degrees: ['I', 'ii', 'iii', 'IV', 'V', 'vi'] },
    { text: 'No new chord types', degrees: [] },
    { text: '7th chords', degrees: ['V7'], types: ['7'] },
    { text: 'Major 7th and minor 7th chords', degrees: ['Imaj7', 'IVmaj7', 'iim7', 'iiim7', 'vim7'], types: ['maj7', 'm7'] },
    { text: 'sus4 chords', types: ['sus4'] },
    { text: 'Power chords, added 6th chords (major and minor) and slash chords', types: ['5', '6', 'm6'], slash: true },
    { text: 'Major and minor 9ths, diminished and augmented chords', types: ['maj9', 'm9', 'dim', 'aug', 'dim7'] },
    { text: 'Any common chords', types: ['9', '13', '7b9', '7#9', 'm7b5', '7sus4'] },
  ],
  styles: ['Simple rock, pop', 'Ballad, heavy rock', 'Country', 'Blues', 'Reggae, R’n’B', 'Funk, shuffle, disco', 'Latin, metal', 'Jazz, boogie-woogie, boogie-style rock', 'Any common style'],
};

// ---------- Note reading levels ----------
// Piano keys follow ABRSM's sight-reading table (cumulative). Ranges are this app's own steps.
export const READING = {
  piano: [
    { keys: ['C major', 'D minor'], range: 'five', acc: 0 },
    { keys: ['G major', 'F major', 'A minor'], range: 'five', acc: 'minor' },
    { keys: ['D major', 'E minor', 'G minor'], range: 'octave', acc: 'minor' },
    { keys: ['A major', 'B♭ major', 'E♭ major', 'B minor'], range: [st('A', 3), st('G', 5), st('C', 2), st('E', 4)], acc: 'minor' },
    { keys: [], range: [st('G', 3), st('A', 5), st('B', 1), st('E', 4)], acc: 'chromatic' },
    { keys: ['E major', 'A♭ major', 'F♯ minor', 'C minor'], range: [st('F', 3), st('C', 6), st('A', 1), st('F', 4)], acc: 'chromatic' },
    { keys: ['C♯ minor', 'F minor'], range: [st('F', 3), st('C', 6), st('A', 1), st('F', 4)], acc: 'chromatic' },
    { keys: [], range: [st('E', 3), st('E', 6), st('G', 1), st('G', 4)], acc: 'chromatic' },
    { keys: ['B major', 'D♭ major'], range: [st('E', 3), st('E', 6), st('G', 1), st('G', 4)], acc: 'chromatic' },
  ],
  // Guitar: Trinity Acoustic sight-reading keys and positions (sounding MIDI range); bass: Trinity Rock & Pop positions.
  guitar: [
    { keys: ['C major'], notes: [40, 45, 50, 55, 57, 59, 60, 62, 64, 65, 67], pos: 'E, F, G on string 1; B, C, D on string 2; G, A on string 3; open basses' },
    { keys: [], lo: 40, hi: 68, pos: 'first position' },
    { keys: ['G major', 'A minor'], lo: 40, hi: 68, pos: 'first position' },
    { keys: ['F major', 'E minor'], lo: 40, hi: 69, pos: 'first and second positions', acc: true },
    { keys: [], lo: 40, hi: 74, pos: 'up to D on string 1', acc: true },
    { keys: ['A major'], lo: 40, hi: 74, pos: 'up to 5th position', acc: true },
    { keys: ['D major', 'B minor', 'B♭ major', 'D minor'], lo: 40, hi: 79, pos: 'up to 7th position', acc: true },
    { keys: ['E major', 'C minor', 'E♭ major', 'G minor'], lo: 40, hi: 81, pos: 'up to 9th position', acc: true },
    { keys: ['B major', 'F minor', 'A♭ major', 'F♯ minor'], lo: 40, hi: 84, pos: 'full fretboard', acc: true },
  ],
  bass: [
    { keys: ['A minor', 'E minor'], lo: 28, hi: 47, pos: 'first position with open strings' },
    { keys: ['C major', 'G major'], lo: 28, hi: 47, pos: 'first position' },
    { keys: ['F major', 'D minor'], lo: 28, hi: 48, pos: 'second position' },
    { keys: ['D major', 'B minor'], lo: 28, hi: 48, pos: 'second position', acc: true },
    { keys: ['A major', 'C minor'], lo: 28, hi: 50, pos: 'up to 3rd position', acc: true },
    { keys: ['E major', 'G minor'], lo: 28, hi: 52, pos: 'up to 5th position', acc: true },
    { keys: ['B♭ major', 'E♭ major', 'F minor', 'C♯ minor'], lo: 28, hi: 57, pos: 'full fretboard', acc: true },
    { keys: ['B major', 'A♭ major', 'G♯ minor'], lo: 28, hi: 59, pos: 'up to 7th position', acc: true },
    { keys: ['D♭ major', 'F♯ major', 'B♭ minor', 'E♭ minor'], lo: 28, hi: 62, pos: 'full range', acc: true },
  ],
};

function st(letter, oct) { return oct * 7 + 'CDEFGAB'.indexOf(letter); }
