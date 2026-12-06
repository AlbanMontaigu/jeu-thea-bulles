# Bulles de chats 🫧🐱

Un jeu de Théa (3 ans, tablette) : des chats flottent dans de grosses bulles irisées. On les fait sortir et on les range par 3 identiques dans leurs paniers. Mécanique inspirée des « cat sort puzzles » (type Meowpop), adaptée aux tout-petits : pas d'échec, pas de texte, pas de pub.

## Règles du jeu

- **Accueil** : 3 grosses bulles avec ●, ●● ou ●●● dessous (liens directs `#n=1`, `#n=2`, `#n=3`). 🐣 en bas à droite = mode facile (parents, 2 tapes).
- **En haut, les lits** (paniers ronds bleus capitonnés, 3 places, posés sur une étagère en bois) : 2 au niveau ●, 3 au niveau ●●, 4 au niveau ●●●. Sous chaque lit, une carte avec la tête du chat attendu et 3 pastilles qui s'allument en doré, une par chat rangé (pas de chiffre).
- **5 coussins** d'attente, dans une réglette sombre translucide (une case arrondie chacun) : juste sous les lits en portrait, en colonne à droite du tas en paysage.
- **Le tas de bulles** remplit le bas de l'écran : des bulles rondes (1, 2 ou 3 chats, donc de tailles variées) entassées « en grain de sable », sans colonnes, chacune posée sur le sol ou sur une ou deux bulles en dessous. Le tas est **bien plus haut que l'écran** : seules les bulles du bas (centre sous une ligne fixe, environ 2 rangées) sont **jouables** ; au-dessus, les bulles sont **voilées** (un voile laiteux : on voit qu'il y a des bulles, pas les chats), et le haut du tas se perd en fondu.
- **Taper un chat dans une bulle jouable** : il bondit (en arc) dans le lit de sa sorte s'il y en a un, sinon sur un coussin libre. On peut aussi le **glisser** jusqu'à son lit ; lâché sur le mauvais lit, il revient dans sa bulle en gigotant.
  - *Exception voulue à la règle commune « déplacer = glisser »* : ici la tape envoie le chat (c'est le geste du jeu d'origine, un appel : le chat saute tout seul).
- Une bulle vide **éclate** (pop, anneau qui s'étend, gouttes de couleur, étincelles, petites bulles qui s'envolent) et **les bulles qu'elle soutenait s'éboulent dans le trou** : chute douce, elles roulent de côté si besoin, petit rebond. Une bulle ne descend que si ce qui la soutient disparaît. Une bulle voilée qui entre dans la zone jouable **se dévoile** (la brume se dissipe, les chats apparaissent). La bulle garde sa taille tant qu'il lui reste un chat.
- Au niveau ●●●, des chats sont **cachés** au fond de certaines bulles : on ne voit que leur silhouette jusqu'à ce que celui de devant parte.
- **Le niveau est gagné quand tout le tas est vidé** (tous les chats rangés).
- **Lit plein** : il brille, des cœurs, ronron, il s'en va et un nouveau lit arrive (de préférence pour les chats qui attendent sur les coussins, qui y sautent tout seuls).
- **Jamais bloqué** : si un coup risquait de bloquer la partie (chat mis sur un coussin, coussins pleins, ou très rarement chat rangé dans son lit au mauvais moment, car l'éboulement du tas dépend de l'ordre), le chat gigote et reste dans sa bulle, et le bouton d'aide 👆 bouge (une tape dessus montre un coup sûr). Vérifié par un test sur des centaines de parties jouées au hasard.
- **Aide** : seulement sur demande, bouton main 👆 dans la barre (kit commun). Après 10 s sans rien faire, seul ce bouton bouge ; une tape dessus fait pulser un chat qui a son lit (et l'étiquette de son lit) jusqu'au prochain geste.
- **Coups de pouce** (illimités, dans la barre, jamais sur le jeu) : 🪄 un lit se remplit tout seul (en allant chercher, s'il le faut, des chats dans la brume) ; 🧹 les chats des coussins retournent dans les places libres des bulles jouables (sinon dans une bulle neuve versée en haut du tas) ; 🔀 on mélange les chats des bulles **jouables** (ce qu'elle voit ; la brume ne change pas). Chaque coup de pouce choisit un résultat dont le solveur trouve la fin ; sinon le bouton gigote.
- **Mode facile** 🐣 : chaque tape sur une bulle (ou sur un chat) envoie un chat utile.
- **Fin** : confettis, puis un gros ▶️ (nouvelle partie, nouveau tirage) et les 3 niveaux.

**Décor** : ciel du soir (mauve → rose pêche à l'horizon), nuages doux, montagnes lointaines floues, étoiles qui scintillent, léger vignettage. Bulles de savon irisées (bord arc-en-ciel fin, intérieur transparent, reflets, étincelle qui scintille par moments) ; bulles voilées en perle nacrée. Un chat tapé s'envole avec une lueur et une traînée de lumière, et s'écrase un peu en atterrissant.

Aucun texte, aucune voix (bruitages synthétisés : miaou, pop, hop, ronron, fête), jeu compréhensible son coupé. Portrait et paysage, tablette et téléphone.

## Contenu

| Niveau | Lits | Sortes | Chats | Bulles (chats par bulle) | Cachés | Jouables au départ | Hauteur du tas |
|---|---|---|---|---|---|---|---|
| ● | 2 | 3 | 21 | ≈ 14 (1–2) | 0 | ≈ 6–7 bulles | ≈ 8 chats |
| ●● | 3 | 5 | 42 | ≈ 21 (1–3) | 0 | ≈ 5–6 bulles | ≈ 15 chats |
| ●●● | 4 | 6 | 60 | ≈ 19 (2–3) | 10–14 | ≈ 4–5 bulles | ≈ 17 chats |

(La zone jouable fait 4 tailles de chat de haut, le bocal 8 de large : `SETTINGS.pile`.)

Sortes (chats peints repris de « Trouve le chat ») : roux, noir, chaton blanc, gris tigré, siamois, calico, tuxedo, tabby, crème. Deux sortes trop proches à l'œil (noir/tuxedo, chaton/crème, crème/siamois, tabby/roux, tabby/gris) ne sont jamais dans la même partie (donc 6 sortes au plus). Chaque sorte compte un multiple de 3 chats. Un nouveau lit prend une sorte qui n'a pas déjà son lit ouvert.

## Fichiers

- `index.html`, `style.css` — page et mise en page.
- `logic.js` — règles pures (tas de bulles : chute et roulement, tassement ; modèle, solveur, coups de pouce, tirage), sans DOM.
- `game.js` — moteur : vues, gestes, animations, écrans.
- `content.js` — chats, niveaux, réglages. `art.js` — décor (ciel), paniers, coussins, cœur, étincelle.
- `art/chats/`, `sounds/`, `icons/`, `vendor/` (GSAP 3.15.1 + Draggable, Inertia, MotionPath, Flip ; Howler ; canvas-confetti), `thea-kit.js` (kit commun), `sw.js` (hors ligne).
- `tools/` — `logic-check.js` (jamais bloqué + tas cohérent), `play-check.js` (au doigt, mise en page, éboulement et dévoilement), `shot.js` (captures), `make-sounds.py`, `make-icons.js`.

## Tests

```sh
node tools/logic-check.js 2>&1 | tail -5
node tools/play-check.js 2>&1 | tail -20
```

## Mise en ligne

https://bulles.montaigu.org (Coolify, construit depuis GitHub) : `python3 ../jeux-thea/tools/build.py .`, commit, `git push`, `python3 ~/.openclaw/scripts/coolify-deploy.py bulles`.
