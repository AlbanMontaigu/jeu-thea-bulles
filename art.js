/* Bulles de chats : DESSINS (fonctions qui renvoient du SVG, pas de logique).
 * Lit = panier en osier : fond (intérieur + coussin rose) derrière les chats, bord avant devant eux.
 * Coussin d'attente, cœur, pastilles du menu. Tout est en viewBox, la taille vient du CSS. */
const ART = {
  // fond du panier : intérieur sombre + coussin rose (derrière les chats)
  bedBack: () => `<svg viewBox="0 0 100 60" preserveAspectRatio="none" class="bed-back">
    <ellipse cx="50" cy="36" rx="47" ry="17" fill="#8a5a33"/>
    <ellipse cx="50" cy="37" rx="42" ry="13" fill="#f6b8c8"/>
    <ellipse cx="44" cy="33" rx="26" ry="6" fill="#fbd3de"/>
  </svg>`,
  // bord avant du panier, tressé (devant les chats : ils ont l'air couchés dedans)
  bedFront: () => `<svg viewBox="0 0 100 60" preserveAspectRatio="none" class="bed-front">
    <defs><linearGradient id="osier" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e2a564"/><stop offset="1" stop-color="#b8763d"/></linearGradient></defs>
    <path d="M3 36 Q3 58 50 59 Q97 58 97 36 Q90 46 50 47 Q10 46 3 36 Z" fill="url(#osier)" stroke="#8a5a33" stroke-width="1.5"/>
    <path d="M8 44 Q50 54 92 44 M14 50 Q50 58 86 50" fill="none" stroke="#9b6236" stroke-width="1.2" stroke-dasharray="5 3" opacity=".8"/>
    <path d="M3 36 Q10 46 50 47 Q90 46 97 36" fill="none" stroke="#f3c48b" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,
  // coussin d'attente : un pouf moelleux avec un bouton au milieu
  cushion: () => `<svg viewBox="0 0 100 60" class="pillow">
    <ellipse cx="50" cy="52" rx="40" ry="6" fill="rgba(70,60,120,.18)"/>
    <path d="M8 34 Q6 16 50 14 Q94 16 92 34 Q94 52 50 52 Q6 52 8 34 Z" fill="#b9a8ef" stroke="#8f7bd6" stroke-width="2"/>
    <path d="M18 26 Q50 18 82 26" fill="none" stroke="#d9cffa" stroke-width="4" stroke-linecap="round"/>
    <circle cx="50" cy="34" r="3.2" fill="#8f7bd6"/>
  </svg>`,
  heart: () => `<svg viewBox="0 0 40 36"><path d="M20 34 C4 22 0 14 4 8 C8 1 17 2 20 9 C23 2 32 1 36 8 C40 14 36 22 20 34 Z"
    fill="#ff6f91" stroke="#fff" stroke-width="2.5"/></svg>`,
  play: () => `<svg viewBox="0 0 100 100"><path d="M36 24 L78 50 L36 76 Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/></svg>`,
};
