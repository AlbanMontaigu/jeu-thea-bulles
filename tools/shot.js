// Captures pour regarder le jeu : node tools/shot.js [DOSSIER] [taille:niveau:mode …]
//   niveau 0 = accueil ; mode : start (départ) | mid (en cours : chats sortis, lit entamé, coussins) | end (fin)
// Dépendance : playwright-core + Chrome (partagés dans ~/thea-jeux/node_modules). Dernière ligne : VERDICT: OK|FAIL
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const OUT = process.argv[2] || '/tmp/bulles-shots';
const WANT = process.argv.slice(3).length ? process.argv.slice(3) : [
  '1280x800:0', '1280x800:2:start', '1280x800:2:mid', '800x1280:2:start', '800x1280:3:mid', '1280x800:3:start', '1024x768:3:mid', '412x915:1:start', '915x412:3:start', '1280x800:1:end',
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(0, async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: CHROME, headless: true });
  let errors = 0;
  for (const w of WANT) {
    const [size, n, mode = 'start'] = w.split(':'); const [W, H] = size.split('x').map(Number);
    const pg = await b.newPage({ viewport: { width: W, height: H } }); pg.on('crash', () => console.log('CRASH ' + w)); pg.on('console', m => process.env.V && console.log('CON ' + m.text()));
    pg.on('pageerror', e => { errors++; console.log('ERREUR ' + w + ' : ' + e.message); });
    await pg.goto(url + (n === '0' ? '' : '#n=' + n));
    await pg.waitForFunction(() => window.__bulles);
    await pg.evaluate(() => { gsap.globalTimeline.timeScale(10); });
    await pg.waitForTimeout(400);
    if (mode === 'mid' || mode === 'end') {
      await pg.evaluate(async mode => {
        const { state, Logic, run } = __bulles, M = state.M, sleep = ms => new Promise(r => setTimeout(r, ms));
        // en cours : 1 lit plein, un lit entamé, 2 chats mis de côté ; fin : tout
        for (let i = 0; i < 300 && !state.won; i++) {
          const mv = Logic.hint(M); if (!mv) break;
          const onCu = M.cushions.filter(Boolean).length;
          if (mode === 'mid' && M.done >= 3 && onCu >= 2 && M.slots.some(b => b && b.cats.length)) break;
          let pick = mv;
          if (mode === 'mid' && M.done >= 3 && onCu < 2) {
            const fr = Logic.fronts(M).find(c => Logic.bedFor(M, c) < 0 && Logic.route(M, c));
            if (fr) pick = { cat: fr, dest: Logic.route(M, fr) };
          }
          run(Logic.play(M, pick.cat, pick.dest)); await sleep(90);
        }
      }, mode);
      await pg.waitForTimeout(mode === 'end' ? 1200 : 500);
    }
    await pg.evaluate(() => { gsap.globalTimeline.timeScale(1); });
    const f = path.join(OUT, `${size}-n${n}-${mode}.png`);
    await pg.screenshot({ path: f }); console.log(f);
    await pg.close();
  }
  await b.close(); srv.close();
  console.log(errors ? 'VERDICT: FAIL' : 'VERDICT: OK');
});
