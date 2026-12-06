/* Bulles de chats : CONTENU (données seulement, pas de logique).
 *
 * CHATS : autocollants peints (art/chats/*.webp, repris de jeu-thea-chat, 360 px).
 *   w, h : taille de l'image (proportions) ;
 *   head : tête pour l'étiquette du lit, en fraction de l'image : x, y (centre), d (diamètre / largeur de l'image).
 *   like : sortes trop proches à l'œil pour une enfant de 3 ans → jamais dans la même partie.
 *
 * LEVELS : niveaux ● ●● ●●●.
 *   beds   : nombre de lits (3 places chacun) ;
 *   sorts  : nombre de sortes [min, max] (6 au plus : sortes « like » exclues) ; cats : nombre de chats (multiple de 3) ;
 *   per    : chats par bulle [min, max] (1 à 3 ; le nombre de bulles en découle) ;
 *   hidden : chats cachés derrière un autre (silhouette) [min, max].
 *
 * SETTINGS : coussins, aide, tas de bulles, limite du solveur.
 */
const CHATS = {
  roux:    { w: 207, h: 360, head: { x: .5,  y: .2,  d: .6 },  like: ['tabby'] },
  noir:    { w: 229, h: 360, head: { x: .6,  y: .2,  d: .5 },  like: ['tuxedo'] },
  chaton:  { w: 239, h: 360, head: { x: .5,  y: .27, d: .75 }, like: ['creme'] },
  gris:    { w: 360, h: 274, head: { x: .7, y: .52, d: .42 },  like: ['tabby'] },
  siamois: { w: 360, h: 267, head: { x: .76, y: .32, d: .32 }, like: ['creme'] },
  calico:  { w: 360, h: 245, head: { x: .8, y: .36, d: .36 }, like: [] },
  tuxedo:  { w: 359, h: 360, head: { x: .89, y: .33, d: .26 }, like: ['noir'] },
  tabby:   { w: 267, h: 360, head: { x: .3,  y: .17, d: .45 }, like: ['roux', 'gris'] },
  creme:   { w: 232, h: 360, head: { x: .32, y: .14, d: .42 }, like: ['chaton', 'siamois'] },
};

const LEVELS = {
  1: { beds: 2, sorts: [3, 3], cats: 21, per: [1, 2], hidden: [0, 0] },
  2: { beds: 3, sorts: [5, 5], cats: 42, per: [1, 3], hidden: [0, 0] },
  3: { beds: 4, sorts: [6, 6], cats: 60, per: [2, 3], hidden: [10, 14] },
};

const SETTINGS = {
  cushions: 5,        // coussins d'attente
  hint: 10,           // s sans rien faire → un chat qui a un lit pulse
  // tas de bulles (unité = taille d'un chat) : largeur du bocal, ligne des bulles jouables (centre dessous),
  // écart entre bulles (≥ 2 × flottement), diamètre d'une bulle selon son nombre de places
  pile: { w: 8, open: 4, gap: .13, d: [0, 1.6, 2.25, 2.5] },
  solver: 15000,      // nœuds au plus par recherche (au-delà : « non », le chat gigote)
};

if (typeof module !== 'undefined') module.exports = { CHATS, LEVELS, SETTINGS };
