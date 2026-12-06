// Joue « Bulles de chats » au doigt simulé (souris Playwright) et contrôle la mise en page.
// node tools/play-check.js [--only layout,play,pile,wrong,easy,boost,lose,menu,hint] [--size 1280x800] (| tail -20)
//   layout : 6 tailles × niveaux : cibles ≥ 12 vmin, rien ne se chevauche (chats, bulles, lits, coussins, boutons), rien de coupé,
//            des bulles voilées (haut du tas) sans chat visible
//   pile   : une bulle éclate → celles du dessus tombent à leur nouvelle place, une bulle voilée se dévoile (chats visibles)
//   play   : une partie complète de chaque niveau en gestes réels (tapes et glissés), fête, ▶️ = nouveau tirage
//   wrong  : un chat glissé sur le mauvais lit revient dans sa bulle ; tape sans lit → coussin ; dernier coussin libre qui clignote
//   easy   : mode facile (🐣 2 tapes à l'accueil ; tape sur la bulle → un chat utile part)
//   boost  : 🪄 remplit un lit, 🧹 vide les coussins, 🔀 mélange (partie toujours faisable) ; chacun une fois, puis éteint
//   lose   : partie bloquée → le coup de pouce qui sauve pulse, une tape débloque ; sans coup de pouce → écran du dodo, ▶️ relance
//   menu   : accueil (3 niveaux), #n=…  ;  hint : après 10 s le bouton 👆 bouge, une tape dessus fait pulser un chat
// Dernière ligne : VERDICT: OK|FAIL. La preuve « départ gagnable, lose exact, l'aide gagne » (centaines de parties) : tools/logic-check.js.
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ONLY = arg('--only', 'layout,play,pile,wrong,easy,boost,lose,menu,hint').split(',');
const SIZES = arg('--size', '1280x800,800x1280,1024x768,1366x1024,412x915,915x412').split(',').map(s => s.split('x').map(Number));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.png': 'image/png', '.webp': 'image/webp' };

let bad = 0, checks = 0;
const t = (ok, msg) => { checks++; if (!ok) { bad++; console.log('FAIL ' + msg); } else if (process.env.VERBOSE) console.log('ok   ' + msg); };
const inter = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const center = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];

const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(0, async () => {
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (page, fn, a, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, a)) return true; await wait(50); } return false; };

  async function open(hash, [w, h], speed = 4) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: false });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url + hash);
    await page.waitForFunction(() => window.__bulles);
    await page.evaluate(s => { gsap.globalTimeline.timeScale(s); }, speed);
    await wait(700);
    return { ctx, page, errors, L: `${w}x${h} ${hash || 'accueil'}` };
  }
  const R = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height, id: e.dataset.id || '', b: (e.closest('.anchor') || {}).dataset?.b || '' }; }), sel);
  const settle = page => until(page, () => { const s = __bulles.state; return gsap.globalTimeline.time() > s.busyUntil + .1; });
  const snap = page => page.evaluate(() => { const M = __bulles.state.M; return M && { done: M.done, total: M.total, cu: M.cushions.filter(Boolean).length, bubbles: M.bubbles.length,
    inB: M.bubbles.flatMap(b => b.stacks.filter(Boolean).flat()).length, beds: M.slots.filter(Boolean).length, won: __bulles.state.won, screen: __bulles.state.screen }; });
  const catRect = async (page, id) => (await R(page, `.cat[data-id="${id}"]`))[0];
  async function tap(page, id) { const r = await catRect(page, id); const [x, y] = center(r); await page.mouse.click(x, y); }
  async function drag(page, id, sel) {
    const r = await catRect(page, id), to = (await R(page, sel))[0]; const [x, y] = center(r), [tx, ty] = center(to);
    await page.mouse.move(x, y); await page.mouse.down(); await wait(60);
    for (let i = 1; i <= 12; i++) { await page.mouse.move(x + (tx - x) * i / 12, y + (ty - y) * i / 12); await wait(16); }
    await page.mouse.up();
  }
  const done = async o => { t(!o.errors.length, `${o.L} aucune erreur JS (${o.errors.slice(0, 2).join(' | ')})`); await o.ctx.close(); };

  /* ---------- mise en page ---------- */
  async function layoutChecks(page, L) {
    const v = await page.evaluate(() => Math.min(innerWidth, innerHeight) / 100), [W, H] = await page.evaluate(() => [innerWidth, innerHeight]);
    await page.evaluate(() => gsap.getTweensOf('.anchor .cat, .anchor .skin, .bed').forEach(t => t.progress(1)));
    await page.evaluate(() => document.querySelectorAll('.tk-help').forEach(e => e.style.animation = 'none'));   // dandinement du bouton d'aide : mesurer au repos
    // cadre du chat (cible ≥ 12 vmin) et dessin réel (image en « contain », calée en bas) : deux chats ne doivent jamais se dessiner l'un sur l'autre
    const cats = await page.evaluate(() => [...document.querySelectorAll('.anchor:not(.veil) .cat:not(.back)')].map(e => { const r = e.getBoundingClientRect(), im = e.querySelector('img'), q = im.naturalWidth / im.naturalHeight;
      const dw = q > r.width / r.height ? r.width : r.height * q, dh = dw / q, dl = r.left + (r.width - dw) / 2;
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height, img: { left: dl, right: dl + dw, top: r.bottom - dh, bottom: r.bottom }, a: [...document.querySelectorAll('.anchor')].indexOf(e.closest('.anchor')) }; }));
    const skins = await R(page, '.anchor:not(.veil) .skin'), allSkins = await R(page, '.anchor .skin'), beds = await R(page, '.slot'), cus = await R(page, '.cushion'), btn = await R(page, '.side .round, .side .tk-btn');
    const side = (await R(page, '.side'))[0], play = (await R(page, '.play'))[0], field = (await R(page, '#field'))[0];
    const n = await page.evaluate(() => __bulles.state.M.bubbles.flatMap(b => b.open ? b.stacks.filter(Boolean) : []).length);
    t(cats.length === n, `${L} ${n} chats visibles dans les bulles jouables (${cats.length})`);
    const veil = await page.evaluate(() => { const M = __bulles.state.M, v = M.bubbles.filter(b => !b.open);
      return { n: v.length, dom: document.querySelectorAll('.anchor.veil').length,
        shown: [...document.querySelectorAll('.anchor.veil .cat')].filter(e => getComputedStyle(e).visibility !== 'hidden').length }; });
    t(veil.n === veil.dom && veil.shown === 0, `${L} ${veil.n} bulles voilées, aucun chat visible dedans (${veil.dom}, ${veil.shown})`);
    t(Math.min(...cats.map(c => Math.min(c.w, c.h))) >= 12 * v - .5, `${L} chats ≥ 12 vmin (${(Math.min(...cats.map(c => c.w)) / v).toFixed(1)})`);
    t(cus.length === 5 && Math.min(...cus.map(c => c.w)) >= 12 * v - .5, `${L} 5 coussins ≥ 12 vmin`);
    t(btn.length >= 5 && Math.min(...btn.map(b => b.w)) >= 9 * v - .5, `${L} boutons du kit + 3 coups de pouce (${btn.length})`);
    const all = [...cats, ...skins, ...beds, ...cus, ...btn];
    t(all.every(r => r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1), `${L} rien de coupé par le bord de l'écran`);
    t(btn.every(b => !inter(b, play)), `${L} aucun bouton sur le jeu`);
    cats.forEach((a, i) => cats.forEach((b, j) => { if (i < j) t(!inter(a.img, b.img), `${L} chats ${i} et ${j} séparés`); }));
    allSkins.forEach((a, i) => allSkins.forEach((b, j) => { if (i < j) t(Math.hypot(...[0, 1].map(k => center(a)[k] - center(b)[k])) >= (a.w + b.w) / 2 - 1, `${L} bulles ${i} et ${j} séparées`); }));
    [...cats, ...skins].forEach((c, i) => t(c.left >= field.left - 1 && c.right <= field.right + 1 && c.top >= field.top - 1 && c.bottom <= field.bottom + 1, `${L} bulle/chat ${i} dans sa zone (sous les coussins)`));
    beds.forEach((a, i) => beds.forEach((b, j) => { if (i < j) t(!inter(a, b), `${L} lits ${i} et ${j} séparés`); }));
    cus.forEach((a, i) => { cus.forEach((b, j) => { if (i < j) t(!inter(a, b), `${L} coussins ${i} et ${j} séparés`); }); beds.forEach((b, j) => t(!inter(a, b), `${L} coussin ${i} / lit ${j}`)); });
    t(!inter(side, play), `${L} barre à l'écart du jeu`);
  }
  if (ONLY.includes('layout')) for (const sz of SIZES) for (const n of (sz[0] === 1280 || sz[0] === 800 ? [1, 2, 3] : [3])) {
    for (let k = 0; k < 2; k++) {                   // 2 tirages par cas
      const o = await open('#n=' + n, sz, 20); await settle(o.page);
      await layoutChecks(o.page, o.L + ' tirage ' + k);
      if (n === 3 && k === 0) t((await o.page.evaluate(() => document.querySelectorAll('.anchor:not(.veil) .cat.back').length)) >= 1, `${o.L} des chats cachés (silhouettes)`);
      if (k === 0) t(await o.page.evaluate(() => __bulles.state.M.bubbles.some(b => !b.open)), `${o.L} le tas dépasse de la zone jouable`);
      await done(o);
    }
  }

  /* ---------- partie complète au doigt ---------- */
  async function playAll(o, { useDrag = true, rand = false } = {}) {
    const { page } = o; let moves = 0, taps = 0, drags = 0, cush = 0, refused = 0;
    for (let step = 0; step < 500; step++) {
      await settle(o.page);
      const s = await snap(page); if (s.won) break;
      if (await page.evaluate(() => __bulles.state.over || __bulles.state.stuck)) { t(false, `${o.L} partie perdue alors qu'on suit l'aide`); break; }
      // une fois sur trois : une tape au hasard sur un chat visible (coussin, ou rien si les coussins sont pleins), choisie
      // pour que la partie reste gagnable (on veut finir) ; sinon l'aide
      const mv = await page.evaluate(rand => { const M = __bulles.state.M, L = __bulles.Logic, fr = L.fronts(M);
        if (rand && Math.random() < .35) { const c = fr[Math.floor(Math.random() * fr.length)], d = L.route(M, c);
          if (!d) return { id: c.id, refused: true };
          const N = L.clone(M); L.play(N, c, d);
          if (L.solvable(N)) return { id: c.id, bed: d.bed, cu: d.cushion, rand: 1 }; }
        const m = L.hint(M); return m && { id: m.cat.id, bed: m.dest.bed, cu: m.dest.cushion }; }, rand);
      if (!mv) { t(false, `${o.L} aucun coup possible (bloqué)`); break; }
      const before = await snap(page);
      if (mv.refused) {
        await tap(page, mv.id); taps++; refused++; await wait(150);
        const s2 = await snap(page); t(s2.inB === before.inB && s2.cu === before.cu, `${o.L} tape refusée : le chat reste dans sa bulle`); continue;
      }
      if (mv.cu !== undefined && mv.cu !== null) cush++;
      if (useDrag && mv.bed !== undefined && mv.bed !== null && step % 2) { await drag(page, mv.id, `.slot:nth-child(${mv.bed + 1})`); drags++; }
      else { await tap(page, mv.id); taps++; }
      await wait(150);
      const after = await snap(page);
      if (after.inB === before.inB && after.cu === before.cu && after.done === before.done) { t(false, `${o.L} le geste sur ${mv.id} n'a rien fait`); break; }
      moves++;
    }
    return { moves, taps, drags, cush, refused };
  }
  if (ONLY.includes('play')) for (const [n, sz] of [[1, [1280, 800]], [2, [1280, 800]], [3, [1280, 800]], [2, [800, 1280]], [3, [412, 915]]]) {
    const o = await open('#n=' + n, sz, 4);
    const r = await playAll(o, { rand: n > 1 });
    const s = await snap(o.page);
    t(s.done === s.total && s.won, `${o.L} partie finie (${s.done}/${s.total}, ${r.taps} tapes, ${r.drags} glissés, ${r.cush} sur coussin, ${r.refused} refusées)`);
    t(await until(o.page, () => __bulles.state.screen === 'end', null, 8000), `${o.L} écran de fin`);
    t(await o.page.evaluate(() => !!document.querySelector('canvas')), `${o.L} confettis`);
    t(await o.page.evaluate(() => document.querySelectorAll('.bed').length === 0 && document.querySelectorAll('.anchor').length === 0), `${o.L} plus de lit ni de bulle à la fin`);
    const old = await o.page.evaluate(() => __bulles.state.M.bubbles.length);
    await wait(400); const again = (await R(o.page, '#again'))[0]; await o.page.mouse.click(...center(again)); await wait(500);
    const s2 = await snap(o.page);
    t(s2.screen === 'play' && s2.done === 0 && s2.inB === s2.total, `${o.L} ▶️ relance une partie (${s2.inB} chats)`);
    await done(o);
  }

  /* ---------- le tas : éclatement, chute, dévoilement ---------- */
  if (ONLY.includes('pile')) for (const sz of [[1280, 800], [800, 1280]]) {
    const o = await open('#n=2', sz, 4), { page } = o; await settle(page);
    let fell = 0, unv = 0, moves = 0;
    for (; moves < 80 && !(fell && unv); moves++) {
      const mv = await page.evaluate(() => { const M = __bulles.state.M, m = __bulles.Logic.hint(M); return m && { id: m.cat.id }; });
      if (!mv) break;
      const before = await page.evaluate(() => Object.fromEntries(__bulles.state.M.bubbles.map(b => [b.id, [b.y, b.open]])));
      await tap(page, mv.id); await wait(120); await settle(page); await wait(250);
      const r = await page.evaluate(before => { const { state } = __bulles, M = state.M, out = { fell: 0, unv: 0, bad: [] };
        for (const b of M.bubbles) {
          const a = state.bubbles.get(b.id), x = state.ox + b.x * state.s, y = state.oy - b.y * state.s;
          if (Math.abs(parseFloat(a.style.left) - x) > 2 || Math.abs(parseFloat(a.style.top) - y) > 2) out.bad.push(b.id + ' pas à sa place');
          if (a.classList.contains('veil') === b.open) out.bad.push(b.id + ' voile faux');
          if (before[b.id] && before[b.id][0] > b.y + 1e-4) out.fell++;
          if (before[b.id] && !before[b.id][1] && b.open) {
            out.unv++;
            const fog = +getComputedStyle(a.querySelector('.fog')).opacity, cats = [...a.querySelectorAll('.cat')];
            if (fog > .05) out.bad.push(b.id + ' brume restée');
            if (!cats.length || cats.some(c => getComputedStyle(c).visibility === 'hidden' || c.getBoundingClientRect().width < 10)) out.bad.push(b.id + ' chats pas visibles');
          }
        }
        return out; }, before);
      fell += r.fell; unv += r.unv;
      t(!r.bad.length, `${o.L} coup ${moves} : tas à jour à l'écran (${r.bad.slice(0, 3).join(', ')})`);
    }
    t(fell > 0, `${o.L} une bulle éclatée → les bulles du dessus sont tombées (${fell} chutes en ${moves} coups)`);
    t(unv > 0, `${o.L} une bulle du haut est entrée dans la zone et s'est dévoilée (${unv})`);
    await layoutChecks(page, o.L + ' après éboulement');
    await done(o);
  }

  /* ---------- mauvais lit, coussin ---------- */
  if (ONLY.includes('wrong')) {
    const o = await open('#n=2', [1280, 800], 4), { page } = o; await settle(page);
    const w = await page.evaluate(() => { const M = __bulles.state.M; for (const c of __bulles.Logic.fronts(M)) { const k = M.slots.findIndex(b => b && b.s !== c.s); if (k >= 0) return { id: c.id, k }; } });
    const before = await snap(page);
    await drag(page, w.id, `.slot:nth-child(${w.k + 1})`); await wait(900);
    const after = await snap(page), back = await page.evaluate(id => !!document.querySelector(`.anchor .cat[data-id="${id}"]`), w.id);
    t(after.inB === before.inB && back, `${o.L} mauvais lit : le chat revient dans sa bulle`);
    const r0 = await catRect(page, w.id), anchor = await page.evaluate(id => { const r = document.querySelector(`.cat[data-id="${id}"]`); return gsap.getProperty(r, 'x') + gsap.getProperty(r, 'y'); }, w.id);
    t(Math.abs(anchor) < 2, `${o.L} … et reprend sa place (${anchor.toFixed(1)})`);
    // un chat sans lit, tapé → il va sur un coussin
    const nb = await page.evaluate(() => { const M = __bulles.state.M; const c = __bulles.Logic.fronts(M).find(c => __bulles.Logic.bedFor(M, c) < 0 && __bulles.Logic.route(M, c)); return c && c.id; });
    if (nb) { await wait(300); await tap(page, nb); await settle(page); await wait(200);
      t(await page.evaluate(id => !!document.querySelector(`.cushion .cat[data-id="${id}"]`), nb), `${o.L} chat sans lit tapé → sur un coussin`); }
    // coussins pleins (forcés) : un chat sans lit tapé gigote et reste dans sa bulle, l'aide montre un chat qui a son lit
    let full = await page.evaluate(() => { const { state, Logic, run } = __bulles, M = state.M; let blink = null;
      for (let i = 0; i < 5; i++) { const k = M.cushions.indexOf(null); if (k < 0) break;
        const c = Logic.fronts(M).find(c => Logic.bedFor(M, c) < 0); if (!c) return { id: null, blink }; run(Logic.play(M, c, { cushion: k }));
        if (M.cushions.filter(x => !x).length === 1) { const f = M.cushions.indexOf(null), l = [...document.querySelectorAll('.cushion.last')];
          blink = l.length === 1 && l[0] === document.querySelectorAll('.cushion')[f]; } }
      const c = Logic.fronts(M).find(c => Logic.bedFor(M, c) < 0);
      return { id: c && M.cushions.every(Boolean) && !Logic.stuck(M) ? c.id : null, blink }; });
    if (full.blink !== null) t(full.blink, `${o.L} un seul coussin libre : il clignote doucement`);
    full = full.id;
    if (full) {
      await settle(page); await wait(400);
      await page.evaluate(() => { gsap.globalTimeline.timeScale(1); });
      const b0 = await snap(page); await tap(page, full); await wait(120);
      const b1 = await snap(page), rot = await page.evaluate(id => Math.abs(gsap.getProperty(document.querySelector(`.cat[data-id="${id}"]`), 'rotation')), full);
      t(b1.inB === b0.inB && b1.cu === 5 && rot > 0.5, `${o.L} coussins pleins : le chat sans lit gigote et reste (rotation ${rot.toFixed(1)})`);
      t(await until(page, () => !!document.querySelector('.tk-help.tk-nudge'), null, 1000) && !(await page.evaluate(() => !!document.querySelector('.cat.hint'))), `${o.L} … et seul le bouton d'aide bouge (l'aide ne vient pas seule)`);
    } else t(true, 'coussins pleins : tirage sans cas (ignoré)');
    await done(o);
  }

  /* ---------- mode facile ---------- */
  if (ONLY.includes('easy')) {
    const o = await open('', [1280, 800], 4), { page } = o;
    const e = (await R(page, '#easy'))[0];
    await page.mouse.click(...center(e)); await wait(150);
    t(!(await page.evaluate(() => __bulles.Mode.easy)), `${o.L} 🐣 une tape seule ne change rien`);
    await page.mouse.click(...center(e)); await wait(150);
    t(await page.evaluate(() => __bulles.Mode.easy && document.querySelector('#easy').classList.contains('on')), `${o.L} 🐣 2 tapes → mode facile`);
    const lv = (await R(page, '.levels .level'))[1]; await page.mouse.click(...center(lv)); await wait(800); await settle(page);
    let sent = 0;
    for (let i = 0; i < 6; i++) {
      const sk = await page.evaluate(() => { const a = document.querySelector('.anchor:not(.veil) .skin'); const r = a.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .08]; });
      const before = await snap(page); await page.mouse.click(...sk); await wait(150);
      const after = await snap(page); if (after.inB < before.inB) sent++;
      await settle(page); await wait(300);
    }
    t(sent === 6, `${o.L} mode facile : chaque tape sur une bulle envoie un chat (${sent}/6)`);
    await page.evaluate(() => __bulles.Mode.set(false));
    await done(o);
  }

  /* ---------- coups de pouce ---------- */
  if (ONLY.includes('boost')) {
    const o = await open('#n=3', [1280, 800], 4), { page } = o; await settle(page);
    const click = async sel => { const r = (await R(page, sel))[0]; await page.mouse.click(...center(r)); await wait(200); await settle(page); await wait(300); };
    let s0 = await snap(page); await click('#b-fill'); let s1 = await snap(page);
    t(s1.done === s0.done + 3, `${o.L} 🪄 un lit se remplit tout seul (${s0.done} → ${s1.done})`);
    t(await page.evaluate(() => document.querySelector('#b-fill').classList.contains('spent')), `${o.L} 🪄 servi une fois : bouton éteint`);
    s0 = await snap(page); await click('#b-fill'); s1 = await snap(page);
    t(s1.done === s0.done, `${o.L} 🪄 éteint : une tape ne fait rien`);
    // deux chats sur les coussins, puis 🧹
    for (let i = 0, put = 0; i < 12 && put < 2; i++) {   // pas de chat à mettre de côté : on joue un coup d'aide et on réessaie
      const id = await page.evaluate(() => { const M = __bulles.state.M, L = __bulles.Logic;
        const c = L.fronts(M).find(c => { const d = L.route(M, c); if (L.bedFor(M, c) >= 0 || !d) return false; const N = L.clone(M); L.play(N, c, d); return L.solvable(N); });
        return c && c.id; });
      const h = id || await page.evaluate(() => { const m = __bulles.Logic.hint(__bulles.state.M); return m && m.cat.id; });
      if (h) { await tap(page, h); await settle(page); await wait(300); if (id) put++; }
    }
    s0 = await snap(page); await click('#b-broom'); s1 = await snap(page);
    t(s0.cu > 0 && s1.cu === 0 && s1.inB === s0.inB + s0.cu, `${o.L} 🧹 les chats des coussins retournent dans les bulles (${s0.cu} → ${s1.cu})`);
    t(await page.evaluate(() => document.querySelectorAll('.cushion .cat').length === 0), `${o.L} 🧹 coussins vides à l'écran`);
    const sig = () => page.evaluate(() => __bulles.state.M.bubbles.map(b => b.stacks.map(s => s ? s.map(c => c.id).join('+') : '').join('/')).join('|'));
    const g0 = await sig(); await click('#b-mix'); const g1 = await sig();
    t(g0 !== g1, `${o.L} 🔀 les bulles sont mélangées`);
    t(await page.evaluate(() => __bulles.Logic.solvable(__bulles.state.M)), `${o.L} partie toujours faisable après les coups de pouce`);
    o.L += ' (après coups de pouce)'; await layoutChecks(page, o.L);
    const r = await playAll(o, { useDrag: false }); const s = await snap(page);
    t(s.won, `${o.L} partie finie après les coups de pouce (${r.moves} coups)`);
    await done(o);
  }

  /* ---------- perdre : sauvetage, puis écran du dodo ---------- */
  // on cherche (sur une copie) une suite de coups au hasard, coussins de préférence, qui mène à la défaite, puis on
  // la rejoue pour de vrai (si ce tirage ne perd jamais, nouveau tirage) ; coups de pouce gardés (sauvetage) ou retirés (dodo)
  async function playBadly(page, keep) {
    return page.evaluate(keep => { const { state, Logic, run, start } = __bulles;
      for (let deal = 0; deal < 12; deal++) {
        if (deal) start(3);
        if (!keep) state.left = { fill: 0, broom: 0, mix: 0 };
        for (let k = 0; k < 40; k++) {
          const N = Logic.clone(state.M), line = []; let r = null;
          for (let i = 0; i < 300 && !r; i++) {
            const lg = Logic.legal(N), cu = lg.filter(m => m.dest.cushion !== undefined);
            const mv = cu.length && Math.random() < .85 ? cu[Math.floor(Math.random() * cu.length)] : lg[Math.floor(Math.random() * lg.length)];
            const ev = Logic.play(N, mv.cat, mv.dest); line.push(mv);
            r = ev.some(e => e.t === 'win') ? 'win' : ev.some(e => e.t === 'lose') ? 'lose' : null;
          }
          if (r !== 'lose') continue;
          let last = null; for (const mv of line) { last = Logic.play(state.M, mv.cat, mv.dest); run(last); }
          return last.some(e => e.t === 'lose') ? 'lose' : 'rejoué sans lose';
        }
      }
      return 'aucun'; }, keep);
  }
  if (ONLY.includes('lose')) for (const [rescue, sz] of [[true, [1280, 800]], [false, [1280, 800]], [false, [800, 1280]], [false, [412, 915]]]) {
    const o = await open('#n=3', sz, 6), { page } = o; await settle(page);
    const r = await playBadly(page, rescue);
    if (r !== 'lose') { t(false, `${o.L} pas de partie perdue trouvée (${r})`); await done(o); continue; } o.L += rescue ? ' (sauvetage)' : ' (perdu)';
    if (rescue) {
      t(await until(page, () => __bulles.state.stuck, null, 6000), `${o.L} bloqué → état « à sauver »`);
      const save = await page.evaluate(() => [...document.querySelectorAll('.round.rescue')].map(b => b.id));
      t(save.includes('b-broom'), `${o.L} 🧹 pulse pour sauver (${save.join(', ')})`);
      t(await page.evaluate(() => __bulles.state.screen === 'play'), `${o.L} pas d'écran de défaite tant qu'un coup de pouce peut sauver`);
      await settle(page); await wait(200);
      const b = (await R(page, '#b-broom'))[0]; await page.mouse.click(...center(b)); await wait(300); await settle(page); await wait(400);
      t(await page.evaluate(() => !__bulles.state.stuck && __bulles.Logic.legal(__bulles.state.M).length > 0 && !document.querySelector('.round.rescue')), `${o.L} 🧹 : on peut rejouer, plus rien ne pulse`);
      t(await page.evaluate(() => document.querySelector('#b-broom').classList.contains('spent')), `${o.L} 🧹 éteint après usage`);
    } else {
      t(await until(page, () => __bulles.state.screen === 'lose', null, 10000), `${o.L} écran du dodo`);
      await wait(400);
      const v = await page.evaluate(() => Math.min(innerWidth, innerHeight) / 100), [W, H] = await page.evaluate(() => [innerWidth, innerHeight]);
      const dodo = (await R(page, '#lose .dodo'))[0], retry = (await R(page, '#retry'))[0], lv = await R(page, '#lose .level'), btn = await R(page, '.side .tk-btn');
      t(dodo && dodo.w >= 30 * v && await page.evaluate(() => document.querySelector('#lose .dodo img').naturalWidth > 0), `${o.L} un chaton endormi bien visible`);
      t(retry.w >= 12 * v - .5, `${o.L} ▶️ grand (${(retry.w / v).toFixed(1)} vmin)`);
      const all = [dodo, retry, ...lv];
      t(all.every(r => r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1), `${o.L} rien de coupé`);
      all.forEach((a, i) => all.forEach((b, j) => { if (i < j) t(!inter(a, b), `${o.L} éléments ${i} et ${j} séparés`); }));
      t(btn.every(b => all.every(r => !inter(r, b))), `${o.L} boutons du kit à l'écart`);
      t(await page.evaluate(() => !document.querySelector('canvas') && !document.querySelector('.tk-help.tk-nudge')), `${o.L} ni confettis ni aide qui s'agite`);
      t(await page.evaluate(() => getComputedStyle(document.querySelector('#field')).visibility === 'hidden'), `${o.L} le tas a disparu`);
      await page.mouse.click(...center(retry)); await wait(600);
      const s2 = await snap(page);
      t(s2.screen === 'play' && s2.done === 0 && s2.inB === s2.total && s2.cu === 0, `${o.L} ▶️ : partie neuve du même niveau (${s2.inB} chats)`);
      t(await page.evaluate(() => !document.querySelector('.round.spent, .round.rescue') && !__bulles.state.over), `${o.L} … coups de pouce de nouveau là`);
    }
    await done(o);
  }

  /* ---------- accueil ---------- */
  if (ONLY.includes('menu')) for (const sz of [[1280, 800], [800, 1280], [412, 915]]) {
    const o = await open('', sz, 4), { page } = o;
    const lv = await R(page, '#menu .level'), btn = await R(page, '.side .tk-btn'), easy = (await R(page, '#easy'))[0];
    t(lv.length === 3 && lv.every(r => r.w >= 12 * Math.min(...sz) / 100), `${o.L} 3 niveaux en grandes images`);
    t(lv.every(r => !inter(r, easy)) && btn.every(b => lv.every(r => !inter(r, b))), `${o.L} 🐣 et boutons à l'écart`);
    await page.mouse.click(...center(lv[2])); await wait(600);
    t(await page.evaluate(() => __bulles.state.screen === 'play' && document.querySelectorAll('.slot').length === 4), `${o.L} ●●● → 4 lits`);
    await done(o);
  }

  /* ---------- aide ---------- */
  if (ONLY.includes('hint')) {
    const o = await open('#n=1', [1280, 800], 1), { page } = o;
    await page.evaluate(() => { gsap.globalTimeline.timeScale(8); });
    t(await until(page, () => !!document.querySelector('.tk-help.tk-nudge'), null, 4000), `${o.L} après 10 s sans rien faire, le bouton d'aide bouge`);
    t(!(await page.evaluate(() => !!document.querySelector('.cat.hint'))), `${o.L} … et aucun chat ne pulse tout seul`);
    const hb = await page.evaluate(() => { const r = document.querySelector('.tk-help').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.click(hb[0], hb[1]);
    t(await until(page, () => !!document.querySelector('.cat.hint'), null, 2000), `${o.L} tape sur 👆 : un chat pulse`);
    t(!(await page.evaluate(() => document.querySelector('.tk-help').classList.contains('tk-nudge'))), `${o.L} … et le bouton se calme`);
    const ok = await page.evaluate(() => { const el = document.querySelector('.cat.hint'), M = __bulles.state.M, c = __bulles.Logic.fronts(M).find(c => c.id === el.dataset.id); return c && __bulles.Logic.bedFor(M, c) >= 0; });
    t(ok, `${o.L} … et c'est un chat qui a son lit`);
    const good = await page.evaluate(() => { const el = document.querySelector('.cat.hint'), M = __bulles.state.M, L = __bulles.Logic, c = L.fronts(M).find(c => c.id === el.dataset.id);
      const N = L.clone(M); L.play(N, c, L.route(M, c)); return L.solvable(N); });
    t(good, `${o.L} … et le coup garde la partie gagnable`);
    await done(o);
  }

  await browser.close(); srv.close();
  console.log(`${checks} contrôles, ${bad} échec(s)`);
  console.log(bad ? 'VERDICT: FAIL' : 'VERDICT: OK');
});
