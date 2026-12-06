// Captures pour regarder le jeu : node tools/shot.js [DOSSIER] [taille:niveau:mode …]
//   niveau 0 = accueil ; mode : start (départ) | mid (en cours : chats sortis, lit entamé, coussins) | end (fin)
//   | stuck (bloqué, le coup de pouce qui sauve pulse) | lose (perdu : écran du dodo)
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
    if (mode === 'lose' || mode === 'stuck') {
      // une suite de coups au hasard (coussins de préférence) qui mène à la défaite, cherchée sur une copie puis jouée
      const r = await pg.evaluate(mode => { const { state, Logic, run, start } = __bulles;
        for (let deal = 0; deal < 12; deal++) {
          if (deal) start(state.level);
          if (mode === 'lose') state.left = { fill: 0, broom: 0, mix: 0 };
          for (let k = 0; k < 40; k++) {
            const N = Logic.clone(state.M), line = []; let r = null;
            for (let i = 0; i < 300 && !r; i++) {
              const lg = Logic.legal(N), cu = lg.filter(m => m.dest.cushion !== undefined);
              const mv = cu.length && Math.random() < .85 ? cu[Math.floor(Math.random() * cu.length)] : lg[Math.floor(Math.random() * lg.length)];
              const ev = Logic.play(N, mv.cat, mv.dest); line.push(mv);
              r = ev.some(e => e.t === 'win') ? 'win' : ev.some(e => e.t === 'lose') ? 'lose' : null;
            }
            if (r === 'lose') { for (const mv of line) run(Logic.play(state.M, mv.cat, mv.dest)); return 'ok'; }
          }
        }
        return 'aucune défaite trouvée'; }, mode);
      if (r !== 'ok') { errors++; console.log(w + ' : ' + r); }
      await pg.waitForFunction(mode => mode === 'lose' ? __bulles.state.screen === 'lose' : __bulles.state.stuck, mode, { timeout: 15000 });
      await pg.waitForTimeout(mode === 'lose' ? 1500 : 700);
    }
    await pg.evaluate(() => { gsap.globalTimeline.timeScale(1); });
    const f = path.join(OUT, `${size}-n${n}-${mode}.png`);
    await pg.screenshot({ path: f }); console.log(f);
    await pg.close();
  }
  await b.close(); srv.close();
  console.log(errors ? 'VERDICT: FAIL' : 'VERDICT: OK');
});
