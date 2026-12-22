// Record yourself and play it back. Takes are kept in this browser's database (IndexedDB).
import { startMic, stopMic } from './audio.js';
import { micError } from './listen.js';
import { data } from './store.js';
import { esc } from './draw.js';

const $ = id => document.getElementById(id);
const MAX_TAKES = 40;
let dbp = null;

function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open('practice-room', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('takes', mode);
    const out = fn(t.objectStore('takes'));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}
const allTakes = async () => (await tx('readonly', s => s.getAll())).sort((a, b) => b.at - a.at);
const putTake = take => tx('readwrite', s => s.put(take));
const delTake = id => tx('readwrite', s => s.delete(id));

const R = { rec: null, chunks: [], start: 0, timer: null, urls: [] };

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function labels() {
  const out = [['Practice', 'Practice']];
  for (const p of data.pieces || []) out.push([p.title, `${p.title} (${p.inst})`]);
  return out;
}

// A take made somewhere else in the app (recording over the Jam).
export async function saveTake(blob, dur, label) {
  await putTake({ id: Date.now().toString(36), at: Date.now(), dur, label, type: blob.type, blob });
  const takes = await allTakes();
  for (const t of takes.slice(MAX_TAKES)) await delTake(t.id);
}

export async function renderRecorder() {
  const sel = $('rc-label');
  const cur = sel.value;
  sel.innerHTML = labels().map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  if (cur) sel.value = cur;
  R.urls.forEach(u => URL.revokeObjectURL(u));
  R.urls = [];
  let takes = [];
  try { takes = await allTakes(); } catch (e) { $('rc-list').innerHTML = '<li class="small">Recordings cannot be saved in this browser (private browsing?).</li>'; return; }
  $('rc-list').innerHTML = takes.length ? takes.map(t => {
    const url = URL.createObjectURL(t.blob);
    R.urls.push(url);
    const d = new Date(t.at);
    const ext = (t.type || '').includes('mp4') ? 'm4a' : (t.type || '').includes('ogg') ? 'ogg' : 'webm';
    return `<li class="take" data-id="${t.id}">
      <div class="take-h"><b>${esc(t.label)}</b><span class="small">${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · ${fmt(t.dur)}</span></div>
      <audio controls preload="none" src="${url}"></audio>
      <div class="take-b"><a href="${url}" download="${esc(t.label.replace(/[^\w -]+/g, ''))} ${d.toISOString().slice(0, 10)}.${ext}">Save to Files</a><button class="linkish" data-del="${t.id}">Delete</button></div>
    </li>`;
  }).join('') : '<li class="small">No recordings yet.</li>';
}

function meter(m) {
  const buf = new Float32Array(m.an.fftSize);
  const bar = $('rc-level');
  const tick = () => {
    if (!R.rec) { bar.style.width = '0'; return; }
    m.an.getFloatTimeDomainData(buf);
    let pk = 0; for (let i = 0; i < buf.length; i += 4) pk = Math.max(pk, Math.abs(buf[i]));
    bar.style.width = `${Math.min(100, pk * 130)}%`;
    bar.classList.toggle('hot', pk > 0.95);
    requestAnimationFrame(tick);
  };
  tick();
}

async function startRec() {
  if (typeof MediaRecorder === 'undefined') { $('rc-msg').textContent = 'This browser cannot record audio.'; return; }
  let m;
  try { m = await startMic(); } catch (err) { $('rc-msg').textContent = micError(err); return; }
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(m.stream, type ? { mimeType: type } : undefined);
  R.chunks = [];
  rec.ondataavailable = e => { if (e.data.size) R.chunks.push(e.data); };
  rec.onstop = async () => {
    const dur = (performance.now() - R.start) / 1000;
    stopMic();
    const blob = new Blob(R.chunks, { type: rec.mimeType || type || 'audio/webm' });
    if (dur > 0.5 && blob.size) {
      try {
        await putTake({ id: Date.now().toString(36), at: Date.now(), dur, label: $('rc-label').value || 'Practice', type: blob.type, blob });
        const takes = await allTakes();
        for (const t of takes.slice(MAX_TAKES)) await delTake(t.id);
        $('rc-msg').textContent = 'Saved. It is kept in this browser; use “Save to Files” to keep a copy.';
      } catch (e) { $('rc-msg').textContent = 'The recording could not be saved here.'; }
    }
    renderRecorder();
  };
  rec.start(1000);
  R.rec = rec;
  R.start = performance.now();
  $('rc-go').textContent = 'Stop';
  $('rc-go').classList.add('on');
  $('rc-msg').textContent = 'Recording…';
  R.timer = setInterval(() => { $('rc-time').textContent = fmt((performance.now() - R.start) / 1000); }, 250);
  meter(m);
}

export function stopRec() {
  if (!R.rec) return;
  clearInterval(R.timer);
  const rec = R.rec;
  R.rec = null;
  try { rec.stop(); } catch (e) { stopMic(); }
  $('rc-go').textContent = 'Record';
  $('rc-go').classList.remove('on');
  $('rc-time').textContent = '0:00';
}

export function initRecorder() {
  $('rc-go').addEventListener('click', () => (R.rec ? stopRec() : startRec()));
  $('rc-list').addEventListener('click', async e => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    if (!confirm('Delete this recording?')) return;
    await delTake(b.dataset.del);
    renderRecorder();
  });
}
