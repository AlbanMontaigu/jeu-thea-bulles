// Fabrique icons/*.png : une bulle irisée avec le chaton dino dedans, sur ciel doux.  node tools/make-icons.js — Dernière ligne : VERDICT: OK|FAIL
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const cat = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'art/chats/dino.webp')).toString('base64');
(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true });
  const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  fs.mkdirSync(path.join(ROOT, 'icons'), { recursive: true });
  for (const [n, s] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<body style="margin:0"><div style="position:relative;width:${s}px;height:${s}px;background:linear-gradient(#bfe3ff,#fde7f3)">
      <div style="position:absolute;inset:9%;border-radius:50%;background:radial-gradient(circle at 50% 55%, rgba(255,255,255,.1) 52%, rgba(190,225,255,.45) 68%, rgba(255,190,235,.6) 84%, rgba(255,255,255,.95) 99%);box-shadow:inset 0 0 ${s * .04}px #fff"></div>
      <img src="${cat}" style="position:absolute;left:20%;top:20%;width:60%;height:60%;object-fit:contain">
      <div style="position:absolute;inset:9%;border-radius:50%;background:radial-gradient(ellipse 22% 13% at 32% 22%, rgba(255,255,255,.95), transparent 70%)"></div></div></body>`);
    await p.waitForTimeout(100);
    await p.screenshot({ path: path.join(ROOT, 'icons', n + '.png'), clip: { x: 0, y: 0, width: s, height: s } });
  }
  await b.close();
  console.log('VERDICT: OK');
})().catch(e => { console.error(e); console.log('VERDICT: FAIL'); process.exit(1); });
