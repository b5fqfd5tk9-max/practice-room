// Slow down: play a recording (a piece, a song, a lesson) slower without changing its pitch, and loop a passage.
const $ = id => document.getElementById(id);
const S = { el: null, url: null, buf: null, a: null, b: null, raf: 0, name: '' };

// The last file is kept in this browser, so it is there next time.
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('practice-room-audio', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function keep(file) {
  try { const d = await db(); d.transaction('files', 'readwrite').objectStore('files').put({ blob: file, name: file.name }, 'last'); } catch { /* not kept */ }
}
async function lastFile() {
  try {
    const d = await db();
    return await new Promise(res => { const q = d.transaction('files').objectStore('files').get('last'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  } catch { return null; }
}

const fmt = t => (isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00');

async function load(blob, name) {
  const el = S.el;
  if (S.url) URL.revokeObjectURL(S.url);
  S.url = URL.createObjectURL(blob);
  S.name = name || 'Recording';
  S.a = S.b = null;
  el.src = S.url;
  el.preservesPitch = true; el.webkitPreservesPitch = true; el.mozPreservesPitch = true;
  el.playbackRate = +$('sd-speed').value / 100;
  $('sd-name').textContent = S.name;
  $('sd-player').hidden = false;
  S.buf = null;
  drawWave();
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    S.buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close?.();
  } catch { S.buf = null; }
  drawWave();
}

function drawWave() {
  const c = $('sd-wave');
  const w = c.clientWidth || 600, h = 90, dpr = devicePixelRatio || 1;
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const ink = getComputedStyle($('sd-time')).color || '#4f5b73', gold = getComputedStyle($('sd-play')).backgroundColor || '#9a6f08';
  g.clearRect(0, 0, w, h);
  const dur = S.el.duration || S.buf?.duration || 0;
  if (dur && S.a !== null) {
    g.fillStyle = 'rgba(224,176,67,0.25)';
    const x1 = (S.a / dur) * w, x2 = ((S.b ?? dur) / dur) * w;
    g.fillRect(x1, 0, x2 - x1, h);
  }
  if (S.buf) {
    const d = S.buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / w));
    g.fillStyle = ink;
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let i = x * step, e = Math.min(d.length, i + step); i < e; i += 8) m = Math.max(m, Math.abs(d[i]));
      const bh = Math.max(1, m * (h - 10));
      g.fillRect(x, (h - bh) / 2, 1, bh);
    }
  } else {
    g.fillStyle = ink; g.fillRect(0, h / 2, w, 1);
  }
  if (dur) {
    g.fillStyle = gold;
    g.fillRect((S.el.currentTime / dur) * w - 1, 0, 2, h);
    for (const [t, l] of [[S.a, 'A'], [S.b, 'B']]) if (t !== null) { const x = (t / dur) * w; g.fillRect(x - 1, 0, 2, h); g.font = '600 12px system-ui'; g.fillText(l, Math.min(w - 10, x + 3), 12); }
  }
}

function tick() {
  const el = S.el;
  if (S.a !== null && S.b !== null && el.currentTime >= S.b) el.currentTime = S.a;
  $('sd-time').textContent = `${fmt(el.currentTime)} / ${fmt(el.duration)}`;
  drawWave();
  S.raf = el.paused ? 0 : requestAnimationFrame(tick);
}
function loopText() {
  $('sd-loop').textContent = S.a === null ? 'No loop. Play, then tap Set A at the start of the passage and Set B at its end.' : S.b === null ? `Loop from ${fmt(S.a)}: now set B.` : `Looping ${fmt(S.a)} to ${fmt(S.b)}.`;
}

export const slowOn = () => !!S.el && !S.el.paused;
export function stopSlow() { if (S.el && !S.el.paused) S.el.pause(); }
export function renderSlow() { if (S.el) { drawWave(); loopText(); } }

export async function initSlow() {
  S.el = $('sd-audio');
  const el = S.el;
  el.addEventListener('play', () => { $('sd-play').textContent = 'Pause'; if (!S.raf) S.raf = requestAnimationFrame(tick); });
  el.addEventListener('pause', () => { $('sd-play').textContent = 'Play'; tick(); });
  el.addEventListener('loadedmetadata', () => { tick(); loopText(); });
  $('sd-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) { load(f, f.name); keep(f); } e.target.value = ''; });
  $('sd-play').addEventListener('click', () => (el.paused ? el.play() : el.pause()));
  $('sd-back').addEventListener('click', () => { el.currentTime = Math.max(0, el.currentTime - 5); tick(); });
  $('sd-fwd').addEventListener('click', () => { el.currentTime = Math.min(el.duration || 0, el.currentTime + 5); tick(); });
  $('sd-speed').addEventListener('input', e => { el.playbackRate = +e.target.value / 100; $('sd-speedv').textContent = `${e.target.value}%`; });
  $('sd-seta').addEventListener('click', () => { S.a = el.currentTime; if (S.b !== null && S.b <= S.a) S.b = null; loopText(); tick(); });
  $('sd-setb').addEventListener('click', () => { if (S.a === null) S.a = 0; if (el.currentTime > S.a) { S.b = el.currentTime; el.currentTime = S.a; } loopText(); tick(); });
  $('sd-clear').addEventListener('click', () => { S.a = S.b = null; loopText(); tick(); });
  $('sd-wave').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    if (el.duration) { el.currentTime = ((e.clientX - r.left) / r.width) * el.duration; tick(); }
  });
  addEventListener('resize', () => { if ($('v-slow') && !$('v-slow').hidden && $('sd-wave')) drawWave(); });
  const last = await lastFile();
  if (last) load(last.blob, last.name);
}
