// Pieces and songs you are learning, per instrument: exam list, stage, target speed, notes and practice count.
import { data, save, dayKey, newId } from './store.js';
import { esc } from './draw.js';

const STAGES = ['Learning the notes', 'Putting it together', 'Up to speed', 'Performance ready'];

function list(inst) {
  if (!data.pieces) data.pieces = [];
  return data.pieces.filter(p => p.inst === inst);
}

function ago(day) {
  if (!day) return 'not yet practised';
  const d = Math.round((new Date(dayKey()) - new Date(day)) / 86400000);
  return d <= 0 ? 'practised today' : d === 1 ? 'practised yesterday' : `practised ${d} days ago`;
}

function form(p, inst) {
  const lists = inst === 'piano' ? ['', 'A', 'B', 'C'] : ['', 'Song', 'Session', 'Free choice'];
  return `<form class="pform grid2" data-id="${p ? p.id : ''}">
    <label class="full">Title <input name="title" required value="${esc(p?.title || '')}" placeholder="${inst === 'piano' ? 'Minuet in G' : 'Song title'}"></label>
    <label class="full">Composer, artist or book <input name="by" value="${esc(p?.by || '')}"></label>
    <label>${inst === 'piano' ? 'Exam list' : 'Type'} <select name="list">${lists.map(l => `<option value="${l}" ${p?.list === l ? 'selected' : ''}>${l || '—'}</option>`).join('')}</select></label>
    <label>Target speed <input name="tempo" type="number" min="20" max="300" value="${p?.tempo || ''}" placeholder="bpm"></label>
    <label class="full">Stage <select name="stage">${STAGES.map((s, i) => `<option value="${i}" ${(p?.stage || 0) === i ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label class="full">Notes <textarea name="notes" rows="2" placeholder="Bars 9 to 16 left hand; watch the dynamics">${esc(p?.notes || '')}</textarea></label>
    <div class="btns full"><button class="primary" type="submit">${p ? 'Save' : 'Add piece'}</button>${p ? `<button type="button" data-act="cancel">Cancel</button><button type="button" data-act="delete" class="linkish">Delete</button>` : ''}</div>
  </form>`;
}

export function renderPieces(el, inst) {
  const items = list(inst);
  const editing = el.dataset.edit;
  el.innerHTML = `<div class="card">
    <h2>Pieces and songs</h2>
    <p class="small">${inst === 'piano' ? 'An ABRSM exam has three pieces, one from each of lists A, B and C.' : 'Trinity Rock & Pop and RSL exams have songs played to a backing track; the Jam tool in Tools can help with the feel.'} Tap “Practised” after each session on a piece.</p>
    <ul class="pieces">${items.length ? items.map(p => editing === p.id ? `<li>${form(p, inst)}</li>` : `<li class="piece">
      <div class="piece-h"><b>${esc(p.title)}</b>${p.list ? `<span class="tag">${esc(p.list)}</span>` : ''}</div>
      ${p.by ? `<span class="small">${esc(p.by)}</span>` : ''}
      <div class="stage"><i style="width:${((p.stage || 0) + 1) * 25}%"></i></div>
      <span class="small">${STAGES[p.stage || 0]}${p.tempo ? ` · target ${p.tempo} bpm` : ''} · ${p.count === 1 ? "1 session" : `${p.count || 0} sessions`}, ${ago(p.last)}</span>
      ${p.notes ? `<p class="pnotes">${esc(p.notes)}</p>` : ''}
      <div class="btns"><button data-act="done" data-id="${p.id}">Practised</button><button data-act="edit" data-id="${p.id}">Edit</button></div>
    </li>`).join('') : '<li class="small">No pieces yet.</li>'}</ul>
  </div>
  ${editing === 'new' || !items.length ? `<div class="card"><h2>Add a piece</h2>${form(null, inst)}</div>` : '<div class="btns"><button data-act="new">Add a piece</button></div>'}`;

  el.onclick = e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'new') { el.dataset.edit = 'new'; renderPieces(el, inst); }
    if (act === 'edit') { el.dataset.edit = b.dataset.id; renderPieces(el, inst); }
    if (act === 'cancel') { delete el.dataset.edit; renderPieces(el, inst); }
    if (act === 'delete') {
      const id = b.closest('form').dataset.id;
      if (!confirm('Delete this piece?')) return;
      data.pieces = data.pieces.filter(p => p.id !== id); save();
      delete el.dataset.edit; renderPieces(el, inst);
    }
    if (act === 'done') {
      const p = data.pieces.find(x => x.id === b.dataset.id);
      p.count = (p.count || 0) + 1; p.last = dayKey(); save();
      renderPieces(el, inst);
    }
  };
  el.onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    const v = Object.fromEntries(new FormData(f));
    const rec = { title: v.title.trim(), by: v.by.trim(), list: v.list, tempo: v.tempo ? +v.tempo : null, stage: +v.stage, notes: v.notes.trim() };
    if (!rec.title) return;
    if (f.dataset.id) Object.assign(data.pieces.find(x => x.id === f.dataset.id), rec);
    else data.pieces.push({ id: newId(), inst, count: 0, last: null, ...rec });
    save();
    delete el.dataset.edit;
    renderPieces(el, inst);
  };
}
