/* Bulles de chats : LOGIQUE pure (modèle, tas de bulles, règles, solveur, coups de pouce). Aucun DOM, aucune animation :
 * partagée par game.js (navigateur) et tools/logic-check.js (Node, des centaines de parties au hasard).
 *
 * Le TAS : les bulles sont des disques empilés « en grain de sable » dans un bocal de largeur SETTINGS.pile.w
 * (unité = taille d'un chat). Coordonnées : x depuis le bord gauche, y = hauteur du centre au-dessus du sol.
 * Une bulle tombe tout droit, et si elle se pose sur une seule bulle elle roule de côté (calcul exact, pas à pas
 * d'angle) jusqu'à toucher une autre bulle, un bord ou le sol. Elle retient les bulles qui la soutiennent (sup) :
 * elle ne retombe QUE si l'une d'elles éclate (settle). Tout est déterministe : le solveur voit ce que l'écran montre.
 * Seules les bulles dont le centre est sous la ligne SETTINGS.pile.open sont jouables (open) ; au-dessus, elles sont
 * dans la brume (on voit la bulle, pas les chats). Une bulle ne descend jamais plus haut qu'elle n'était.
 *
 * Modèle M :
 *   bubbles  : [{ id, n (places), x, y, sup: [ids], open, stacks: [[chat devant, chat caché derrière?] | null] × n }]
 *   cushions : [chat | null] × SETTINGS.cushions
 *   slots    : [lit | null] × nombre de lits ; lit = { id, s (sorte), cats: [chats] } (plein à 3)
 *   done, total : chats rangés / à ranger ; order : sortes de la partie (départage fixe)
 * chat = { id, s }.
 *
 * Départ toujours gagnable, on peut perdre : le tirage est vérifié par le solveur, puis tout coup légal est joué
 * (vers son lit s'il est là, sinon sur un coussin libre). Mal choisir peut remplir les coussins : quand plus aucun
 * coup n'est possible (stuck), le coup renvoie `lose`. L'aide (hint) suit le solveur : elle montre un coup qui
 * garde la partie gagnable tant qu'il en existe un. Chaque coup renvoie une liste d'événements (bed, cushion,
 * reveal, pop, fall, unveil, full, newbed, jump, back, bubble, win, lose) que game.js anime dans l'ordre.
 */
const Logic = (() => {
  const C = typeof CHATS !== 'undefined' ? CHATS : require('./content.js').CHATS;
  const S = typeof SETTINGS !== 'undefined' ? SETTINGS : require('./content.js').SETTINGS;
  const P = S.pile;
  let random = Math.random;                         // aléa : Math.random, ou un générateur à graine (tests : Logic.setRandom)
  const rnd = n => Math.floor(random() * n);
  const range = ([a, b]) => a + rnd(b - a + 1);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- le tas : chute, roulement, tassement ---------- */
  const R = b => P.d[b.n] / 2 + P.gap / 2;          // rayon de contact (bulle + moitié de l'écart)
  // la bulle b, posée en (x, y) sur j, roule du côté où elle penche jusqu'à un contact ; stop = posée, sinon elle tombe du bord de j
  function roll(b, x, y, j, obs, path) {
    const r = R(b);
    for (let hop = 0; hop < 20; hop++) {
      const RR = r + R(j), dx0 = x - j.x;
      const dir = Math.abs(dx0) > 1e-6 ? Math.sign(dx0) : (b.id % 2 ? 1 : -1);
      const th0 = Math.asin(Math.min(1, Math.abs(dx0) / RR));
      let best = Math.PI / 2, kind = 'off', hit = null;
      const sw = dir > 0 ? (P.w - r - j.x) / RR : (j.x - r) / RR;     // bord du bocal : sin θ = sw
      if (sw <= Math.sin(th0) + 1e-9) return { x, y, stop: true };
      if (sw < 1) { best = Math.asin(sw); kind = 'wall'; }
      const cf = (r - j.y) / RR;                                       // sol : cos θ = cf
      if (cf >= Math.cos(th0) - 1e-9) return { x, y, stop: true };
      if (cf > 0 && Math.acos(cf) < best) { best = Math.acos(cf); kind = 'floor'; }
      for (const o of obs) {                                           // autre bulle : |j + RR·u(θ) − o| = r + R(o)
        if (o === j) continue;
        const Ro = r + R(o), ddx = j.x - o.x, ddy = j.y - o.y, dd2 = ddx * ddx + ddy * ddy;
        if (dd2 > (RR + Ro) * (RR + Ro)) continue;
        const a = ddx * dir, c = (Ro * Ro - dd2 - RR * RR) / (2 * RR), rho = Math.hypot(a, ddy);
        if (rho < 1e-12 || Math.abs(c) > rho) continue;
        const phi = Math.atan2(a, ddy), al = Math.acos(c / rho);
        for (const t0 of [phi - al, phi + al]) for (const t of [t0 - 2 * Math.PI, t0, t0 + 2 * Math.PI]) {
          // un contact au point de départ (voisine déjà touchée) peut tomber un poil « avant » th0 par arrondi :
          // tolérance d'angle 1e-6, sinon la bulle roulerait à travers sa voisine
          if (t < th0 - 1e-6 || t > best) continue;
          if (a * Math.cos(t) - ddy * Math.sin(t) >= 0) continue;      // on s'en éloigne : pas un choc
          best = Math.max(t, th0); kind = 'disc'; hit = o;
        }
      }
      if (path) path.push([j.x + dir * RR * Math.sin((th0 + best) / 2), j.y + RR * Math.cos((th0 + best) / 2)]);
      x = j.x + dir * RR * Math.sin(best); y = j.y + RR * Math.cos(best);
      if (path) path.push([x, y]);
      if (kind === 'off') return { x, y, stop: false };
      if (kind !== 'disc') return { x, y, stop: true };
      if (hit.y < y - 1e-7 && dir * (x - hit.x) > 1e-7) { j = hit; continue; }   // passée par-dessus : elle roule encore
      return { x, y, stop: true };
    }
    return { x, y, stop: true };
  }
  // b tombe depuis (b.x, b.y) parmi les bulles obs (y = Infinity : versée par le haut)
  function fall(b, obs, path) {
    const r = R(b); let x = b.x, y = b.y;
    for (let g = 0; g < 40; g++) {
      let land = r, on = null;
      for (const o of obs) {
        const RR = r + R(o), dx = x - o.x;
        if (Math.abs(dx) >= RR - 1e-9) continue;
        const cy = o.y + Math.sqrt(RR * RR - dx * dx);
        if (cy <= y + 1e-6 && cy > land) { land = cy; on = o; }
      }
      y = land; if (path) path.push([x, y]);
      if (!on) break;
      const end = roll(b, x, y, on, obs, path); x = end.x; y = end.y;
      if (end.stop) break;
    }
    b.x = x; b.y = y;
    b.sup = obs.filter(o => o.y < y + r / 2 && Math.hypot(o.x - x, o.y - y) <= r + R(o) + 1e-5).map(o => o.id);
  }
  function pour(M, list) {                 // verse des bulles par le haut, à des places au hasard
    for (const b of list) { const r = R(b); b.x = r + random() * (P.w - 2 * r); b.y = Infinity; b.open = false; fall(b, M.bubbles, null); M.bubbles.push(b); }
  }
  // une bulle a éclaté : celles qu'elle soutenait (et ainsi de suite) retombent, de bas en haut. Les autres bulles
  // restent des obstacles là où elles sont ; on refait des passes tant que quelque chose bouge (une bulle bloquée
  // par une voisine qui est partie ensuite repart). Une bulle ne fait que descendre : ça s'arrête toujours.
  function settle(M, goneId, ev) {
    const moved = new Set([goneId]), list = new Set(), start = new Map(), paths = new Map();
    for (let pass = 0; pass < 30; pass++) {
      let any = false;
      for (const b of M.bubbles.slice().sort((a, c) => a.y - c.y)) {
        if (!list.has(b) && !b.sup.some(i => moved.has(i))) continue;
        if (!list.has(b)) { list.add(b); start.set(b, [b.x, b.y]); if (ev) paths.set(b, [[b.x, b.y]]); }
        const x0 = b.x, y0 = b.y;
        fall(b, M.bubbles.filter(o => o !== b), ev ? paths.get(b) : null);
        if (y0 - b.y > 1e-7 || Math.abs(x0 - b.x) > 1e-7) { moved.add(b.id); any = true; }
      }
      if (!any) break;
    }
    if (ev) for (const b of list) {
      const [x0, y0] = start.get(b);
      if (y0 - b.y > 1e-4 || Math.abs(x0 - b.x) > 1e-4) ev.push({ t: 'fall', bubble: b, path: paths.get(b), h: y0 - b.y });
    }
    openUp(M, ev);
  }
  function openUp(M, ev) { for (const b of M.bubbles) if (!b.open && b.y <= P.open + 1e-7) { b.open = true; if (ev) ev.push({ t: 'unveil', bubble: b }); } }

  /* ---------- lecture ---------- */
  const fronts = M => M.bubbles.flatMap(b => b.open ? b.stacks.filter(Boolean).map(st => st[0]) : []);
  const bedFor = (M, cat) => {
    let best = -1;
    M.slots.forEach((b, k) => { if (b && b.s === cat.s && b.cats.length < 3 && (best < 0 || b.cats.length > M.slots[best].cats.length)) best = k; });
    return best;
  };
  const freeCushion = M => M.cushions.indexOf(null);
  const where = (M, cat) => {
    const i = M.cushions.indexOf(cat); if (i >= 0) return { cushion: i };
    for (const b of M.bubbles) for (let p = 0; p < b.n; p++) { const st = b.stacks[p]; const d = st ? st.indexOf(cat) : -1; if (d >= 0) return { bubble: b, stack: st, spot: p, depth: d }; }
    return null;
  };

  // sorte du prochain lit : une sorte qui n'a pas déjà son lit, d'abord la plus présente sur les coussins,
  // puis la plus visible dans les bulles jouables
  function pickBedSort(M) {
    const left = {}, cu = {}, fr = {}, has = {};
    for (const b of M.bubbles) for (const st of b.stacks) if (st) st.forEach((c, d) => { left[c.s] = (left[c.s] || 0) + 1; if (!d && b.open) fr[c.s] = (fr[c.s] || 0) + 1; });
    for (const c of M.cushions) if (c) { left[c.s] = (left[c.s] || 0) + 1; cu[c.s] = (cu[c.s] || 0) + 1; }
    for (const b of M.slots) if (b) { left[b.s] = (left[b.s] || 0) - (3 - b.cats.length); has[b.s] = 1; }
    let best = null, score = -1;
    M.order.forEach((s, i) => {
      if (!(left[s] > 0)) return;
      const v = (has[s] ? 0 : 1e6) + (cu[s] || 0) * 1000 + (fr[s] || 0) * 10 + (M.order.length - i) * 0.01;
      if (v > score) { score = v; best = s; }
    });
    return best;
  }

  /* ---------- écriture ---------- */
  function take(M, cat, ev) {           // retire un chat de sa bulle (une bulle vide éclate, le tas se tasse) ou de son coussin
    const w = where(M, cat);
    if (w.cushion !== undefined) { M.cushions[w.cushion] = null; return; }
    const { bubble, stack, spot, depth } = w;
    stack.splice(depth, 1);
    if (!stack.length) bubble.stacks[spot] = null;
    else if (!depth && ev) ev.push({ t: 'reveal', cat: stack[0], bubble });
    if (bubble.stacks.every(st => !st)) {
      M.bubbles.splice(M.bubbles.indexOf(bubble), 1);
      if (ev) ev.push({ t: 'pop', bubble });
      settle(M, bubble.id, ev);
    }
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

  /* ---------- solveur : trouve-t-on encore une fin de partie ? ---------- */
  function clone(M) {
    return { order: M.order, total: M.total, done: M.done, nextId: M.nextId,
      bubbles: M.bubbles.map(b => ({ id: b.id, n: b.n, x: b.x, y: b.y, sup: b.sup, open: b.open, stacks: b.stacks.map(st => st && st.slice()) })),
      cushions: M.cushions.slice(), slots: M.slots.map(b => b && { id: b.id, s: b.s, cats: b.cats.slice() }) };
  }
  function key(M) {
    const bu = M.bubbles.map(b => b.id + '@' + Math.round(b.x * 1e3) + ',' + Math.round(b.y * 1e3) + ':' + b.stacks.map(st => st ? st.map(c => c.s).join('+') : '').join('/')).join(';');
    const cu = M.cushions.filter(Boolean).map(c => c.s).sort().join(',');
    const bd = M.slots.filter(Boolean).map(b => b.s + b.cats.length).sort().join(',');
    return bu + '|' + cu + '|' + bd;
  }
  // coups possibles (bulles jouables seulement) : vers un lit d'abord (ceux qui font éclater une bulle en tête),
  // puis vers un coussin (d'abord les sortes déjà sur les coussins) ; doublons évidents retirés
  function moves(M) {
    const bed = [], cu = [], seen = new Set(), free = freeCushion(M), onCu = {};
    for (const c of M.cushions) if (c) onCu[c.s] = (onCu[c.s] || 0) + 1;
    for (const b of M.bubbles) {
      if (!b.open) continue;
      const left = b.stacks.reduce((n, st) => n + (st ? st.length : 0), 0);
      for (const st of b.stacks) {
        if (!st) continue;
        const cat = st[0], k = bedFor(M, cat), sig = b.id + cat.s + '/' + (st[1] ? st[1].s : '');
        if (seen.has(sig)) continue; seen.add(sig);
        const pop = left === 1 ? 1 : 0;
        if (k >= 0) bed.push({ cat, dest: { bed: k }, v: pop });
        else if (free >= 0) cu.push({ cat, dest: { cushion: free }, v: (onCu[cat.s] || 0) * 2 + pop });
      }
    }
    bed.sort((a, b) => b.v - a.v); cu.sort((a, b) => b.v - a.v);
    return bed.concat(cu);
  }
  // recherche en profondeur + mémo des positions perdantes. Limite de nœuds : au-delà on répond « non »
  // (prudent : le chat gigote plutôt que de risquer de bloquer la partie).
  const stats = { overflow: 0, calls: 0, maxNodes: 0 };
  function search(M, ctx) {
    if (M.done === M.total) return true;
    if (++ctx.nodes > ctx.limit) { ctx.overflow = true; return false; }
    const k = key(M);
    if (ctx.failed.has(k)) return false;
    for (const mv of moves(M)) {
      const N = clone(M); apply(N, mv.cat, mv.dest, null);
      if (search(N, ctx)) { ctx.path.push(mv); return true; }
      if (ctx.overflow) return false;
    }
    ctx.failed.add(k);
    return false;
  }
  // { ok, move : premier coup d'une fin de partie trouvée } ; limit = nœuds au plus (au-delà : ok = false, prudent)
  function solve(M, limit = S.solver) {
    const ctx = { failed: new Set(), nodes: 0, overflow: false, limit, path: [] }, ok = search(M, ctx);
    stats.calls++; stats.maxNodes = Math.max(stats.maxNodes, ctx.nodes); if (ctx.overflow) stats.overflow++;
    return { ok, move: ok ? ctx.path[ctx.path.length - 1] || null : null };
  }
  const solvable = (M, limit) => solve(M, limit).ok;
  const safe = (M, cat, dest, limit) => { const N = clone(M); apply(N, cat, dest, null); return solvable(N, limit); };

  /* ---------- règles du jeu ---------- */
  // tape (ou glisser) sur un chat : où va-t-il ? Son lit s'il est là, sinon un coussin libre. null = aucun (il gigote).
  // Aucun coup légal n'est refusé : c'est à l'enfant de bien choisir (l'aide montre un bon coup).
  function route(M, cat) {
    const w = where(M, cat); if (!w || w.depth || (w.bubble && !w.bubble.open)) return null;
    const k = bedFor(M, cat); if (k >= 0) return { bed: k };
    if (w.cushion !== undefined) return null;
    const i = freeCushion(M);
    return i >= 0 ? { cushion: i } : null;
  }
  // tous les coups légaux (sans doublon retiré) : chats jouables vers leur lit ou un coussin, chats des coussins vers leur lit
  function legal(M) {
    const out = [];
    for (const c of fronts(M)) { const d = route(M, c); if (d) out.push({ cat: c, dest: d }); }
    for (const c of M.cushions) if (c) { const k = bedFor(M, c); if (k >= 0) out.push({ cat: c, dest: { bed: k } }); }
    return out;
  }
  // perdu : la partie n'est pas finie et plus aucun coup n'est possible (coussins pleins, aucun chat jouable n'a son lit)
  const stuck = M => M.done < M.total && !legal(M).length;
  // aide : le premier coup d'une fin de partie trouvée par le solveur. Partie devenue impossible : un chat qui a
  // son lit, sinon le premier coup légal (le jeu propose alors les coups de pouce).
  function hint(M) {
    const r = solve(M);
    if (r.ok && r.move) return { ...r.move, good: true };
    const mv = moves(M)[0] || legal(M)[0];
    return mv ? { cat: mv.cat, dest: mv.dest, good: false } : null;
  }
  // mode facile : une tape sur une bulle (ou sur un de ses chats) envoie toujours un chat utile
  function easy(M, bubble, cat) {
    const fr = bubble && bubble.open ? bubble.stacks.filter(Boolean).map(st => st[0]) : [];
    const list = cat ? [cat, ...fr.filter(c => c !== cat)] : fr;
    const ok = solvable(M), pass = (c, d) => !ok || safe(M, c, d);   // partie déjà impossible : un coup légal suffit
    for (const c of list) { const k = bedFor(M, c); if (k >= 0 && pass(c, { bed: k })) return { cat: c, dest: { bed: k } }; }
    const i = freeCushion(M);
    if (i >= 0) for (const c of list) if (pass(c, { cushion: i })) return { cat: c, dest: { cushion: i } };
    const h = hint(M); return h && { cat: h.cat, dest: h.dest };
  }
  // joue un coup ; si ensuite plus rien n'est possible, l'événement `lose` termine la liste
  function play(M, cat, dest) { const ev = []; apply(M, cat, dest, ev); if (stuck(M)) ev.push({ t: 'lose' }); return ev; }

  /* ---------- coups de pouce ----------
   * Chacun cherche un résultat encore gagnable (budget de solveur réduit, BOOST nœuds) ; s'il n'y en a pas (partie
   * déjà compromise), il accepte un résultat où l'on peut au moins jouer (alive) : c'est le sauvetage. Sinon null.
   * quick = sans solveur (test « ce coup de pouce débloquerait-il ? », rescue). */
  const BOOST = Math.round(S.solver / 4);
  const alive = M => M.done === M.total || legal(M).length > 0;
  const good = (N, quick) => (quick ? 1 : solvable(N, BOOST) ? 2 : alive(N) ? 1 : 0);
  // 🪄 un lit se remplit tout seul (coussins d'abord, puis chats jouables, puis cachés, puis dans la brume)
  function fill(M, quick) {
    const ks = M.slots.map((b, k) => k).filter(k => M.slots[k]).sort((a, b) => M.slots[b].cats.length - M.slots[a].cats.length);
    let best = -1, bv = 0;
    for (const k of ks) {
      const N = clone(M);
      plan(N, k).forEach(c => apply(N, c, { bed: k }, null));
      const v = alive(N) ? good(N, quick) : 0;
      if (v > bv) { bv = v; best = k; }
      if (v === 2 || (quick && v)) break;
    }
    if (best < 0) return null;
    const ev = []; for (const c of plan(M, best)) apply(M, c, { bed: best }, ev);
    return ev;
  }
  function plan(M, k) {                 // les chats qui manquent au lit k, dans l'ordre où on les prend
    const bed = M.slots[k], need = 3 - bed.cats.length, out = [], add = c => { if (c && c.s === bed.s && out.length < need && !out.includes(c)) out.push(c); };
    M.cushions.forEach(add);
    for (const open of [true, false]) for (const d of [0, 1]) for (const b of M.bubbles) if (b.open === open) for (const st of b.stacks) if (st) add(st[d]);
    return out;
  }
  // 🧹 les chats des coussins retournent dans les bulles jouables qui ont une place libre ; sinon une bulle neuve
  // est versée en haut du tas
  function broom(M, quick) {
    const cats = M.cushions.filter(Boolean);
    if (!cats.length) return null;
    let keep = null;
    for (let tries = 0; tries < (quick ? 1 : 12); tries++) {
      const N = clone(M), ev = [], rest = [];
      N.cushions = N.cushions.map(() => null);
      for (const c of shuffle(cats.slice())) {
        const spots = [];
        N.bubbles.forEach(b => { if (b.open) b.stacks.forEach((st, p) => { if (!st) spots.push([b, p]); }); });
        if (!spots.length) { rest.push(c); continue; }
        const [b, p] = spots[rnd(spots.length)]; b.stacks[p] = [c]; ev.push({ t: 'back', cat: c, bubble: b });
      }
      while (rest.length) {
        const part = rest.splice(0, 3), b = { id: N.nextId++, n: part.length, stacks: part.map(c => [c]) };
        pour(N, [b]); ev.push({ t: 'bubble', bubble: b });
        part.forEach(c => ev.push({ t: 'back', cat: c, bubble: b }));
      }
      openUp(N, null);
      const v = good(N, quick);
      if (v === 2 || quick) { Object.assign(M, N); return ev; }
      if (v && !keep) keep = [N, ev];
    }
    if (keep) { Object.assign(M, keep[0]); return keep[1]; }
    return null;
  }
  // 🔀 on mélange les chats des bulles jouables (les bulles gardent leur forme ; la brume ne change pas)
  function mix(M, quick) {
    const sig = X => X.bubbles.map(b => b.stacks.map(st => st ? st.map(c => c.id).join('+') : '').join('/')).join('|');
    const cats = M.bubbles.flatMap(b => b.open ? b.stacks.filter(Boolean).flat() : []);
    if (cats.length < 2) return null;
    const s0 = sig(M); let keep = null;
    for (let tries = 0; tries < 20; tries++) {
      const N = clone(M), pool = shuffle(cats.slice());
      N.bubbles.forEach(b => { if (b.open) b.stacks = b.stacks.map(st => st && st.map(() => pool.pop())); });
      if (sig(N) === s0 || !alive(N)) continue;
      if (quick || good(N) === 2) { Object.assign(M, N); return [{ t: 'mix' }]; }
      if (!keep) keep = N;
    }
    if (keep) { Object.assign(M, keep); return [{ t: 'mix' }]; }
    return null;
  }
  // partie bloquée : quels coups de pouce (parmi ceux qui restent, avail = { fill: n, … }) débloqueraient ?
  function rescue(M, avail) {
    const fn = { fill, broom, mix };
    return Object.keys(fn).filter(k => (avail ? avail[k] > 0 : true) && fn[k](clone(M), true));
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
    for (let attempt = 0; attempt < 300; attempt++) {
      const ns = range(L.sorts), sorts = pickSorts(ns), groups = L.cats / 3;
      const counts = sorts.map(() => 1);
      for (let g = ns; g < groups; g++) counts[rnd(ns)]++;
      let id = 0;
      const cats = shuffle(sorts.flatMap((s, i) => Array.from({ length: counts[i] * 3 }, () => ({ id: 'c' + id++, s }))));
      const nh = range(L.hidden), hidden = cats.slice(0, nh), front = cats.slice(nh), sizes = [];
      for (let left = front.length; left > 0;) { const n = Math.min(left, range(L.per)); sizes.push(n); left -= n; }
      const list = sizes.map((n, i) => ({ id: i + 1, n, stacks: front.splice(0, n).map(c => [c]) }));
      const stacks = shuffle(list.flatMap(b => b.stacks));
      if (nh > stacks.length) continue;
      hidden.forEach((c, i) => stacks[i].push(c));
      const M = { order: sorts, total: L.cats, done: 0, nextId: list.length + 1, bubbles: [],
        cushions: Array(S.cushions).fill(null), slots: Array(L.beds).fill(null) };
      pour(M, list); openUp(M, null);
      if (M.bubbles.filter(b => b.open).length < 3) continue;
      for (let k = 0; k < L.beds; k++) newBed(M, k, null);
      // un lit au moins doit avoir un chat jouable, et la partie doit être faisable
      if (!moves(M).some(m => m.dest.bed !== undefined) || !solvable(M)) continue;
      return M;
    }
    throw new Error('tirage impossible');
  }

  // générateur à graine (mulberry32) pour rejouer une partie à l'identique ; sans argument : retour à Math.random
  function setRandom(seed) {
    if (seed === undefined) { random = Math.random; return random; }
    let a = seed >>> 0;
    random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return random;
  }

  return { stats, setRandom, deal, route, legal, stuck, hint, easy, play, fill, broom, mix, rescue, solve, solvable, moves, fronts, bedFor, where, clone, pickBedSort, R };
})();
if (typeof module !== 'undefined') module.exports = Logic;
