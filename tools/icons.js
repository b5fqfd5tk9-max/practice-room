/* Draws icons/*.png. node tools/icons.js   (needs Playwright). node tools/icons.js <folder> draws every design there instead, to choose from. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const USE = 'dc', out = process.argv[2];
const font = fs.readFileSync(path.join(ROOT, 'fonts/josefin-700.woff2')).toString('base64');
const tile = '<rect x="11" y="11" width="78" height="78" rx="17" fill="#14213d"/>';
const quaver = '<path d="M55 24 V64" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M52.6 24 C54 35 72 37 68 55 C67 44 58 42 55 41 Z" fill="#fff"/><ellipse cx="45.5" cy="65" rx="12.5" ry="9" transform="rotate(-20 45.5 65)" fill="#e0b043"/>';
const DESIGNS = {
  dc: tile + '<text x="50" y="58.5" text-anchor="middle" font-family="J" font-size="36" letter-spacing="-.5" fill="#fff">D.C.</text><path d="M24 71 H76" stroke="#e0b043" stroke-width="4.5"/><path d="M24 77.2 H76" stroke="#e0b043" stroke-width="1.6"/>',
  repeat: tile + '<rect x="28" y="26" width="11" height="48" fill="#fff"/><rect x="45" y="26" width="3.6" height="48" fill="#fff"/><circle cx="63" cy="41" r="6.2" fill="#e0b043"/><circle cx="63" cy="59" r="6.2" fill="#e0b043"/>',
  quaver: tile + quaver,
};
const night = s => s.replace('#14213d', '#223864').replace(/#e0b043/g, '#e8ba50'); // for an iPhone in dark mode
const svg = (d, k, dark) => `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block"><rect width="100" height="100" fill="${dark ? '#0a101c' : '#fff'}"/><g transform="translate(50 50) scale(${k}) translate(-50 -50)">${dark ? night(DESIGNS[d]) : DESIGNS[d]}</g></svg>`;
(async () => {
  const b = await chromium.launch();
  const jobs = out ? Object.keys(DESIGNS).map(d => [path.join(out, d), 512, 1, d]) : [['apple-touch-icon', 180, 1], ['apple-touch-icon-dark', 180, 1, true], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable', 512, 0.8]].map(([n, s, k, dark]) => [path.join(ROOT, 'icons', n), s, k, USE, dark]); // the last keeps clear of round masks
  for (const [f, s, k, d, dark] of jobs) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<style>@font-face{font-family:J;src:url(data:font/woff2;base64,${font})}body{margin:0;width:${s}px;height:${s}px}</style>${svg(d, k, dark)}`); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: f + '.png' }); await p.close();
  }
  await b.close();
})();
