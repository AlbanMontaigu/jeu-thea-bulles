// Preuve « jamais bloqué » : des centaines de parties jouées AU HASARD (tapes au hasard sur les chats visibles,
// coups de pouce au hasard), avec les vraies règles de logic.js. Aucun navigateur.
// node tools/logic-check.js [--games 300] [--boost] (| tail -20) — Dernière ligne : VERDICT: OK|FAIL
const { LEVELS } = require('../content.js');
const Logic = require('../logic.js');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('--games', 300), BOOST = +arg('--boost', 0.04);   // --boost 0 : sans coups de pouce
let bad = 0;
const fail = m => { bad++; if (bad < 15) console.log('FAIL ' + m); };
for (const lv of [1, 2, 3]) {
  const L = LEVELS[lv]; let taps = 0, refused = 0, maxCu = 0, boosts = 0, t0 = Date.now(), slow = 0;
  for (let g = 0; g < GAMES; g++) {
    const M = Logic.deal(L);
    const n = M.bubbles.flatMap(b => b.stacks.flat()).length;
    if (n !== L.cats) fail(`niveau ${lv} : ${n} chats tirés au lieu de ${L.cats}`);
    const cnt = {}; M.bubbles.forEach(b => b.stacks.flat().forEach(c => cnt[c.s] = (cnt[c.s] || 0) + 1));
    if (Object.values(cnt).some(v => v % 3)) fail(`niveau ${lv} : une sorte n'est pas un multiple de 3`);
    let won = false;
    for (let step = 0; step < 2000 && !won; step++) {
      const r = Math.random();
      if (r < BOOST) {             // coup de pouce au hasard
        const ev = [Logic.fill, Logic.broom, Logic.mix][Math.floor(Math.random() * 3)](M);
        if (ev) { boosts++; if (ev.some(e => e.t === 'win')) won = true; }
      } else {
        const fr = Logic.fronts(M);
        const ok = fr.map(c => [c, Logic.route(M, c)]).filter(x => x[1]);
        if (!ok.length) { fail(`niveau ${lv} partie ${g} : BLOQUÉ (${fr.length} chats visibles, coussins ${M.cushions.filter(Boolean).length})`); break; }
        const c = fr[Math.floor(Math.random() * fr.length)], d = Logic.route(M, c);
        taps++;
        if (!d) { refused++; continue; }
        const t1 = Date.now();
        const ev = Logic.play(M, c, d);
        if (Date.now() - t1 > 150) slow++;
        if (ev.some(e => e.t === 'win')) won = true;
        maxCu = Math.max(maxCu, M.cushions.filter(Boolean).length);
      }
    }
    if (!won) fail(`niveau ${lv} partie ${g} : pas finie`);
    if (M.done !== M.total) fail(`niveau ${lv} partie ${g} : ${M.done}/${M.total} rangés`);
  }
  console.log(`niveau ${lv} : ${GAMES} parties au hasard finies, ${taps} tapes (${refused} refusées : le chat gigote), ${boosts} coups de pouce, jusqu'à ${maxCu} coussins pris, ${Date.now() - t0} ms, ${slow} coups > 150 ms`);
}
if (Logic.stats.overflow) fail(`solveur arrêté à sa limite ${Logic.stats.overflow} fois`);
console.log(bad ? `VERDICT: FAIL (${bad})` : 'VERDICT: OK');
