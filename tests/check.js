// node tests/check.js [logic|play|pages|sync] [folder for screenshots]
// Needs Playwright. logic: what makes an item secure, and combining two devices. play: the microphone check, chords, aural and reading.
// pages: every page at phone and computer sizes. sync: linking and reminders, with a stand-in for GitHub.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), only = process.argv[2] && !/[/.]/.test(process.argv[2]) ? process.argv[2] : '', shots = process.argv.slice(2).find(a => /[/.]/.test(a));
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' };
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + t); };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; try { const b = fs.readFileSync(ROOT + f); r.writeHead(200, { 'Content-Type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });

srv.listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (hash = '', { w = 390, h = 844, c = 'light', seed, day } = {}) => {
    const x = await b.newContext({ viewport: { width: w, height: h }, colorScheme: c, serviceWorkers: 'block' }), p = await x.newPage(); p.setDefaultTimeout(12000);
    p.on('pageerror', e => ok(false, e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load|404/.test(m.text()) && ok(false, m.text()));
    await p.addInitScript(({ seed, day }) => {
      if (seed && !localStorage.getItem('practice-room.v1')) localStorage.setItem('practice-room.v1', JSON.stringify(seed));
      window.__off = day ? Date.parse(day) - Date.now() : 0; const D = Date;
      window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + window.__off); } static now() { return D.now() + window.__off; } };
      // A pretend instrument: window.__play(midis, seconds each) is heard through the microphone.
      const A = new AudioContext(), out = A.createMediaStreamDestination(); let from = null;
      const md = navigator.mediaDevices || {}; md.getUserMedia = async () => out.stream.clone(); if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
      window.__play = (ms, d) => { const g = A.createGain(); g.gain.value = 0.3; g.connect(out); from = A.currentTime + 0.4; ms.forEach((m, i) => { const o = A.createOscillator(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.connect(g); o.start(from + i * d); o.stop(from + (i + 1) * d - 0.004); }); };
    }, { seed, day });
    await p.goto(base + (hash && '#' + hash)); await p.waitForSelector('#title'); return p;
  };
  const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('practice-room.v1')));

  const part = {
    async logic() {
      const p = await open('', { day: '2026-03-01T10:00:00' });
      const r = await p.evaluate(async () => {
        const { data } = await import('./js/store.js'), M = await import('./js/master.js'), go = n => { window.__off += n * 864e5; }, o = [];
        const S = () => !!data.secure.x;
        M.record('x', true); o.push(!S() && M.mark('x') === 'half');
        M.record('x', true); o.push(!S());                                 // twice on one day is not enough
        go(1); M.record('x', true); o.push(S() && !M.isDue('x'));
        go(3); M.record('x', true); const early = data.tests.x.b; o.push(early === 2);  // an extra pass before it is due changes nothing
        M.record('x', false); o.push(S());                                 // nor does a slip before it is due
        go(4); o.push(M.isDue('x') && M.mark('x') === 'ok due'); M.record('x', true); o.push(S() && data.tests.x.b === 3 && !M.isDue('x'));
        go(16); M.record('x', false); o.push(!S() && data.tests.x.b === 1); // failed when due: once more to be secure
        go(1); M.record('x', true); o.push(S());
        data.secure = Object.fromEntries(Array.from({ length: 28 }, (_, i) => ['o' + i, '2025-01-01'])); data.tests = {}; M.adopt();
        const due = Object.values(data.tests).map(x => x.due); o.push(Object.keys(data.secure).length === 28 && new Set(due).size > 20 && !M.isDue('o0'));
        return o;
      });
      r.forEach((x, i) => ok(x, ['one pass is halfway', 'the same day does not count twice', 'a second day makes it secure', 'practising early does not move the check', 'a slip when it is not due costs nothing', 'it comes back for a check', 'passing lengthens the gap', 'failing a due check takes it back', 'one more pass restores it', 'old ticks are kept, with checks spread out'][i]));
      const m = await p.evaluate(async () => {
        const { merge3: m } = await import('./js/sync.js'), J = x => JSON.stringify(x), base = { sessions: [{ id: 1 }, { id: 2 }], aural: { a: 5 }, secure: { x: 'd' }, tests: { x: { b: 2, t: 1 } }, routines: { piano: ['a'] } };
        const A = { ...base, sessions: [{ id: 1 }, { id: 2 }, { id: 3 }], aural: { a: 7 } }, B = { ...base, sessions: [{ id: 2 }, { id: 4 }], aural: { a: 6 }, secure: {}, tests: { x: { b: 1, t: 9 } } }, x = m(base, A, B), y = m(base, B, A);
        return [J(x.sessions.map(s => s.id).sort()) === '[2,3,4]' && J(y.sessions.map(s => s.id).sort()) === '[2,3,4]', x.aural.a === 8 && y.aural.a === 8, !x.secure.x && x.tests.x.b === 1 && !y.secure.x && y.tests.x.b === 1, J(m(x, x, x)) === J(x), J(m({}, { sessions: [{ id: 1 }] }, { sessions: [{ id: 2 }] }).sessions.length) === '2'];
      });
      m.forEach((x, i) => ok(x, ['two devices: both add, one deletes', 'two devices: counts add up', 'two devices: the later test result wins', 'nothing changes when nothing is new', 'a first link keeps both logs'][i]));
    },

    async play() {
      const item = p => p.evaluate(async () => { const B = await import('./js/bank.js'), r = B.techRows('piano', 1), k = r.findIndex(x => x.entries.some(e => e.build && !e.study)), n = r[k].entries.findIndex(e => e.build && !e.study), e = r[k].entries[n], t = e.tempo || r[k].tempo; return { k, n, id: e.id, notes: e.build(e.forms?.[0], e.octs ? { octs: e.octs } : {}).rh, d: t ? 60 / (t.bpm * t.per) : 0.3 }; });
      const seed = await (async () => { const p = await open(); const d = await saved(p) || await p.evaluate(async () => (await import('./js/store.js')).data); await p.context().close(); d.prefs.instrument = 'piano'; d.grades = { ...d.grades, piano: 1 }; return d; })();
      const scale = async () => {
        const p = await open('tech/scales', { seed, day: '2026-03-01T10:00:00' }), it = await item(p);
        const key = `[data-r="${it.k}"][data-e="${it.n}"]`, run = async (notes, d) => { await p.click('#it-check'); await p.waitForTimeout(300); await p.evaluate(([n, d]) => window.__play(n, d), [notes, d]); };
        await p.click(key); ok(!await p.locator('#it-secure').count() && /Not secure yet/.test(await p.innerText('#it-state')), 'a scale has no box to tick');
        await run(it.notes, it.d); await p.waitForFunction(() => /Passed once/.test(document.querySelector('#it-state').textContent), null, { timeout: 12000 }).catch(() => {}); const said = await p.innerText('#it');
        ok(/Passed once, on/.test(said), 'the microphone hears one clean pass' + (/Passed once/.test(said) ? '' : ': ' + said.slice(-300)));
        await p.evaluate(() => { window.__off += 864e5; }); await run(it.notes, it.d);
        await p.waitForFunction(() => /Next check on/.test(document.querySelector('#it-state').textContent), null, { timeout: 12000 }).catch(() => {});
        const d = await saved(p); const two = d.secure[it.id] === '2026-03-02' && d.tests[it.id].b === 2; ok(two, 'a second day makes it secure' + (two ? '' : ': ' + JSON.stringify(d.tests[it.id]) + (await p.innerText('#it')).slice(-420))); if (shots) await p.screenshot({ path: shots + '/pr-secure.png' });
        await p.evaluate(() => { window.__off += 9 * 864e5; }); const no = [...it.notes]; no[2] += 1; no[5] += 1; await p.keyboard.press('Escape'); await p.click('#sheet-back', { force: true }).catch(() => {}); await p.reload(); await p.evaluate(() => { window.__off += 10 * 864e5; }); await p.goto(base + '#today'); await p.goto(base + '#tech/scales'); await p.waitForSelector(key);
        ok(/due/.test(await p.getAttribute(key, 'class')), 'and it is shown when due for a check'); await p.click(key); await run(no, it.d);
        await p.waitForFunction(() => /Passed once|Not secure/.test(document.querySelector('#it-state').textContent), null, { timeout: 12000 }).catch(() => {}); ok(!(await saved(p)).secure[it.id], 'wrong notes in a due check take it back');
      };
      const chord = async () => {
        const p = await open('tech/chords', { seed, c: 'dark' }), key = '[data-cr="0"][data-e="0"]'; await p.waitForSelector(key); await p.click(key); await p.click('#ch-go');
        const names = await p.evaluate(async () => { const B = await import('./js/bank.js'), M = await import('./js/music.js'), k = document.querySelector('#g-key').value; const e = B.chordRows('piano', 1, k)[0].entries[0]; return { id: e.id, pcs: [...new Set(M.spellChord(e.chordInfo.root, e.chordInfo.type).map(n => ((M.parseNote(n).pc % 12) + 12) % 12))] }; });
        ok(await p.locator('#sheet-body .kb:visible, #sheet-body svg:visible').count() === 0, 'the picture of the chord is hidden during its test'); if (shots) await p.screenshot({ path: shots + '/pr-chord.png' });
        const box = await p.locator('.notes12 button').first().boundingBox(); ok(box.height >= 40, 'note buttons are large enough');
        await p.click(`.notes12 [data-n="${(names.pcs[0] + 1) % 12}"]`); await p.click('#ch-ok'); ok(/Not this time/.test(await p.innerText('#ch-test')) && !(await saved(p)).tests?.[names.id], 'a wrong chord is not counted');
        await p.click('#ch-go'); for (const n of names.pcs) await p.click(`.notes12 [data-n="${n}"]`); await p.click('#ch-ok'); ok(/Passed once/.test(await p.innerText('#ch-test')) && (await saved(p)).tests[names.id].b === 1, 'the right notes count as one pass');
      };
      const trainer = async () => {
        const p = await open('exam/mock', { seed }); const has = await p.locator('#g-mock').count(); if (!has) { ok(false, 'the quiz page opens'); return; }
        const seg = p.locator('#g-mock button', { hasText: /scales|trainer|quiz/i }).first(); if (await seg.count()) await seg.click().catch(() => {});
        await p.click('[data-act="ready"]'); await p.waitForSelector('[data-act="listen"]:visible', { timeout: 20000 });
        await p.click('[data-act="listen"]'); await p.waitForTimeout(400); await p.click('[data-act="listen"]'); await p.waitForSelector('[data-act="next"]');
        ok(/Stopped after 0/.test(await p.innerText('#g-mock')), 'the scales quiz can be marked by the microphone'); if (shots) await p.screenshot({ path: shots + '/pr-quiz.png', fullPage: true });
        await p.click('[data-act="next"]'); ok(await p.locator('[data-act="ready"]:visible').count() === 1 && Object.values((await saved(p)).scaleStats)[0].miss === 1, 'and goes on to the next request');
      };
      const small = async () => {
        const p = await open('mus/reading', { seed }), K = p.locator('#r-ans [data-midi]'); await K.first().waitFor(); ok(await K.count() > 5, 'note reading opens');
        for (let i = 0; i < 6; i++) { await K.nth(i % 3).dispatchEvent('pointerdown'); await p.waitForTimeout(120); }
        const d = await saved(p); ok(Object.values(d.readStats || {}).every(x => /^[01]+$/.test(x.r)) && Object.keys(d.readStats).length > 0, 'note reading remembers each note');
        const w = await p.evaluate(async () => { const A = await import('./js/aural.js'), { data } = await import('./js/store.js'), M = await import('./js/master.js'); const before = A.auralWeak('piano', 1); const TESTS = A.TESTS; for (const t of TESTS || []) if (1 >= t.from && 1 <= t.to) { for (let i = 0; i < 5; i++) M.note('auralStats', '1:' + t.id, i < 1); break; } const a = A.auralWeak('piano', 1); const G = await import('./js/grades.js'); return [before === null, a && a.ok === 1 && a.n === 5, G.weakSpots('piano').some(x => x.key === 'aural')]; });
        ok(w.every(Boolean), 'aural results are kept and the weak test reaches Today: ' + w);
      };
      await Promise.all([scale(), chord(), trainer(), small()]);
    },

    async pages() {
      const V = ['today', 'tech/scales', 'tech/chords', 'mus/reading', 'exam/mock', 'mus/theory', 'exam/plan', 'exam/pieces', 'tech', 'mus', 'mus/aural', 'tools', 'settings'];
      await Promise.all([[320, 640, 'dark'], [390, 844, 'light'], [1360, 850, 'light']].map(async ([w, h, c]) => {
        const p = await open('', { w, h, c }); let wide = [];
        for (const v of V) { await p.goto(base + '#' + v); await p.waitForTimeout(120); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(v); if (shots && /scales|settings|aural|reading/.test(v)) await p.screenshot({ path: `${shots}/pr-${w}-${v.replace('/', '-')}.png`, fullPage: v === 'settings' }); }
        ok(!wide.length, `every page fits ${w} px ${wide}`);
      }));
    },

    async sync() {
      const G = { 'reminders.json': null }, b64 = s => Buffer.from(s).toString('base64'); let hits = 0, priv = true;
      const dev = async (seed, day) => {
        const p = await open('settings', { seed, day });
        await p.context().route('https://api.github.com/**', r => {
          const q = r.request(), f = new URL(q.url()).pathname.split('/contents/')[1], J = (s, o) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) }); hits++;
          if (q.method() === 'OPTIONS') return J(200, {}); if (q.headers().authorization !== 'Bearer good') return J(401, {}); if (!f) return J(200, { private: priv });
          const sha = s => require('crypto').createHash('sha1').update(s).digest('hex');
          if (q.method() === 'PUT') { const y = JSON.parse(q.postData()), t = Buffer.from(y.content, 'base64').toString(); if ((G[f] ? sha(G[f]) : undefined) !== y.sha) return J(409, {}); G[f] = t; return J(200, {}); }
          return G[f] ? J(200, { sha: sha(G[f]), encoding: 'base64', size: G[f].length, content: b64(G[f]) }) : J(404, {});
        });
        await p.evaluate(() => { let sub = null; const mk = k => { const o = { endpoint: 'https://push.example/1', options: { applicationServerKey: k.buffer || k }, toJSON: () => ({ endpoint: o.endpoint, keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { sub = null; return true; } }; return o; }; window.__reg = { pushManager: { getSubscription: async () => sub, subscribe: async o => (sub = mk(o.applicationServerKey)) }, showNotification: async () => {} }; });
        return p;
      };
      const link = async (p, key, repo = 'me/si-progress') => { await p.fill('#ln-repo', repo); await p.fill('#ln-key', key); await p.click('#ln-go'); await p.waitForFunction(() => !document.querySelector('#ln-go').disabled); return p.innerText('#ln-msg'); };
      const A = await dev(), add = (p, id, day) => p.evaluate(async ([id, day]) => { const { data, save } = await import('./js/store.js'); data.sessions.push({ id, day, at: '10:00', inst: 'piano', min: 10, focus: 'x' }); save(); }, [id, day]);
      const now = async p => { await p.evaluate(async () => { await (await import('./js/sync.js')).now(); }); };
      await add(A, 'a1', '2026-03-01'); ok(/did not accept/.test(await link(A, 'wrong')) && await A.locator('#ln-off').isVisible(), 'a wrong key is refused in plain words');
      priv = false; ok(/public/.test(await link(A, 'good')), 'a public repository is refused'); priv = true;
      ok(/Last updated/.test(await link(A, 'good')) && JSON.parse(G['practice-progress.json']).data.sessions.length === 1, 'linking sends the progress');
      ok(!G['practice-progress.json'].includes('good') && !(await A.evaluate(() => localStorage.getItem('practice-room.v1'))).includes('"good"') && !JSON.parse(G['practice-progress.json']).data.prefs, 'the key and this device’s own settings stay here');
      const B = await dev(); await add(B, 'b1', '2026-03-02'); await link(B, 'good'); await now(A);
      const ids = async p => (await saved(p)).sessions.map(s => s.id).sort().join(); ok(await ids(A) === 'a1,b1' && await ids(B) === 'a1,b1', 'both devices have both sessions');
      await A.evaluate(async () => { const { data, save } = await import('./js/store.js'); data.sessions = data.sessions.filter(s => s.id !== 'b1'); save(); const M = await import('./js/master.js'); M.record('q', true); }); await add(B, 'b2', '2026-03-03');
      await Promise.all([now(A), now(B)]); await now(A); await now(B); await now(A); ok(await ids(A) === 'a1,b2' && await ids(B) === 'a1,b2' && (await saved(B)).tests.q.b === 1, 'a deletion, an addition and a test result all travel');
      const n = hits; await now(A); ok(hits === n + 1 || hits === n + 2, 'nothing is sent when nothing is new');
      const was = G['practice-progress.json']; G['practice-progress.json'] = '{broken'; await now(A); ok(/damaged/.test(await A.innerText('#ln-msg')) && await ids(A) === 'a1,b2' && G['practice-progress.json'] === '{broken', 'a damaged file changes nothing'); G['practice-progress.json'] = was; await now(A);
      if (shots) await A.locator('#ln-card').screenshot({ path: shots + '/pr-linked.png' });
      // the reminder joins Sì's list by itself on a linked device
      const kp = await A.evaluate(async () => { const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']); return { priv: await crypto.subtle.exportKey('jwk', k.privateKey) }; });
      await A.evaluate(() => { Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(window.__reg), register: async () => window.__reg } }); window.PushManager = window.PushManager || function () {}; window.Notification = Object.assign(function () {}, { permission: 'granted', requestPermission: async () => 'granted' }); });
      await A.evaluate(async () => { (await import('./js/remind.js')).checkRemind(() => {}); });
      if (await A.locator('#mr-on').isVisible()) {
        await A.click('#mr-on'); await A.waitForFunction(() => /Italian|in Sì/.test(document.querySelector('#mr-msg').textContent)); ok(true, 'without Sì’s timer it says what to do first');
        G['reminders.json'] = JSON.stringify({ keys: { pub: 'x', priv: kp.priv }, devices: { z: { app: 'si' } } }); await A.click('#mr-on').catch(() => {}); await A.waitForTimeout(600);
        if (await A.locator('#mr-on').isVisible()) await A.click('#mr-on'); await A.evaluate(async () => { await (await import('./js/remind.js')).checkRemind(() => {}); }); await A.waitForTimeout(400);
        const r = JSON.parse(G['reminders.json']).devices, k = Object.keys(r).find(x => x.startsWith('practice-')); ok(k && r.z && r[k].app === 'practice' && r[k].keys.priv && r[k].sub.keys.p256dh === 'p', 'the reminder joins the list without a code'); ok(!await A.locator('#mr-copy').isVisible(), 'and no code is offered');
        await A.click('#mr-off'); await A.waitForTimeout(500); ok(!Object.keys(JSON.parse(G['reminders.json']).devices).some(x => x.startsWith('practice-')) && JSON.parse(G['reminders.json']).devices.z, 'switching off takes only itself out');
      } else ok(false, 'the reminder button is shown');
      await A.click('#ln-un'); ok(await A.locator('#ln-off').isVisible() && await ids(A) === 'a1,b2' && !await A.evaluate(() => localStorage.getItem('practice-room.sync')), 'unlinking keeps the progress and forgets the key');
    },
  };
  const run = only ? [only] : Object.keys(part);
  for (const k of run) await part[k]().catch(e => ok(false, k + ': ' + e.message.split('\n').slice(0, 4).join(' ')));
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
});
