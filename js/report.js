// A one-page weekly summary to show or send to a teacher: practice time, what was secured, mock exams,
// theory, aural and pieces. Built from what is already saved; nothing here is stored.
import { data, dayKey, INSTRUMENTS } from './store.js';
import { esc } from './draw.js';
import { GRADE_NAMES } from './syllabus.js';
import { allProgress, securedSince } from './grades.js';
import { TESTS } from './aural.js';
import { lately } from './master.js';
import { openSheet } from './ui.js';
import { TOPICS as THT } from './theoryq.js';

const STAGES = ['Learning the notes', 'Putting it together', 'Up to speed', 'Performance ready'];
const TN = { notes: 'Note names', keys: 'Key signatures', intervals: 'Intervals', values: 'Note values', time: 'Time signatures', terms: 'Terms and signs', degrees: 'Scale degrees', chords: 'Chords and cadences' };
const nice = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const hm = m => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

function build() {
  const end = new Date(), start = new Date(); start.setDate(end.getDate() - 6);
  const from = dayKey(start), to = dayKey(end), t0 = new Date(from + 'T00:00').getTime();
  const ses = (data.sessions || []).filter(s => s.day >= from && s.day <= to);
  const total = ses.reduce((a, s) => a + s.min, 0), days = new Set(ses.map(s => s.day)).size;
  const insts = INSTRUMENTS.filter(i => ses.some(s => s.inst === i.id) || (data.mockResults || []).some(r => r.inst === i.id && r.day >= from) || securedSince(i.id, from).length);
  const H = [], T = [];
  H.push(`<h2>Practice summary</h2><p class="small">${nice(from)} to ${nice(to)}</p>`);
  T.push(`Practice summary, ${nice(from)} to ${nice(to)}`);
  H.push(`<p><b>${hm(total)}</b> over <b>${days}</b> day${days === 1 ? '' : 's'}.</p>`);
  T.push(`${hm(total)} over ${days} day${days === 1 ? '' : 's'}.`);
  const prog = allProgress();
  for (const i of insts.length ? insts : INSTRUMENTS.filter(x => x.id === data.prefs.instrument)) {
    const id = i.id, g = data.grades[id] ?? 1, mine = ses.filter(s => s.inst === id), mins = mine.reduce((a, s) => a + s.min, 0);
    const pr = prog.find(x => x.inst === id), sec = securedSince(id, from);
    const foc = {}; for (const s of mine) foc[s.focus || 'Practice'] = (foc[s.focus || 'Practice'] || 0) + s.min;
    const rows = [];
    rows.push(['Practice', `${hm(mins)}${Object.keys(foc).length ? ` (${Object.entries(foc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.toLowerCase()} ${v}`).join(', ')})` : ''}`]);
    if (pr) rows.push(['Scales and arpeggios', `${pr.done} of ${pr.total} secure${sec.length ? `; new this week: ${sec.join('; ')}` : ''}`]);
    const mk = (data.mockResults || []).filter(r => r.inst === id && r.day >= from);
    if (mk.length) rows.push(['Mock exams', mk.map(r => `${r.total} of 150 (${nice(r.day)})`).join('; ')]);
    const aur = TESTS.filter(t => data.auralStats?.[`${g}:${t.id}`]?.t >= t0).map(t => { const l = lately('auralStats', `${g}:${t.id}`); return `${t.name} ${l.ok}/${l.n}`; });
    if (aur.length) rows.push(['Aural (recent answers)', aur.join('; ')]);
    const pcs = (data.pieces || []).filter(p => p.inst === id && p.last && p.last >= from);
    if (pcs.length) rows.push(['Pieces worked on', pcs.map(p => `${p.title} (${STAGES[p.stage || 0].toLowerCase()}${p.tempo ? `, target ${p.tempo}` : ''})`).join('; ')]);
    H.push(`<h3>${esc(i.name)}, ${esc(GRADE_NAMES[id][g])}</h3><table class="rep">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`);
    T.push('', `${i.name}, ${GRADE_NAMES[id][g]}`, ...rows.map(([a, b]) => `${a}: ${b}`));
  }
  const thMin = ses.filter(s => s.inst === 'theory').reduce((a, s) => a + s.min, 0);
  const th = data.theory;
  if (th?.stats) {
    const list = Object.entries(th.stats).filter(([k]) => k.startsWith(`${th.grade}:`)).map(([k, s]) => `${THT[k.split(':')[1]]?.[0] || k} ${Math.round((100 * s.ok) / s.n)}%`);
    if (list.length) { H.push(`<h3>Theory, Grade ${th.grade}</h3><p>${thMin ? `${hm(thMin)} this week. ` : ''}${esc(list.join('; '))}</p>`); T.push('', `Theory, Grade ${th.grade}: ${thMin ? `${hm(thMin)} this week. ` : ''}${list.join('; ')}`); }
  }
  const notes = ses.filter(s => s.note);
  if (notes.length) { H.push(`<h3>Notes from practice</h3><ul>${notes.map(s => `<li>${esc(nice(s.day))}: ${esc(s.note)}</li>`).join('')}</ul>`); T.push('', 'Notes from practice', ...notes.map(s => `${nice(s.day)}: ${s.note}`)); }
  return { html: H.join(''), text: T.join('\n') };
}

export function openReport() {
  const r = build();
  openSheet(`<div class="report">${r.html}
    <label class="full">Questions for my teacher (added to what you send or print)<textarea id="rp-q" rows="3"></textarea></label>
    <div class="btns noprint"><button id="rp-send" class="primary">Send</button><button id="rp-copy">Copy</button><button id="rp-print">Print</button></div>
    <p id="rp-msg" class="small noprint" role="status"></p></div>`);
  const full = () => { const q = document.getElementById('rp-q').value.trim(); return r.text + (q ? `\n\nQuestions\n${q}` : ''); };
  const msg = t => { document.getElementById('rp-msg').textContent = t; };
  document.getElementById('rp-send').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Practice summary', text: full() }); } catch { /* closed */ } }
    else { await navigator.clipboard?.writeText(full()); msg('Copied: paste it into an email or message.'); }
  };
  document.getElementById('rp-copy').onclick = async () => { try { await navigator.clipboard.writeText(full()); msg('Copied.'); } catch { msg('Could not copy here.'); } };
  document.getElementById('rp-print').onclick = () => {
    const q = document.getElementById('rp-q');
    q.insertAdjacentHTML('afterend', `<p class="printonly">${esc(q.value)}</p>`);
    document.body.classList.add('printing'); print(); document.body.classList.remove('printing');
    document.querySelector('.report .printonly')?.remove();
  };
}
