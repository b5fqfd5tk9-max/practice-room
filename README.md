# Practice room

A graded practice app for piano, guitar and bass. It runs in Safari on iPhone and can be added to the home screen, where it works offline.

## Courses

- **Piano**: ABRSM Piano scales and arpeggios, Initial to Grade 8 (the 2021 requirements, which are unchanged up to 2028).
- **Guitar**: Trinity Acoustic Guitar technical work (graded scales, arpeggios and chord sequences), with keys and chord types from Trinity Rock & Pop Guitar.
- **Bass**: RSL Rockschool Bass technical exercises, with keys and chord types from Trinity Rock & Pop Bass.

Every item is labelled with its source. Items marked "Suggested" are this app's own additions, not exam requirements.

## Tunings

Choose your tuning in Grades or Explore; the whole app follows it (fretboards, fingerings, chord boxes, note reading and the tuner).

- Bass: 4-string (standard, drop D, half-step down), 5-string (B E A D G, half-step down, high C) and 6-string. 5-string B E A D G is the default.
- Guitar: standard, drop D, half-step down, open G, open D, DADGAD and 7-string, with a capo from fret 1 to 9. Chord boxes are drawn from the capo.
- Exam items keep the same notes in any tuning; only where you play them changes. Extra low strings join the note reading from Grade 2.

## Tabs

- **Today**: your grade and progress on each instrument, practice timer, daily routine, weekly chart, log, backup and restore.
- **Grades**: choose instrument and grade.
  - *Scales*: each scale or arpeggio shows its notes on the keyboard or fretboard, plays a demonstration at exam speed (or slower), gives a click at that speed and can listen through the microphone, following you note by note and measuring your speed. Mark items secure to fill the progress bar.
  - *Chords*: chords for the grade in any of its keys, with chord boxes, sequences and cadences.
  - *Reading*: graded note reading with key signatures. Answer on the keyboard or fretboard, or play the note.
  - *Quiz*: random examiner-style requests from the grade.
- **Aural**: practice in the style of the ABRSM aural tests (time signature, echoes, spot the change, major or minor, melody from memory, cadences, chords and modulation), plus interval practice and, for guitar and bass, Trinity Rock & Pop-style playback.
- **Explore**: chords and scales from any root, and keyboard note games.
- **Tools**: metronome and tuner.

## Notes

- Saved data stays on the phone, in Safari's storage for this site. Use **Back up or restore** on the Today tab now and then.
- The microphone check matches note names, so any octave counts. For piano pieces with two hands, play the right hand for the check.
- Guitar fingerings shown are one possibility; the syllabus books may use others.
- If you hear no sound on iPhone, check the silent switch and the volume.

No build step: the plain HTML, CSS and JavaScript files are served as they are.

## Sounds

The piano, guitar and bass sounds are recorded samples from the FluidR3 GM SoundFont by Frank Wen (CC BY 3.0), as prepared by the midi-js-soundfonts project by Benjamin Gleitzman (MIT). They are kept in `sounds/`, one sample every three semitones, and are re-pitched in between. Choose the guitar and bass sound in Tools, or next to Tuning in Grades and Explore.
