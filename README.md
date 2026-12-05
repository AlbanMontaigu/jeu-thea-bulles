# Bulles de chats 🫧🐱

Un jeu de Théa (3 ans, tablette) : des chats flottent dans de grosses bulles irisées. On les fait sortir et on les range par 3 identiques dans leurs paniers. Mécanique inspirée des « cat sort puzzles » (type Meowpop), adaptée aux tout-petits : pas d'échec, pas de texte, pas de pub.

## Règles du jeu

- **Accueil** : 3 grosses bulles avec ●, ●● ou ●●● dessous (liens directs `#n=1`, `#n=2`, `#n=3`). 🐣 en bas à droite = mode facile (parents, 2 tapes).
- **En haut, les lits** (paniers en osier, 3 places) : 2 au niveau ●, 3 au niveau ●●, 4 au niveau ●●●. Sous chaque lit, une étiquette avec la tête du chat attendu.
- **Juste dessous, 5 coussins** d'attente.
- **Taper un chat dans une bulle** : il bondit (en arc) dans le lit de sa sorte s'il y en a un, sinon sur un coussin libre. On peut aussi le **glisser** jusqu'à son lit ; lâché sur le mauvais lit, il revient dans sa bulle en gigotant.
  - *Exception voulue à la règle commune « déplacer = glisser »* : ici la tape envoie le chat (c'est le geste du jeu d'origine, un appel : le chat saute tout seul).
- Une bulle vide **éclate** (pop + gouttes). Au niveau ●●●, des chats sont **cachés** au fond de certaines bulles : on ne voit que leur silhouette jusqu'à ce que celui de devant parte.
- **Lit plein** : il brille, des cœurs, ronron, il s'en va et un nouveau lit arrive (de préférence pour les chats qui attendent sur les coussins, qui y sautent tout seuls).
- **Jamais bloqué** : si mettre un chat sur un coussin risquait de bloquer la partie (ou si les coussins sont pleins), il gigote et reste dans sa bulle, et l'aide montre un chat qui a un lit. Vérifié par un test sur des centaines de parties jouées au hasard.
- **Aide** : après 10 s sans rien faire, un chat qui a son lit pulse (et l'étiquette de son lit).
- **Coups de pouce** (illimités, dans la barre, jamais sur le jeu) : 🪄 un lit se remplit tout seul ; 🧹 les chats des coussins retournent dans les bulles ; 🔀 on mélange les bulles.
- **Mode facile** 🐣 : chaque tape sur une bulle (ou sur un chat) envoie un chat utile.
- **Fin** : confettis, puis un gros ▶️ (nouvelle partie, nouveau tirage) et les 3 niveaux.

Aucun texte, aucune voix (bruitages synthétisés : miaou, pop, hop, ronron, fête), jeu compréhensible son coupé. Portrait et paysage, tablette et téléphone.

## Contenu

| Niveau | Lits | Sortes | Chats | Bulles | Cachés |
|---|---|---|---|---|---|
| ● | 2 | 2–3 | 9 | 5–6 (1–2 chats) | 0 |
| ●● | 3 | 4 | 15 | 6 (1–3 chats) | 0 |
| ●●● | 4 | 5–6 | 21 | 6 (2–3 chats) | 4–6 |

Sortes (chats peints repris de « Trouve le chat ») : roux, noir, chaton blanc, gris tigré, siamois, calico, tuxedo, tabby, crème. Deux sortes trop proches à l'œil (noir/tuxedo, chaton/crème, crème/siamois, tabby/roux, tabby/gris) ne sont jamais dans la même partie. Chaque sorte compte 3 ou 6 chats.

## Fichiers

- `index.html`, `style.css` — page et mise en page.
- `logic.js` — règles pures (modèle, solveur, coups de pouce, tirage), sans DOM.
- `game.js` — moteur : vues, gestes, animations, écrans.
- `content.js` — chats, niveaux, réglages. `art.js` — paniers, coussins, cœur.
- `art/chats/`, `sounds/`, `icons/`, `vendor/` (GSAP 3.15.1 + Draggable, Inertia, MotionPath, Flip ; Howler ; canvas-confetti), `thea-kit.js` (kit commun), `sw.js` (hors ligne).
- `tools/` — `logic-check.js` (jamais bloqué), `play-check.js` (au doigt, mise en page), `shot.js` (captures), `make-sounds.py`, `make-icons.js`.

## Tests

```sh
node tools/logic-check.js 2>&1 | tail -5
node tools/play-check.js 2>&1 | tail -20
```

## Mise en ligne

https://bulles.montaigu.org (Coolify, construit depuis GitHub) : `python3 ../jeux-thea/tools/build.py .`, commit, `git push`, `python3 ~/.openclaw/scripts/coolify-deploy.py bulles`.
