/* "Update ready", version 1. Shared by the author's learning apps: the same file in each, never changed for one app alone.
   Looks for a new version when the app opens, when its window comes back into view and every ten minutes while it is open.
   The service worker saves the whole new version by itself; the page goes on with the old one until the button is pressed
   (or the app is next opened). Nothing is ever reloaded without a press.

   UpdateReady({
     sw: 'sw.js',              the service worker, which must call skipWaiting and clients.claim
     busy: idle => false,      true while something is open that a reload would spoil: the button waits until it is over.
                               idle(60) says whether nothing has been touched for 60 seconds
     before: () => {} })       save anything not yet saved, just before the reload

   Colours and place come from the app's own style sheet: --up-bg, --up-ink and --up-bottom. */
(() => {
  const LOOK = `
.upready { position:fixed; z-index:9; left:50%; transform:translateX(-50%); bottom:var(--up-bottom, calc(5.8rem + env(safe-area-inset-bottom, 0px)));
  display:flex; align-items:center; border-radius:999px; background:var(--up-bg, #1c1915); color:var(--up-ink, #fff); box-shadow:0 2px 6px rgba(0,0,0,.2), 0 8px 24px rgba(0,0,0,.22); }
.upready[hidden] { display:none; }
.upready button { font:inherit; font-size:16px; line-height:1.2; color:inherit; background:none; border:0; border-radius:999px; min-height:46px; margin:0; cursor:pointer; white-space:nowrap; }
.upready .upgo { padding:0 .3rem 0 1.25rem; font-weight:600; } .upready .upno { width:44px; padding:0; font-size:21px; line-height:1; }
.upready button:focus-visible { outline:3px solid currentColor; outline-offset:-5px; }
@media (min-width:900px) { .upready { left:auto; right:1.4rem; transform:none; bottom:1.2rem; } }
@media (min-width:900px) and (pointer:fine) { .upready button { font-size:14px; min-height:38px; } .upready .upno { width:36px; font-size:18px; } }
@media print { .upready { display:none; } }`;
  const typed = new Set();   // text boxes written in and still on the page: a reload would lose the words
  let touched = Date.now();
  const idle = s => Date.now() - touched > s * 1000;
  const shows = el => el.isConnected && el.getClientRects().length > 0;
  const writing = () => {
    const a = document.activeElement;
    if (a && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range)$/.test(a.type)))) return true;
    typed.forEach(el => { if (!el.isConnected) typed.delete(el); });
    return [...typed].some(el => el.value.trim() && shows(el));
  };

  globalThis.UpdateReady = ({ sw = 'sw.js', busy = () => false, before = () => {} } = {}) => {
    const S = navigator.serviceWorker; if (!S) return;
    let had = !!S.controller, reg = null, last = Date.now(), ready = false, later = false, box = null;
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => document.addEventListener(e, () => { touched = Date.now(); }, { capture: true, passive: true }));
    document.addEventListener('input', e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/^(checkbox|radio|range|color|file)$/.test(e.target.type)) typed.add(e.target); }, true);

    const draw = () => {
      const st = document.createElement('style'); st.textContent = LOOK; document.head.append(st);
      box = document.createElement('div'); box.className = 'upready'; box.setAttribute('role', 'status'); box.hidden = true;
      const go = document.createElement('button'), no = document.createElement('button');
      go.type = no.type = 'button'; go.className = 'upgo'; no.className = 'upno';
      go.textContent = 'Update ready'; go.title = 'Load the new version'; no.textContent = '\u00d7'; no.title = 'Not now'; no.setAttribute('aria-label', 'Not now');
      go.onclick = () => { go.textContent = 'Updating'; go.disabled = no.disabled = true; try { before(); } catch (e) { /* the update must still load */ } location.reload(); };
      no.onclick = () => { later = true; show(); };
      box.append(go, no); document.body.append(box);
    };
    const show = () => { if (!ready) return; if (!box) draw(); const hide = later || writing() || !!busy(idle); if (box.hidden !== hide) box.hidden = hide; };
    const look = () => { if (document.hidden || !reg || Date.now() - last < 60000) return; last = Date.now(); reg.update().catch(() => { /* no connection: next time */ }); };

    // The first time the app is ever opened there is no old version, so nothing to update.
    S.addEventListener('controllerchange', () => { if (had && !ready) { ready = true; setInterval(show, 1000); } had = true; later = false; show(); });
    S.register(sw).then(r => { reg = r; if (had) return r.update(); }).catch(() => { /* works without, but not offline */ });
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; later = false; show(); look(); });
    window.addEventListener('focus', look); window.addEventListener('online', look);
    setInterval(look, 600000);
  };
})();
