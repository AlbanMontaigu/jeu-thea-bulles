/* Bulles de chats : MOTEUR (écrans, mise en page, vues, gestes, animations). Règles : logic.js. Données : content.js. */
gsap.registerPlugin(Draggable, MotionPathPlugin, Flip);
if (window.InertiaPlugin) gsap.registerPlugin(InertiaPlugin);

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const bedsEl = $('#beds'), cushionsEl = $('#cushions'), field = $('#field'), flyEl = $('#fly');
const FLY = 0.55, FULL = 1.15;          // durées : saut d'un chat, fête d'un lit plein

const state = {
  screen: 'menu', level: 1, M: null, scope: [],
  s: 50, ox: 0, oy: 0,                  // taille d'un chat (px) = unité du tas ; bord gauche et sol du bocal dans #field
  cats: new Map(), bubbles: new Map(), beds: new Map(),  // vues : id → élément(s)
  slotFree: [], busyUntil: 0, hintT: null, won: false,
  over: false, stuck: false,             // partie perdue (écran du dodo) ; bloquée mais un coup de pouce peut sauver
  left: {},                              // coups de pouce restants : { fill, broom, mix }
};
const T = () => gsap.globalTimeline.time();
const rnd = n => Math.floor(Math.random() * n);
const vm = () => Math.min(innerWidth, innerHeight) / 100;
const own = t => (state.scope.push(t), t);
const later = (s, fn) => own(gsap.delayedCall(s, fn));
function clearScope() { state.scope.forEach(t => t.kill()); state.scope = []; gsap.killTweensOf('.anchor, .cat, .skin, .bed, .pips i, #fly > *'); flyEl.innerHTML = ''; }

/* ---------- sons ---------- */
const SND = window.Howl ? {
  miaou: [1, 2, 3].map(i => new Howl({ src: [`sounds/miaou${i}.wav`], volume: 0.7 })),
  pop: new Howl({ src: ['sounds/pop.wav'], volume: 0.6 }),
  ronron: new Howl({ src: ['sounds/ronron.wav'], volume: 0.8 }),
  hop: new Howl({ src: ['sounds/hop.wav'], volume: 0.5 }),
  fete: new Howl({ src: ['sounds/fete.wav'], volume: 0.7 }),
} : null;
function sound(n) {
  if (!SND) return;
  const h = n === 'miaou' ? SND.miaou[rnd(3)] : SND[n], id = h.play();
  if (n === 'miaou' || n === 'pop' || n === 'hop') h.rate(0.9 + Math.random() * 0.25, id);
}

/* ---------- mode facile (bouton 🐣 de l'accueil, 2 tapes, retenu sur la tablette) ---------- */
const Mode = {
  easy: (() => { try { return localStorage.getItem('thea-bulles-facile') === '1'; } catch (e) { return false; } })(),
  set(v) { this.easy = !!v; try { localStorage.setItem('thea-bulles-facile', v ? '1' : '0'); } catch (e) { /* privé */ } $('#easy').classList.toggle('on', this.easy); },
};

/* ---------- mise en page ---------- */
// place de chaque chat dans une bulle (visuel seulement : la géométrie du tas, dans logic.js, ne change pas).
// Unité = taille de chat. Selon le nombre m de chats présents : case [centre x, centre y, largeur max, hauteur max] ;
// le chat y est dessiné aussi grand que ses proportions le permettent sans sortir du cercle de la bulle (donc jamais
// sur le chat d'une bulle voisine) : quand une bulle se vide, ceux qui restent prennent la place. 3 chats : trop
// serrés pour grossir, chacun dans un carré de 1, calé en bas (peut déborder un peu du cercle).
const PILE = SETTINGS.pile;
const CELL = {
  1: [[0, 0, 1.45, 1.45]],
  2: { 2: [[-.56, 0, 1.1, 1.4], [.56, 0, 1.1, 1.4]], 3: [[-.62, 0, 1.22, 1.5], [.62, 0, 1.22, 1.5]] },
  3: [[-.51, .34], [.51, .34], [0, -.68]],
};
// dessin du j-ième des m chats présents (sorte) dans une bulle à n places : { x (centre), y (bas), w, h }
const catFitMemo = {};
function catFit(n, m, j, sorte) {
  const key = [n, m, j, sorte].join(':'); if (catFitMemo[key]) return catFitMemo[key];
  const q = CHATS[sorte].w / CHATS[sorte].h;
  if (m === 3) { const c = CELL[3][j], h = Math.min(1, 1 / q); return (catFitMemo[key] = { x: c[0], y: c[1] + .5, w: h * q, h }); }
  const c = m === 1 ? CELL[1][0] : CELL[2][n][j], r = PILE.d[n] / 2;
  let lo = 0, hi = Math.min(c[3], c[2] / q);              // la plus grande hauteur dont le cadre tient dans le cercle
  for (let k = 0; k < 24; k++) { const h = (lo + hi) / 2; (Math.hypot(Math.abs(c[0]) + h * q / 2, Math.abs(c[1]) + h / 2) <= r ? lo = h : hi = h); }
  return (catFitMemo[key] = { x: c[0], y: c[1] + lo / 2, w: lo * q, h: lo });
}
// le bocal (PILE.w tailles de chat de large) remplit la zone : la ligne des bulles jouables (PILE.open) + une
// grosse bulle + un peu de brume doivent tenir en hauteur. Au-dessus, le reste du tas (voilé) sort de l'écran.
function layout() {
  const play = $('.play'), W = play.clientWidth, v = vm(), L = LEVELS[state.level], land = innerWidth > innerHeight;
  const cu = land ? 13 * v : Math.max(12.4 * v, Math.min(14 * v, (W - 6 * 2 * v) / 5));
  const WB = land ? W - cu - 5 * v : W;                     // paysage : les lits au-dessus du tas, pas des coussins
  const bw = Math.min((land ? 23 : 25) * v, (WB - (L.beds + 1) * 3 * v) / L.beds);
  play.style.setProperty('--bw', bw + 'px'); play.style.setProperty('--cu', cu + 'px');
  const fw = field.clientWidth, fh = field.clientHeight;
  const s = state.s = Math.min(17 * v, (fw - 2 * v) / PILE.w, (fh - 1.4 * v) / (PILE.open + PILE.d[3] / 2 + .9));
  state.ox = (fw - PILE.w * s) / 2; state.oy = fh - .8 * v;
  // fondu du haut du tas : de transparent (bord du champ) à opaque juste au-dessus des bulles jouables les plus hautes
  field.style.setProperty('--fade', Math.max(6 * v, state.oy - (PILE.open + PILE.d[3] / 2 + .05) * s) + 'px');
  if (state.M) state.M.bubbles.forEach(b => placeBubble(b, false));
}
const X = x => state.ox + x * state.s, Y = y => state.oy - y * state.s;

/* ---------- vues ---------- */
function catView(cat) {
  let el = state.cats.get(cat.id);
  if (el) return el;
  el = document.createElement('div'); el.className = 'cat'; el.dataset.id = cat.id; el.dataset.s = cat.s;
  el.innerHTML = `<img src="art/chats/${cat.s}.webp" alt="" draggable="false">`;
  state.cats.set(cat.id, el);
  el._drag = Draggable.create(el, {
    type: 'x,y', minimumMovement: 8, zIndexBoost: false,
    onPress() { gsap.to(el, { scale: 1.08, duration: .1 }); const a = el.closest('.anchor'); if (a) a.style.zIndex = 5; },
    onRelease() { gsap.to(el, { scale: 1, duration: .15 }); const a = el.closest('.anchor'); if (a) a.style.zIndex = ''; },
    onClick() { tapCat(cat); },
    onDragEnd() { dropCat(cat, this.pointerX, this.pointerY); },
  })[0];
  return el;
}
// flottement sans fin d'une décoration : propriété CSS `translate` animée par le navigateur (Web Animations), jouée sur
// le GPU sans repeindre ni occuper le JS ; indépendante du `transform` que GSAP pose (écrasement, chute). Un flottement
// GSAP sans fin faisait repeindre tout le tas à chaque image (FRAMEWORK § 17). Meurt avec l'élément.
function float(el, dx, dy, dur, delay) {
  return el.animate({ translate: ['0px 0px', dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px'] },
    { duration: dur * 1000, delay: delay * 1000, iterations: Infinity, direction: 'alternate', easing: 'cubic-bezier(.37,0,.63,1)', fill: 'backwards' });
}
function bubbleView(b) {
  let a = state.bubbles.get(b.id);
  if (a) return a;
  a = document.createElement('div'); a.className = 'anchor';
  a.innerHTML = '<div class="skin"></div><div class="gloss"></div><div class="fog"></div><i class="spark">' + ART.star() + '</i>';
  a.querySelector('.spark').style.animationDelay = -(Math.random() * 4.6).toFixed(2) + 's';
  a.querySelector('.skin').addEventListener('pointerdown', () => tapBubble(b.id));
  field.appendChild(a); state.bubbles.set(b.id, a);
  float(a, (Math.random() - .5) * .5 * vm(), (0.4 + Math.random() * .3) * vm(), 2.2 + Math.random() * 1.6, Math.random());
  return a;
}
// pose la bulle (sauf cats = chats seulement) et ses chats à leur place (anim = en douceur) ; voilée si pas jouable
function placeBubble(b, anim, catsOnly) {
  const a = bubbleView(b), s = state.s;
  if (!catsOnly) {
    if (a._fall) a._fall.kill();
    a.style.left = X(b.x) + 'px'; a.style.top = Y(b.y) + 'px';
    a.classList.toggle('veil', !b.open);
    const D = PILE.d[b.n] * s;
    for (const k of ['.skin', '.gloss', '.fog']) gsap.set(a.querySelector(k), { width: D, height: D, left: -D / 2, top: -D / 2 });
    gsap.set(a.querySelector('.spark'), { left: D * .3, top: -D * .3 });        // sur le bord, en haut à droite
    gsap.set(a.querySelector('.fog'), { opacity: b.open ? 0 : 1, scale: 1 });
  }
  const go = (el, v) => (anim ? gsap.to(el, { ...v, duration: .4, ease: 'back.out(1.6)' }) : gsap.set(el, v));
  const occ = b.stacks.map((st, i) => (st ? i : -1)).filter(i => i >= 0);
  b.stacks.forEach((st, i) => {
    if (!st) return;
    const j = occ.indexOf(i);
    st.forEach((cat, depth) => {
      const el = catView(cat);
      if (el.parentNode !== a) a.appendChild(el);
      el.classList.toggle('back', depth > 0);
      el._drag[depth || !b.open ? 'disable' : 'enable']();
      // cadre (cible ≥ 1 taille de chat) ; l'image y est en « contain », calée en bas : son dessin = f.w × f.h
      const f = catFit(b.n, occ.length, j, cat.s), k = depth ? .8 : 1, w = Math.max(f.w, 1) * k * s, h = Math.max(f.h, 1) * k * s;
      go(el, { left: (f.x - (depth ? .18 : 0)) * s - w / 2, top: (f.y - (depth ? .2 : 0)) * s - h, width: w, height: h, x: 0, y: 0 });
    });
  });
}
function bedView(bed) { return state.beds.get(bed.id); }
// les pastilles de la carte s'allument une par une (une par chat arrivé dans le panier)
function pips(v) {
  const n = v.places.filter(p => p.querySelector('.cat')).length;
  v.pips.forEach((p, i) => { if (i < n && !p.classList.contains('on')) { p.classList.add('on'); gsap.fromTo(p, { scale: 2 }, { scale: 1, duration: .45, ease: 'back.out(3)' }); } });
}
function makeBed(bed, k, at) {
  const slot = bedsEl.children[k], el = document.createElement('div'), h = CHATS[bed.s].head, c = CHATS[bed.s];
  el.className = 'bed'; el.dataset.s = bed.s;
  el.innerHTML = ART.bedBack() + '<div class="place"></div><div class="place"></div><div class="place"></div>' + ART.bedFront() + '<div class="tag"><div class="face"></div><div class="pips"><i></i><i></i><i></i></div></div>';
  // étiquette : la tête de la sorte attendue (zoom sur l'image)
  const tag = el.querySelector('.face'), Tg = 7.6, Z = 1 / h.d;
  tag.style.backgroundImage = `url(art/chats/${bed.s}.webp)`;
  tag.style.backgroundSize = `${Z * Tg}vmin auto`;
  tag.style.backgroundPosition = `${Tg / 2 - h.x * Z * Tg}vmin ${Tg / 2 - h.y * Z * Tg * c.h / c.w}vmin`;
  slot.appendChild(el);
  const v = { el, places: [...el.querySelectorAll('.place')], pips: [...el.querySelectorAll('.pips i')], readyAt: at + .35, lastLand: 0 };
  state.beds.set(bed.id, v);
  gsap.set(el, { scale: 0, opacity: 0, transformOrigin: '50% 80%' });
  later(Math.max(0, at - T()), () => gsap.to(el, { scale: 1, opacity: 1, duration: .45, ease: 'back.out(2)' }));
  return v;
}

/* ---------- un chat saute (arc MotionPath) vers une place ---------- */
function lift(el) {                      // sort le chat de son conteneur, au même endroit à l'écran
  gsap.killTweensOf(el); gsap.set(el, { scale: 1, rotation: 0 }); el.classList.remove('hint');
  const r = el.getBoundingClientRect();
  flyEl.appendChild(el); el.classList.remove('back');
  gsap.set(el, { x: 0, y: 0, left: r.left, top: r.top, width: r.width, height: r.height });
}
function jump(cat, delay, target, onLand) {
  const el = catView(cat);
  el._drag.disable(); lift(el);
  gsap.fromTo(el, { scale: 1 }, { scale: 1.15, duration: .12, yoyo: true, repeat: 1 });
  later(delay, () => {
    const tEl = target(), r = tEl.getBoundingClientRect(), x0 = parseFloat(el.style.left), y0 = parseFloat(el.style.top);
    const dx = r.left - x0, dy = r.top - y0, up = Math.min(0, dy) - 9 * vm();
    sound('hop'); el.classList.add('flying'); let last = 0;
    gsap.to(el, { scale: 1.35, duration: FLY / 2, ease: 'sine.out', yoyo: true, repeat: 1, overwrite: 'auto' });   // grossit en plein vol
    gsap.to(el, { duration: FLY, ease: 'power1.inOut', width: r.width, height: r.height,
      onUpdate() { const t = T(); if (t - last > .02) { last = t; trail(el); } },
      motionPath: { path: [{ x: 0, y: 0 }, { x: dx * .5, y: up }, { x: dx, y: dy }], curviness: 1.1 },
      onComplete() {
        el.classList.remove('flying'); tEl.appendChild(el); gsap.set(el, { clearProps: 'all' });
        gsap.fromTo(el, { scaleY: .8, scaleX: 1.15 }, { scaleX: 1, scaleY: 1, duration: .35, ease: 'elastic.out(1, .5)', transformOrigin: '50% 100%' });
        if (onLand) onLand();
      } });
  });
}

// une perle de lumière laissée derrière le chat qui vole (et parfois une étincelle)
function trail(el) {
  const r = el.getBoundingClientRect(), d = document.createElement('div'), st = Math.random() < .3;
  d.className = st ? 'star' : 'trail'; if (st) d.innerHTML = ART.star(); flyEl.prepend(d);
  gsap.set(d, { left: r.left + r.width / 2 + (Math.random() - .5) * r.width * .3, top: r.top + r.height * .55 + (Math.random() - .5) * r.height * .3, xPercent: -50, yPercent: -50 });
  gsap.to(d, { scale: .15, opacity: 0, rotation: st ? 90 : 0, duration: .6, ease: 'power1.in', onComplete: () => d.remove() });
}
// fête légère : étincelles qui jaillissent d'un point
function sparkles(cx, cy, n, R) {
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'), ang = Math.random() * Math.PI * 2, dist = R * (.6 + Math.random() * .7);
    d.className = 'star'; d.innerHTML = ART.star(); flyEl.appendChild(d);
    gsap.set(d, { left: cx, top: cy, xPercent: -50, yPercent: -50, scale: .3 });
    gsap.to(d, { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, scale: .6 + Math.random() * .7, rotation: 180, duration: .7, ease: 'power2.out' });
    gsap.to(d, { opacity: 0, duration: .35, delay: .4, onComplete: () => d.remove() });
  }
}

/* ---------- jouer les événements d'un coup (logic.js) ---------- */
// un chat quitte sa bulle : ceux qui restent s'installent plus grand (si la bulle n'a pas éclaté)
function roomy(cat) {
  const a = catView(cat).closest('.anchor'); if (!a) return;
  const b = state.M.bubbles.find(o => state.bubbles.get(o.id) === a);
  if (b) later(.12, () => { if (state.M.bubbles.includes(b)) placeBubble(b, true, true); });
}
function run(ev) {
  const now = T(), fallEnd = new Map(); let end = now, nf = 0;
  for (const e of ev) {
    if (e.t === 'bed' || e.t === 'cushion') roomy(e.cat);
    if (e.t === 'bed' || e.t === 'jump') {
      const v = bedView(e.bed), start = Math.max(now + (e.t === 'jump' ? .1 : 0), v.readyAt), land = start + FLY;
      v.lastLand = Math.max(v.lastLand, land); end = Math.max(end, land);
      const cat = e.cat;
      jump(cat, start - now, () => v.places[e.place], () => { sound('miaou'); pips(v); });
    } else if (e.t === 'cushion') {
      const el = catView(e.cat);
      jump(e.cat, 0, () => cushionsEl.children[e.i], () => el._drag.enable());
      end = Math.max(end, now + FLY);
    } else if (e.t === 'reveal') {
      placeBubble(e.bubble, true, true);
    } else if (e.t === 'pop') {
      popBubble(e.bubble.id);
    } else if (e.t === 'fall') {             // le tas s'éboule dans le trou (de bas en haut, un peu décalé)
      const t1 = fallBubble(e, now + .18 + nf++ * .05);
      fallEnd.set(e.bubble.id, t1); end = Math.max(end, t1);
    } else if (e.t === 'unveil') {           // la bulle entre dans la zone : la brume se dissipe, les chats apparaissent
      const t1 = fallEnd.get(e.bubble.id) || now;
      later(t1 - now, () => unveil(e.bubble)); end = Math.max(end, t1 + .5);
    } else if (e.t === 'full') {
      const v = bedView(e.bed), t0 = Math.max(now, v.lastLand) + .05;
      later(t0 - now, () => fullBed(e.bed, v));
      state.slotFree[e.k] = t0 + FULL; end = Math.max(end, t0 + FULL);
    } else if (e.t === 'newbed') {
      makeBed(e.bed, e.k, Math.max(now, state.slotFree[e.k] || 0));
    } else if (e.t === 'win') {
      state.won = true; armHint(); later(end - now + .3, fete);
    } else if (e.t === 'lose') {
      later(end - now + .4, blocked);
    }
  }
  state.busyUntil = Math.max(state.busyUntil, end);
  cushionWarn();
}
// le dernier coussin libre clignote doucement (signal discret : bientôt plus de place)
function cushionWarn() {
  const M = state.M, free = M ? M.cushions.map((c, i) => (c ? -1 : i)).filter(i => i >= 0) : [];
  [...cushionsEl.children].forEach((el, i) => el.classList.toggle('last', free.length === 1 && free[0] === i));
}
// plus aucun coup : si un coup de pouce qui reste peut débloquer, ses boutons pulsent (sauvetage) ; sinon, le dodo
function blocked() {
  if (state.screen !== 'play' || state.won || !Logic.stuck(state.M)) return;
  const can = Logic.rescue(state.M, state.left);
  state.stuck = can.length > 0;
  if (state.stuck) { boostButtons(can); armHint(); return; }
  state.over = true; aide.stop(); boostButtons([]);
  later(.6, dodo);
}
// boutons des coups de pouce : éteints quand il n'en reste plus ; ceux de la liste « sauve » pulsent
function boostButtons(save) {
  for (const k of ['fill', 'broom', 'mix']) {
    const b = $('#b-' + k);
    b.classList.toggle('spent', !(state.left[k] > 0));
    b.classList.toggle('rescue', !!save && save.includes(k));
  }
}
function popBubble(id) {
  const a = state.bubbles.get(id); if (!a) return;
  state.bubbles.delete(id);
  const r = a.querySelector('.skin').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  sound('pop');
  const ring = document.createElement('div'); ring.className = 'ring'; flyEl.appendChild(ring);
  gsap.set(ring, { left: cx, top: cy, width: r.width, height: r.height, xPercent: -50, yPercent: -50 });
  gsap.to(ring, { scale: 1.6, opacity: 0, duration: .5, ease: 'power2.out', onComplete: () => ring.remove() });
  for (let i = 0; i < 14; i++) {
    const d = document.createElement('div'), ang = i / 14 * Math.PI * 2 + Math.random() * .3, k = .55 + Math.random() * .4;
    d.className = 'drop ' + ['', 'pk', 'yl'][i % 3]; flyEl.appendChild(d);
    gsap.set(d, { left: cx + Math.cos(ang) * r.width * .4, top: cy + Math.sin(ang) * r.width * .4, xPercent: -50, yPercent: -50 });
    gsap.to(d, { x: Math.cos(ang) * r.width * k, y: Math.sin(ang) * r.width * k + 5 * vm(), opacity: 0, scale: .3, duration: .7, ease: 'power2.out', onComplete: () => d.remove() });
  }
  sparkles(cx, cy, 6, r.width * .7);
  for (let i = 0; i < 4; i++) {
    const m = document.createElement('div'), w = (2 + Math.random() * 3) * vm(); m.className = 'mini'; flyEl.appendChild(m);
    gsap.set(m, { left: cx + (Math.random() - .5) * r.width * .6, top: cy + (Math.random() - .2) * r.height * .4, width: w, height: w, xPercent: -50, yPercent: -50, scale: .2 });
    gsap.to(m, { scale: 1, y: -(10 + Math.random() * 10) * vm(), x: (Math.random() - .5) * 8 * vm(), duration: 1.4 + Math.random() * .6, ease: 'sine.out' });
    gsap.to(m, { opacity: 0, duration: .3, delay: 1.3, onComplete: () => m.remove() });
  }
  gsap.to(a.querySelectorAll('.skin, .gloss, .fog, .spark'), { scale: 1.35, opacity: 0, duration: .22, ease: 'power2.out', onComplete: () => a.remove() });
}
// chute le long du chemin calculé par logic.js (tout droit, roulement sur une voisine…), puis petit rebond
function fallBubble(e, at) {
  const a = state.bubbles.get(e.bubble.id); if (!a) return at;
  const dur = .3 + .2 * Math.sqrt(Math.max(.1, e.h)), D = PILE.d[e.bubble.n] * state.s;
  later(at - T(), () => {
    if (a._fall) a._fall.kill();
    const pts = [{ left: parseFloat(a.style.left), top: parseFloat(a.style.top) }];
    for (const [x, y] of e.path.slice(1)) {        // points du chemin, sans les doublons (une passe de tassement par point)
      const p = { left: X(x), top: Y(y) }, q = pts[pts.length - 1];
      if (Math.hypot(p.left - q.left, p.top - q.top) > 1) pts.push(p);
    }
    const end = { left: X(e.bubble.x) + 'px', top: Y(e.bubble.y) + 'px' };
    if (pts.length < 2) return gsap.set(a, end);
    a._fall = own(gsap.to(a, { motionPath: { path: pts, curviness: .6 }, duration: dur, ease: 'power2.in', onComplete() {
      a._fall = null; gsap.set(a, end);
      gsap.fromTo(a, { scaleX: 1.08, scaleY: .9 }, { scaleX: 1, scaleY: 1, duration: .5, ease: 'elastic.out(1, .4)', transformOrigin: `0px ${D / 2}px` });
    } }));
  });
  return at + dur + .1;
}
function unveil(b) {
  const a = state.bubbles.get(b.id);
  if (!a || !a.classList.contains('veil') || !state.M.bubbles.includes(b)) return;
  a.classList.remove('veil'); placeBubble(b, false, true);
  gsap.to(a.querySelector('.fog'), { opacity: 0, scale: 1.25, duration: .7, ease: 'power1.out' });
  gsap.fromTo(a.querySelectorAll('.cat'), { scale: 0 }, { scale: 1, duration: .45, delay: .15, ease: 'back.out(2.2)', stagger: .07 });
}
function fullBed(bed, v) {
  sound('ronron');
  v.el.classList.add('glow');
  const r = v.el.getBoundingClientRect();
  sparkles(r.left + r.width / 2, r.top + r.height * .4, 8, r.width * .6);
  for (let i = 0; i < 4; i++) {
    const h = document.createElement('div'); h.className = 'heart'; h.innerHTML = ART.heart(); flyEl.appendChild(h);
    gsap.set(h, { left: r.left + r.width * (.2 + .2 * i), top: r.top + r.height * .3, xPercent: -50, scale: .3 });
    gsap.to(h, { y: -9 * vm() - rnd(4) * vm(), scale: 1, opacity: 0, duration: 1, delay: i * .08, ease: 'power1.out', onComplete: () => h.remove() });
  }
  const tl = gsap.timeline();
  tl.to(v.el.querySelectorAll('.cat'), { y: -1.5 * vm(), duration: .15, yoyo: true, repeat: 3, stagger: .05 })
    .to(v.el, { scale: 1.12, duration: .2, ease: 'power1.out' }, 0)
    .to(v.el, { y: -16 * vm(), opacity: 0, scale: .7, duration: .45, ease: 'power2.in' }, .6)
    .call(() => { v.el.remove(); bed.cats.forEach(c => { const el = state.cats.get(c.id); if (el) el._drag.kill(); state.cats.delete(c.id); }); state.beds.delete(bed.id); });
  own(tl);
}

/* ---------- gestes ---------- */
function bubbleOf(cat) { const w = Logic.where(state.M, cat); return w && w.bubble; }
function act(cat, dest) { armHint(); run(Logic.play(state.M, cat, dest)); }
function wiggle(el) {
  gsap.fromTo(el, { rotation: 0 }, { keyframes: { rotation: [0, -12, 12, -8, 8, 0] }, duration: .45, ease: 'none' });
}
// l'aide ne vient jamais seule : seul le bouton 👆 bouge ; partie bloquée : les coups de pouce qui sauvent pulsent déjà
function refuse(el) { wiggle(el); armHint(); if (state.stuck) gsap.fromTo('.round.rescue', { scale: 1 }, { scale: 1.25, duration: .2, yoyo: true, repeat: 1 }); else aide.nudge(); }
function tapCat(cat) {
  if (state.screen !== 'play' || state.over) return;
  const M = state.M, el = catView(cat), w = Logic.where(M, cat);
  if (!w || w.depth) return;
  if (Mode.easy && w.bubble) { const mv = Logic.easy(M, w.bubble, cat); return mv ? act(mv.cat, mv.dest) : refuse(el); }
  const d = Logic.route(M, cat);
  d ? act(cat, d) : refuse(el);
}
function tapBubble(id) {
  if (state.screen !== 'play' || state.over) return;
  const b = state.M.bubbles.find(x => x.id === id), a = state.bubbles.get(id); if (!b || !b.open) return;
  gsap.fromTo(a.querySelector('.skin'), { scale: .94 }, { scale: 1, duration: .3, ease: 'back.out(3)' });
  if (!Mode.easy) return armHint();
  const mv = Logic.easy(state.M, b); mv ? act(mv.cat, mv.dest) : refuse(a.querySelector('.skin'));
}
// glisser : lâché sur le lit de sa sorte → il y va ; sur les coussins → mis de côté (si permis) ; sinon il revient
function dropCat(cat, px, py) {
  const M = state.M, el = catView(cat), w = Logic.where(M, cat);
  const back = () => gsap.to(el, { x: 0, y: 0, duration: .35, ease: 'back.out(1.5)' });
  if (!w || w.depth) return back();
  const hit = node => { const r = node.getBoundingClientRect(); return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom; };
  const k = [...bedsEl.children].findIndex(hit);
  if (k >= 0) {
    const bed = M.slots[k];
    if (bed && bed.s === cat.s && bed.cats.length < 3 && T() >= (bedView(bed) || {}).readyAt) return act(cat, { bed: k });
    back(); return refuse(el);                                   // mauvais lit : il revient en gigotant
  }
  if (hit(cushionsEl) && w.bubble) {
    const d = Logic.route(M, cat);
    if (d) return act(cat, d);
  }
  back(); armHint();
}

/* ---------- aide : seulement sur le bouton 👆 (kit) ; un chat qui a son lit pulse, jusqu'au prochain geste ----------
   Sans rien faire pendant SETTINGS.hint s, seul le bouton d'aide bouge. */
const aide = window.TheaKit && TheaKit.help ? TheaKit.help({ into: $('.side .boost'), idle: SETTINGS.hint, onAsk: () => hint() })
  : { arm() {}, stop() {}, nudge() {} };
aide.button && $('.side .boost').prepend(aide.button);
function armHint() { if (state.hintT) state.hintT.kill(); state.hintT = null; if (state.screen === 'play' && !state.won && !state.over) aide.arm(); else aide.stop(); }
// l'aide suit le solveur : un coup qui garde la partie gagnable (s'il en reste un). Bloquée : les coups de pouce qui sauvent.
function hint() {
  if (state.screen !== 'play' || state.won || state.over) return;
  if (state.stuck && window.TheaKit && TheaKit.show && $('.round.rescue')) TheaKit.show({ on: [$('.round.rescue')], tap: $('.round.rescue'), pad: 1 });
  if (state.stuck) return gsap.fromTo('.round.rescue', { scale: 1 }, { scale: 1.3, duration: .35, yoyo: true, repeat: 3, ease: 'sine.inOut' });
  const mv = Logic.hint(state.M);
  if (state.hintT) state.hintT.kill(); state.hintT = later(4.6, hint);   // l'aide demandée reste jusqu'au prochain geste
  if (!mv) return;
  const el = catView(mv.cat); el.classList.add('hint');
  gsap.fromTo(el, { scale: 1 }, { scale: 1.18, duration: .4, yoyo: true, repeat: 5, ease: 'sine.inOut', onComplete: () => el.classList.remove('hint') });
  const v = mv.dest.bed !== undefined && bedView(state.M.slots[mv.dest.bed]);
  if (v) gsap.fromTo(v.el.querySelector('.tag'), { scale: 1 }, { scale: 1.25, duration: .4, yoyo: true, repeat: 5, ease: 'sine.inOut' });
  // projecteur sur le chat à taper (et son lit) + main qui tape (Alban, 07/12/2026 : l'aide doit se voir)
  if (window.TheaKit && TheaKit.show && !TheaKit.showing()) TheaKit.show({ on: v ? [el, v.el] : [el], tap: el, pad: 1.5 });
}

/* ---------- coups de pouce ---------- */
// chaque coup de pouce sert SETTINGS.boosts fois par partie (sinon on ne pourrait jamais perdre)
function boost(kind, btn) {
  if (state.screen !== 'play' || state.won || state.over) return;
  gsap.fromTo(btn, { scale: .85 }, { scale: 1, duration: .3, ease: 'back.out(3)' });
  if (T() < state.busyUntil || !(state.left[kind] > 0)) return wiggle(btn);
  const M = state.M;
  if (kind === 'fill') { const ev = Logic.fill(M); if (!ev) return wiggle(btn); used(kind); armHint(); if (Logic.stuck(M)) ev.push({ t: 'lose' }); return run(ev); }
  // vider / mélanger : les chats changent de place → Flip
  const els = [...state.cats.values()].filter(el => !el.closest('.bed'));
  const fs = Flip.getState(els, { props: 'opacity' });
  const ev = kind === 'broom' ? Logic.broom(M) : Logic.mix(M);
  if (!ev) return wiggle(btn);
  used(kind);
  for (const [id, a] of state.bubbles) if (!M.bubbles.some(b => b.id === id)) { a.remove(); state.bubbles.delete(id); }
  M.bubbles.forEach(b => placeBubble(b, false));
  sound('hop'); armHint();
  Flip.from(fs, { duration: .7, ease: 'power2.inOut', absolute: true, stagger: .03 });
  state.busyUntil = T() + .9; cushionWarn();
  if (Logic.stuck(M)) later(1, blocked);
}
function used(kind) {
  state.left[kind]--; state.stuck = false; boostButtons([]);
}

/* ---------- écrans ---------- */
function setScreen(s) { state.screen = s; document.body.dataset.screen = s; for (const k of ['menu', 'end', 'lose']) $('#' + k).classList.toggle('hidden', s !== k); }
function levelCards(box, small) {
  box.innerHTML = '';
  [['dino', 1], ['licorne', 2], ['magicien', 3]].forEach(([c, n]) => {
    const b = document.createElement('button'); b.className = 'level'; b.dataset.n = n; b.setAttribute('aria-label', 'Niveau ' + n);
    b.innerHTML = `<div class="ball"><div class="skin"></div><img src="art/chats/${c}.webp" alt=""><div class="gloss"></div><i class="spark">${ART.star()}</i><i class="spark">${ART.star()}</i></div><div class="dots">${'<i></i>'.repeat(n)}</div>`;
    b.onclick = () => { gsap.fromTo(b, { scale: .9 }, { scale: 1, duration: .3, ease: 'back.out(3)' }); start(n); };
    box.appendChild(b);
    if (!small) float(b.querySelector('.ball'), 0, -1.2 * vm(), 1.8 + n * .3, 0);
  });
}
function reset() {
  clearScope(); state.won = state.over = state.stuck = false; state.busyUntil = 0; state.slotFree = []; aide.stop();
  state.left = { fill: SETTINGS.boosts, broom: SETTINGS.boosts, mix: SETTINGS.boosts }; boostButtons([]);
  field.innerHTML = ''; bedsEl.innerHTML = ''; cushionsEl.innerHTML = '';
  state.cats.forEach(el => el._drag && el._drag.kill());
  state.cats.clear(); state.bubbles.clear(); state.beds.clear();
}
function menu() { reset(); state.M = null; setScreen('menu'); }
function start(n) {
  reset(); state.level = LEVELS[n] ? +n : 1;
  const L = LEVELS[state.level], M = state.M = Logic.deal(L);
  setScreen('play');
  for (let k = 0; k < L.beds; k++) { const s = document.createElement('div'); s.className = 'slot'; bedsEl.appendChild(s); }
  for (let i = 0; i < SETTINGS.cushions; i++) { const c = document.createElement('div'); c.className = 'cushion'; c.innerHTML = ART.cushion(); cushionsEl.appendChild(c); }
  layout();
  M.slots.forEach((bed, k) => bed && makeBed(bed, k, T() + .1 + k * .12));
  // le tas se verse : les bulles tombent du haut, les plus basses d'abord
  const fh = field.clientHeight;
  M.bubbles.slice().sort((a, b) => a.y - b.y).forEach((b, i) => {
    placeBubble(b, false);
    const a = state.bubbles.get(b.id), d = .1 + Math.min(i, 14) * .05;
    own(gsap.from(a, { top: Y(b.y) - fh - 20 * vm(), duration: .6, delay: d, ease: 'power2.in' }));
    later(d + .6, () => gsap.fromTo(a, { scaleX: 1.08, scaleY: .9 }, { scaleX: 1, scaleY: 1, duration: .5, ease: 'elastic.out(1, .4)', transformOrigin: `0px ${PILE.d[b.n] * state.s / 2}px` }));
    state.busyUntil = Math.max(state.busyUntil, T() + d + .8);
  });
  armHint();
}
// perdu (aucun coup, aucun sauvetage) : pas de punition. Le tas s'efface doucement, un chaton s'endort sur son
// coussin, ronron tout bas, et un gros ▶️ relance une partie neuve du même niveau.
function dodo() {
  if (state.screen !== 'play') return;
  if (SND) { const id = SND.ronron.play(); SND.ronron.volume(.35, id); }
  gsap.to('.field, .beds, .cushions', { opacity: 0, duration: .8, ease: 'sine.in', onComplete: () => {
    gsap.set('.field, .beds, .cushions', { clearProps: 'opacity' });
    setScreen('lose');
    gsap.from('#lose .dodo', { scale: .4, opacity: 0, duration: .7, ease: 'back.out(1.6)' });
    gsap.from('#retry', { scale: 0, duration: .5, delay: .5, ease: 'back.out(2)' });
  } });
}
function fete() {
  sound('fete');
  const burst = (x, a) => window.confetti && confetti({ particleCount: 90, spread: 75, angle: a, origin: { x, y: 0.75 }, disableForReducedMotion: false });
  burst(.2, 60); burst(.8, 120); later(.5, () => burst(.5, 90));
  later(2.2, () => { setScreen('end'); gsap.from('#again', { scale: 0, duration: .5, ease: 'back.out(2)' }); });
}
// décor : ciel du soir peint (art.js) + étoiles qui scintillent dans le haut
(function sky() {
  const el = $('#sky'); el.innerHTML = ART.sky();
  for (let i = 0; i < 26; i++) {
    const d = document.createElement('i'), big = i < 10;
    d.className = big ? 'tw' : 'dot'; if (big) { d.innerHTML = ART.star(); d.style.animationDelay = -(Math.random() * 3.6).toFixed(2) + 's'; }
    d.style.left = (Math.random() * 100).toFixed(1) + '%'; d.style.top = (Math.random() * (big ? 40 : 50)).toFixed(1) + '%';
    el.appendChild(d);
  }
})();
$('#again').innerHTML = ART.play();
$('#again').onclick = () => start(state.level);
$('#retry').innerHTML = ART.play();
$('#retry').onclick = () => start(state.level);          // partie neuve, même niveau (comme ▶️ de la fin)
float($('#lose .dodo img'), 0, -1.5 * vm(), 2.4, 0);
levelCards($('#menu .levels')); levelCards($('#end .levels'), true); levelCards($('#lose .levels'), true);
$('#b-fill').onclick = e => boost('fill', e.currentTarget);
$('#b-broom').onclick = e => boost('broom', e.currentTarget);
$('#b-mix').onclick = e => boost('mix', e.currentTarget);
let easyArmed = null;
$('#easy').onclick = e => {
  const b = e.currentTarget, disarm = () => { if (easyArmed) easyArmed.kill(); easyArmed = null; b.classList.remove('armed'); };
  if (easyArmed) { disarm(); Mode.set(!Mode.easy); gsap.fromTo(b, { scale: .8 }, { scale: 1, duration: .3, ease: 'back.out(3)' }); return; }
  b.classList.add('armed'); easyArmed = gsap.delayedCall(2, disarm);
};
Mode.set(Mode.easy);

addEventListener('resize', () => requestAnimationFrame(() => { if (state.screen === 'play') layout(); }));
function route() { const n = new URLSearchParams(location.hash.slice(1)).get('n'); n && LEVELS[n] ? start(+n) : menu(); }
addEventListener('hashchange', route);
// numéro de build : dans la barre en portrait ; en paysage la barre est trop étroite → coin haut droit de la zone de jeu
function placeBuild() { if (window.TheaKit && TheaKit.buildIn) TheaKit.buildIn(innerWidth > innerHeight ? $('#buildbox') : $('.side')); }
if (window.TheaKit) { TheaKit.dock($('.side .kit')); placeBuild(); addEventListener('resize', placeBuild); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/127\.0\.0\.1|localhost/.test(location.hostname)) navigator.serviceWorker.register('sw.js');
route();
window.__bulles = { state, Logic, start, menu, run, hint, boost, Mode };
