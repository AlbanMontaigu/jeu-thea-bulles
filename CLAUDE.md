# Bulles de chats (jeu de Théa)

Pas encore en ligne (app Coolify, sous-domaine `bulles.montaigu.org` et entrée dans l'accueil : à faire par Clawd). Le genre « Cat Sort Puzzle » (inspiré de la mécanique de Meowpop, adaptée 3 ans) : des bulles flottantes pleines de chats ; on tape un chat, il saute dans le lit de sa sorte (3 places, étiquette = tête du chat) ou sur un des 5 coussins d'attente ; lit plein → fête, un autre arrive. 3 niveaux (2, 3, 4 lits). Règles, contenu, état : `README.md`.

**Exception voulue à « déplacer = glisser »** (Alban) : ici la **tape** sur un chat l'envoie tout seul (c'est le cœur du jeu d'origine : un « appel », le chat bondit). Le glisser vers son lit marche aussi.

## Fichiers (où chercher)

- `logic.js` : **règles pures, sans DOM** (partagées avec le test Node) — modèle `M` (`bubbles[].stacks` = [devant, caché derrière], `cushions`, `slots` = lits), `route` (où va un chat tapé), `pickBedSort` (sorte du nouveau lit : d'abord la plus présente sur les coussins), **solveur** `solvable` (DFS + mémo), `hint`, `easy`, coups de pouce `fill` / `broom` / `mix`, tirage `deal`. Chaque coup renvoie des événements (`bed`, `cushion`, `shape`, `reveal`, `pop`, `full`, `newbed`, `jump`, `win`).
- `game.js` : **moteur / vues** — `state`, mise en page (`layout` : taille des lits `--bw`, coussins `--cu`, places des bulles = grille ou quinconce qui maximise la taille), vues (`catView` + Draggable, `bubbleView`, `placeBubble`, `makeBed`), saut en arc (`jump` : MotionPath), `run(ev)` joue les événements avec leurs délais (un lit qui arrive attend que l'ancien soit parti), `fullBed`, `popBubble`, gestes (`tapCat`, `tapBubble`, `dropCat`), aide (`armHint`, `hint`), coups de pouce (`boost` : Flip pour 🧹 et 🔀), écrans (`menu`, `start`, `fete`). Test : `window.__bulles`.
- `content.js` : **contenu** — `CHATS` (9 sortes reprises de jeu-thea-chat : tête pour l'étiquette, `like` = sortes trop proches, jamais ensemble), `LEVELS` (lits, sortes, chats, bulles, chats cachés), `SETTINGS`.
- `art.js` : panier (fond + bord avant, les chats sont « dedans »), coussin, cœur, ▶️. `style.css` : barre (haut en portrait, gauche en paysage), lits, coussins, bulles irisées (CSS), accueil, fin.
- `art/chats/*.webp` (copies de jeu-thea-chat). `sounds/` : miaou ×3, pop, fête (de jeu-thea-chat), ronron, hop (`tools/make-sounds.py`, synthèse). `icons/` : `tools/make-icons.js`.
- `sw.js` : hors ligne (`FILES` = tout ce qui est servi). `thea-kit.js` : copie du kit, ne pas modifier ici.

## Règles du moteur

- **Jamais bloqué** : un chat sans lit ne va sur un coussin que si le solveur dit que la partie reste faisable ; sinon il gigote et l'aide montre un coup. Un chat qui a son lit y va toujours. Le tirage est vérifié faisable. Les coups de pouce choisissent un résultat faisable.
- Le modèle change tout de suite, l'écran suit : `run` calcule les délais (`readyAt` d'un lit, `slotFree` d'une place). Anti-collision des coups de pouce : `state.busyUntil`.
- Tailles : chat dans une bulle = `state.s` ≥ 12 vmin (6 places de bulles par niveau) ; flottement des bulles ≤ 0,7 vmin (marge du test de chevauchement).
- Tout ce qu'un écran lance passe par `own()` / `later()` et meurt au changement d'écran (`clearScope`).
- Mode facile (🐣 de l'accueil, 2 tapes, `localStorage` `thea-bulles-facile`) : une tape sur une bulle ou un chat envoie toujours un chat utile (`Logic.easy`).
- Liens : `#n=1`, `#n=2`, `#n=3` (niveau direct).

## Tester (obligatoire avant mise en ligne)

- `node tools/logic-check.js 2>&1 | tail -5` : **preuve « jamais bloqué »**, 300 parties au hasard par niveau (tapes au hasard + coups de pouce), en Node, < 2 s.
- `node tools/play-check.js 2>&1 | tail -20` : au doigt dans Chrome. `--only layout|play|wrong|easy|boost|menu|hint` (6 tailles d'écran pour `layout`), `--size 1280x800`.
- `node tools/shot.js /tmp/bulles-shots [taille:niveau:mode]` : captures (mode `start|mid|end`, niveau 0 = accueil).
- Dans un `page.evaluate`, ne jamais renvoyer un objet GSAP (ex. `timeScale(…)` renvoie la timeline : sérialisation sans fin) → entourer d'accolades.

## Mise en ligne

`python3 ../jeux-thea/tools/build.py .`, commit, `git push`, `python3 ~/.openclaw/scripts/coolify-deploy.py bulles` (quand l'app Coolify existe ; dépôt GitHub `AlbanMontaigu/jeu-thea-bulles` à créer).

<!-- COMMUN:DEBUT (bloc synchronisé depuis jeux-thea/docs/CLAUDE-commun.md, ne pas éditer ici) -->
## Consignes communes aux jeux de Théa

> Bloc synchronisé : source `jeux-thea/docs/CLAUDE-commun.md`. **Ne pas le modifier dans un jeu** : modifier la source, puis `python3 ../jeux-thea/tools/sync.py` (depuis un jeu) ou `python3 tools/sync.py` (depuis `jeux-thea`).
> Référence complète : `docs/FRAMEWORK.md` (copie synchronisée dans chaque dépôt). **La lire par section** (sommaire en tête), jamais en entière sans raison.

### Pour qui
Théa, **3 ans**, sur tablette. Elle ne lit pas.

### Règles de conception (Alban, non négociables) → FRAMEWORK § 3
- **Aucun texte à lire**, tout passe par l'image, l'animation et le geste.
- **Pas de voix de synthèse** (ni `speechSynthesis`, ni voix générée). Bruitages permis, mais le jeu reste compréhensible son coupé.
- **Jamais un bouton posé sur un élément de jeu**, ni un élément sur un autre (contrôlé par test).
- **Pas d'échec** : une erreur fait gigoter l'objet ou dire « non » au guide, rien de plus.
- **Gestes réalistes** : en versant, le récipient d'arrivée est en dessous ; le four s'allume avant d'enfourner ; etc.
- **Chaque geste a un résultat visible.** Déplacer un objet = le **glisser** à sa place ; une tape seule ne déplace qu'en **mode facile** (bouton pour les parents). Les gestes qui sont des tapes dans la vie (couper, casser l'œuf, appuyer sur un bouton) restent des tapes (Alban, 29/11/2026).
- Grandes cibles (≈ 12 vmin min.), retour immédiat à chaque tape, aide visuelle si rien ne se passe (≈ 10 s).

### Pile technique → FRAMEWORK § 2, 5, 6
- **HTML + CSS + SVG + JS pur**, `<script>` classiques, pas de modules, pas d'outil de construction, pas de React/Vue.
- **GSAP 3.15.1** (cœur + Draggable + InertiaPlugin + MotionPathPlugin + Flip) pour toute animation qui réagit à l'enfant, tout enchaînement et tout glisser-déposer. Optionnels : Physics2DPlugin, MorphSVGPlugin.
- **Howler.js 2.2.4** pour les bruitages, **canvas-confetti 1.9.4** pour la fête de fin.
- Bibliothèques **copiées dans `vendor/`**, jamais chargées depuis un CDN (hors ligne + Cloudflare Access). Ajouter les nouveaux fichiers à `sw.js`.
- Phaser / KAPLAY / PixiJS : non (KAPLAY seulement pour un futur jeu d'action). Rive / Lottie : non.
- Kit commun `thea-kit.js` : **source dans `jeux-thea`**, copie dans chaque jeu, **jamais modifiée dans un jeu** (FRAMEWORK § 9).

### Économie de tokens (obligatoire) → FRAMEWORK § 12
1. Lire ce fichier, puis seulement la section utile de `docs/FRAMEWORK.md`.
2. **Ne jamais lire en entier** un fichier de contenu (dessins, recettes, tableaux) : `grep -n` puis lire autour.
3. **Ne jamais ouvrir `vendor/`, `node_modules/`.**
4. **Ne jamais réécrire ce que la pile fait** : glisser → Draggable ; enchaînement → `gsap.timeline()` ; attente → `gsap.delayedCall()` ; déplacement dans le DOM → Flip ; son → Howler. Un `pointermove` fait main ou des `setTimeout` en cascade = signal d'alerte.
5. Éditions ciblées, jamais réécrire un fichier entier. Un sujet par modification.
6. **Tests ciblés, pas de bout en bout par réflexe** (règle d'or d'Alban, 28/11/2026) : une fonction ajoutée ou corrigée se teste *spécifiquement* (`--only <id>`, l'écran ou le geste touché). La suite complète (`play-check.js` sans filtre, `overlap-check.js` toutes tailles) **seulement pour un gros changement** (moteur, kit commun, mise en page, migration). Toujours ne lire que la fin (`… 2>&1 | tail -20`).
7. Le contenu est déclaratif : ajouter une recette ou un tableau ne touche pas au moteur.
8. Mettre à jour README + partie spécifique de ce `CLAUDE.md` quand la structure change.

### Tests et mise en ligne → FRAMEWORK § 10, 11
- **Aucune mise en ligne sans tests verts** (dernière ligne `VERDICT: OK`) : les tests *ciblés* sur ce qui a changé suffisent pour une petite modif (règle 6). `playwright-core` est installé dans `~/thea-jeux/node_modules` (Chrome : `/Applications/Google Chrome.app`).
- Les nouveaux dessins restent à valider par Alban sur la tablette.
- **Numéro de build** : après toute modification, avant le commit, `python3 ../jeux-thea/tools/build.py` (jamais de numéro ni de `VERSION` à la main) → FRAMEWORK § 11.
- Commits en français, messages courts et parlants. Dépôts publics : jamais de secret, jamais `deploy.py` (local, gitignoré).

### Mise en ligne sur Coolify → FRAMEWORK § 11
Tous les sites tournent sur **Coolify (Dedibox), projet `thea`**, derrière Cloudflare Access `*.montaigu.org`. **Un `git push` ne met jamais en ligne** (pas de webhook). Se lance **depuis le Mac mini** (les scripts passent par l'accès SSH root à la Dedibox ; l'API HTTP de Coolify répond 403, ne pas l'essayer).

Deux modes, selon le site (la commande exacte est dans la partie propre au jeu, plus haut) :
- **Coolify construit depuis GitHub** (cuisine, habille, veto, dessine) : tests verts → `python3 ../jeux-thea/tools/build.py .` → commit → `git push` → `python3 ~/.openclaw/scripts/coolify-deploy.py <app>`. Le script attend la fin et affiche `✅ Déploiement terminé` ; il déploie **le dernier commit poussé**, donc un oubli de push = ancienne version en ligne.
- **Script local `deploy.py`** (accueil `jeux-thea`, `cherche`) : tests verts → `build.py` → commit → `git push` (sauvegarde) → `python3 deploy.py`. Il empaquette les fichiers de sa liste `FILES` (un nouveau fichier servi doit y entrer) et refuse si le numéro de build n'est pas à jour.

Vérifier (un `curl` public tombe sur la page Access, 302, ça ne prouve rien) :
- `python3 ~/.openclaw/scripts/coolify-deploy.py --list` : nom, uuid et statut de chaque app.
- `python3 ~/.openclaw/scripts/dedibox.py exec "docker ps --format '{{.Image}} {{.Status}}' | grep <uuid>"` : en mode GitHub, l'image porte le **SHA du commit** déployé (`<uuid>:<sha>`), à comparer à `git rev-parse HEAD`. En mode `deploy.py` (tag `latest`), regarder un fichier dans le conteneur (`docker exec <conteneur> grep … /usr/share/nginx/html/index.html`).
- Côté tablette, le kit affiche 🔄 si le numéro de build du serveur a changé.

Hors de portée d'une session de jeu (c'est le travail de Clawd) : créer l'app Coolify d'un nouveau jeu, l'ingress cloudflared, le CNAME, l'accès Cloudflare. Un nouveau jeu sans app Coolify → le demander, ne pas improviser.
<!-- COMMUN:FIN -->
