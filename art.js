/* Bulles de chats : DESSINS (fonctions qui renvoient du SVG, pas de logique).
 * Décor (ciel du soir : nuages, montagnes lointaines), lit = panier rond bleu capitonné : fond (creux) derrière
 * les chats, bord rembourré devant eux. Coussin d'attente, cœur, ▶️. Tout est en viewBox, la taille vient du CSS. */
const ART = {
  // décor fixe derrière le jeu : nuages doux et deux rangs de montagnes floues (le dégradé du ciel est en CSS)
  sky: () => `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" class="sky-art">
    <defs>
      <filter id="flou" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
      <filter id="flou2" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation=".5"/></filter>
      <linearGradient id="mont1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a3e0"/><stop offset="1" stop-color="#e9b9d6"/></linearGradient>
      <linearGradient id="mont2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9d86d4"/><stop offset="1" stop-color="#d8a6cf"/></linearGradient>
      <linearGradient id="nuage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#ffd3e6" stop-opacity=".35"/></linearGradient>
    </defs>
    <g filter="url(#flou)" fill="url(#nuage)">
      <ellipse cx="78" cy="14" rx="20" ry="3.2"/><ellipse cx="86" cy="11.5" rx="9" ry="3"/>
      <ellipse cx="14" cy="27" rx="17" ry="2.6"/><ellipse cx="22" cy="25" rx="7" ry="2.4"/>
      <ellipse cx="62" cy="42" rx="22" ry="2.4" opacity=".7"/>
    </g>
    <path filter="url(#flou)" opacity=".75" fill="url(#mont1)" d="M-5 72 L8 63 L16 67 L29 56 L40 64 L52 58 L63 65 L76 54 L88 62 L105 57 L105 100 L-5 100 Z"/>
    <path fill="#fff" opacity=".35" filter="url(#flou2)" d="M29 56 L33 59.5 L30.5 59 L28 60.5 L26 59 Z M76 54 L80 57.5 L77 57 L74.5 58.5 L72.5 57 Z"/>
    <path filter="url(#flou2)" opacity=".6" fill="url(#mont2)" d="M-5 82 L10 74 L22 79 L37 70 L50 77 L64 71 L80 79 L94 73 L105 77 L105 100 L-5 100 Z"/>
  </svg>`,
  // fond du panier : le bord arrière rembourré et le creux bleu nuit (derrière les chats)
  bedBack: () => `<svg viewBox="0 0 100 60" preserveAspectRatio="none" class="bed-back">
    <defs>
      <radialGradient id="creux" cx=".5" cy=".25" r=".75"><stop offset="0" stop-color="#0f2f70"/><stop offset=".75" stop-color="#1d4ba3"/><stop offset="1" stop-color="#2d66c8"/></radialGradient>
      <linearGradient id="bordAr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d0ff"/><stop offset=".5" stop-color="#5a9af2"/><stop offset="1" stop-color="#2f6bd0"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="32" rx="49" ry="23" fill="url(#bordAr)" stroke="#1c4a9e" stroke-width="1"/>
    <path d="M12 22 Q50 2 88 22" fill="none" stroke="#e4f1ff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
    <path d="M30 13 Q31 18 30 22 M50 10 Q51 15 50 20 M70 13 Q69 18 70 22" fill="none" stroke="#1c4a9e" stroke-width=".9" opacity=".45"/>
    <ellipse cx="50" cy="33" rx="37" ry="12.5" fill="url(#creux)"/>
    <ellipse cx="50" cy="38" rx="28" ry="6" fill="#4f86e0" opacity=".35"/>
  </svg>`,
  // bord avant : boudins capitonnés (devant les chats : ils ont l'air couchés dedans)
  bedFront: () => `<svg viewBox="0 0 100 60" preserveAspectRatio="none" class="bed-front">
    <defs><linearGradient id="boudin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b5d8ff"/><stop offset=".35" stop-color="#5f9ff4"/><stop offset="1" stop-color="#2150a8"/></linearGradient></defs>
    <path d="M1 32 Q1 59 50 59 Q99 59 99 32 Q90 45 50 46 Q10 45 1 32 Z" fill="#2150a8"/>
    <g fill="url(#boudin)" stroke="#1a4596" stroke-width=".9">
      <ellipse cx="9" cy="40" rx="9.5" ry="9"/><ellipse cx="91" cy="40" rx="9.5" ry="9"/>
      <ellipse cx="26" cy="48" rx="13" ry="9.5"/><ellipse cx="74" cy="48" rx="13" ry="9.5"/>
      <ellipse cx="50" cy="50" rx="15" ry="9.2"/>
    </g>
    <g fill="#fff" opacity=".7"><ellipse cx="7" cy="35" rx="4" ry="1.6"/><ellipse cx="93" cy="35" rx="4" ry="1.6"/>
      <ellipse cx="24" cy="42.5" rx="6" ry="1.8"/><ellipse cx="76" cy="42.5" rx="6" ry="1.8"/><ellipse cx="50" cy="44.5" rx="7" ry="1.8"/></g>
  </svg>`,
  // coussin d'attente : un petit pouf rose nacré, posé au fond de sa case
  cushion: () => `<svg viewBox="0 0 100 60" class="pillow">
    <defs><linearGradient id="pouf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd6ec"/><stop offset="1" stop-color="#e79ad0"/></linearGradient></defs>
    <ellipse cx="50" cy="53" rx="38" ry="5" fill="rgba(40,20,80,.25)"/>
    <path d="M8 36 Q6 18 50 16 Q94 18 92 36 Q94 52 50 52 Q6 52 8 36 Z" fill="url(#pouf)" stroke="#c97bb8" stroke-width="1.6"/>
    <path d="M20 27 Q50 20 80 27" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
    <circle cx="50" cy="36" r="2.8" fill="#c97bb8"/>
  </svg>`,
  heart: () => `<svg viewBox="0 0 40 36"><defs><radialGradient id="coeur" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb3c8"/><stop offset="1" stop-color="#ff4f7e"/></radialGradient></defs>
    <path d="M20 34 C4 22 0 14 4 8 C8 1 17 2 20 9 C23 2 32 1 36 8 C40 14 36 22 20 34 Z" fill="url(#coeur)" stroke="#fff" stroke-width="2.5"/>
    <ellipse cx="11" cy="10" rx="4" ry="2.4" fill="#fff" opacity=".7" transform="rotate(-30 11 10)"/></svg>`,
  // étincelle à 4 branches (bulles, éclatement, fête)
  star: () => `<svg viewBox="0 0 20 20"><path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0 Z" fill="#fff"/></svg>`,
  play: () => `<svg viewBox="0 0 100 100"><path d="M36 24 L78 50 L36 76 Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/></svg>`,
};
