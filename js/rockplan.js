// Exam plan for guitar and bass: Trinity College London Rock & Pop graded exams (from 2018; online edition April 2026).
// Face-to-face: songs 1 and 2 (25 marks each), session skills (20: playback or improvising), song 3 technical focus (30).
// Digital: the same three songs, filmed in one continuous take, plus overall performance (20).
// Pass 60, merit 75, distinction 87 out of 100. Hours are the same as ABRSM's: 40 to 320 TQT.
import { TRP } from './syllabus.js';
import { keysFor } from './bank.js';
import { esc } from './draw.js';

export const ROCK_MIN = [13, 13, 15, 15, 20, 20, 25, 25, 30];

// Playback tables: total length, then what each grade adds (cumulative).
const PB_LEN = ['8 bars', '8 bars', '8 bars', '8 to 12 bars', '8 to 12 bars', '12 to 16 bars', '16 to 20 bars', '20 to 24 bars', '20 to 24 bars'];
const PB_ADD = {
  guitar: ['first position, no chords', 'quavers, p and f', 'ties, accents, 3/4', 'blues scale, chords, second position, hammer-ons and pull-offs, chromatic notes', '3-note chords, slides, palm muting, double-stopped melodic notes, 6/8', '5th position, chord symbols', 'higher positions, harmonics', 'full fretboard range', 'any expressive technique'],
  bass: ['first position including open strings', 'quavers, p and f', 'ties, accents, 3/4', 'blues scale, second position, hammer-ons and pull-offs, swung quavers', 'slides, double stopping, syncopation, 6/8', 'up to 5th position, chromatic notes, chord symbols', 'vibrato, slaps and pulls, up to 7th position', 'full fretboard range, bends', 'harmonics, any notation'],
};
// Improvising tables (both instruments).
const IM_BARS = [4, 4, 4, 8, 8, 12, 16, 16, 16];
const IM_STYLES = ['simple rock, pop', 'ballad, heavy rock', 'country', 'blues', 'reggae, R’n’B', 'funk, shuffle, disco', 'Latin, metal', 'jazz, boogie-woogie, boogie-style rock', 'any common style, including hybrids'];
const IM_JAM = ['rock', 'ballad', 'country', 'shuffle', 'reggae', 'funk', 'bossa', 'jazz', 'funk'];

const JAM_TONIC = { 'C♯': 'D♭', 'G♯': 'A♭', 'D♯': 'E♭', 'A♯': 'B♭', 'G♭': 'F♯' };
const jamTonic = t => JAM_TONIC[t] || t;

// Keys for the grade's session skills (playback and improvising tables, cumulative).
function skillKeys(inst, g) {
  const out = [];
  const add = k => { if (/ (major|minor)$/.test(k) && !out.includes(k)) out.push(k); };
  for (let i = g; i >= 0; i--) { (TRP[inst].improv[i] || []).forEach(add); (TRP[inst].playback[i] || []).forEach(add); }
  if (out.length < 6) keysFor(inst, g).forEach(add);
  return out;
}

// Technique for Rock & Pop: there is no separate technical section, so practise the scales, pentatonics and
// arpeggios of the session-skills keys (they feed both the improvising and playback tests and song 3).
export function rockItems(inst, g) {
  const items = [];
  for (const k of skillKeys(inst, g)) {
    const [t, q] = k.split(' ');
    const minor = q === 'minor';
    const ex = (kind, type, label) => ({ label, detail: kind === 'chord' ? 'root, 3rd, 5th, across the neck' : 'in two positions, with the metronome', link: { v: 'explore', sub: 'chords', ex: { kind, type, key: t } } });
    items.push(ex('scale', minor ? 'nminor' : 'major', `${k} scale`));
    items.push(ex('scale', minor ? 'minpent' : 'majpent', `${t} ${minor ? 'minor' : 'major'} pentatonic`));
    items.push(ex('chord', minor ? 'min' : 'maj', `${k} arpeggio`));
    if (g >= 3 && minor) items.push(ex('scale', 'blues', `${t} blues scale`));
  }
  return items;
}

const SPLIT = {
  f2f: { learn: { so: 0.55, te: 0.25, ss: 0.20 }, build: { so: 0.55, te: 0.20, ss: 0.25 }, polish: { so: 0.50, te: 0.20, ss: 0.30 }, final: { so: 0.50, te: 0.20, ss: 0.30 } },
  digital: { learn: { so: 0.65, te: 0.35 }, build: { so: 0.62, te: 0.25, pf: 0.13 }, polish: { so: 0.58, te: 0.17, pf: 0.25 }, final: { so: 0.60, te: 0.20, pf: 0.20 } },
};

const songName = (p, n) => p.songs?.[n]?.title || null;
const SONG_ROLE = { 1: 'song 1', 2: 'song 2', 3: 'song 3, the technical focus song' };

function skillBlock(p, i, min, cur) {
  const g = p.grade, inst = p.inst;
  const keys = skillKeys(inst, g);
  const k = keys[i % keys.length];
  if (p.skill === 'playback') {
    const rhythm = i % 3 === 2;
    return {
      id: 'ss', min, title: rhythm ? 'Session skills: reading for playback' : 'Session skills: playback',
      detail: rhythm
        ? 'Read and clap rhythms at your grade: playback charts use them, and reading ahead makes the copy easier.'
        : `Play back short phrases after hearing them, reading the chart if you like. At ${g ? 'Grade ' + g : 'Initial'}: ${PB_LEN[g]}, keys such as ${keys.slice(0, 2).join(' and ')}; adds ${PB_ADD[inst][g]}. In the exam: 30 seconds to look, one run for practice, one for marks. Copy the phrasing and dynamics exactly.`,
      link: rhythm ? { v: 'grades', sec: 'reading', rsub: 'rhythm' } : { v: 'aural' },
    };
  }
  const [t, q] = k.split(' ');
  const minor = q === 'minor';
  const st = Math.min(g, Math.max(0, (i % (g + 1))));
  const blues = IM_STYLES[st] === 'blues';
  const jam = { tonic: jamTonic(t), style: IM_JAM[st], prog: blues ? 'blues' : minor ? 'min1' : g >= 1 ? 'pop4' : 'rock', drums: true, chords: true, bass: inst !== 'bass' };
  return {
    id: 'ss', min, title: `Session skills: improvise in ${k}, ${IM_STYLES[st].split(',')[0]} style`,
    detail: `${cur.id === 'learn' ? 'Start with two or three notes and a rhythm you like, then vary it.' : 'Make a clear idea, develop it, and follow the chords.'} The exam loop is ${IM_BARS[g]} bars, played four times; 30 seconds to look first, one run for practice and one for marks.`,
    link: { v: 'tools', sub: 'backing', jam },
  };
}

// ctx: { p, i, n, cur, m, rotate } ; returns blocks.
export function rockBlocks({ p, i, cur, m, rotate }) {
  const sp = SPLIT[p.mode === 'digital' ? 'digital' : 'f2f'][cur.id];
  const mso = Math.round(m * sp.so), mte = Math.round(m * sp.te);
  const rest = m - mso - mte;
  const blocks = [];
  // Songs: song 3 (technical focus, 30 marks) comes round twice as often.
  const order = [3, 1, 3, 2];
  const focus = order[i % order.length];
  const name = songName(p, focus) || `your ${SONG_ROLE[focus]}`;
  const others = [1, 2, 3].filter(x => x !== focus).map(x => `song ${x}`).join(' and ');
  let d;
  if (cur.id === 'learn') {
    const sec = Math.min(3, Math.floor(((i - cur.from) / Math.max(1, cur.to - cur.from)) * 3) + 1);
    d = `Part ${sec} of 3 of the song: slowly without the track, then with the metronome. ${focus === 3 ? 'Give extra time to the two technical elements the songbook names for this song. ' : ''}Then a few minutes on ${others}.`;
  } else if (cur.id === 'build') {
    d = `${focus === 3 ? 'The technical elements first, then the' : 'The'} hardest passages with the metronome a little under speed; then the whole song with the backing track. Keep ${others} going with one play-through each.`;
  } else if (cur.id === 'polish') {
    d = `All three songs with the backing tracks, as performances: groove, dynamics, tone, and keeping going after a slip. Then fix the weakest part of ${name}.`;
  } else d = 'Each song once with the backing track, relaxed and at full speed.';
  blocks.push({ id: 'so', min: mso, title: cur.id === 'learn' || cur.id === 'build' ? `Songs: focus on ${name}` : 'Songs: all three', detail: d, link: { v: 'grades', sec: 'pieces' } });
  const missing = [1, 2, 3].filter(x => !songName(p, x));
  if (missing.length && i < 6) blocks.unshift({ id: 'ch', min: 0, title: `Choose ${missing.map(x => 'song ' + x).join(', ')}`, detail: `Songs 1 and 3 come from Trinity’s ${p.inst} song list (song 3 must be marked Technical Focus). Song 2 can be from the list, your own choice, or one you wrote. Add them with Edit plan.`, link: { v: 'grades', sec: 'plan' } });

  // Technique
  const items = rockItems(p.inst, p.grade);
  const todays = rotate(items, Math.max(2, Math.min(items.length, Math.round(mte / 2))));
  blocks.push({ id: 'te', min: mte, title: cur.id === 'learn' ? 'Technique: new keys slowly, then revise' : 'Technique: scales, pentatonics and arpeggios', detail: `The keys of the session skills tests at your grade. ${p.inst === 'bass' ? 'Use the fingering you will keep in your songs. ' : ''}Even notes with the metronome, then try each one in a second position.`, items: todays, link: { v: 'grades', sec: 'tech' } });

  if (p.mode === 'digital') {
    if (rest > 0) blocks.push({ id: 'pf', min: rest, title: 'Overall performance', detail: 'Play one song as you will on the video: standing or sitting as you will be filmed, from the start of the track to the end, keeping going whatever happens. Watch it back for delivery, focus and musical awareness.', link: { v: 'tools', sub: 'record' } });
  } else if (rest > 0) blocks.push(skillBlock(p, i, rest, cur));
  return blocks;
}

export function rockMock({ p, m }) {
  const ex = ROCK_MIN[p.grade];
  if (p.mode === 'digital') {
    return [
      { id: 'mk', min: Math.max(ex, Math.round(m * 0.75)), title: 'Mock exam: film all three songs in one take', detail: 'The real exam is one continuous video in the order on your upload form, and only one take may be sent. Set up the camera, then play straight through. Watch it back for the 20 overall performance marks: delivery, focus and musical awareness.', link: { v: 'tools', sub: 'record' } },
      { id: 'te', min: Math.max(2, Math.round(m * 0.25)), title: 'Afterwards: fix what slipped', detail: 'Take the two weakest moments from the video and play each slowly five times.', link: { v: 'grades', sec: 'pieces' } },
    ];
  }
  const skill = p.skill === 'playback' ? 'a playback test you have not heard before' : 'an improvisation over a backing you have not heard before';
  return [
    { id: 'mk', min: Math.max(ex, Math.round(m * 0.7)), title: 'Mock exam: songs 1 and 2, session skills, song 3', detail: `As in the exam room (about ${ex} minutes): each song with its backing track, without stopping, then ${skill} with 30 seconds to look, one practice run and one for marks. Record it.`, link: { v: 'tools', sub: 'record' } },
    { ...skillBlock(p, 1 + (p.grade || 0), Math.max(3, Math.round(m * 0.3)), { id: 'polish' }), title: 'Session skills: an unseen test' },
  ];
}

// ---------- setup form ----------
export function rockFields(inst, p) {
  const s = p?.songs || {};
  const mode = p?.mode || 'f2f';
  return `<fieldset><legend>Which kind of exam?</legend>
      <select name="mode"><option value="f2f" ${mode === 'f2f' ? 'selected' : ''}>Face-to-face (with session skills)</option><option value="digital" ${mode === 'digital' ? 'selected' : ''}>Digital (filmed, with overall performance)</option></select>
    </fieldset>
    <fieldset data-f2f ${mode === 'digital' ? 'hidden' : ''}><legend>Session skills</legend>
      <select name="skill"><option value="improv" ${p?.skill !== 'playback' ? 'selected' : ''}>Improvising</option><option value="playback" ${p?.skill === 'playback' ? 'selected' : ''}>Playback</option></select>
    </fieldset>
    <fieldset><legend>Your songs (you can leave these for later)</legend>
      <p class="small">Songs 1 and 3 come from Trinity’s ${inst} songbooks or song list (trinitycollege.com/${inst}-song-list). Song 3 must be a Technical Focus song.</p>
      <label>Song 1 <input name="s1" value="${esc(s[1]?.title || '')}" placeholder="From the song list" autocomplete="off"></label>
      <label>Song 2 <input name="s2" value="${esc(s[2]?.title || '')}" placeholder="From the list, own choice or your own" autocomplete="off"></label>
      <label>Song 2 is <select name="s2kind">${[['list', 'from the song list'], ['own', 'an own-choice song'], ['composed', 'a song I wrote']].map(([v, t]) => `<option value="${v}" ${s[2]?.kind === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Song 3, technical focus <input name="s3" value="${esc(s[3]?.title || '')}" placeholder="A Technical Focus song" autocomplete="off"></label>
      <label class="chipt"><input type="checkbox" role="switch" name="addlog" checked> Add them to my Pieces and songs list too</label>
    </fieldset>`;
}

export function readRock(v) {
  const songs = {};
  for (const n of [1, 2, 3]) { const t = (v.get('s' + n) || '').trim(); if (t) songs[n] = { title: t, kind: n === 2 ? v.get('s2kind') : 'list' }; }
  return { mode: v.get('mode') || 'f2f', skill: v.get('skill') || 'improv', songs };
}

export function rockShare(p) {
  return `Trinity Rock &amp; Pop: songs 1 and 2 are worth 25 marks each and song 3 (technical focus) 30, so the songs get over half of each session, and song 3 comes round most often. ${p.mode === 'digital' ? 'Overall performance (20 marks) gets more time towards the end, with filmed run-throughs, because the exam is one continuous video.' : `Session skills (${p.skill === 'playback' ? 'playback' : 'improvising'}, 20 marks) get a share that grows towards the exam.`} Technique practice uses the keys of the session skills tests, since Rock &amp; Pop has no separate scales section. Pass is 60, merit 75 and distinction 87 out of 100. The hours are Trinity’s own estimates and are guidance only.`;
}
