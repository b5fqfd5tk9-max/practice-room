/* The "Update ready" button (shared/update.js). The same file in all the author's learning apps (needs Playwright):
     node tests/update.js [folder for screenshots]
   The pretend site lets the browser keep files for ten minutes, as GitHub Pages does, and publishes a new version on demand. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const TOP = path.join(__dirname, '..'), SHOTS = process.argv[2];
const app = fs.existsSync(path.join(TOP, 'public/greek-sw.js')) ? { root: 'public', sw: 'greek-sw.js', js: 'greek-app.js', ver: /var C = '[^']+'/, start: async p => p.click('#go'), stop: p => p.keyboard.press('Escape'), open: 'body[data-view=session]' }
  : fs.existsSync(path.join(TOP, 'js/metronome.js')) ? { root: '', sw: 'sw.js', js: 'js/app.js', ver: /const CACHE = '[^']+'/, start: async p => { await p.evaluate(() => { location.hash = 'tools/metronome'; }); await p.click('#m-start'); await p.evaluate(() => { location.hash = 'today'; }); }, stop: async p => { await p.evaluate(() => { location.hash = 'tools/metronome'; }); await p.click('#m-start'); await p.evaluate(() => { location.hash = 'today'; }); }, open: 'body' }
  : { root: '', sw: 'sw.js', js: 'js/app.js', ver: /const VERSION = '[^']+'/, start: p => p.getByRole('button', { name: 'Start practice' }).first().click(), stop: p => p.evaluate(() => document.querySelector('#session .x').click()), open: 'body.insession' };
const ROOT = path.join(TOP, app.root), TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let bad = 0, release = 1; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const saved = async (p, v) => { for (let i = 0; i < 80; i++) { if (await p.evaluate(async v => { const k = (await caches.keys()).filter(x => /-t\d+$/.test(x)); return k.length === 1 && k[0].endsWith('-t' + v); }, v)) return; await new Promise(f => setTimeout(f, 150)); } throw new Error('version ' + v + ' was never saved'); };   // whole, and the old one cleared
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  try {
    let b = fs.readFileSync(path.join(ROOT, f));
    if (f === '/' + app.sw) b = String(b).replace(app.ver, m => m.replace(/[^-']+'$/, 't' + release + "'"));
    if (f === '/' + app.js) b = 'globalThis.RELEASE = ' + release + ';\n' + b;
    r.writeHead(200, { 'Content-Type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); r.end(b);
  } catch (e) { r.writeHead(404); r.end(); }
});
srv.listen(0, async () => {
  const b = await chromium.launch(), base = 'http://localhost:' + srv.address().port + '/?sw', pill = p => p.locator('.upready'), wait = ms => new Promise(f => setTimeout(f, ms));
  const open = async (w, h, dark) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SHOTS ? 2 : 1 }), p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => ok(false, e.message));
    await p.clock.install(); await p.goto(base); await p.waitForFunction('navigator.serviceWorker.controller'); await wait(300); return p;
  };
  const later = async (p, ms = 610000) => { await p.clock.fastForward(ms); await wait(1500); await p.clock.runFor(1500); };   // time passes in a window left open
  const publish = async p => { release++; await later(p); await saved(p, release); await wait(400); await p.clock.runFor(1500); };
  const version = p => p.evaluate('globalThis.RELEASE'), shown = p => pill(p).isVisible();
  try {
    const p = await open(1440, 900);
    ok(!await shown(p) && await version(p) === 1, 'no button on the first visit'); await later(p); ok(!await shown(p), 'nor while there is nothing new');
    await publish(p); ok(await shown(p) && await version(p) === 1, 'a window left open shows the button, and is not reloaded by itself');
    ok(await pill(p).innerText().then(t => /Update ready/.test(t)), 'it says Update ready'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'update-computer.png') });
    await p.getByRole('button', { name: 'Not now' }).click(); await p.clock.runFor(3000); ok(!await shown(p), 'Not now puts it away');
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.clock.runFor(1500); ok(await shown(p), 'and it is back when the window is next looked at');
    await p.evaluate(() => { const i = document.createElement('input'); i.id = 'tt'; i.style.cssText = 'position:fixed;top:0;left:0'; document.body.append(i); }); await p.locator('#tt').pressSequentially('abc'); await p.clock.runFor(1500); const during = await shown(p);
    await p.evaluate(() => document.activeElement.blur()); await p.clock.runFor(1500); const after = await shown(p); await p.evaluate(() => document.getElementById('tt').remove()); await p.clock.runFor(1500);
    ok(!during && !after && await shown(p), 'it waits while something typed is on the page');
    await app.start(p); await p.waitForSelector(app.open); await p.clock.runFor(1500); ok(!await shown(p), 'it is out of the way during practice');
    await publish(p); ok(!await shown(p), 'also when a newer version arrives then'); await app.stop(p); await p.clock.runFor(1500); ok(await shown(p) && await version(p) === 1, 'and it is there afterwards');
    const kept = await p.evaluate(() => { localStorage.setItem('update-test', 'x'); return localStorage.length; });
    await p.getByRole('button', { name: 'Update ready' }).click(); await p.waitForFunction(v => globalThis.RELEASE === v, release); await p.clock.runFor(2500);
    ok(!await shown(p) && await p.evaluate(() => localStorage.length) >= kept, 'pressed, it loads the new version, in spite of the ten-minute rule, and goes away');
    release++; const q = await p.context().newPage(); await q.goto(base); await saved(q, release); await wait(500); await q.reload(); await q.waitForFunction('globalThis.RELEASE');
    ok(await version(q) === release, 'without a press, the new version is there at the next opening'); await p.context().close();
    for (const [w, h] of [[320, 640], [390, 844]]) {
      const m = await open(w, h, w === 390); await publish(m); const box = await pill(m).boundingBox(), over = await m.evaluate(() => { const r = document.querySelector('.upready').getBoundingClientRect(), n = document.querySelector('nav').getBoundingClientRect(); return { bar: r.bottom > n.top && n.top > 0, wide: document.documentElement.scrollWidth > innerWidth }; });
      ok(box && box.x >= 0 && box.x + box.width <= w && box.height >= 44 && !over.bar && !over.wide, w + ' px: whole, large enough and clear of the menu'); if (SHOTS) await m.screenshot({ path: path.join(SHOTS, 'update-phone-' + w + '.png') });
      if (w === 390) { await m.context().setOffline(true); srv.closeAllConnections(); await m.reload(); await m.waitForFunction('globalThis.RELEASE'); ok(await m.locator('nav').first().isVisible(), 'opens without a connection'); }
      await m.context().close();
    }
  } catch (e) { ok(false, e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
});
