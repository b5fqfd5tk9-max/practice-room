/* Linked devices, version 3. Shared by the author's learning apps: the same file in each, never changed for one app alone.
   One copy of an app's progress lives in the owner's own private GitHub repository. Each device combines that copy with its
   own, then sends the result back. Nothing is sent until a device is linked, and the access key stays in this device's
   storage: it is never part of the progress, a backup or a message.

   const Sync = LinkedDevices({
     key: 'gr-sync',               where this device keeps the link (localStorage)
     file: 'greek-progress.json',  the app's file in the repository
     note: 'Update progress',      the message GitHub keeps with each save
     agree(there, first),          combines what GitHub has (null: nothing yet) with this device's progress, saves it here, and
                                   returns { send: the text to save on GitHub, or null if it is there already,
                                             changed: true if this device's progress changed,
                                             wait: true to try again later, with nothing changed,
                                             done(): called once both agree }.  It throws if `there` is not this app's progress.
     hold(),                       true while progress must not change (during practice)
     forget(),                     called when the device is unlinked
     delay: 2500 });               milliseconds from a save here to sending it
   Call Sync.soon() after every save, and Sync.now() when the app opens. */
window.LinkedDevices = function (app) {
  const API = 'https://api.github.com/repos/', hold = app.hold || (() => false), delay = app.delay || 2500, heard = [];
  let C = null, busy = null, again = false, timer = 0, quiet = false, state = '', error = '', failed = 0;
  try { C = JSON.parse(localStorage.getItem(app.key)) || null; } catch (e) { C = null; }
  const keep = () => { try { if (C) localStorage.setItem(app.key, JSON.stringify(C)); else localStorage.removeItem(app.key); } catch (e) { /* full or blocked */ } };
  const tell = changed => heard.forEach(f => f(changed));
  const trouble = (kind, msg) => Object.assign(new Error(msg), { kind });
  const lost = () => trouble('key', 'The repository was not found. Check its name, and that the access key covers it.');
  const wait = ms => new Promise(f => setTimeout(f, ms));

  async function call(cfg, path, opt) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000); let r, body = null;
    try {
      r = await fetch(API + cfg.repo + path, Object.assign({ cache: 'no-store', signal: stop.signal, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.key } }, opt));
      try { body = await r.json(); } catch (e) { if (r.ok) throw e; }
    } catch (e) { throw trouble('offline', 'GitHub could not be reached. Your progress is safe on this device and will be sent next time.'); }
    finally { clearTimeout(t); }
    if (r.status === 401) throw trouble('key', 'GitHub did not accept the access key. It may have expired or been mistyped. Unlink this device, then link it with a new key.');
    if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw trouble('offline', 'GitHub asked the app to wait. It will try again later.');
    if (r.status === 403) throw trouble('key', 'The access key is not allowed to do this. It needs the Contents permission, set to read and write.');
    if (r.status >= 500) throw trouble('offline', 'GitHub is having trouble. The app will try again later.');
    return { status: r.status, ok: r.ok, body };
  }
  const pack = s => { const b = new TextEncoder().encode(s); let out = ''; for (let i = 0; i < b.length; i += 8192) out += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(out); };
  const unpack = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  async function read(cfg, file, ref) {
    const r = await call(cfg, '/contents/' + file + (ref ? '?ref=' + ref : '')); if (r.status === 404) return null;
    if (!r.ok || !r.body.sha) throw trouble('file', 'GitHub sent an answer the app did not understand.');
    let text = r.body.encoding === 'base64' ? r.body.content : '';
    if (!text && r.body.size) { const b = await call(cfg, '/git/blobs/' + r.body.sha); if (!b.ok) throw trouble('file', 'The saved progress could not be read.'); text = b.body.content; }   // over 1 MB
    try { return { sha: r.body.sha, data: JSON.parse(unpack(text)) }; } catch (e) { throw trouble('file', 'The saved progress on GitHub is damaged. Nothing was changed. GitHub keeps the earlier versions.'); }
  }
  const put = (cfg, file, text, there, message) => call(cfg, '/contents/' + file, { method: 'PUT', body: JSON.stringify(Object.assign({ message, content: pack(text) }, there ? { sha: there.sha } : {})) });

  /* Fetch, combine, send. If another device saved first, GitHub refuses the save and the round starts again. */
  async function round(cfg) {
    for (let n = 0; n < 4; n++) {
      const there = await read(cfg, app.file);
      if (hold() || cfg !== C) { again = true; return; }
      let x; quiet = true;
      try { x = app.agree(there ? there.data : null, !!cfg.first); } catch (e) { throw trouble('file', 'The file ' + app.file + ' on GitHub is not progress from this app. Nothing was changed.'); }
      finally { quiet = false; }
      if (x.wait) { soon(20000); return; }
      if (x.changed) tell(true);
      if (x.send !== null) {
        const r = await put(cfg, app.file, x.send, there, app.note || 'Update progress');
        if (r.status === 409 || r.status === 422) { await wait(400 * (n + 1)); continue; }
        if (r.status === 404) throw lost(); if (!r.ok) throw trouble('file', 'GitHub did not save the progress. The app will try again later.');
      }
      if (cfg !== C) return;
      if (x.done) x.done(); delete cfg.first; cfg.last = Date.now(); keep(); return;
    }
    throw trouble('offline', 'Another device was saving at the same time. The app will try again later.');
  }
  function now() {
    if (!C) return Promise.resolve(); if (busy) { again = true; return busy; } if (hold()) { again = true; return Promise.resolve(); }
    clearTimeout(timer); timer = 0; again = false; state = 'busy'; tell(false);
    busy = round(C).then(() => { state = ''; error = ''; failed = 0; }, e => { state = 'error'; error = e.kind ? e.message : 'Something went wrong. Your progress is safe on this device.'; failed = Date.now(); if (!e.kind) console.warn(e); })
      .then(() => { busy = null; tell(false); if (again && C && !hold()) soon(); });
    return busy;
  }
  function soon(ms) { if (!C || quiet) return; clearTimeout(timer); timer = setTimeout(() => { timer = 0; if (!hold()) now(); }, ms || delay); }   // practice saves once more when it ends

  async function link(repo, key) {
    repo = repo.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\.git$|\/+$/g, ''); key = key.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Write the repository as account/name, for example yourname/si-progress.');
    if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('Paste the access key from GitHub.');
    const cfg = { repo, key, first: true, last: 0 }, r = await call(cfg, '');
    if (!r.ok) throw lost();
    if (r.body.private !== true) throw new Error('That repository is public, so anyone could read your progress. Make it private, or use another one.');
    C = cfg; await (busy || Promise.resolve()); await now();
    if (state === 'error') { const m = error; if (!cfg.last) unlink(); throw new Error(m); }
  }
  function unlink() { C = null; clearTimeout(timer); timer = 0; state = error = ''; keep(); if (app.forget) app.forget(); tell(false); }

  /* Other small files in the same repository (the reminders). `change` is given what is there, or null, and returns what
     should be there; nothing, or the same object, means no change. */
  const look = async file => { if (!C) return null; const r = await read(C, file); return r && r.data; };
  const has = async file => !!C && (await call(C, '/contents/' + file)).ok, about = async () => (C && (await call(C, '')).body) || {};
  async function edit(file, change) {
    if (!C) throw new Error('Link this device first.'); const cfg = C;
    for (let n = 0; n < 5; n++) {
      const there = await read(cfg, file), was = there && there.data, next = change(was); if (!next || next === was) return was;
      const r = await put(cfg, file, JSON.stringify(next), there, 'Update reminders');
      if (r.ok) return next; if (r.status !== 409 && r.status !== 422) throw trouble('file', 'GitHub did not save this. Try again later.');
      await wait(400 * (n + 1));
    }
    throw trouble('offline', 'Another device was saving at the same time. Try again.');
  }

  /* The earlier versions that GitHub keeps of the app's own file, up to `most`, newest first. each(data) is given every version
     that can be read, step(done, all) says how far it is. Nothing is changed. */
  async function history(each, step, most = 400) {
    if (!C) throw new Error('Link this device first.'); const cfg = C, all = []; let more = true, done = 0, unread = 0;
    for (let page = 1; more && all.length < most; page++) {
      const r = await call(cfg, '/commits?path=' + app.file + '&per_page=100&page=' + page);
      if (!r.ok || !Array.isArray(r.body)) throw trouble('file', 'GitHub did not give the list of earlier versions. Try again later.');
      all.push(...r.body.map(x => ({ sha: x.sha, date: x.commit.committer.date }))); more = r.body.length === 100;
    }
    if (all.length > most) { all.length = most; more = true; }
    const queue = all.slice(); step(0, all.length);
    await Promise.all([0, 1, 2, 3].map(async () => {
      for (let v; (v = queue.shift());) {
        try { const x = await read(cfg, app.file, v.sha); if (x) each(x.data); } catch (e) { if (e.kind !== 'file') { queue.length = 0; throw e; } unread++; }
        step(++done, all.length);
      }
    }));
    return { versions: all.length, unread, more, since: all.length ? Date.parse(all[all.length - 1].date) : 0 };
  }

  /* Leaving the app sends what is waiting; coming back fetches news. */
  document.addEventListener('visibilitychange', () => { if (C && (document.hidden ? timer : Date.now() - Math.max(C.last || 0, failed) > 20000)) now(); });
  window.addEventListener('online', () => now());
  return { now, soon, link, unlink, look, edit, has, about, history, listen: f => { heard.push(f); },
    get linked() { return !!C; }, get repo() { return C ? C.repo : ''; }, get last() { return C ? C.last : 0; }, get state() { return state; }, get error() { return error; } };
};
