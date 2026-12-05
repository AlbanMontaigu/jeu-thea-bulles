/* Bulles de chats : MOTEUR (écrans, mise en page, vues, gestes, animations). Règles : logic.js. Données : content.js. */
gsap.registerPlugin(Draggable, MotionPathPlugin, Flip);
if (window.InertiaPlugin) gsap.registerPlugin(InertiaPlugin);

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const bedsEl = $('#beds'), cushionsEl = $('#cushions'), field = $('#field'), flyEl = $('#fly');
const FLY = 0.55, FULL = 1.15;          // durées : saut d'un chat, fête d'un lit plein

const state = {
  screen: 'menu', level: 1, M: null, scope: [],
  s: 50, cells: [],                     // taille d'un chat dans une bulle (px), centres des places de bulles
  cats: new Map(), bubbles: new Map(), beds: new Map(),  // vues : id → élément(s)
  slotFree: [], busyUntil: 0, hintT: null, won: false,
};
const T = () => gsap.globalTimeline.time();
const rnd = n => Math.floor(Math.random() * n);
const vm = () => Math.min(innerWidth, innerHeight) / 100;
const own = t => (state.scope.push(t), t);
const later = (s, fn) => own(gsap.delayedCall(s, fn));
function clearScope() { state.scope.forEach(t => t.kill()); state.scope = []; gsap.killTweensOf('.anchor, .cat, .skin, .bed, #fly > *'); flyEl.innerHTML = ''; }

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
// bulle selon son nombre de chats : diamètre (en tailles de chat) et place de chaque chat (centre, en tailles de chat)
const BUB = {
  1: { d: 1.6, at: [[0, 0]] },
  2: { d: 2.25, at: [[-.51, .03], [.51, -.03]] },
  3: { d: 2.5, at: [[-.51, .34], [.51, .34], [0, -.68]] },
  4: { d: 2.6, at: [[-.51, -.51], [.51, -.51], [-.51, .51], [.51, .51]] },
};
function layout() {
  const play = $('.play'), W = play.clientWidth, v = vm(), L = LEVELS[state.level];
  const bw = Math.min(25 * v, (W - (L.beds + 1) * 3 * v) / L.beds);
  const cu = Math.max(12.4 * v, Math.min(14 * v, (W - 6 * 2 * v) / 5));
  play.style.setProperty('--bw', bw + 'px'); play.style.setProperty('--cu', cu + 'px');
  // places des bulles : grille ou quinconce, celle qui donne les plus grosses bulles
  const fw = field.clientWidth, fh = field.clientHeight, n = L.cells;
  let best = null;
  for (let c = 1; c <= n; c++) for (const zig of [false, true]) {
    const r = Math.ceil(n / c), pts = [];
    if (zig && c < 2) continue;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / c), inRow = row === r - 1 ? n - c * (r - 1) : c, col = i % c, cw = fw / inRow;
      pts.push({ x: (col + .5) * cw, y: (row + .5 + (zig && col % 2 ? .5 : 0)) * fh / (r + (zig ? .5 : 0)) });
    }
    let d = Infinity;
    pts.forEach((p, i) => { d = Math.min(d, 2 * p.x, 2 * (fw - p.x), 2 * p.y, 2 * (fh - p.y));
      for (let j = i + 1; j < n; j++) d = Math.min(d, Math.hypot(p.x - pts[j].x, p.y - pts[j].y)); });
    if (!best || d > best.d + 1) best = { d, pts };
  }
  state.s = Math.min(17 * v, (best.d - 1.6 * v) / 2.5);
  const slack = Math.max(0, (best.d - BUB[3].d * state.s) / 2 - v);
  state.cells = best.pts.map(p => ({ ...p, jx: (Math.random() - .5) * slack, jy: (Math.random() - .5) * slack }));
  if (state.M) state.M.bubbles.forEach(b => placeBubble(b, false));
}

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
function bubbleView(b) {
  let a = state.bubbles.get(b.id);
  if (a) return a;
  a = document.createElement('div'); a.className = 'anchor';
  a.innerHTML = '<div class="skin"></div><div class="gloss"></div>';
  a.querySelector('.skin').addEventListener('pointerdown', () => tapBubble(b.id));
  field.appendChild(a); state.bubbles.set(b.id, a);
  own(gsap.to(a, { y: '+=' + (0.4 + Math.random() * .3) * vm(), x: '+=' + (Math.random() - .5) * .5 * vm(),
    duration: 2.2 + Math.random() * 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: Math.random() }));
  return a;
}
// pose la bulle et ses chats à leur place (anim = en douceur)
function placeBubble(b, anim, only) {
  const a = bubbleView(b), cell = state.cells[b.cell], s = state.s, n = Math.min(4, b.stacks.length), B = BUB[n] || BUB[1];
  a.style.left = cell.x + cell.jx + 'px'; a.style.top = cell.y + cell.jy + 'px';
  const D = B.d * s, go = (el, v) => (anim ? gsap.to(el, { ...v, duration: .4, ease: 'back.out(1.6)' }) : gsap.set(el, v));
  for (const k of ['.skin', '.gloss']) go(a.querySelector(k), { width: D, height: D, left: -D / 2, top: -D / 2 });
  b.stacks.forEach((st, i) => {
    const [px, py] = B.at[i] || [0, 0];
    st.forEach((cat, depth) => {
      const el = catView(cat);
      if (only && !only.includes(el)) return;
      if (el.parentNode !== a) a.appendChild(el);
      el.classList.toggle('back', depth > 0);
      el._drag[depth ? 'disable' : 'enable']();
      const k = depth ? .8 : 1, w = s * k;
      go(el, { left: (px - (depth ? .22 : 0)) * s - w / 2, top: (py - (depth ? .32 : 0)) * s - w / 2, width: w, height: w, x: 0, y: 0 });
    });
  });
}
function bedView(bed) { return state.beds.get(bed.id); }
function makeBed(bed, k, at) {
  const slot = bedsEl.children[k], el = document.createElement('div'), h = CHATS[bed.s].head, c = CHATS[bed.s];
  el.className = 'bed'; el.dataset.s = bed.s;
  el.innerHTML = ART.bedBack() + '<div class="place"></div><div class="place"></div><div class="place"></div>' + ART.bedFront() + '<div class="tag"></div>';
  // étiquette : la tête de la sorte attendue (zoom sur l'image)
  const tag = el.querySelector('.tag'), Tg = 7.4, Z = 1 / h.d;
  tag.style.backgroundImage = `url(art/chats/${bed.s}.webp)`;
  tag.style.backgroundSize = `${Z * Tg}vmin auto`;
  tag.style.backgroundPosition = `${Tg / 2 - h.x * Z * Tg}vmin ${Tg / 2 - h.y * Z * Tg * c.h / c.w}vmin`;
  slot.appendChild(el);
  const v = { el, places: [...el.querySelectorAll('.place')], readyAt: at + .35, lastLand: 0 };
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
    sound('hop');
    gsap.to(el, { duration: FLY, ease: 'power1.inOut', width: r.width, height: r.height,
      motionPath: { path: [{ x: 0, y: 0 }, { x: dx * .5, y: up }, { x: dx, y: dy }], curviness: 1.1 },
      onComplete() {
        tEl.appendChild(el); gsap.set(el, { clearProps: 'all' });
        gsap.fromTo(el, { scaleY: .8, scaleX: 1.15 }, { scaleX: 1, scaleY: 1, duration: .35, ease: 'elastic.out(1, .5)', transformOrigin: '50% 100%' });
        if (onLand) onLand();
      } });
  });
}

/* ---------- jouer les événements d'un coup (logic.js) ---------- */
function run(ev) {
  const now = T(); let end = now;
  for (const e of ev) {
    if (e.t === 'bed' || e.t === 'jump') {
      const v = bedView(e.bed), start = Math.max(now + (e.t === 'jump' ? .1 : 0), v.readyAt), land = start + FLY;
      v.lastLand = Math.max(v.lastLand, land); end = Math.max(end, land);
      const cat = e.cat;
      jump(cat, start - now, () => v.places[e.place], () => { sound('miaou'); });
    } else if (e.t === 'cushion') {
      const el = catView(e.cat);
      jump(e.cat, 0, () => cushionsEl.children[e.i], () => el._drag.enable());
      end = Math.max(end, now + FLY);
    } else if (e.t === 'shape' || e.t === 'reveal') {
      placeBubble(e.bubble, true);
    } else if (e.t === 'pop') {
      popBubble(e.bubble.id);
    } else if (e.t === 'full') {
      const v = bedView(e.bed), t0 = Math.max(now, v.lastLand) + .05;
      later(t0 - now, () => fullBed(e.bed, v));
      state.slotFree[e.k] = t0 + FULL; end = Math.max(end, t0 + FULL);
    } else if (e.t === 'newbed') {
      makeBed(e.bed, e.k, Math.max(now, state.slotFree[e.k] || 0));
    } else if (e.t === 'win') {
      state.won = true; later(end - now + .3, fete);
    }
  }
  state.busyUntil = Math.max(state.busyUntil, end);
}
function popBubble(id) {
  const a = state.bubbles.get(id); if (!a) return;
  state.bubbles.delete(id);
  const r = a.querySelector('.skin').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  sound('pop');
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('div'), ang = i / 10 * Math.PI * 2; d.className = 'drop'; flyEl.appendChild(d);
    gsap.set(d, { left: cx, top: cy, xPercent: -50, yPercent: -50 });
    gsap.to(d, { x: Math.cos(ang) * r.width * .7, y: Math.sin(ang) * r.width * .7 + 3 * vm(), opacity: 0, scale: .4, duration: .6, ease: 'power2.out', onComplete: () => d.remove() });
  }
  gsap.to(a.querySelectorAll('.skin, .gloss'), { scale: 1.35, opacity: 0, duration: .22, ease: 'power2.out', onComplete: () => a.remove() });
}
function fullBed(bed, v) {
  sound('ronron');
  v.el.classList.add('glow');
  const r = v.el.getBoundingClientRect();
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
function refuse(el) { wiggle(el); armHint(); later(.5, hint); }
function tapCat(cat) {
  if (state.screen !== 'play') return;
  const M = state.M, el = catView(cat), w = Logic.where(M, cat);
  if (!w || w.depth) return;
  if (Mode.easy && w.bubble) { const mv = Logic.easy(M, w.bubble, cat); return mv ? act(mv.cat, mv.dest) : refuse(el); }
  const d = Logic.route(M, cat);
  d ? act(cat, d) : refuse(el);
}
function tapBubble(id) {
  if (state.screen !== 'play') return;
  const b = state.M.bubbles.find(x => x.id === id), a = state.bubbles.get(id); if (!b) return;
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

/* ---------- aide : un chat qui a son lit pulse ---------- */
function armHint() { if (state.hintT) state.hintT.kill(); state.hintT = later(SETTINGS.hint, hint); }
function hint() {
  if (state.screen !== 'play' || state.won) return;
  const mv = Logic.hint(state.M); armHint();
  if (!mv) return;
  const el = catView(mv.cat); el.classList.add('hint');
  gsap.fromTo(el, { scale: 1 }, { scale: 1.18, duration: .4, yoyo: true, repeat: 5, ease: 'sine.inOut', onComplete: () => el.classList.remove('hint') });
  const v = mv.dest.bed !== undefined && bedView(state.M.slots[mv.dest.bed]);
  if (v) gsap.fromTo(v.el.querySelector('.tag'), { scale: 1 }, { scale: 1.25, duration: .4, yoyo: true, repeat: 5, ease: 'sine.inOut' });
}

/* ---------- coups de pouce ---------- */
function boost(kind, btn) {
  if (state.screen !== 'play' || state.won) return;
  gsap.fromTo(btn, { scale: .85 }, { scale: 1, duration: .3, ease: 'back.out(3)' });
  if (T() < state.busyUntil) return wiggle(btn);
  const M = state.M;
  if (kind === 'fill') { const ev = Logic.fill(M); if (!ev) return wiggle(btn); armHint(); return run(ev); }
  // vider / mélanger : les chats changent de place → Flip
  const els = [...state.cats.values()].filter(el => !el.closest('.bed'));
  const fs = Flip.getState(els, { props: 'opacity' });
  const ev = kind === 'broom' ? Logic.broom(M) : Logic.mix(M);
  if (!ev) return wiggle(btn);
  for (const [id, a] of state.bubbles) if (!M.bubbles.some(b => b.id === id)) { a.remove(); state.bubbles.delete(id); }
  M.bubbles.forEach(b => placeBubble(b, false));
  sound('hop'); armHint();
  Flip.from(fs, { duration: .7, ease: 'power2.inOut', absolute: true, stagger: .03 });
  state.busyUntil = T() + .9;
}

/* ---------- écrans ---------- */
function setScreen(s) { state.screen = s; document.body.dataset.screen = s; $('#menu').classList.toggle('hidden', s !== 'menu'); $('#end').classList.toggle('hidden', s !== 'end'); }
function levelCards(box, small) {
  box.innerHTML = '';
  [['roux', 1], ['siamois', 2], ['noir', 3]].forEach(([c, n]) => {
    const b = document.createElement('button'); b.className = 'level'; b.dataset.n = n; b.setAttribute('aria-label', 'Niveau ' + n);
    b.innerHTML = `<div class="ball"><div class="skin"></div><img src="art/chats/${c}.webp" alt=""><div class="gloss"></div></div><div class="dots">${'<i></i>'.repeat(n)}</div>`;
    b.onclick = () => { gsap.fromTo(b, { scale: .9 }, { scale: 1, duration: .3, ease: 'back.out(3)' }); start(n); };
    box.appendChild(b);
    if (!small) gsap.to(b.querySelector('.ball'), { y: -1.2 * vm(), duration: 1.8 + n * .3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  });
}
function reset() {
  clearScope(); state.won = false; state.busyUntil = 0; state.slotFree = [];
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
  M.bubbles.forEach((b, i) => {
    placeBubble(b, false);
    gsap.from(state.bubbles.get(b.id).querySelectorAll('.skin, .gloss, .cat'), { scale: 0, duration: .5, delay: .1 + i * .06, ease: 'back.out(2)' });
  });
  armHint();
}
function fete() {
  sound('fete');
  const burst = (x, a) => window.confetti && confetti({ particleCount: 90, spread: 75, angle: a, origin: { x, y: 0.75 }, disableForReducedMotion: false });
  burst(.2, 60); burst(.8, 120); later(.5, () => burst(.5, 90));
  later(2.2, () => { setScreen('end'); gsap.from('#again', { scale: 0, duration: .5, ease: 'back.out(2)' }); });
}
$('#again').innerHTML = ART.play();
$('#again').onclick = () => start(state.level);
levelCards($('#menu .levels')); levelCards($('#end .levels'), true);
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
if (window.TheaKit) { TheaKit.dock($('.side .kit')); if (TheaKit.buildIn) TheaKit.buildIn($('.side')); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/127\.0\.0\.1|localhost/.test(location.hostname)) navigator.serviceWorker.register('sw.js');
route();
window.__bulles = { state, Logic, start, menu, run, hint, boost, Mode };
