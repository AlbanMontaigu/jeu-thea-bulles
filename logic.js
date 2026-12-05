/* Bulles de chats : LOGIQUE pure (modèle, règles, solveur, coups de pouce). Aucun DOM, aucune animation :
 * partagée par game.js (navigateur) et tools/logic-check.js (Node, des centaines de parties au hasard).
 *
 * Modèle M :
 *   bubbles  : [{ id, cell, stacks: [[chat devant, chat caché derrière?], …] }]  (stack[0] = visible, tapable)
 *   cushions : [chat | null] × SETTINGS.cushions
 *   slots    : [lit | null] × nombre de lits ; lit = { id, s (sorte), cats: [chats] } (plein à 3)
 *   done, total : chats rangés / à ranger ; order : sortes de la partie (départage fixe)
 * chat = { id, s }.
 *
 * Pas d'échec : un chat ne va sur un coussin que si la partie reste faisable ensuite (solveur) ;
 * sinon il gigote. Un chat qui a son lit y va toujours. Chaque coup renvoie une liste d'événements
 * (bed, cushion, reveal, pop, full, newbed, jump, back, win) que game.js anime dans l'ordre.
 */
const Logic = (() => {
  const C = typeof CHATS !== 'undefined' ? CHATS : require('./content.js').CHATS;
  const S = typeof SETTINGS !== 'undefined' ? SETTINGS : require('./content.js').SETTINGS;
  const rnd = n => Math.floor(Math.random() * n);
  const range = ([a, b]) => a + rnd(b - a + 1);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- lecture ---------- */
  const fronts = M => M.bubbles.flatMap(b => b.stacks.map(st => st[0]));
  const bedFor = (M, cat) => {
    let best = -1;
    M.slots.forEach((b, k) => { if (b && b.s === cat.s && b.cats.length < 3 && (best < 0 || b.cats.length > M.slots[best].cats.length)) best = k; });
    return best;
  };
  const freeCushion = M => M.cushions.indexOf(null);
  const where = (M, cat) => {
    const i = M.cushions.indexOf(cat); if (i >= 0) return { cushion: i };
    for (const b of M.bubbles) for (const st of b.stacks) { const d = st.indexOf(cat); if (d >= 0) return { bubble: b, stack: st, depth: d }; }
    return null;
  };

  // sorte du prochain lit : d'abord la plus présente sur les coussins, puis la plus visible dans les bulles
  function pickBedSort(M) {
    const left = {}, cu = {}, fr = {};
    for (const b of M.bubbles) for (const st of b.stacks) st.forEach((c, d) => { left[c.s] = (left[c.s] || 0) + 1; if (!d) fr[c.s] = (fr[c.s] || 0) + 1; });
    for (const c of M.cushions) if (c) { left[c.s] = (left[c.s] || 0) + 1; cu[c.s] = (cu[c.s] || 0) + 1; }
    for (const b of M.slots) if (b) left[b.s] = (left[b.s] || 0) - (3 - b.cats.length);
    let best = null, score = -1;
    M.order.forEach((s, i) => {
      if (!(left[s] > 0)) return;
      const v = (cu[s] || 0) * 1000 + (fr[s] || 0) * 10 + (M.order.length - i) * 0.01;
      if (v > score) { score = v; best = s; }
    });
    return best;
  }

  /* ---------- écriture ---------- */
  function take(M, cat, ev) {           // retire un chat de sa bulle ou de son coussin
    const w = where(M, cat);
    if (w.cushion !== undefined) { M.cushions[w.cushion] = null; return; }
    const { bubble, stack, depth } = w;
    stack.splice(depth, 1);
    if (!depth && stack.length && ev) ev.push({ t: 'reveal', cat: stack[0], bubble });
    if (!stack.length) bubble.stacks.splice(bubble.stacks.indexOf(stack), 1);
    if (!bubble.stacks.length) { M.bubbles.splice(M.bubbles.indexOf(bubble), 1); if (ev) ev.push({ t: 'pop', bubble }); }
    else if (ev) ev.push({ t: 'shape', bubble });
  }
  function intoBed(M, k, cat, ev, from) {
    const bed = M.slots[k];
    bed.cats.push(cat);
    if (ev) ev.push({ t: from || 'bed', cat, bed, k, place: bed.cats.length - 1 });
    if (bed.cats.length === 3) complete(M, k, ev);
  }
  function newBed(M, k, ev) {
    const s = pickBedSort(M);
    M.slots[k] = s ? { id: M.nextId++, s, cats: [] } : null;
    if (!s) return;
    if (ev) ev.push({ t: 'newbed', bed: M.slots[k], k });
    // les chats de cette sorte qui attendaient sur un coussin sautent dedans
    M.cushions.forEach((c, i) => {
      if (c && c.s === s && M.slots[k] && M.slots[k].s === s && M.slots[k].cats.length < 3) { M.cushions[i] = null; intoBed(M, k, c, ev, 'jump'); }
    });
  }
  function complete(M, k, ev) {
    const bed = M.slots[k];
    M.done += 3; M.slots[k] = null;
    if (ev) ev.push({ t: 'full', bed, k });
    if (M.done === M.total) { if (ev) ev.push({ t: 'win' }); return; }
    newBed(M, k, ev);
  }
  // un coup : le chat (devant dans sa bulle, ou sur un coussin) va dans un lit (k) ou sur un coussin ({ cushion: i })
  function apply(M, cat, dest, ev) {
    take(M, cat, ev);
    if (dest.bed !== undefined) intoBed(M, dest.bed, cat, ev);
    else { M.cushions[dest.cushion] = cat; if (ev) ev.push({ t: 'cushion', cat, i: dest.cushion }); }
  }

  /* ---------- solveur : la partie est-elle encore faisable ? ---------- */
  function clone(M) {
    return { order: M.order, total: M.total, done: M.done, nextId: M.nextId, cells: M.cells,
      bubbles: M.bubbles.map(b => ({ id: b.id, cell: b.cell, stacks: b.stacks.map(st => st.slice()) })),
      cushions: M.cushions.slice(), slots: M.slots.map(b => b && { id: b.id, s: b.s, cats: b.cats.slice() }) };
  }
  function key(M) {
    const st = M.bubbles.flatMap(b => b.stacks.map(s => s.map(c => c.s).join('+'))).sort().join(',');
    const cu = M.cushions.filter(Boolean).map(c => c.s).sort().join(',');
    const bd = M.slots.filter(Boolean).map(b => b.s + b.cats.length).sort().join(',');
    return st + '|' + cu + '|' + bd;
  }
  function moves(M) {                    // coups possibles, ceux qui vont au lit d'abord ; doublons évidents retirés
    const bed = [], cu = [], seen = new Set(), free = freeCushion(M);
    for (const b of M.bubbles) for (const st of b.stacks) {
      const cat = st[0], k = bedFor(M, cat), sig = cat.s + '/' + (st[1] ? st[1].s : '') + '/' + (k >= 0);
      if (seen.has(sig)) continue; seen.add(sig);
      if (k >= 0) bed.push({ cat, dest: { bed: k } });
      else if (free >= 0) cu.push({ cat, dest: { cushion: free } });
    }
    return bed.concat(cu);
  }
  const LIMIT = 60000, stats = { overflow: 0 };   // overflow : solveur arrêté à LIMIT (répond « faisable » par défaut)
  function solvable(M, ctx = { failed: new Set(), nodes: 0 }) {
    if (M.done === M.total) return true;
    const k = key(M);
    if (ctx.failed.has(k)) return false;
    if (++ctx.nodes > LIMIT) { if (!ctx.overflow) stats.overflow++; ctx.overflow = true; return true; }
    for (const mv of moves(M)) { const N = clone(M); apply(N, mv.cat, mv.dest, null); if (solvable(N, ctx)) return true; }
    ctx.failed.add(k);
    return false;
  }
  const safe = (M, cat, dest) => { const N = clone(M); apply(N, cat, dest, null); return solvable(N); };

  /* ---------- règles du jeu ---------- */
  // tape (ou glisser) sur un chat : où va-t-il ? null = il gigote
  function route(M, cat, { cushionOk = true } = {}) {
    const w = where(M, cat); if (!w || w.depth) return null;
    const k = bedFor(M, cat); if (k >= 0) return { bed: k };
    if (w.cushion !== undefined || !cushionOk) return null;
    const i = freeCushion(M);
    return i >= 0 && safe(M, cat, { cushion: i }) ? { cushion: i } : null;
  }
  // aide : un chat qui a son lit (sinon un chat qu'on peut mettre de côté sans se bloquer)
  function hint(M) {
    for (const mv of moves(M)) if (mv.dest.bed !== undefined || safe(M, mv.cat, mv.dest)) return mv;
    return null;
  }
  // mode facile : une tape sur une bulle (ou sur un de ses chats) envoie toujours un chat utile
  function easy(M, bubble, cat) {
    const fr = bubble ? bubble.stacks.map(st => st[0]) : [];
    const list = cat ? [cat, ...fr.filter(c => c !== cat)] : fr;
    for (const c of list) { const k = bedFor(M, c); if (k >= 0) return { cat: c, dest: { bed: k } }; }
    const i = freeCushion(M);
    if (i >= 0) for (const c of list) if (safe(M, c, { cushion: i })) return { cat: c, dest: { cushion: i } };
    const h = hint(M); return h && { cat: h.cat, dest: h.dest };
  }
  function play(M, cat, dest) { const ev = []; apply(M, cat, dest, ev); return ev; }

  /* ---------- coups de pouce ---------- */
  // 🪄 un lit se remplit tout seul (coussins d'abord, puis chats visibles, puis cachés)
  function fill(M) {
    const ks = M.slots.map((b, k) => k).filter(k => M.slots[k]).sort((a, b) => M.slots[b].cats.length - M.slots[a].cats.length);
    let pick = null;
    for (const k of ks) {
      const N = clone(M), list = plan(N, k);
      if (!pick) pick = k;
      list.forEach(c => apply(N, c, { bed: k }, null));
      if (solvable(N)) { pick = k; break; }
    }
    if (pick === null) return null;
    const ev = [];
    for (const c of plan(M, pick)) apply(M, c, { bed: pick }, ev);
    return ev;
  }
  function plan(M, k) {                 // les chats qui manquent au lit k, dans l'ordre où on les prend
    const bed = M.slots[k], need = 3 - bed.cats.length, out = [];
    for (const c of M.cushions) if (c && c.s === bed.s && out.length < need) out.push(c);
    for (const b of M.bubbles) for (const st of b.stacks) if (st[0].s === bed.s && out.length < need) out.push(st[0]);
    for (const b of M.bubbles) for (const st of b.stacks) if (st[1] && st[1].s === bed.s && !out.includes(st[1]) && out.length < need) out.push(st[1]);
    return out;
  }
  // 🧹 les chats des coussins retournent dans les bulles (une bulle qui a de la place, sinon une nouvelle)
  function broom(M) {
    const cats = M.cushions.filter(Boolean);
    if (!cats.length) return null;
    let best = null;
    for (let tries = 0; tries < 12; tries++) {
      const N = clone(M), ev = [];
      N.cushions = N.cushions.map(() => null);
      for (const c of shuffle(cats.slice())) {
        let b = shuffle(N.bubbles.filter(x => x.stacks.length < S.maxPer))[0];
        if (!b) {
          const used = new Set(N.bubbles.map(x => x.cell));
          const cell = [...Array(N.cells).keys()].find(i => !used.has(i));
          if (cell !== undefined) { b = { id: N.nextId++, cell, stacks: [] }; N.bubbles.push(b); ev.push({ t: 'bubble', bubble: b }); }
        }
        if (b) { b.stacks.push([c]); ev.push({ t: 'back', cat: c, bubble: b }); }
        else { const st = N.bubbles.flatMap(x => x.stacks).find(s => s.length === 1) || N.bubbles[0].stacks[0]; st.unshift(c);
          ev.push({ t: 'back', cat: c, bubble: N.bubbles.find(x => x.stacks.includes(st)) }); }
      }
      best = { N, ev };
      if (solvable(N)) break;
    }
    Object.assign(M, best.N);
    return best.ev;
  }
  // 🔀 on mélange les chats entre les bulles (mêmes formes de bulles)
  function mix(M) {
    const cats = M.bubbles.flatMap(b => b.stacks.flat());
    if (cats.length < 2) return null;
    let best = null;
    for (let tries = 0; tries < 20; tries++) {
      const N = clone(M), pool = shuffle(cats.slice());
      N.bubbles.forEach(b => { b.stacks = b.stacks.map(st => st.map(() => pool.pop())); });
      best = N;
      if (solvable(N)) break;
    }
    Object.assign(M, best);
    return [{ t: 'mix' }];
  }

  /* ---------- tirage d'une partie ---------- */
  function pickSorts(n) {
    for (;;) {
      const out = [];
      for (const s of shuffle(Object.keys(C))) if (!out.some(o => C[o].like.includes(s) || C[s].like.includes(o))) out.push(s);
      if (out.length >= n) return out.slice(0, n);
    }
  }
  function deal(L) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const ns = range(L.sorts), sorts = pickSorts(ns), groups = L.cats / 3;
      const counts = sorts.map(() => 1);
      for (let g = ns; g < groups; g++) counts[rnd(ns)]++;
      let id = 0;
      const cats = shuffle(sorts.flatMap((s, i) => Array.from({ length: counts[i] * 3 }, () => ({ id: 'c' + id++, s }))));
      const nh = range(L.hidden), hidden = cats.slice(0, nh), front = cats.slice(nh);
      const nb = range(L.bubbles);
      const sizes = Array(nb).fill(L.per[0]);
      let rest = front.length - nb * L.per[0];
      if (rest < 0) continue;
      while (rest > 0) { const open = sizes.map((v, i) => i).filter(i => sizes[i] < L.per[1]); if (!open.length) break; sizes[open[rnd(open.length)]]++; rest--; }
      if (rest) continue;
      const cells = shuffle([...Array(L.cells).keys()]);
      const bubbles = sizes.map((n, i) => ({ id: 'b' + i, cell: cells[i], stacks: front.splice(0, n).map(c => [c]) }));
      const stacks = shuffle(bubbles.flatMap(b => b.stacks));
      hidden.forEach((c, i) => stacks[i].push(c));
      const M = { order: sorts, total: L.cats, done: 0, nextId: 1, cells: L.cells, bubbles,
        cushions: Array(S.cushions).fill(null), slots: Array(L.beds).fill(null) };
      const ev = [];
      for (let k = 0; k < L.beds; k++) newBed(M, k, ev);
      // un lit au moins doit avoir un chat visible, et la partie doit être faisable
      if (!moves(M).some(m => m.dest.bed !== undefined) || !solvable(M)) continue;
      return M;
    }
    throw new Error('tirage impossible');
  }

  return { stats, deal, route, hint, easy, play, fill, broom, mix, solvable, moves, fronts, bedFor, where, clone, pickBedSort };
})();
if (typeof module !== 'undefined') module.exports = Logic;
