// Preuve « départ toujours gagnable, on peut perdre, jamais coincé sans le savoir » : des centaines de parties jouées
// AU HASARD (coups légaux au hasard, coups de pouce au hasard en nombre limité), avec les vraies règles de logic.js.
// Aucun navigateur. Vérifie :
//  - chaque tirage est gagnable (solveur) ;
//  - chaque partie au hasard finit par `win` ou `lose` ; après un coup sans `lose`, il existe vraiment un coup
//    (recomptés ici, indépendamment de logic.js) ; `lose` n'est jamais déclaré à tort (aucun coup réellement) ;
//  - partie bloquée : si Logic.rescue propose un coup de pouce, il débloque vraiment ;
//  - une partie jouée en suivant l'aide (hint) gagne toujours ;
//  - le TAS après chaque coup : bulles dans le bocal, sans chevauchement, posées (sol ou appui), jamais remontées ;
//    jouables = centre sous la ligne ; tas plus haut que la zone jouable au départ.
// node tools/logic-check.js [--games 300] [--hints 40] [--boost 0.04] [--levels 1,2,3] [--seed 1] [--game n] (| tail -20)
// Dernière ligne : VERDICT: OK|FAIL. Aléa à graine : la partie g du niveau lv utilise la graine (seed, lv, g) →
// rejouer un échec : la commande est dans le message FAIL. Les parties de REGRESS sont rejouées à chaque lancement.
const { CHATS, LEVELS, SETTINGS } = require('../content.js');
const Logic = require('../logic.js');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const SEED = +arg('--seed', 1), ONLY = arg('--game', null);
const GAMES = ONLY === null ? +arg('--games', 300) : 1, HINTS = ONLY === null ? +arg('--hints', 40) : 1;
const BOOST = +arg('--boost', 0.04), LV = arg('--levels', '1,2,3').split(',').map(Number);
const P = SETTINGS.pile;
// non-régression : parties qui ont échoué un jour, rejouées à chaque lancement ([graine, niveau, partie]).
// (Les échecs « chat rangé dans son lit qui bloquait la partie » ne concernent plus : on a le droit de perdre.)
const REGRESS = [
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
// coups réellement possibles, recomptés sans logic.js : chat de devant d'une bulle jouable → lit de sa sorte avec
// une place, ou coussin libre ; chat d'un coussin → lit de sa sorte avec une place
function realMoves(M) {
  const room = s => M.slots.some(b => b && b.s === s && b.cats.length < 3), free = M.cushions.some(c => !c);
  let n = 0;
  for (const b of M.bubbles) if (b.open) for (const st of b.stacks) if (st && (room(st[0].s) || free)) n++;
  for (const c of M.cushions) if (c && room(c.s)) n++;
  return n;
}
const seedOf = (sd, lv, g) => (sd * 1000003 + lv * 100003 + g) >>> 0;
for (const lv of LV) {
  const L = LEVELS[lv]; let taps = 0, boosts = 0, t0 = Date.now(), slow = 0, worst = 0, open0 = 0, bub0 = 0, top0 = 0;
  let wins = 0, loses = 0, saved = 0, maxCu = 0;
  const list = ONLY !== null ? [[SEED, +ONLY]]
    : [...REGRESS.filter(r => r[1] === lv).map(r => [r[0], r[2]]), ...Array.from({ length: GAMES }, (_, g) => [SEED, g])];
  for (const [sd, g] of list) {
    const random = Logic.setRandom(seedOf(sd, lv, g));
    const M = Logic.deal(L), where = `niveau ${lv} partie ${g} (--seed ${sd} --levels ${lv} --game ${g})`;
    const all = M.bubbles.flatMap(b => b.stacks.filter(Boolean).flat());
    if (all.length !== L.cats) fail(`${where} : ${all.length} chats tirés au lieu de ${L.cats}`);
    const cnt = {}; all.forEach(c => cnt[c.s] = (cnt[c.s] || 0) + 1);
    if (Object.values(cnt).some(v => v % 3)) fail(`${where} : une sorte n'est pas un multiple de 3`);
    const ks = Object.keys(cnt);
    if (ks.some(a => ks.some(b => (CHATS[a].like || []).includes(b)))) fail(`${where} : deux sortes trop proches ensemble`);
    if (!Logic.solvable(M)) fail(`${where} : tirage pas gagnable`);
    const open = M.bubbles.filter(b => b.open).length; open0 += open; bub0 += M.bubbles.length;
    top0 += Math.max(...M.bubbles.map(b => b.y));
    if (open >= M.bubbles.length) fail(`${where} : tout le tas est jouable dès le départ`);
    pileOk(M, null, where);
    const avail = { fill: SETTINGS.boosts, broom: SETTINGS.boosts, mix: SETTINGS.boosts };
    let end = null;
    for (let step = 0; step < 3000 && !end; step++) {
      const prev = heights(M); let ev;
      if (random() < BOOST) {             // coup de pouce au hasard (s'il en reste)
        const k = ['fill', 'broom', 'mix'][Math.floor(random() * 3)];
        if (!avail[k]) continue;
        ev = Logic[k](M); if (!ev) continue;
        avail[k]--; boosts++;
        if (Logic.stuck(M)) ev.push({ t: 'lose' });      // ce que fait game.js après un coup de pouce
        pileOk(M, null, where + ' (coup de pouce)');
      } else {
        const lg = Logic.legal(M);
        if (!lg.length) { fail(`${where} : aucun coup et pas de lose`); break; }
        const mv = lg[Math.floor(random() * lg.length)], t1 = Date.now();
        if (JSON.stringify(Logic.route(M, mv.cat)) !== JSON.stringify(mv.dest)) fail(`${where} : route ≠ legal`);
        ev = Logic.play(M, mv.cat, mv.dest); taps++;
        const dt = Date.now() - t1; worst = Math.max(worst, dt); if (dt > 150) slow++;
        maxCu = Math.max(maxCu, M.cushions.filter(Boolean).length);
        pileOk(M, prev, where);
      }
      const won = ev.some(e => e.t === 'win'), lost = ev.some(e => e.t === 'lose'), real = realMoves(M);
      if (won) { end = 'win'; continue; }
      if (lost && real) fail(`${where} : lose déclaré à tort (${real} coups possibles)`);
      if (!lost && !real) fail(`${where} : coincé sans lose`);
      if (lost) {
        const r = Logic.rescue(M, avail);
        for (const k of r) { const N = Logic.clone(M); if (!Logic[k](N, true) || !realMoves(N) && N.done < N.total) fail(`${where} : ${k} proposé mais ne débloque pas`); }
        if (r.length && random() < .6) {    // on accepte le sauvetage
          const k = r[Math.floor(random() * r.length)];
          Logic[k](M); avail[k]--; saved++; pileOk(M, null, where + ' (sauvetage)');
          if (!realMoves(M) && M.done < M.total) { fail(`${where} : sauvetage ${k} sans effet`); end = 'lose'; }
        } else end = 'lose';
      }
    }
    if (!end) fail(`${where} : ni gagnée ni perdue`);
    if (end === 'win') { wins++; if (M.done !== M.total || M.bubbles.length) fail(`${where} : ${M.done}/${M.total} rangés, ${M.bubbles.length} bulles restantes`); }
    if (end === 'lose') loses++;
  }
  // parties en suivant l'aide : toujours gagnées
  let hw = 0, ht = 0, hslow = 0;
  for (let g = 0; g < HINTS; g++) {
    Logic.setRandom(seedOf(SEED + 7, lv, ONLY !== null ? +ONLY : g));
    const M = Logic.deal(L), where = `aide niveau ${lv} partie ${g} (--seed ${SEED} --levels ${lv} --game ${g})`;
    let won = false;
    for (let step = 0; step < 500 && !won; step++) {
      const t1 = Date.now(), h = Logic.hint(M); ht = Math.max(ht, Date.now() - t1); if (Date.now() - t1 > 300) hslow++;
      if (!h) { fail(`${where} : l'aide ne trouve rien`); break; }
      if (!h.good) { fail(`${where} : l'aide n'a plus de bon coup`); break; }
      const ev = Logic.play(M, h.cat, h.dest);
      if (ev.some(e => e.t === 'lose')) { fail(`${where} : perdu en suivant l'aide`); break; }
      won = ev.some(e => e.t === 'win');
    }
    if (won) hw++; else if (!bad) fail(`${where} : pas gagnée en suivant l'aide`);
  }
  console.log(`niveau ${lv} : ${L.cats} chats, ${(bub0 / list.length).toFixed(1)} bulles (${(open0 / list.length).toFixed(1)} jouables, tas haut de ${(top0 / list.length).toFixed(1)}) ; au hasard : ${wins} gagnées, ${loses} perdues sur ${list.length} (${saved} sauvetages, ${boosts} coups de pouce), ${taps} coups, jusqu'à ${maxCu} coussins, coup le plus lent ${worst} ms (${slow} > 150 ms) ; aide : ${hw}/${HINTS} gagnées, aide la plus lente ${ht} ms (${hslow} > 300 ms) ; ${Date.now() - t0} ms`);
}
console.log(`solveur : ${Logic.stats.calls} recherches, au plus ${Logic.stats.maxNodes} nœuds, ${Logic.stats.overflow} arrêtées à la limite`);
console.log(bad ? `VERDICT: FAIL (${bad})` : 'VERDICT: OK');
