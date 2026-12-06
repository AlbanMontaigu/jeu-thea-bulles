/* Bulles de chats : CONTENU (données seulement, pas de logique).
 *
 * CHATS : 24 chatons chibi déguisés (art/chats/*.webp, 360 px ; planches Gemini art-src/spr/a et b, détourées par
 *   tools/cutout.py). Tous dans la même pose (couché « en pain », de face) : on les distingue au costume et à la couleur.
 *   w, h : taille de l'image (proportions) ;
 *   head : portrait pour l'étiquette du lit (tête + chapeau, capuche ou ailes : c'est le costume qui fait la sorte), en
 *          fraction de l'image : x, y (centre), d (côté / largeur de l'image). Réglage : node tools/chats-sheet.js.
 *   like : sortes trop proches à l'œil (même couleur dominante ou même silhouette) → jamais dans la même partie.
 *
 * LEVELS : niveaux ● ●● ●●●.
 *   beds   : nombre de lits (3 places chacun) ;
 *   sorts  : nombre de sortes [min, max], tirées au hasard dans tout le catalogue (sortes « like » exclues) ; plus il y en a,
 *            plus on risque de remplir les coussins (perdre) ; cats : nombre de chats (multiple de 3) ;
 *   per    : chats par bulle [min, max] (1 à 3 ; le nombre de bulles en découle) ;
 *   hidden : chats cachés derrière un autre (silhouette) [min, max].
 *
 * SETTINGS : coussins, aide, tas de bulles, limite du solveur.
 */
const CHATS = {
  abeille:    { w: 360, h: 326, head: { x: 0.5, y: 0.45, d: 0.85 }, like: ['canard', 'tournesol'] },
  arcenciel:  { w: 360, h: 275, head: { x: 0.4, y: 0.45, d: 0.75 }, like: ['licorne'] },
  canard:     { w: 360, h: 357, head: { x: 0.45, y: 0.42, d: 0.88 }, like: ['abeille', 'tournesol'] },
  chef:       { w: 331, h: 360, head: { x: 0.5, y: 0.4, d: 0.92 }, like: ['lapin', 'licorne', 'mouton', 'princesse'] },
  citrouille: { w: 360, h: 331, head: { x: 0.45, y: 0.5, d: 0.85 }, like: ['lion', 'tournesol'] },
  dino:       { w: 360, h: 336, head: { x: 0.55, y: 0.45, d: 0.85 }, like: ['grenouille', 'pasteque'] },
  donut:      { w: 360, h: 352, head: { x: 0.45, y: 0.5, d: 0.9 }, like: ['lapin', 'princesse'] },
  fraise:     { w: 346, h: 360, head: { x: 0.55, y: 0.42, d: 0.8 }, like: ['noel', 'pasteque', 'pompier'] },
  grenouille: { w: 360, h: 333, head: { x: 0.5, y: 0.42, d: 0.9 }, like: ['dino', 'pasteque'] },
  lapin:      { w: 338, h: 360, head: { x: 0.58, y: 0.4, d: 0.88 }, like: ['chef', 'donut', 'licorne', 'mouton', 'princesse'] },
  licorne:    { w: 360, h: 338, head: { x: 0.45, y: 0.45, d: 0.8 }, like: ['arcenciel', 'chef', 'lapin', 'mouton', 'princesse'] },
  lion:       { w: 360, h: 336, head: { x: 0.55, y: 0.45, d: 0.85 }, like: ['citrouille', 'ourson', 'tournesol'] },
  magicien:   { w: 360, h: 352, head: { x: 0.45, y: 0.42, d: 0.85 }, like: [] },
  mouton:     { w: 360, h: 280, head: { x: 0.45, y: 0.5, d: 0.85 }, like: ['chef', 'lapin', 'licorne', 'princesse'] },
  noel:       { w: 357, h: 360, head: { x: 0.55, y: 0.42, d: 0.85 }, like: ['fraise', 'pasteque', 'pompier'] },
  ourson:     { w: 360, h: 318, head: { x: 0.58, y: 0.45, d: 0.8 }, like: ['lion'] },
  papillon:   { w: 360, h: 329, head: { x: 0.55, y: 0.45, d: 0.9 }, like: ['sirene'] },
  pasteque:   { w: 360, h: 313, head: { x: 0.6, y: 0.48, d: 0.85 }, like: ['dino', 'fraise', 'grenouille', 'noel', 'pompier'] },
  pingouin:   { w: 360, h: 345, head: { x: 0.5, y: 0.42, d: 0.8 }, like: ['pirate'] },
  pirate:     { w: 360, h: 341, head: { x: 0.55, y: 0.42, d: 0.85 }, like: ['pingouin'] },
  pompier:    { w: 360, h: 357, head: { x: 0.58, y: 0.42, d: 0.85 }, like: ['fraise', 'noel', 'pasteque'] },
  princesse:  { w: 360, h: 360, head: { x: 0.55, y: 0.38, d: 0.88 }, like: ['chef', 'donut', 'lapin', 'licorne', 'mouton'] },
  sirene:     { w: 360, h: 340, head: { x: 0.55, y: 0.45, d: 0.9 }, like: ['papillon'] },
  tournesol:  { w: 360, h: 315, head: { x: 0.45, y: 0.5, d: 0.85 }, like: ['abeille', 'canard', 'citrouille', 'lion'] },
};

const LEVELS = {
  1: { beds: 2, sorts: [4, 5], cats: 21, per: [1, 2], hidden: [0, 0] },
  2: { beds: 3, sorts: [8, 9], cats: 42, per: [1, 3], hidden: [0, 0] },
  3: { beds: 4, sorts: [10, 11], cats: 60, per: [2, 3], hidden: [10, 14] },
};

const SETTINGS = {
  cushions: 5,        // coussins d'attente
  hint: 10,           // s sans rien faire → seul le bouton d'aide 👆 bouge
  // tas de bulles (unité = taille d'un chat) : largeur du bocal, ligne des bulles jouables (centre dessous),
  // écart entre bulles (≥ 2 × flottement), diamètre d'une bulle selon son nombre de places
  pile: { w: 8, open: 4, gap: .13, d: [0, 1.6, 2.25, 2.5] },
  boosts: 1,          // chaque coup de pouce (🪄 🧹 🔀) sert ce nombre de fois par partie (illimités : plus jamais perdu)
  solver: 15000,      // nœuds au plus par recherche (au-delà : « non » prudent)
};

if (typeof module !== 'undefined') module.exports = { CHATS, LEVELS, SETTINGS };
