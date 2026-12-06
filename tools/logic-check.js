// Preuve « jamais bloqué » : des centaines de parties jouées AU HASARD (tapes au hasard sur les chats jouables,
// coups de pouce au hasard), avec les vraies règles de logic.js. Aucun navigateur.
// Contrôle aussi le TAS après chaque coup : bulles dans le bocal, sans chevauchement, posées (sol ou appui),
// jamais remontées ; jouables = centre sous la ligne ; tas plus haut que la zone jouable au départ.
// node tools/logic-check.js [--games 300] [--boost 0.04] [--levels 1,2,3] [--seed 1] [--game n] (| tail -20) — Dernière ligne : VERDICT: OK|FAIL
// Aléa à graine : la partie g du niveau lv utilise la graine (seed, lv, g) → rejouer un échec : la commande est dans le message FAIL.
// Les parties de REGRESS (échecs passés) sont rejouées à chaque lancement.
const { LEVELS, SETTINGS } = require('../content.js');
const Logic = require('../logic.js');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const SEED = +arg('--seed', 1), ONLY = arg('--game', null);
const GAMES = ONLY === null ? +arg('--games', 300) : 1, BOOST = +arg('--boost', 0.04), LV = arg('--levels', '1,2,3').split(',').map(Number);
const P = SETTINGS.pile;
// non-régression : parties qui ont échoué un jour, rejouées à chaque lancement ([graine, niveau, partie])
const REGRESS = [
  [3, 2, 1738],   // lit complété → nouveau lit d'une autre sorte : le chat rangé « dans son lit » bloquait la partie
  [2, 2, 1635],   // chat rangé dans son lit trop tôt : l'éboulement change de forme et la partie devient impossible
  [1, 3, 236],    // bulle posée contre une voisine à la même hauteur : roulait à travers (contact de départ ignoré)
];
let bad = 0;
const fail = m => { bad++; if (bad < 15) console.log('FAIL ' + m); };
function pileOk(M, prev, where) {
  const B = M.bubbles;
  for (const b of B) {
    const r = Logic.R(b);
    if (b.x < r - 1e-6 || b.x > P.w - r + 1e-6 || b.y < r - 1e-6) return fail(`${where} : bulle ${b.id} hors du bocal`);
    if (b.open !== (b.y <= P.open + 1e-7)) return fail(`${where} : bulle ${b.id} jouable à tort (${b.y.toFixed(2)})`);
    const onFloor = b.y < r + 1e-6, under = B.filter(o => o !== b && o.y < b.y && Math.hypot(o.x - b.x, o.y - b.y) <= r + Logic.R(o) + 1e-5);
    if (!onFloor && !under.length) return fail(`${where} : bulle ${b.id} en l'air`);
    if (prev && prev.has(b.id) && b.y > prev.get(b.id) + 1e-6) return fail(`${where} : bulle ${b.id} remontée`);
    for (const o of B) if (o.id < b.id && Math.hypot(o.x - b.x, o.y - b.y) < r + Logic.R(o) - 1e-5) return fail(`${where} : bulles ${o.id} et ${b.id} se chevauchent`);
  }
}
const heights = M => new Map(M.bubbles.map(b => [b.id, b.y]));
for (const lv of LV) {
  const L = LEVELS[lv]; let taps = 0, refused = 0, maxCu = 0, boosts = 0, t0 = Date.now(), slow = 0, worst = 0, open0 = 0, bub0 = 0, top0 = 0;
  const list = ONLY !== null ? [[SEED, +ONLY]]
    : [...REGRESS.filter(r => r[1] === lv).map(r => [r[0], r[2]]), ...Array.from({ length: GAMES }, (_, g) => [SEED, g])];
  for (const [sd, g] of list) {
    const random = Logic.setRandom((sd * 1000003 + lv * 100003 + g) >>> 0);
    const M = Logic.deal(L), where = `niveau ${lv} partie ${g} (--seed ${sd} --levels ${lv} --game ${g})`;
    const all = M.bubbles.flatMap(b => b.stacks.filter(Boolean).flat());
    if (all.length !== L.cats) fail(`${where} : ${all.length} chats tirés au lieu de ${L.cats}`);
    const cnt = {}; all.forEach(c => cnt[c.s] = (cnt[c.s] || 0) + 1);
    if (Object.values(cnt).some(v => v % 3)) fail(`${where} : une sorte n'est pas un multiple de 3`);
    const open = M.bubbles.filter(b => b.open).length; open0 += open; bub0 += M.bubbles.length;
    top0 += Math.max(...M.bubbles.map(b => b.y));
    if (open >= M.bubbles.length) fail(`${where} : tout le tas est jouable dès le départ`);
    pileOk(M, null, where);
    let won = false;
    for (let step = 0; step < 3000 && !won; step++) {
      const prev = heights(M), r = random();
      if (r < BOOST) {             // coup de pouce au hasard
        const ev = [Logic.fill, Logic.broom, Logic.mix][Math.floor(random() * 3)](M);
        if (ev) { boosts++; if (ev.some(e => e.t === 'win')) won = true; }
        pileOk(M, null, where + ' (coup de pouce)');
      } else {
        const t1 = Date.now();
        if (!Logic.hint(M)) { fail(`${where} : BLOQUÉ (${Logic.fronts(M).length} chats jouables, coussins ${M.cushions.filter(Boolean).length})`); break; }
        const fr = Logic.fronts(M), c = fr[Math.floor(random() * fr.length)], d = Logic.route(M, c);
        taps++;
        const dt = Date.now() - t1; worst = Math.max(worst, dt); if (dt > 150) slow++;
        if (!d) { refused++; continue; }
        const ev = Logic.play(M, c, d);
        if (ev.some(e => e.t === 'win')) won = true;
        maxCu = Math.max(maxCu, M.cushions.filter(Boolean).length);
        pileOk(M, prev, where);
      }
    }
    if (!won) fail(`${where} : pas finie`);
    if (M.done !== M.total || M.bubbles.length) fail(`${where} : ${M.done}/${M.total} rangés, ${M.bubbles.length} bulles restantes`);
  }
  console.log(`niveau ${lv} : ${L.cats} chats, ${(bub0 / list.length).toFixed(1)} bulles (${(open0 / list.length).toFixed(1)} jouables au départ, tas haut de ${(top0 / list.length).toFixed(1)} chats) ; ${list.length} parties au hasard finies, ${taps} tapes (${refused} refusées), ${boosts} coups de pouce, jusqu'à ${maxCu} coussins, ${Date.now() - t0} ms, tape la plus lente ${worst} ms, ${slow} > 150 ms`);
}
console.log(`solveur : ${Logic.stats.calls} recherches, au plus ${Logic.stats.maxNodes} nœuds, ${Logic.stats.overflow} arrêtées à la limite (réponse prudente « non »)`);
console.log(bad ? `VERDICT: FAIL (${bad})` : 'VERDICT: OK');
