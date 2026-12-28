# Da Capo (called Practice room until version 52): notes for working on this site

The repository, the web address, the storage keys (`practice-room...`), the cache names, `practice-progress.json` and `app: 'practice'` keep the old name: changing them would lose saved progress or break installed copies.

- Static, no build step, ES modules, served from `main` by GitHub Pages. Bump `CACHE` in `sw.js` at every release and add new files to its list.
- Nothing becomes secure by ticking a box: `js/master.js` decides, from the microphone check or a chord test, on two different days, and brings items back for a check. Do not add self-declared mastery.
- Progress is `data` in `js/store.js` (localStorage `practice-room.v1`). Linking (`js/sync.js`) merges what each device changed since they last agreed. `shared/link.js` does the talking to GitHub: it is the same file in all the owner's learning apps, so never change it for this app alone, and copy any change to the others and run their tests. The reminder stays in `js/remind.js`, because this app signs with its own key. New lists need an `id` on each entry; running totals belong under a name in `COUNTS`; records with a time `t` go to the later one.
- The access key and the reminder's key stay outside `data`: never in progress, a backup, a message or this repository. The repository is public: no personal details.
- `si-progress/reminders.json` and the sender (`reminders/send.mjs`) belong to the Learn-Italian repository. It reads `practice-progress.json`, so keep `data.sessions[].day`.
- The owner's apps share one web address, so `sw.js` may delete only caches that begin `practice-room-`.
- British English, no long dashes, targets of about 44 px. Check 320 px, 390 px and a computer, light and dark.
- Tests: `node tests/check.js logic`, `play`, `pages`, `fit`, `places`, `switches`, `strings` and `sync` (each under a minute; they can run together). `play` sends real tones through a pretend microphone, so run it on its own: a busy machine makes it miss notes.

## Today's session

`js/guide.js` chooses what to practise (`build`), opens each part, keeps the time and logs it. Order: checks that are due, slips, scales passed once, new ones; then reading and listening; then the piece left longest. With an exam plan it uses that day's parts (`planParts`) and ticks them. `data.guide` is the session in progress and stays on the device. Test: `node tests/check.js guide`.

## Text sizes

Text uses the sizes at the top of `style.css` (`--t14`, `--t17`), named by their size on a phone. From 1024 px wide they are smaller, to match Sì and Tak (14 px text, 13 px notes). Drawings, symbols and the figures read while playing (clock, tempo, tuner, Jam chords) keep fixed sizes.

## Look on a computer

From 1024 px wide the app shares its design with Sì and Tak (end of `style.css`): Gill Sans, a coloured menu under a name banner in Josefin Sans, white rounded cards and rounded buttons, in navy and gold. Phones keep the Outfit look. `node tools/icons.js` draws the icon. A new icon needs a new `?v=` in `manifest.webmanifest` and `index.html`, or installed copies never notice it.

## Nothing scrolls on a computer

The owner wants every screen to be seen whole. `js/fit.js` does it from 1024 px wide and 560 px high: drawings take the height that is left, then the page is laid out in columns, and only what still does not fit goes on a second page (‹ Page 1 of 2 ›). It only sets classes (`fit`, `flow`, `long`, `off`), heights and a sideways position; the rest is at the end of `style.css`. A new view needs its container in `FLOWS`; a new kind of drawing goes in `BOARDS` and `SIZE`. An exercise must never be split from its answers. Phones scroll as before. Test: `node tests/check.js fit` (three window sizes, three instruments).

## Fretboards and the exact place

- `js/wood.js` draws the fretboards (rosewood, maple, ebony, an original vine, navy) and keeps each instrument's choice, its number of frets and the frets shown in note reading. The owner's guitars have 24 frets and basses 20: those are the usual lengths. `fretboard` in `js/draw.js` puts open strings beside the nut whichever frets are drawn. The choice is made under Musicianship, Fretboard, or with any Fretboard button.
- "Exact place" (`prefs.exactPlace`, on unless switched off) is shared by note reading and the Keyboard page: the answer must be the written pitch, on any string. Guitar and bass sound an octave below what is written, in every clef. Only pitches in `reach()` may be asked for.
- An option that is on or off is a switch (`role="switch"`). Things to tick off and the days of the week stay as tick boxes.
- Test: `node tests/check.js places`.

## Switches in practice

Under the keyboard or neck in note reading: note names, show every place (after a right answer, the same pitch elsewhere on the neck), hear the note first (the microphone is deaf meanwhile), only my weak notes, wait for me (shared with the Keyboard page). `prefs.readNames`, `everyPlace`, `hearFirst`, `readWeak`, `waitForMe`. A weak note was missed in more than a fifth of its last ten answers; the fretboard game has its own (`prefs.fret.weak`). In sight-reading `prefs.hideBars` hides a bar once the microphone hears its first note. Test: `node tests/check.js switches`.

## Strings to practise, and choosing a fretboard

- `js/necks.js`: the row of strings (`stringPicker`, `pressString`) shared by note reading and the Fretboard exercise, and the fretboard picker (`neckPicker`), which any button with `data-neck="guitar"` or `"bass"` opens in a sheet: under the neck in Reading, in the chord and scale Reference, in Jam and in Settings. A change sends `neckchange` on `document`, and whatever draws a neck listens for it.
- The strings are kept in `prefs.strings`, for each instrument and number of strings, counted from the lowest; an empty list is all of them. Every note asked for must be playable on them (`canPlay` in `js/reading.js`, `pickPc` in `js/fretgame.js`). When the grade or the clef has fewer than three such notes, others on the same strings are added. Best runs are kept apart. The microphone cannot tell which string is played.
- Test: `node tests/check.js strings`.

## Update ready
`shared/update.js` looks for a new version on opening, on coming back to the window and every ten minutes, and shows an "Update ready" button; nothing reloads without a press. It is the same file in all the owner's learning apps: never change it for this app alone. `playing` in `js/app.js` keeps the button away while anything is open, sounding or listening: add anything new that a reload would spoil. The app's files now come from the saved copy, so a change without a new `CACHE` never reaches the devices. Test: `node tests/update.js`, also the same file everywhere.

## Dark icon

An iPhone keeps one icon, the one offered when the app is added, and blackens a white background in dark mode. So a script beside the `apple-touch-icon` link in `index.html` offers `icons/apple-touch-icon-dark.png` to an iPhone or iPad in dark mode; everything else keeps the light icon. It cannot change after the app is added.
