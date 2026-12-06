// Planche de tous les chats (dessin + étiquette du lit, même calcul que makeBed) : node tools/chats-sheet.js [FICHIER.png]
// Sert à régler head (x, y, d) dans content.js et à vérifier l'ensemble d'un coup d'œil. Sortes « like » rappelées sous chaque chat.
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const OUT = process.argv[2] || '/tmp/bulles-v3/chats.png';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(0, async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const b = await chromium.launch({ executablePath: CHROME, headless: true });
  const pg = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  await pg.goto('http://127.0.0.1:' + srv.address().port + '/');
  await pg.waitForFunction(() => window.__bulles);
  const h = await pg.evaluate(() => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99;background:linear-gradient(#6b5fb8,#e9a3c0);display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:10px;font:13px sans-serif;color:#fff;align-content:start';
    const T = 110;
    for (const [s, c] of Object.entries(CHATS)) {
      const d = document.createElement('div'), Z = 1 / c.head.d;
      d.style.cssText = 'display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.15);border-radius:12px;padding:6px';
      d.innerHTML = `<img src="art/chats/${s}.webp" style="width:110px;height:110px;object-fit:contain">
        <div><div style="width:${T}px;height:${T}px;border-radius:20px;background:#fff url(art/chats/${s}.webp) no-repeat;background-size:${Z * T}px auto;background-position:${T / 2 - c.head.x * Z * T}px ${T / 2 - c.head.y * Z * T * c.h / c.w}px"></div>
        <div>${s}</div><div style="font-size:10px;opacity:.8">≠ ${c.like.join(', ')}</div></div>`;
      box.appendChild(d);
    }
    document.body.appendChild(box);
    return Math.ceil(box.lastElementChild.getBoundingClientRect().bottom);
  });
  await pg.setViewportSize({ width: 1500, height: h + 10 });
  await pg.waitForTimeout(600);
  await pg.screenshot({ path: OUT });
  console.log(OUT); await b.close(); srv.close();
});
