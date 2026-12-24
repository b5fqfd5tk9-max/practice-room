// Short lessons for each theory topic: what to know, with notes on what each grade adds.
// Written for this app from the topics of ABRSM's theory grades; not ABRSM's own wording.
// Each: { intro, points: [[fromGrade, text]], tip, example?: () => svg }
import { stave } from './theoryq.js';

const n = (d, a = 0, show = false, label = '') => ({ d, a, show, label });

export const LESSONS = {
  notes: {
    intro: 'Each line and space of the stave is a letter name, A to G, repeating. The clef says which line is which.',
    points: [
      [1, 'Treble clef: the lines from the bottom are E G B D F, the spaces F A C E. Bass clef: lines G B D F A, spaces A C E G. Middle C sits on the first ledger line below the treble stave or above the bass stave.'],
      [1, 'A sharp raises a note by a semitone, a flat lowers it, a natural cancels either. An accidental lasts to the end of the bar.'],
      [2, 'Ledger lines extend the stave: count up or down in letter names, a line then a space.'],
      [4, 'Alto clef (viola): the middle line is middle C.'],
      [5, 'Tenor clef (cello, bassoon, trombone in high passages): the fourth line up is middle C. Double sharps (𝄪) and double flats (𝄫) raise or lower by two semitones.'],
    ],
    tip: 'Learn a few landmark notes in each clef (middle C, the G of the treble clef, the F of the bass clef) and count from them.',
    example: () => stave('treble', { notes: [n(30, 0, false, 'E'), n(32, 0, false, 'G'), n(34, 0, false, 'B'), n(36, 0, false, 'D'), n(38, 0, false, 'F')] }),
  },
  values: {
    intro: 'Note values show how long a note lasts compared with the beat. Each value is half the one before.',
    points: [
      [1, 'Semibreve = 2 minims = 4 crotchets = 8 quavers = 16 semiquavers. Each has a matching rest.'],
      [1, 'A dot adds half the value: a dotted minim is a minim plus a crotchet. A tie joins two notes of the same pitch into one sound.'],
      [2, 'Triplets: three notes in the time of two of the same kind. Beaming shows the beats: in 4/4, quavers are grouped in twos or fours, never across the middle of the bar.'],
      [3, 'Demisemiquavers (a quarter of a quaver) and double dots (adding half, then a quarter).'],
      [4, 'Duplets in compound time: two notes in the time of three. Breve: two semibreves.'],
    ],
    tip: 'When a bar looks wrong, add the values up in quavers or semiquavers: it is quicker than in crotchets.',
  },
  time: {
    intro: 'The top number of a time signature says how many beats are in a bar; the bottom number says what kind of beat.',
    points: [
      [1, '2/4, 3/4 and 4/4: two, three or four crotchet beats. Bar lines mark off each bar.'],
      [2, 'Simple time divides each beat in two (2/2, 3/8). Compound time divides it in three: 6/8 has two dotted-crotchet beats, 9/8 three, 12/8 four.'],
      [3, 'More compound times: 6/4, 9/4, 6/16. To tell simple from compound, see whether the top number is 6, 9 or 12.'],
      [5, 'Irregular times such as 5/4, 7/8 and 5/8: the beats are grouped unevenly, for example 7/8 as 2+2+3 quavers.'],
    ],
    tip: 'Clap a bar and count it aloud: compound time feels like “one-and-a two-and-a”.',
  },
  keys: {
    intro: 'A key signature shows which notes are sharp or flat throughout. Each major key shares its signature with a relative minor three semitones lower.',
    points: [
      [1, 'Sharps come in the order F C G D A E B; flats in the reverse order, B E A D G C F. Grade 1 uses C, G, D and F major.'],
      [2, 'Relative minors: A minor shares C major’s signature, E minor G major’s, D minor F major’s.'],
      [3, 'Up to four sharps or flats. For sharp keys the major key is a semitone above the last sharp; for flat keys it is the second-last flat.'],
      [5, 'All keys up to seven sharps or flats, including their minors.'],
    ],
    tip: '“Father Charles Goes Down And Ends Battle” for sharps, read backwards for flats.',
    example: () => stave('treble', { sig: 3 }),
  },
  scales: {
    intro: 'A major scale is the pattern tone, tone, semitone, tone, tone, tone, semitone. Minor scales come in three forms.',
    points: [
      [1, 'Major scales: the semitones fall between degrees 3–4 and 7–8.'],
      [2, 'Natural minor uses the key signature as it stands. Harmonic minor raises the 7th, going up and coming down. Melodic minor raises the 6th and 7th going up and lowers them again coming down.'],
      [4, 'The chromatic scale: every semitone. Write it with each letter name used at most twice and none left out for more than one step.'],
    ],
    tip: 'In harmonic minor there is a gap of three semitones (an augmented 2nd) between degrees 6 and 7: listen for it.',
  },
  intervals: {
    intro: 'An interval is the distance between two notes. Its number counts the letter names, including both; its quality comes from the semitones.',
    points: [
      [1, 'Number only (2nd to octave), counted up from the key note of a major key.'],
      [3, 'Quality: 2nds, 3rds, 6ths and 7ths are major or minor; unisons, 4ths, 5ths and octaves are perfect.'],
      [4, 'Augmented (a semitone wider than major or perfect) and diminished (a semitone narrower than minor or perfect).'],
      [5, 'Compound intervals are wider than an octave: a 10th is an octave plus a 3rd.'],
    ],
    tip: 'Ask: is the top note in the major scale of the bottom note? If so, the interval is major (or perfect). Then adjust.',
    example: () => stave('treble', { notes: [n(30, 0, false, 'E'), n(34, 0, false, 'B')] }),
  },
  chords: {
    intro: 'A triad is three notes stacked in 3rds: root, 3rd and 5th.',
    points: [
      [1, 'The tonic triad is built on the key note: in G major, G B D.'],
      [5, 'Chords I, II, IV and V in major and minor keys, with their notes. A cadence is the pair of chords that ends a phrase: perfect (V–I), imperfect (ending on V), plagal (IV–I).'],
    ],
    tip: 'Name the chord from its root: in a stack of 3rds, the root is the bottom note.',
  },
  degrees: {
    intro: 'Each note of a scale has a technical name.',
    points: [[4, '1 tonic, 2 supertonic, 3 mediant, 4 subdominant, 5 dominant, 6 submediant, 7 leading note.']],
    tip: 'The subdominant is as far below the tonic as the dominant is above it.',
  },
  transpose: {
    intro: 'Transposing moves music up or down by the same interval, keeping its shape.',
    points: [
      [1, 'At the lower grades: the same note in another clef, or an octave higher or lower.'],
      [4, 'By a major 2nd, for instruments in B♭ (clarinet, trumpet), which sound a tone lower than written.'],
      [5, 'By other intervals: minor 3rd, perfect 4th and 5th. Change the key signature first, then move each note, then check any accidentals.'],
    ],
    tip: 'Move the letter name first (count the steps), then fix the sharp or flat to get the right number of semitones.',
  },
  terms: {
    intro: 'Most performance directions are Italian. Learn them in groups: speed, loudness, mood and how to play.',
    points: [
      [1, 'Speed: lento, adagio, andante, moderato, allegro. Loudness: p, mp, mf, f, crescendo, diminuendo. Style: legato, staccato.'],
      [2, 'Changes of speed: rallentando, ritardando, accelerando, a tempo. Small words: poco, molto, più, meno.'],
      [4, 'Mood: giocoso, pesante, leggiero, scherzando, and so on.'],
      [6, 'From Grade 6, some French and German directions as well, such as lent, vite, langsam, schnell.'],
    ],
    tip: 'Make cards with the term on one side and the meaning on the other, and test both ways.',
  },
  ornaments: {
    intro: 'Ornaments are signs that decorate a note.',
    points: [[4, 'Trill (tr), upper and lower mordent, turn, acciaccatura (crushed grace note with a slash) and appoggiatura (leaning grace note, takes part of the main note’s time).']],
    tip: 'Write each ornament out in full once; it fixes the shape in your mind.',
  },
  instruments: {
    intro: 'Questions on orchestral instruments: families, clefs, how they are played and which ones transpose.',
    points: [
      [4, 'Strings (violin, viola, cello, double bass), woodwind (flute, oboe, clarinet, bassoon), brass (horn, trumpet, trombone, tuba), percussion. Arco and pizzicato; con sordino.'],
      [5, 'Clarinet and trumpet in B♭ sound a major 2nd lower than written; horn in F a perfect 5th lower.'],
      [7, 'Clarinet in A sounds a minor 3rd lower; double bass an octave lower; piccolo an octave higher.'],
    ],
    tip: 'Group instruments by how the sound is made: a reed, a buzz of the lips, a bowed or plucked string, or a struck surface.',
  },
  score: {
    intro: '“Music in context”: questions about a short printed piece. Read the whole extract first: key, time, terms, shape.',
    points: [
      [1, 'Expect: the key and time signature, the meaning of the terms and signs, the highest or lowest note, and counting beats.'],
      [4, 'Also intervals between marked notes, ornaments, and which instrument could play it.'],
      [6, 'At Grades 6 to 8 the extracts are longer and for more parts: chords, cadences and modulations within them.'],
    ],
    tip: 'Underline anything you are asked to find before you look for it.',
  },
  harmony: {
    intro: 'Chords and their positions. The bass note decides the position: root (a), first inversion (b), second inversion (c), third inversion of a 7th (d).',
    points: [
      [6, 'Primary and secondary triads in major and minor keys, root and first inversion; Ic as the cadential 6/4; V7 in all positions.'],
      [6, 'In four-part writing (soprano, alto, tenor, bass): avoid parallel 5ths and octaves, keep the leading note rising to the tonic, and double the root in root-position chords.'],
      [7, 'Supertonic 7th (II7) and more 7ths; harmonising a melody.'],
      [8, 'Chromatic chords: Neapolitan 6th, augmented 6ths, diminished 7th.'],
    ],
    tip: 'Find the bass first, then stack the other notes in 3rds to find the root.',
    example: () => stave('bass', { notes: [{ chord: [n(21), n(23), n(25)], label: 'Ia' }, { chord: [n(23), n(25), n(28)], label: 'Ib' }, { chord: [n(18), n(21), n(23)], label: 'Ic' }] }),
  },
  figured: {
    intro: 'Figured bass: numbers under a bass note say which intervals above it to play.',
    points: [
      [6, '5/3 (or nothing) = root position; 6 or 6/3 = first inversion; 6/4 = second inversion; 7 = root-position 7th; 6/5, 4/3, 4/2 = 7th chords in first, second and third inversion.'],
      [6, 'A sharp, flat or natural on its own applies to the 3rd above the bass.'],
      [7, 'A dash means hold the note on; 6/4 to 5/3 over one bass note is a cadential 6/4.'],
    ],
    tip: 'Say the bass note’s letter, then count up the figures as letter names: over C, 6/3 means A and E.',
  },
  cadences: {
    intro: 'A cadence ends a phrase.',
    points: [
      [5, 'Perfect V–I (a full stop), imperfect ending on V (a comma), plagal IV–I (“Amen”), interrupted V–VI (a surprise).'],
      [6, 'Approach chords: IIb–V–I and Ic–V–I (cadential 6/4).'],
      [7, 'Phrygian cadence: IVb–V in a minor key.'],
    ],
    tip: 'Find the last two bass notes: a falling 5th (or rising 4th) to the tonic usually means a perfect cadence.',
  },
  modulation: {
    intro: 'Modulation is a change of key within a piece, usually to a closely related key.',
    points: [[7, 'Closely related keys: the dominant, subdominant, relative minor or major, and the relatives of the dominant and subdominant. Look for a new accidental that keeps returning, then a cadence in the new key.']],
    tip: 'A new sharp (or a cancelled flat) often means a move to the dominant; a new flat, to the subdominant.',
  },
  chromatic: {
    intro: 'Chromatic chords use notes outside the key for colour.',
    points: [[8, 'Neapolitan 6th: the flattened supertonic chord in first inversion (in C minor, F A♭ D♭). Augmented 6ths (Italian, French, German) on the flattened 6th, resolving to V. Diminished 7th: stacked minor 3rds on the leading note.']],
    tip: 'Each chromatic chord has a usual destination: learn where it goes, not just what it is.',
  },
};

// Writing tasks for Grades 6 to 8 (not marked by the app): what to do and what an examiner looks for.
export const WRITING = {
  6: [
    { title: 'Realise a figured bass', marks: 20, task: 'Add soprano, alto and tenor above the given bass, following the figures, in four-part harmony.', check: ['Every chord matches its figures', 'No parallel 5ths or octaves', 'Leading note rises to the tonic', 'Root doubled in root-position chords; no doubled leading note', 'Smooth inner parts (move by step where you can)', 'Each part stays in its range'] },
    { title: 'Write chords for a melody', marks: 20, task: 'Choose chords (as Roman numerals or figures) for a given melody, with suitable cadences.', check: ['A chord change on each main beat', 'Cadences at the ends of phrases', 'Ic only as a cadential or passing 6/4', 'No repeated chord across a bar line from a weak to a strong beat', 'Bass line makes musical sense on its own'] },
    { title: 'Compose a melody', marks: 20, task: 'Continue a given opening to make a melody of about eight bars for a named instrument, with performance directions.', check: ['Keeps to the instrument’s range', 'Clear phrases, with a balancing answer to the opening', 'Modulates (to the dominant or relative) and returns', 'Ends with a strong cadence on the tonic', 'Tempo, dynamics and phrasing marked'] },
  ],
  7: [
    { title: 'Harmonise a Bach-style chorale phrase', marks: 20, task: 'Add alto, tenor and bass below a given soprano in the style of a chorale.', check: ['Suitable chords at every beat, with passing notes where they help', 'Correct cadences, including at least one in a related key', 'No parallel 5ths or octaves', 'Good bass line with some contrary motion to the soprano'] },
    { title: 'Two-part Baroque counterpoint', marks: 20, task: 'Add a bass to a given melody (or a melody to a given bass) in Baroque style.', check: ['Consonant intervals on strong beats', 'Independent rhythm between the parts', 'Implied harmony is clear', 'Cadences in the right places'] },
    { title: 'Compose a melody to words or for an instrument', marks: 20, task: 'Write a melody fitting the given text or instrument, with a modulation.', check: ['Word stresses fall on strong beats (for words)', 'Shape with a clear high point', 'Modulates and returns', 'Directions marked'] },
  ],
  8: [
    { title: 'Complete a keyboard texture', marks: 20, task: 'Continue a given piano opening in the same style and texture.', check: ['Keeps the given texture and figuration', 'Harmony moves purposefully, with a modulation', 'Chromatic chords used where they fit (Neapolitan, augmented 6th, diminished 7th)', 'Ends with a convincing cadence'] },
    { title: 'Complete a melody with chromatic harmony', marks: 20, task: 'Harmonise or continue a melody, using at least one chromatic chord.', check: ['Chromatic chord correctly spelt and resolved', 'Voice-leading is smooth', 'Phrase structure is balanced'] },
    { title: 'Compose for an ensemble', marks: 20, task: 'Write a short passage for a named group of instruments.', check: ['Every part in range and correctly transposed', 'Texture varies', 'Directions and articulations suit each instrument'] },
  ],
};

// Sounds for the lessons: [caption, events]. Events are {t (seconds), m (MIDI note or chord), d (seconds)}.
const run = (ms, step = 0.4, d = 0.38) => ms.map((m, i) => ({ t: i * step, m, d }));
const chords = (cs, step = 1.1) => cs.map((m, i) => ({ t: i * step, m, d: 1 }));
export const HEAR = {
  notes: ['The five notes above: E G B D F', run([64, 67, 71, 74, 77], 0.6, 0.55)],
  values: ['A semibreve, two minims, four crotchets, eight quavers (the same total time)', [{ t: 0, m: 60, d: 2.3 }, { t: 2.4, m: 62, d: 1.1 }, { t: 3.6, m: 62, d: 1.1 }, ...run([64, 64, 64, 64], 0.6, 0.5).map(e => ({ ...e, t: e.t + 4.8 })), ...run([65, 65, 65, 65, 65, 65, 65, 65], 0.3, 0.25).map(e => ({ ...e, t: e.t + 7.2 }))]],
  time: ['2 time, then 3 time, then 6/8: listen for the strong first beat', [...[0, 1, 2, 3].map(i => ({ t: i * 0.5, m: i % 2 ? 60 : [48, 60], d: 0.4 })), ...[0, 1, 2, 3, 4, 5].map(i => ({ t: 2.4 + i * 0.5, m: i % 3 ? 60 : [48, 60], d: 0.4 })), ...[0, 1, 2, 3, 4, 5].map(i => ({ t: 5.8 + i * 0.25, m: i % 3 ? 67 : [55, 67], d: 0.22 }))]],
  keys: ['A major, the key with three sharps', run([57, 59, 61, 62, 64, 66, 68, 69])],
  scales: ['C major, then A natural, harmonic and melodic minor', [...run([60, 62, 64, 65, 67, 69, 71, 72], 0.3, 0.28), ...run([57, 59, 60, 62, 64, 65, 67, 69], 0.3, 0.28).map(e => ({ ...e, t: e.t + 2.8 })), ...run([57, 59, 60, 62, 64, 65, 68, 69], 0.3, 0.28).map(e => ({ ...e, t: e.t + 5.6 })), ...run([57, 59, 60, 62, 64, 66, 68, 69], 0.3, 0.28).map(e => ({ ...e, t: e.t + 8.4 }))]],
  intervals: ['E up to B, apart and together: a perfect 5th', [{ t: 0, m: 64, d: 0.6 }, { t: 0.7, m: 71, d: 0.6 }, { t: 1.5, m: [64, 71], d: 1.2 }]],
  chords: ['The tonic triad of C major, then chords IV, V and I', chords([[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]])],
  degrees: ['C major, with the tonic and dominant held longer', [{ t: 0, m: 60, d: 0.9 }, ...run([62, 64, 65], 0.4).map(e => ({ ...e, t: e.t + 1 })), { t: 2.2, m: 67, d: 0.9 }, ...run([69, 71, 72], 0.4).map(e => ({ ...e, t: e.t + 3.2 }))]],
  transpose: ['A phrase, then the same a perfect 5th higher', [...run([60, 62, 64, 60], 0.4), ...run([67, 69, 71, 67], 0.4).map(e => ({ ...e, t: e.t + 2 }))]],
  ornaments: ['A trill, then a turn, on D', [...run([74, 76, 74, 76, 74, 76, 74, 76, 74], 0.09, 0.09), ...run([76, 74, 72, 74], 0.13, 0.13).map(e => ({ ...e, t: e.t + 1.2 })), { t: 1.75, m: 74, d: 0.6 }]],
  harmony: ['C major chord in root position, first inversion, second inversion (Ia, Ib, Ic)', chords([[48, 52, 55], [52, 55, 60], [43, 48, 52]])],
  figured: ['5/3, then 6/3, then 6/4 above the bass C, E and G', chords([[48, 52, 55], [52, 55, 60], [55, 60, 64]])],
  cadences: ['Perfect, plagal, imperfect and interrupted cadences in C major', chords([[55, 59, 62, 67], [48, 60, 64, 67], [41, 60, 65, 69], [48, 60, 64, 67], [48, 60, 64, 67], [43, 59, 62, 67], [43, 59, 62, 65], [45, 60, 64, 69]], 0.95)],
  modulation: ['C major moving to G major (the dominant): listen for the F sharp', chords([[48, 60, 64, 67], [45, 60, 64, 69], [50, 57, 62, 66], [43, 59, 62, 67], [50, 57, 62, 66], [43, 55, 59, 67]])],
  chromatic: ['In C minor: the Neapolitan 6th, then V and I', chords([[53, 61, 65, 68], [55, 59, 62, 67], [48, 60, 63, 67]])],
};
