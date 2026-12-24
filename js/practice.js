// Practice tab: timer, routine checklist, weekly chart, log, backup.
import { data, save, replaceAll, dayKey, parseDay, newId, INSTRUMENTS, FOCUS } from './store.js';
import { esc } from './draw.js';
import { TARGETS, linkFor, autoLink, describe, go, jamLink } from './links.js';
import { renderPlanToday } from './plan.js';
import { weakSpots } from './grades.js';
import { openReport } from './report.js';
import { initGuide, renderGuide } from './guide.js';

const $ = id => document.getElementById(id);
let tick = null;
let toastFn = () => {};

const SUBJ = [...INSTRUMENTS, { id: 'theory', name: 'Theory' }];
const instName = id => SUBJ.find(i => i.id === id)?.name ?? id;
const fmt = s => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = Math.floor(s % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(ss).padStart(2, '0');
};

function elapsed() {
  const t = data.timer;
  if (!t) return 0;
  return t.acc + (t.running ? (Date.now() - t.start) / 1000 : 0);
}

function renderInst() {
  $('p-inst').innerHTML = INSTRUMENTS.map(i => `<button data-v="${i.id}" aria-pressed="${data.prefs.instrument === i.id}">${i.name}</button>`).join('');
}

function renderTimer() {
  const t = data.timer;
  $('p-clock').textContent = fmt(elapsed());
  $('p-start').textContent = t?.running ? 'Pause' : t ? 'Resume' : 'Start';
  $('p-finish').disabled = !t;
  $('p-clock').classList.toggle('running', !!t?.running);
  clearInterval(tick);
  if (t?.running) tick = setInterval(() => { $('p-clock').textContent = fmt(elapsed()); }, 250);
}

let changing = null;

function renderSmart() {
  const inst = data.prefs.instrument, hid = (data.smartHide || {})[dayKey()] || [];
  const list = weakSpots(inst).filter(x => !hid.includes(x.key) && /^(exam|mock)/.test(x.key)); // the guided session looks after the rest
  const have = (data.routines[inst] || []).map(x => x.t);
  $('p-smart').hidden = !list.length;
  $('p-smart').innerHTML = list.length ? `<h3>From your exam plan and mock exams</h3><ul>${list.map(x => `<li><div><span>${esc(x.t)}</span><small>${esc(x.why)}</small></div>
    <div class="golinks"><button class="golink" data-sgo="${x.link}">Open ›</button>${have.includes(x.t) ? '' : `<button class="chg" data-sadd="${esc(x.key)}">Add to routine</button>`}<button class="chg" data-shide="${esc(x.key)}">Not today</button></div></li>`).join('')}</ul>` : '';
  $('p-smart').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sgo) { const t = TARGETS.find(x => x.id === b.dataset.sgo); if (t) go(t.t, inst); return; }
    const it = list.find(x => x.key === (b.dataset.sadd || b.dataset.shide));
    if (!it) return;
    if (b.dataset.sadd) (data.routines[inst] ||= []).push({ id: newId(), t: it.t, link: it.link });
    else { const k = dayKey(); data.smartHide = { [k]: [...((data.smartHide || {})[k] || []), it.key] }; }
    save(); renderRoutine();
  };
}

function renderRoutine() {
  renderSmart();
  const inst = data.prefs.instrument;
  const items = data.routines[inst] || [];
  const ticks = data.ticks[dayKey()] || {};
  $('p-routine').innerHTML = items.length
    ? items.map(it => {
      const l = linkFor(it, inst);
      const auto = autoLink(it.t, inst);
      const links = changing === it.id
        ? `<select data-link="${it.id}" aria-label="Where this step opens">
            <option value="auto" ${!it.link ? 'selected' : ''}>Automatic${auto ? ': ' + esc(describe(auto)) : ' (nothing found)'}</option>
            ${TARGETS.map(x => `<option value="${x.id}" ${it.link === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
            <option value="none" ${it.link === 'none' ? 'selected' : ''}>No link</option></select>`
        : `${l ? `<button class="golink" data-go="${it.id}">${esc(describe(l))} ›</button>` : ''}${jamLink(l) ? `<button class="golink" data-jam="${it.id}">Jam with this ›</button>` : ''}<button class="chg" data-chg="${it.id}">${l ? 'Change' : 'Link to…'}</button>`;
      return `<li><label><input type="checkbox" data-id="${it.id}" ${ticks[it.id] ? 'checked' : ''}><span>${esc(it.t)}</span></label><button class="x" data-del="${it.id}" aria-label="Remove step">×</button><div class="golinks">${links}</div></li>`;
    }).join('')
    : '<li class="small">No steps yet. Add one below.</li>';
  const doneAll = items.length && items.every(it => ticks[it.id]);
  const prev = $('p-routine').nextElementSibling;
  if (prev?.classList.contains('done-all')) prev.remove();
  if (doneAll) $('p-routine').insertAdjacentHTML('afterend', `<p class="done-all">Routine done for today.</p>`);
}

function streak() {
  const days = new Set(data.sessions.map(s => s.day));
  let n = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not done yet: count up to yesterday
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function renderWeek() {
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const per = days.map(d => {
    const k = dayKey(d), by = {};
    for (const s of data.sessions) if (s.day === k) by[s.inst] = (by[s.inst] || 0) + s.min;
    return { d, k, by, total: Object.values(by).reduce((a, b) => a + b, 0) };
  });
  const max = Math.max(30, ...per.map(p => p.total));
  const today = dayKey();
  $('p-week').innerHTML = per.map(p => `<div class="day ${p.k === today ? 'today' : ''}">
      <div class="stack" title="${p.total} minutes">${SUBJ.map(i => p.by[i.id] ? `<i class="c-${i.id}" style="height:${(p.by[i.id] / max) * 100}%"></i>` : '').join('')}</div>
      <em>${p.total || ''}</em>
      <small>${p.d.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2)}</small>
    </div>`).join('');
  const weekMin = per.reduce((a, p) => a + p.total, 0);
  $('p-week').classList.toggle('empty', !weekMin);
  const byInst = {};
  per.forEach(p => { for (const [k, v] of Object.entries(p.by)) byInst[k] = (byInst[k] || 0) + v; });
  $('p-stats').innerHTML = `<div><b>${weekMin}</b><span>minutes this week</span></div>
    <div><b>${per.filter(p => p.total).length}</b><span>days practised</span></div>
    <div><b>${streak()}</b><span>day streak</span></div>`;
  $('p-legend').innerHTML = SUBJ.filter(i => i.id !== 'theory' || byInst.theory).map(i => `<span><i class="c-${i.id}"></i>${i.name} ${byInst[i.id] || 0} min</span>`).join('');
  const s = streak();
  $('subtitle').textContent = s ? `${s} day streak` : new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

function renderLog() {
  const list = [...data.sessions].sort((a, b) => (b.day + b.at).localeCompare(a.day + a.at)).slice(0, 60);
  $('p-log').innerHTML = list.length ? list.map(s => {
    const d = parseDay(s.day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return `<li><span class="sw c-${esc(s.inst)}"></span><span class="t">${esc(instName(s.inst))}: ${s.min} min, ${esc(s.focus)}</span>
      <button class="x" data-del="${esc(s.id)}" aria-label="Delete session">×</button>
      <span class="d">${esc(d)}${s.note ? ' · ' + esc(s.note) : ''}</span></li>`;
  }).join('') : '<li class="empty">No sessions yet. Start the timer, or add a past session below.</li>';
}

export function renderPractice() {
  renderInst();
  $('p-focus').value = data.prefs.focus;
  renderTimer();
  renderGuide();
  renderRoutine();
  renderPlanToday($('p-plancard'), data.prefs.instrument);
  renderWeek();
  renderLog();
}

function addSession(s) {
  data.sessions.push({ id: newId(), ...s });
  save();
  renderWeek();
  renderLog();
}

function csv() {
  const rows = [['Date', 'Instrument', 'Minutes', 'Focus', 'Note']];
  for (const s of [...data.sessions].sort((a, b) => a.day.localeCompare(b.day))) rows.push([s.day, instName(s.inst), s.min, s.focus, s.note || '']);
  return rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\n');
}

export function initPractice(toast) {
  toastFn = toast;
  $('p-report').addEventListener('click', openReport);
  const opts = FOCUS.map(f => `<option>${f}</option>`).join('');
  $('p-focus').innerHTML = opts;
  $('pp-focus').innerHTML = opts;
  $('pp-inst').innerHTML = INSTRUMENTS.map(i => `<option value="${i.id}">${i.name}</option>`).join('');
  $('pp-date').value = dayKey();
  $('pp-date').max = dayKey();

  $('p-inst').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    data.prefs.instrument = b.dataset.v;
    if (data.timer) data.timer.inst = b.dataset.v;
    save();
    renderInst();
    renderGuide();
    renderRoutine();
    renderPlanToday($('p-plancard'), data.prefs.instrument);
  });
  $('p-focus').addEventListener('change', e => {
    data.prefs.focus = e.target.value;
    if (data.timer) data.timer.focus = e.target.value;
    save();
  });

  initGuide({
    start() { if (!data.timer) data.timer = { running: true, start: Date.now(), acc: 0, began: Date.now() }; else if (!data.timer.running) { data.timer.start = Date.now(); data.timer.running = true; } renderTimer(); },
    finish(note, inst, all) {
      const t = data.timer; if (!t) return;
      const secs = elapsed(), min = Math.max(1, Math.round(secs / 60)), began = new Date(t.began || Date.now());
      data.timer = null;
      if (secs >= 60 || note) addSession({ day: dayKey(began), at: began.toTimeString().slice(0, 5), inst, focus: 'Guided session', min, note });
      else save();
      renderTimer(); renderRoutine(); renderPlanToday($('p-plancard'), data.prefs.instrument);
      toastFn(secs < 60 && !note ? 'Session stopped' : `${all ? 'Session finished' : 'Session stopped'}: ${min} minute${min === 1 ? '' : 's'} saved`);
    },
  });

  $('p-start').addEventListener('click', () => {
    const t = data.timer;
    if (!t) data.timer = { running: true, start: Date.now(), acc: 0, began: Date.now() };
    else if (t.running) { t.acc = elapsed(); t.running = false; }
    else { t.start = Date.now(); t.running = true; }
    $('p-savebox').hidden = true;
    save();
    renderTimer();
  });
  $('p-finish').addEventListener('click', () => {
    const t = data.timer;
    if (!t) return;
    if (t.running) { t.acc = elapsed(); t.running = false; save(); }
    renderTimer();
    $('p-savebox').hidden = false;
    $('p-note').focus();
  });
  $('p-save').addEventListener('click', () => {
    const t = data.timer;
    if (!t) return;
    const min = Math.max(1, Math.round(t.acc / 60));
    const began = new Date(t.began || Date.now());
    addSession({ day: dayKey(began), at: began.toTimeString().slice(0, 5), inst: data.prefs.instrument, focus: data.prefs.focus, min, note: $('p-note').value.trim() });
    data.timer = null;
    save();
    $('p-note').value = '';
    $('p-savebox').hidden = true;
    renderTimer();
    toastFn(`Saved ${min} minute${min === 1 ? '' : 's'} of ${instName(data.prefs.instrument).toLowerCase()}`);
  });
  $('p-discard').addEventListener('click', () => {
    data.timer = null;
    save();
    $('p-savebox').hidden = true;
    renderTimer();
  });

  $('p-routine').addEventListener('change', e => {
    const lid = e.target.dataset.link;
    if (lid) {
      const it = (data.routines[data.prefs.instrument] || []).find(x => x.id === lid);
      if (it) { if (e.target.value === 'auto') delete it.link; else it.link = e.target.value; save(); }
      changing = null;
      renderRoutine();
      return;
    }
    const id = e.target.dataset.id;
    if (!id) return;
    const k = dayKey();
    data.ticks[k] = data.ticks[k] || {};
    if (e.target.checked) data.ticks[k][id] = true; else delete data.ticks[k][id];
    // keep only the last 60 days of ticks
    for (const day of Object.keys(data.ticks)) if ((Date.now() - parseDay(day)) / 864e5 > 60) delete data.ticks[day];
    save();
    renderRoutine();
  });
  $('p-routine').addEventListener('click', e => {
    const j = e.target.closest('[data-jam]');
    if (j) {
      const it = (data.routines[data.prefs.instrument] || []).find(x => x.id === j.dataset.jam);
      const jl = it && jamLink(linkFor(it, data.prefs.instrument));
      if (jl) go(jl, data.prefs.instrument);
      return;
    }
    const b = e.target.closest('[data-go], [data-chg]');
    if (b) {
      const list = data.routines[data.prefs.instrument] || [];
      if (b.dataset.chg) { changing = changing === b.dataset.chg ? null : b.dataset.chg; renderRoutine(); if (changing) $('p-routine').querySelector('[data-link]')?.focus(); return; }
      const it = list.find(x => x.id === b.dataset.go);
      const l = it && linkFor(it, data.prefs.instrument);
      if (l) go(l, data.prefs.instrument);
      return;
    }
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (!id) return;
    const list = data.routines[data.prefs.instrument];
    const i = list.findIndex(x => x.id === id);
    if (i < 0) return;
    const [gone] = list.splice(i, 1);
    save();
    renderRoutine();
    toastFn('Step removed', () => { list.splice(i, 0, gone); save(); renderRoutine(); });
  });
  $('p-addform').addEventListener('submit', e => {
    e.preventDefault();
    const t = $('p-additem').value.trim();
    if (!t) return;
    (data.routines[data.prefs.instrument] ||= []).push({ id: newId(), t });
    $('p-additem').value = '';
    save();
    renderRoutine();
  });

  $('p-log').addEventListener('click', e => {
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (!id) return;
    const i = data.sessions.findIndex(s => s.id === id);
    if (i < 0) return;
    const [gone] = data.sessions.splice(i, 1);
    save();
    renderWeek();
    renderLog();
    toastFn('Session deleted', () => { data.sessions.push(gone); save(); renderWeek(); renderLog(); });
  });
  $('p-pastform').addEventListener('submit', e => {
    e.preventDefault();
    const day = $('pp-date').value;
    if (!day) return;
    addSession({ day, at: '12:00', inst: $('pp-inst').value, focus: $('pp-focus').value, min: Math.max(1, Math.round(+$('pp-min').value || 0)), note: $('pp-note').value.trim() });
    $('pp-note').value = '';
    toastFn('Added to log');
  });

  $('p-backup').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `practice-backup-${dayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('p-backmsg').textContent = 'Backup file created. On iPhone, choose Save to Files.';
  });
  $('p-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(csv()); $('p-backmsg').textContent = 'Log copied. Paste it into Notes or a spreadsheet.'; }
    catch (err) { $('p-backmsg').textContent = 'Copying was blocked by the browser.'; }
  });
  // ---------- copy to another device: a compressed code through the clipboard ----------
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  async function encode() {
    const json = new TextEncoder().encode(JSON.stringify(data));
    if (typeof CompressionStream === 'undefined') return 'PR0:' + b64(json);
    return 'PR1:' + b64(await pipe(json, new CompressionStream('deflate-raw')));
  }
  async function decode(code) {
    const m = code.replace(/\s+/g, '').match(/PR([01]):([A-Za-z0-9+/=]+)/);
    if (!m) throw new Error('no code');
    const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
    const bytes = m[1] === '1' ? await pipe(bin, new DecompressionStream('deflate-raw')) : bin;
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(obj.sessions)) throw new Error('not a backup');
    return obj;
  }
  const msg = t => { $('p-syncmsg').textContent = t; };
  async function receive(code) {
    try {
      const obj = await decode(code);
      const plans = Object.keys(obj.plans || {}).length;
      if (!confirm(`Replace this device's progress with the copy: ${obj.sessions.length} logged sessions, ${plans} exam plan${plans === 1 ? '' : 's'}, and its settings?`)) { msg('Nothing changed.'); return; }
      replaceAll(obj);
      msg('Done. Reloading…');
      setTimeout(() => location.reload(), 800);
    } catch (err) { msg('That is not a code from this app. Send again on the other device and paste the whole code.'); }
  }
  $('p-send').addEventListener('click', async () => {
    const code = await encode();
    try { await navigator.clipboard.writeText(code); msg(`Copied (${Math.ceil(code.length / 1024)} KB). Now on your other device, open Settings and tap Receive.`); }
    catch { $('p-pastebox').hidden = false; $('p-paste').value = code; $('p-paste').select(); msg('Copying was blocked, so the code is in the box: select it all and copy it.'); }
  });
  $('p-recv').addEventListener('click', async () => {
    let code = '';
    try { code = await navigator.clipboard.readText(); } catch { code = ''; }
    if (/PR[01]:/.test(code)) return receive(code);
    $('p-pastebox').hidden = false; $('p-paste').value = ''; $('p-paste').focus();
    msg('Paste the code into the box, then tap Use this code.');
  });
  $('p-pasteok').addEventListener('click', () => receive($('p-paste').value));
  $('p-share').addEventListener('click', async () => {
    const file = new File([JSON.stringify(data, null, 1)], `practice-backup-${dayKey()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Practice room backup' }); msg('Shared. On the other device, use Restore from file.'); } catch { msg(''); }
    } else $('p-backup').click();
  });

  $('p-restore').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!Array.isArray(obj.sessions)) throw new Error('not a backup');
      replaceAll(obj);
      $('p-backmsg').textContent = `Restored ${obj.sessions.length} sessions. Reloading…`;
      setTimeout(() => location.reload(), 900);
    } catch (err) {
      $('p-backmsg').textContent = 'That file is not a practice backup.';
    }
    e.target.value = '';
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderTimer(); });
}
