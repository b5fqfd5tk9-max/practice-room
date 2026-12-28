// node tests/check.js [logic|play|guide|pages|sync] [folder for screenshots]
// Needs Playwright. logic: what makes an item secure, and combining two devices. play: the microphone check, chords, aural and reading.
// guide: today's session. pages: every page at phone and computer sizes. sync: linking and reminders, with a stand-in for GitHub.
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
        await p.evaluate(() => { window.__off += 9 * 864e5; }); const no = [...it.notes]; no[2] += 1; no[5] += 1; await p.keyboard.press('Escape'); await p.click('#sheet-back', { force: true }).catch(() => {}); await p.reload(); await p.evaluate(() => { window.__off += 10 * 864e5; }); await p.goto(base + '#today'); await p.waitForSelector('#v-today:not([hidden])'); await p.goto(base + '#tech/scales'); await p.waitForSelector(key + '.due', { timeout: 4000 }).catch(() => {});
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

    async guide() {
      // each part of the session opens the right place; checks come first; the time and the log are kept
      const p0 = await open('today', { w: 390, h: 844, c: 'light', day: '2026-03-02T10:00:00', seed: { prefs: { instrument: 'piano' }, grades: { piano: 3, guitar: 1, bass: 1 }, secure: {}, sessions: [], ticks: {}, routines: {}, drill: {}, plans: { piano: { inst: 'piano', grade: 3, start: '2026-02-02', exam: '2026-05-04', days: [0, 1, 2, 3, 4, 5, 6], minutes: 30, mode: 'face', pieces: {}, done: {} } } } });
      ok(/from your exam plan/.test(await p0.innerText('#p-guide')) && !await p0.locator('#gd-len').count(), 'with an exam plan, the session is the plan'); const parts = await p0.locator('.gsteps li').count();
      await p0.click('[data-g="start"]'); for (let k = 0; k < parts; k++) { await p0.click('#gbar [data-g="next"]'); await p0.waitForTimeout(100); }
      const d0 = await saved(p0); ok(parts >= 3 && Object.keys(d0.plans.piano.done['2026-03-02'] || {}).length === parts && d0.sessions.length === 1, 'and each part is ticked off in the plan: ' + parts);
      const seed = { prefs: { instrument: 'piano', guide: 20 }, grades: { piano: 1, guitar: 1, bass: 1 }, secure: {}, sessions: [], ticks: {}, routines: {}, drill: {}, pieces: [{ id: 'p1', inst: 'piano', title: 'Minuet in G', count: 1, last: '2026-02-20', stage: 1 }, { id: 'p2', inst: 'piano', title: 'Old song', count: 1, last: '2026-02-01', stage: 1 }] };
      await Promise.all([[390, 844, 'light'], [320, 640, 'dark'], [1360, 850, 'light']].map(async ([w, h, c]) => {
        const p = await open('today', { w, h, c, seed, day: '2026-03-02T10:00:00' });
        const lens = await p.evaluate(async () => { const G = await import('./js/guide.js'), o = []; for (const i of ['piano', 'guitar', 'bass']) for (const m of [10, 20, 30, 45]) { const s = G.build(i, m); o.push(s.reduce((a, x) => a + x.min, 0) === m && s.every(x => x.min > 0 && x.go && x.t)); } return o; });
        ok(lens.every(Boolean), w + ' the parts add up to the time chosen, for every instrument');
        const due = await p.evaluate(async () => { const { data, save } = await import('./js/store.js'), B = await import('./js/grades.js'), G = await import('./js/guide.js'); const x = B.techItems('piano')[4].e.id; data.secure[x] = '2026-01-01'; data.tests = { [x]: { b: 2, due: '2026-03-01', day: '', t: 1 } }; save(); G.renderGuide(); return G.build('piano', 20)[0].k === 'sc:' + x; }); ok(due, w + ' a scale due for a check comes first');
        ok(/Old song/.test(await p.innerText('#p-guide')) && !/Minuet/.test(await p.innerText('#p-guide')), w + ' the piece left longest is chosen');
        if (shots) await p.screenshot({ path: `${shots}/pr-guide-${w}.png` });
        await p.click('[data-g="start"]'); await p.waitForSelector('#it-check'); ok(/Part 1 of/.test(await p.innerText('#gbar')), w + ' it opens the scale itself'); await p.waitForTimeout(150);
        const clear = await p.evaluate(() => { const g = document.querySelector('#gbar').getBoundingClientRect(), s = document.querySelector('#sheet').getBoundingClientRect(), b = document.querySelector('.sheet-close').getBoundingClientRect(); return g.bottom <= s.top + 1 || g.bottom <= b.top + 1; }); ok(clear, w + ' the strip does not cover the panel'); if (shots) await p.screenshot({ path: `${shots}/pr-guide-run-${w}.png` });
        await p.evaluate(() => { window.__off += 6 * 6e4; }); const n = await p.evaluate(async () => (await import('./js/store.js')).data.guide.steps.length);
        for (let k = 1; k < n; k++) { await p.click('#gbar [data-g="next"]'); await p.waitForTimeout(120); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) ok(false, w + ' part ' + (k + 1) + ' is too wide'); }
        ok(await p.innerText('#gbar .primary') === 'Finish' && !await p.locator('#sheet').isVisible(), w + ' the last part says Finish'); await p.click('#gbar .primary'); await p.waitForTimeout(200);
        const d = await saved(p); ok(d.sessions.length === 1 && d.sessions[0].min >= 6 && /Old song/.test(d.sessions[0].note) && !d.timer && !await p.locator('#gbar').isVisible(), w + ' the session is logged with what was done'); ok(d.pieces.find(x => x.id === 'p2').last === '2026-03-02' && d.pieces.find(x => x.id === 'p1').count === 1, w + ' and the piece counts as practised');
        await p.click('[data-g="start"]'); await p.waitForTimeout(100); await p.reload(); await p.waitForSelector('#gbar:not([hidden])'); await p.goto(base + '#today'); await p.click('#p-guide [data-g="stop"]'); ok(!await p.locator('#gbar').isVisible() && (await saved(p)).sessions.length === 1, w + ' it survives a reload, and stopping at once logs nothing');
      }));
    },

    // the switches of note reading, the fretboard game and sight-reading
    async switches() {
      const sw = (p, k) => p.click(`[data-op=${k}]`), at = p => p.evaluate(async () => (await import('./js/reading.js')).asked()), tap = async (p, m) => { await p.locator(`#r-ans [data-midi="${m}"]`).first().dispatchEvent('pointerdown'); };
      const seed = (i, x = {}) => ({ prefs: { instrument: i, gInst: i, readFreeOn: true }, grades: { piano: 5, guitar: 5, bass: 5 }, ...x });
      const jobs = [async () => {
        const p = await open('mus/reading', { w: 1440, h: 900, seed: seed('guitar') }); await sw(p, 'everyPlace'); await sw(p, 'waitForMe'); let q = await at(p);
        const places = m => p.locator(`#r-ans [data-midi="${m}"]`).count();
        for (let k = 0; k < 40 && await places(q.midi) < 3; k++) { await tap(p, q.midi); await p.click('#r-next'); q = await at(p); }
        const n = await places(q.midi); ok(n >= 3 && await p.locator('#r-ans .also').count() === 0, 'nothing is given away before the answer'); await tap(p, q.midi);
        ok(await p.locator('#r-ans .also').count() === n - 1 && new RegExp(`${n - 1} other place`).test(await p.innerText('#r-fb')), 'every other place is shown after it');
        await p.waitForTimeout(2600); ok((await at(p)).midi === q.midi && await p.isVisible('#r-next'), 'the app waits'); await p.keyboard.press('Enter'); ok(await p.locator('#r-ans .also').count() === 0 && await p.isHidden('#r-next'), 'and goes on with Next');
        await sw(p, 'readNames'); const names = await p.evaluate(() => [...document.querySelectorAll('#r-ans .dot')].every(d => d.textContent)); ok(names, 'every fret can be named');
        await p.goto(base + '#mus/keys'); await p.waitForTimeout(150); ok(await p.isChecked('#k-wait'), 'the Keyboard page waits too'); const lab = await p.evaluate(() => document.querySelectorAll('#k-kb [data-midi]').length); ok(lab > 5, 'with its keyboard');
        for (let k = 0; k < 60 && await p.isHidden('#k-next'); k++) { const c = p.locator('#k-kb [data-midi]'); await c.nth(k % await c.count()).dispatchEvent('pointerdown'); } const was = await p.innerHTML('#k-question'); await p.waitForTimeout(1100); ok(await p.innerHTML('#k-question') === was, 'until Next is pressed'); await p.click('#k-next'); ok(await p.innerHTML('#k-question') !== was && await p.isHidden('#k-next'), 'there as well');
      }, async () => {
        // weak notes: middle-line D (treble, 36 - 1) and B missed, the rest never
        const day = Date.now(), readStats = { 'bass:bass:19:0': { n: 5, r: '00100', t: day }, 'bass:bass:21:0': { n: 5, r: '01000', t: day }, 'bass:bass:23:0': { n: 5, r: '11111', t: day } };
        const p = await open('mus/reading', { w: 1440, h: 900, seed: { ...seed('bass'), prefs: { instrument: 'bass', gInst: 'bass', readFreeOn: true, readFree: { clefs: ['bass'], ledger: 1, acc: false, keys: false } }, readStats, fretStats: { 'bass:1': { n: 4, r: '0000', t: day }, 'bass:6': { n: 4, r: '0001', t: day } } } });
        await sw(p, 'readWeak'); const seen = []; for (let k = 0; k < 6; k++) { seen.push((await at(p)).step); await p.evaluate(() => document.querySelector('#r-exact').dispatchEvent(new Event('change'))); }
        ok(seen.every(x => x === 19 || x === 21) && new Set(seen).size === 2, 'only the weak notes are asked: ' + seen);
        await p.goto(base + '#mus/neck'); await p.click('#fg-weak'); const asks = []; for (let k = 0; k < 5; k++) { await p.click('#fg-go'); asks.push(await p.innerText('#fg-ask')); } ok(asks.every(x => /[CDFG][♯♭]/.test(x) && !/D♯|E♭|G♯|A♭/.test(x)), 'and in the fretboard game: ' + asks.map(x => x.split(' ')[2]));
        const e = await open('mus/reading', { seed: seed('piano') }); await sw(e, 'readWeak'); ok(/No weak notes/.test(await e.innerText('#r-fb')), 'with none yet it says so');
      }, async () => {
        const p = await open('mus/reading', { w: 1440, h: 900, seed: seed('piano') }); await p.evaluate(async () => { window.__n = 0; for (const s of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) { const was = s.start; s.start = function (...a) { window.__n++; return was.apply(this, a); }; } }); await p.click('#r-exact'); await p.click('#r-exact'); const before = await p.evaluate(() => window.__n);
        await sw(p, 'hearFirst'); await p.waitForTimeout(150); const after = await p.evaluate(() => window.__n); await p.click('#r-exact'); await p.waitForTimeout(150); const last = await p.evaluate(() => window.__n); ok(before === 0 && after > 0 && last > after, `the note is heard first: ${before} ${after} ${last}`);
      }, async () => {
        const p = await open('mus/reading', { w: 1440, h: 900, seed: seed('piano') }); await p.click('#g-rsub [data-v=sight]'); await p.click('#sr-hide');
        const bars = await p.evaluate(async () => { const s = (await import('./js/sight.js')).showing(); return { all: s.bars.length, first: s.bars[0].filter(e => !e.rest).length, m: s.melody.map(e => e.midi) }; });
        ok(await p.locator('#sr-score .bar').count() === bars.all, 'each bar can be hidden'); await p.click('#sr-play'); await p.waitForTimeout(300);
        // the pretend microphone plays up to the first note of the second bar, with repeated notes left to the check
        await p.evaluate(m => window.__play(m, 0.45), bars.m.slice(0, bars.first + 1)); await p.waitForFunction(() => document.querySelector('#sr-score .bar').classList.contains('gone')); ok(await p.locator('#sr-score .gone').count() < bars.all, 'a bar goes once it is reached');
        await p.click('#sr-play'); ok(await p.locator('#sr-score .gone').count() === 0 && (await saved(p)).prefs.hideBars === true, 'and they all come back at the end');
      }];
      await Promise.all(jobs.map(j => j().catch(e => ok(false, 'switches: ' + e.message.split('\n').slice(0, 3).join(' ')))));
    },

    // note reading: the exact place or any octave, open strings, and only notes that can be played on the neck shown
    async places() {
      const at = p => p.evaluate(async () => (await import('./js/reading.js')).asked()), n = (p, k) => p.innerText('#r-' + k).then(Number);
      const tap = (p, m, k = 0) => p.locator(`#r-ans [data-midi="${m}"]`).nth(k).dispatchEvent('pointerdown');
      await Promise.all(['piano', 'guitar', 'bass'].map(async i => {
        const p = await open('mus/reading', { w: 1440, h: 900, seed: { prefs: { instrument: i, gInst: i, readFreeOn: true }, grades: { piano: 5, guitar: 5, bass: 5 } } }); await p.waitForSelector('#r-exact');
        ok(await p.isChecked('#r-exact'), i + ': the exact place is the usual setting');
        let q = await at(p); while (!q.can.includes(q.midi + 12) && !q.can.includes(q.midi - 12)) { await tap(p, q.midi); await p.waitForTimeout(900); q = await at(p); }
        const other = q.can.includes(q.midi + 12) ? q.midi + 12 : q.midi - 12, written = q.step; // LETTER and octave as drawn
        ok(q.midi === (Math.floor(written / 7) + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][written % 7] + q.acc - (i === 'piano' ? 0 : 12), i + ': the pitch follows the stave');
        await tap(p, other); ok(await n(p, 'wrong') === 1 && /wrong octave/.test(await p.innerText('#r-fb')), i + ': another octave is wrong, and says so');
        await tap(p, q.midi, await p.locator(`#r-ans [data-midi="${q.midi}"]`).count() - 1); ok(await n(p, 'right') === 1, i + ': the written pitch is right, on any string');
        await p.waitForTimeout(900); await p.click('#r-exact'); q = await at(p); while (!q.can.some(m => m !== q.midi && (m - q.midi) % 12 === 0)) { await p.click('#r-exact'); await p.click('#r-exact'); q = await at(p); }
        await tap(p, q.can.find(m => m !== q.midi && (m - q.midi) % 12 === 0)); ok(await n(p, 'right') === 2 && (await saved(p)).prefs.exactPlace === false, i + ': with the switch off any octave counts, and the choice is kept');
        if (i !== 'piano') {
          ok(await p.locator('#r-ans .dot.f0').count() >= 5 && await p.locator('#r-ans .fnum').last().innerHTML() === '0' && await p.locator('#r-ans [data-sf="0:' + (i === 'guitar' ? 24 : 20) + '"]').count() === 1, i + ': open strings, and the whole neck');
          await p.selectOption('#r-range', 'up'); ok(await p.locator('#r-ans .dot.f0').count() >= 5 && !await p.locator('#r-ans [data-sf="0:5"]').count() && await p.locator('#r-ans [data-sf="0:12"]').count() === 1, i + ': from the 12th fret, with the open strings');
        }
        // every grade, tuning, range and capo: whatever is asked for can be played
        const lost = await p.evaluate(async i => {
          const R = await import('./js/reading.js'), T = await import('./js/tuning.js'), W = await import('./js/wood.js'), { data } = await import('./js/store.js'), out = [], box = document.createElement('div'); document.body.append(box); data.prefs.exactPlace = true;
          for (const tu of i === 'piano' ? [null] : T.TUNING_SETS[i]) for (const capo of i === 'guitar' ? [0, 7] : [0]) for (const r of i === 'piano' ? ['auto'] : ['auto', '5', 'up', 'all']) {
            if (tu) { T.setTuning(i, tu.id); T.setCapo(capo); W.setRange(i, r); }
            for (const free of [false, true]) for (const g of free ? [5] : [0, 1, 2, 3, 4, 5, 6, 7, 8]) for (const clefs of free ? [['treble'], ['bass'], ['alto'], ['tenor'], ['grand']] : [[]]) {
              data.prefs.readFreeOn = free; data.prefs.readFree = { clefs, ledger: 4, acc: true, keys: true }; R.renderReading(box, i, g);
              for (let k = 0; k < 4; k++) { const q = R.asked(); if (!q.can.includes(q.midi)) out.push([tu?.id, capo, r, free ? clefs[0] : g, q.midi].join('/')); box.querySelector('#r-exact').dispatchEvent(new Event('change')); }
            }
          }
          return out;
        }, i);
        ok(!lost.length, `${i}: every note asked for can be played ${lost.length} ${lost.slice(0, 8)}`); await p.context().close();
      }));
      const p = await open('mus/neck', { w: 1440, h: 900, seed: { prefs: { instrument: 'bass', gInst: 'bass' } } }); await p.click('[data-board=vine]');
      ok(await p.locator('#fg-board .b-vine').count() === 1, 'a fretboard can be chosen'); await p.goto(base + '#mus/reading'); ok(await p.locator('#r-ans .b-vine').count() === 1, 'and is used everywhere');
      const K = p.locator('#r-ans .dot').nth(9), sum = async () => +await p.innerText('#r-right') + +await p.innerText('#r-wrong'); await K.dispatchEvent('pointerdown', { pointerType: 'touch' }); const held = await sum(); await K.dispatchEvent('click'); ok(held === 0 && await sum() === 1, 'a finger sliding the neck along does not answer');
      await p.goto(base + '#mus/neck'); await p.click('[data-len="24"]'); await p.selectOption('#fg-range', 'up'); await p.click('#fg-go'); ok(/fret 12 to 24/.test(await p.innerText('#fg-ask')), 'the neck can be made longer');
      await p.goto(base + '#mus/keys'); await p.selectOption('#k-level', 'g'); ok(await p.locator('#k-kb [data-midi="40"]').count() === 1 && await p.isChecked('#k-exact'), 'the keyboard page has the same switch'); await p.click('#k-exact'); ok(await p.locator('#k-kb [data-midi="40"]').count() === 0, 'and goes back to one octave without it');
    },

    // practising chosen strings (js/necks.js): every tuning, range and way of answering, and the way to the fretboards
    async strings() {
      const at = p => p.evaluate(async () => (await import('./js/reading.js')).asked()), saved = p => p.evaluate(() => JSON.parse(localStorage['practice-room.v1']));
      await Promise.all(['guitar', 'bass'].map(async i => {
        const p = await open('mus/reading', { w: 1280, h: 720, seed: { prefs: { instrument: i, gInst: i, readFreeOn: true } } }), on = () => p.locator('#r-str [aria-pressed=true]').allInnerTexts(), rows = () => p.evaluate(() => [...new Set([...document.querySelectorAll('#r-ans .dot')].map(d => +d.dataset.sf.split(':')[0]))].sort().join());
        ok((await on()).join() === 'All', i + ': all strings to begin with');
        await p.click('#r-str [data-str="1"]'); ok(await rows() === '1' && (await on()).join() === (i === 'bass' ? 'E' : 'A') && /on the [EA] string/.test(await p.innerText('#r-fb')), i + ': one string alone, and the hint says so');
        await p.click('#r-str [data-str="2"]'); ok(await rows() === '1,2', i + ': a second string joins it'); await p.click('#r-str [data-str="1"]'); ok(await rows() === '2', i + ': and can be taken out');
        await p.click('#r-str [data-str="2"]'); ok((await on()).join() === 'All', i + ': none left means all'); await p.click('#r-str [data-str="0"]');
        const q = await at(p); await p.locator(`#r-ans [data-midi="${q.midi}"]`).first().dispatchEvent('pointerdown'); ok(await p.innerText('#r-right') === '1', i + ': the note is answered on that string');
        await p.reload(); await p.waitForSelector('#r-str'); ok(await rows() === '0', i + ': the choice is kept'); await p.goto(base + '#mus/neck'); ok(await p.locator('.fgame [data-str="0"][aria-pressed=true]').count() === 1, i + ': and shared with the Fretboard exercise');
        const lost = await p.evaluate(async i => {
          const R = await import('./js/reading.js'), G = await import('./js/fretgame.js'), T = await import('./js/tuning.js'), W = await import('./js/wood.js'), { data } = await import('./js/store.js'), out = [], a = document.createElement('div'), b = document.createElement('div'); document.body.append(a, b);
          for (const tu of T.TUNING_SETS[i]) for (const capo of i === 'guitar' ? [0, 7] : [0]) { T.setTuning(i, tu.id); T.setCapo(capo); const t = T.tuningOf(i), n = t.strings.length;
            for (const on of [...Array(n).keys()].map(s => [s]).concat([[0, n - 1], [1, 2]])) { W.setStrings(i, n, on);
              const can = f => new Set(on.flatMap(s => f.map(x => t.strings[s] + x)));
              for (const r of ['auto', '5', 'up']) { W.setRange(i, r);
                for (const exact of [true, false]) for (const [free, g, clefs, ledger] of [[0, 0], [0, 3], [0, 8], [1, 5, ['treble'], 0], [1, 5, ['bass'], 2], [1, 5, ['alto', 'grand'], 4]]) {
                  Object.assign(data.prefs, { exactPlace: exact, readFreeOn: !!free, readFree: { clefs: clefs || [], ledger, acc: true, keys: true } }); R.renderReading(a, i, g);
                  const spots = [...a.querySelectorAll('#r-ans .dot')].map(d => d.dataset.sf.split(':').map(Number)), q = R.asked();
                  if (spots.some(x => !on.includes(x[0])) || !spots.some(([s, f]) => { const m = t.strings[s] + f; return exact ? m === q.midi : (m - q.midi) % 12 === 0; })) out.push([tu.id, capo, on, r, exact, free, g, q.midi].join('/'));
                }
              }
              for (const mode of ['every', 'string', 'name']) for (const range of [5, 12, 'up']) for (const weak of [false, true]) { data.prefs.fret = { mode, range, weak }; G.renderFretGame(b, i); b.querySelector('#fg-go').click(); const q = G.fretAsked(); if (!q.spots.length || q.spots.some(x => !on.includes(+x.split(':')[0]) || !q.frets.includes(+x.split(':')[1]))) out.push(['game', tu.id, capo, on, mode, range].join('/')); }
            } }
          return out;
        }, i);
        ok(!lost.length, `${i}: every question can be answered on the chosen strings ${lost.length} ${lost.slice(0, 6)}`); await p.context().close();
      }));
      const p = await open('mus/reading', { w: 1280, h: 720, seed: { prefs: { instrument: 'guitar', gInst: 'guitar', readFreeOn: true } } });
      await p.click('.r-opts [data-neck]'); await p.click('.sheet [data-board=maple]'); ok(await p.locator('#r-ans .b-maple').count() === 1, 'the fretboard is changed from beside the neck'); await p.click('.sheet [data-len="22"]'); ok(!await p.locator('#r-ans [data-sf="0:23"]').count() && /22/.test(await p.innerText('#r-range')), 'and its length'); await p.click('.sheet-close');
      await p.goto(base + '#tech/ref'); await p.click('#v-explore [data-neck], #c-view [data-neck]'); await p.click('.sheet [data-board=ebony]'); ok(await p.locator('#c-view .b-ebony').count() >= 1, 'in the chord and scale reference'); await p.click('.sheet-close');
      await p.goto(base + '#tools/backing'); await p.click('#j-map [data-neck]'); await p.click('.sheet [data-board=vine]'); ok(await p.locator('#j-map .b-vine').count() >= 1, 'in Jam'); await p.click('.sheet-close');
      await p.goto(base + '#settings'); await p.locator('[data-neck=bass]').first().click(); await p.click('.sheet [data-board=maple]'); const b = (await saved(p)).prefs.board; ok(b.guitar === 'vine' && b.bass === 'maple', 'and in Settings, for each instrument'); await p.click('.sheet-close');
    },

    // on a computer nothing scrolls (js/fit.js): each page, each instrument, with sheets and folds open and answers given
    async fit() {
      const V = ['today', 'tech/scales', 'tech/chords', 'tech/ref', 'mus/reading', 'mus/aural', 'mus/neck', 'mus/keys', 'exam/plan', 'exam/pieces', 'exam/mock', 'theory/home', 'theory/learn', 'theory/practice', 'tools/backing', 'tools/tuner', 'tools/metronome', 'tools/record', 'tools/slow', 'settings'];
      const DO = { 'today': ['#p-logcard summary', '#p-report'], 'tech/scales': ['.trow .key[data-r]'], 'tech/chords': ['.trow .key[data-cr]'], 'mus/reading': ['#r-ans [data-midi]', '#g-rsub [data-v=sight]', '#g-rsub [data-v=rhythm]'], 'tools/backing': ['#j-set summary'], 'mus/neck': ['#fg-go'] };
      const day = '2026-03-02', sessions = Array.from({ length: 14 }, (_, i) => ({ id: 's' + i, day: `2026-02-${String(28 - i).padStart(2, 0)}`, at: '10:00', inst: ['bass', 'piano', 'guitar'][i % 3], min: 15, focus: 'Technique', note: 'Scales and a piece' }));
      const jobs = [[2046, 1010], [1440, 800], [1280, 720]].flatMap(([w, h]) => ['piano', 'guitar', 'bass'].map(i => [w, h, i])), over = p => p.evaluate(() => {
        const o = [], D = document.documentElement; if (D.scrollHeight > innerHeight + 1) o.push('down'); if (D.scrollWidth > innerWidth + 1) o.push('across');
        for (const e of document.querySelectorAll('main, main *, .tabs, .sheet, .sheet *')) if (e.getClientRects().length && !e.closest('svg, textarea') && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2) o.push(e.id || e.className);
        return o.join();
      });
      await Promise.all([0, 1, 2].map(async k => { for (const [w, h, i] of jobs.filter((_, n) => n % 3 === k)) {
        const p = await open('', { w, h, day: day + 'T10:00:00', seed: { prefs: { instrument: i, gInst: i, readFreeOn: true }, grades: { piano: 2, guitar: 5, bass: 1 }, sessions } }), out = [];
        const look = async n => { await p.waitForTimeout(90); const o = await over(p); if (o) out.push(`${n}: ${o}`); };
        for (const v of V) {
          await p.goto(base + '#' + v); await look(v);
          for (const q of DO[v] || []) { const l = p.locator(q).first(); if (await l.count() && await l.isVisible()) { const box = () => p.evaluate(() => Math.round(document.querySelector('#r-ans svg')?.getBoundingClientRect().height)), was = await box(); if (/midi/.test(q)) await l.dispatchEvent('pointerdown'); else await l.click(); if (/midi/.test(q)) { await p.waitForTimeout(90); const d = Math.abs(await box() - was); if (d > 12) out.push(`the board changes size by ${d} after an answer`); if (!/[1-9]/.test(await p.innerText('.tally'))) out.push('the answer did not count'); } await look(v + ' ' + q); } }
          if (await p.locator('.sheet-close').isVisible()) await p.click('.sheet-close');
        }
        ok(!out.length, `${w} x ${h} ${i}: nothing scrolls ${out.join('; ')}`); await p.context().close();
      } }));
      const p = await open('settings', { w: 1280, h: 720 }), pg = '#pager-page', at = () => p.innerText(pg + ' span'); await p.waitForSelector(pg + ':not([hidden])');
      const n = +(await at()).match(/of (\d+)/)[1], seen = () => p.evaluate(() => [...document.querySelectorAll('#v-settings button, #v-settings input:not([type=file]), #v-settings select')].map((e, k) => [k, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight).map(x => x[0]));
      const all = await p.evaluate(() => [...document.querySelectorAll('#v-settings button, #v-settings input:not([type=file]), #v-settings select')].filter(e => e.getClientRects().length).length), found = new Set(await seen());
      for (let k = 1; k < n; k++) { await p.click(pg + ' [data-pg="1"]'); await p.waitForTimeout(80); (await seen()).forEach(x => found.add(x)); }
      ok(found.size === all, `every setting can be reached: ${found.size} of ${all}`); ok(await at() === `Page ${n} of ${n}` && await p.isDisabled(pg + ' [data-pg="1"]'), 'the last page is the last');
      await p.keyboard.press('PageUp'); ok(await at() === `Page ${n - 1} of ${n}`, 'the keys turn the page too');
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300); ok(await p.evaluate(() => !document.querySelector('.fit, .flow') && document.documentElement.scrollHeight > innerHeight), 'a narrow window scrolls as before');
    },

    async pages() {
      const V = ['today', 'tech/scales', 'tech/chords', 'mus/reading', 'exam/mock', 'mus/theory', 'exam/plan', 'exam/pieces', 'tech', 'mus', 'mus/aural', 'mus/neck', 'theory/home', 'theory/learn', 'theory/practice', 'theory/mock', 'theory/plan', 'tools', 'settings'];
      await Promise.all([[320, 640, 'dark'], [390, 844, 'light'], [1360, 850, 'light']].map(async ([w, h, c]) => {
        const p = await open('', { w, h, c }); let wide = [];
        for (const v of V) { await p.goto(base + '#' + v); await p.waitForTimeout(120); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(v); if (shots && /scales|settings|aural|reading/.test(v)) await p.screenshot({ path: `${shots}/pr-${w}-${v.replace('/', '-')}.png`, fullPage: v === 'settings' }); }
        ok(!wide.length, `every page fits ${w} px ${wide}`);
      }));
    },

    async sync() {
      const G = { 'reminders.json': null }, b64 = s => Buffer.from(s).toString('base64'); let hits = 0, priv = true, clash = null, lostPut = 0;
      const dev = async (seed, day) => {
        const p = await open('settings', { seed, day });
        await p.context().route('https://api.github.com/**', r => {
          const q = r.request(), f = new URL(q.url()).pathname.split('/contents/')[1], J = (s, o) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) }); hits++;
          if (q.method() === 'OPTIONS') return J(200, {}); if (q.headers().authorization !== 'Bearer good') return J(401, {}); if (!f) return J(200, { private: priv });
          const sha = s => require('crypto').createHash('sha1').update(s).digest('hex');
          if (q.method() === 'PUT' && lostPut) { lostPut--; return r.abort(); } if (q.method() === 'PUT' && clash) { const g = clash; clash = null; g(); }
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
      // running totals: neither a save that another device beats nor one that is cut off may count the other's answers twice
      const F = 'practice-progress.json', other = n => { const d = JSON.parse(G[F]); d.data.aural = { ...d.data.aural, heard: (d.data.aural.heard || 0) + n }; G[F] = JSON.stringify(d); }, mine = n => A.evaluate(async n => { const { data, save } = await import('./js/store.js'); data.aural.heard = (data.aural.heard || 0) + n; save(); }, n), sum = async () => (await saved(A)).aural.heard;
      other(5); await mine(3); clash = () => other(2); await now(A); ok(await sum() === 10 && JSON.parse(G[F]).data.aural.heard === 10, 'totals add up when another device saves first: ' + await sum());
      other(5); await mine(1); lostPut = 1; await now(A); await now(A); ok(await sum() === 16 && JSON.parse(G[F]).data.aural.heard === 16, 'and when a save is cut off: ' + await sum());
      const seenBefore = await sum(); await A.evaluate(() => { const i = document.createElement('input'); i.id = 'busy'; document.body.append(i); i.focus(); }); other(4); await now(A); ok(await sum() === seenBefore, 'nothing changes while something is being typed'); await A.evaluate(() => document.querySelector('#busy').remove()); await now(A); ok(await sum() === seenBefore + 4, 'and it arrives afterwards');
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
