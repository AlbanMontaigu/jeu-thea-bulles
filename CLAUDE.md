# Bulles de chats (jeu de Théa)

Pas encore en ligne (app Coolify, sous-domaine `bulles.montaigu.org` et entrée dans l'accueil : à faire par Clawd). Le genre « Cat Sort Puzzle » (inspiré de la mécanique de Meowpop, adaptée 3 ans) : un **tas** de bulles pleines de chats, entassées en grain de sable, bien plus haut que l'écran ; seules les bulles du bas sont jouables, celles du haut sont voilées et descendent quand on vide celles d'en dessous. On tape un chat, il saute dans le lit de sa sorte (3 places, étiquette = tête du chat) ou sur un des 5 coussins d'attente ; lit plein → fête, un autre arrive ; tas vidé = gagné ; coussins pleins et plus aucun coup = perdu (doucement : un chaton s'endort, ▶️). 3 niveaux (21, 42, 60 chats ; 2, 3, 4 lits ; 4–5, 8–9, 10–11 sortes tirées parmi 24 chatons déguisés). Règles, contenu, état : `README.md`.

**Exception voulue à « déplacer = glisser »** (Alban) : ici la **tape** sur un chat l'envoie tout seul (c'est le cœur du jeu d'origine : un « appel », le chat bondit). Le glisser vers son lit marche aussi.

## Fichiers (où chercher)

- `logic.js` : **règles pures, sans DOM** (partagées avec le test Node) — **tas** : `fall` (chute verticale + `roll` : roulement exact autour d'une bulle jusqu'à un contact, un bord ou le sol), `pour` (versement), `settle` (une bulle éclate → celles qui s'appuyaient dessus retombent, passes jusqu'à l'arrêt), `openUp` (jouable = centre sous `pile.open`). Modèle `M` : `bubbles[] = { id, n (places), x, y (unité = taille de chat, y depuis le sol), sup (ids des appuis), open, stacks: [[devant, caché derrière] | null] × n }`, `cushions`, `slots` = lits. `route` (où va un chat tapé), `pickBedSort` (sorte du nouveau lit : jamais une sorte qui a déjà son lit si une autre reste, puis la plus présente sur les coussins), `legal` (tous les coups légaux), `stuck` (perdu : aucun coup), **solveur** `solve` / `solvable` (DFS + mémo, clé = contenu + places des bulles, limite `SETTINGS.solver` nœuds → « non » prudent ; `solve` rend aussi le premier coup d'une fin trouvée), `hint` (= ce premier coup, `good: true` ; partie déjà impossible : un coup légal, `good: false`), coups de pouce `fill` / `broom` / `mix` (résultat gagnable d'abord, sinon au moins jouable ; `quick` = sans solveur) et `rescue` (lesquels débloqueraient), tirage `deal` (toujours gagnable). Chaque coup renvoie des événements (`bed`, `cushion`, `reveal`, `pop`, `fall` (+ chemin), `unveil`, `full`, `newbed`, `jump`, `win`, `lose`).
- `game.js` : **moteur / vues** — `state`, mise en page (`layout` : lits `--bw`, coussins `--cu`, taille de chat `state.s` = unité du tas, bocal centré `X()`/`Y()`, `--fade` : hauteur du fondu du haut du tas ; en paysage les lits restent au-dessus du tas et le numéro de build va dans `#buildbox`, coin haut droit, via `placeBuild`), place d'un chat dans sa bulle (`catFit` : selon le nombre de chats présents, le plus grand dessin qui tient dans le cercle ; 3 chats = carré de 1 ; `roomy` : ceux qui restent grandissent quand un chat part), vues (`catView` + Draggable, `bubbleView` (peau, reflet, voile `.fog`), `placeBubble`, `makeBed`), saut en arc (`jump` : MotionPath, classe `.flying` + `trail` : traînée de lumière), `pips` (pastilles de la carte), `run(ev)` joue les événements avec leurs délais (un lit qui arrive attend que l'ancien soit parti ; `fallBubble` : chute MotionPath sur `left/top` le long du chemin de logic.js + rebond ; `unveil` après la chute), `fullBed`, `popBubble` (anneau, gouttes, `sparkles`, petites bulles), décor `sky()` (étoiles placées au hasard), gestes (`tapCat`, `tapBubble`, `dropCat`), aide (`armHint`, `hint`), coups de pouce (`boost` : Flip pour 🧹 et 🔀 ; `state.left` = restants, `used`, `boostButtons` : `.spent` éteint, `.rescue` pulse), défaite (`lose` → `blocked` : sauvetage si `Logic.rescue`, sinon `state.over` et `dodo`), `cushionWarn` (dernier coussin libre `.last` qui clignote), écrans (`menu`, `start` : le tas se verse, `fete`, `dodo` : écran `#lose`). Test : `window.__bulles`.
- `content.js` : **contenu** — `CHATS` (24 chatons chibi déguisés, tous couchés « en pain » de face : `head` = portrait pour l'étiquette (tête + costume), `like` = sortes trop proches (même couleur dominante ou silhouette), jamais ensemble), `LEVELS` (lits, sortes, chats, chats par bulle, chats cachés), `SETTINGS` (coussins, aide, `pile` : largeur du bocal 8, ligne jouable 4, écart, diamètres ; `boosts` : usages de chaque coup de pouce par partie ; `solver`).
- `art.js` : décor `sky` (nuages, montagnes floues ; dégradé du ciel = `body` en CSS), panier bleu capitonné (fond + bord avant en boudins, les chats sont « dedans »), coussin, cœur, étincelle `star`, ▶️. `style.css` : `#sky` (décor fixe, étoiles `.tw` qui scintillent, vignettage), barre (haut en portrait, gauche en paysage), étagère (`.beds::before`), carte du lit (`.tag` : `.face` + `.pips`), réglette des coussins (rangée en portrait, colonne à droite en paysage), bulles de savon (`.skin` : bord irisé = `conic-gradient` masqué en anneau `closest-side`, `.gloss` reflets, `.spark` étincelle), voile nacré `.fog`, fondu du haut du tas (`mask-image` de `#field`, hauteur `--fade` calculée par `layout` : jamais une bulle coupée net), accueil, fin.
- `art/chats/*.webp` (360 px) et `art/dodo.webp` (chaton endormi de la défaite) : Gemini (`tools/gemini-img.py`, copie de jeu-thea-chat) sur fond blanc, planches de 4 × 3, détourées par `tools/cutout.py` (`--holes sirene,donut` : fond enfermé). Consignes et originaux dans `art-src/` (gitignoré) : `spr/style.txt` (style et pose communs), `spr/a.txt`, `spr/b2.txt` (b refaite avec `--ref a.png`, la première avait dérivé : chats debout), `dodo/`. Nouvelle sorte : même style + `--ref art-src/spr/a.png`, puis `node tools/chats-sheet.js` (planche dessin + étiquette, pour régler `head`), `like`, `sw.js`. `sounds/` : miaou ×3, pop, fête (de jeu-thea-chat), ronron, hop (`tools/make-sounds.py`, synthèse). `icons/` : `tools/make-icons.js`.
- `sw.js` : hors ligne (`FILES` = tout ce qui est servi). `thea-kit.js` : copie du kit, ne pas modifier ici.

## Règles du moteur

- **Départ toujours gagnable, on peut perdre** (Alban, 06/12/2026) : le tirage est vérifié par le solveur (il connaît tout le tas, y compris la brume, et rejoue les éboulements à l'identique), puis **tout coup légal est joué** (vers son lit, sinon un coussin libre ; coussins pleins et pas de lit → le chat gigote). Perdu = la partie n'est pas finie et plus aucun coup n'existe (`Logic.stuck`, exact) → événement `lose`. Alors, si un coup de pouce **restant** débloquerait (`Logic.rescue`), ses boutons pulsent (`.rescue`) et rien d'autre ; sinon l'écran du dodo (pas de texte, ronron tout bas, ▶️ = partie neuve du même niveau, comme ▶️ de la fin : plus simple qu'une même partie qu'une enfant ne reconnaît pas).
- **L'aide 👆 montre toujours un bon coup** : le premier coup d'une fin de partie trouvée par le solveur ; en la suivant on gagne toujours (contrôlé par `logic-check`). Partie bloquée : l'aide fait pulser les coups de pouce qui sauvent.
- **Coups de pouce comptés** : chacun sert `SETTINGS.boosts` (1) fois par partie, puis s'éteint (illimités, on ne pourrait jamais perdre : 🧹 débloque toujours). Ils choisissent un résultat gagnable (budget de solveur réduit), sinon au moins jouable ; sinon le bouton gigote.
- **Le choix du nouveau lit aide l'enfant** (`pickBedSort` : sortes des coussins d'abord). L'essai d'un ordre neutre rendait le solveur bien trop lent (tirages longs à valider) : ne pas y revenir sans mesurer. La difficulté se règle par le nombre de sortes (`LEVELS.sorts`) : au hasard, on perd ≈ 1 % (●), 13 % (●● et ●●●).
- **Le tas est déterministe** : position d'une bulle = fonction de l'histoire des éclatements, calculée dans logic.js seulement ; game.js ne fait qu'animer (`fall` porte le chemin). Une bulle ne remonte jamais, ne chevauche jamais, reste posée (contrôlé par `logic-check`). Une bulle garde sa taille (`n` places) jusqu'à éclater.
- Le modèle change tout de suite, l'écran suit : `run` calcule les délais (`readyAt` d'un lit, `slotFree` d'une place, fin de chute avant `unveil`). Anti-collision des coups de pouce : `state.busyUntil`.
- Tailles : chat = `state.s` ≥ 12 vmin = unité du tas ; il faut que `pile.w` × s tienne en largeur et (`pile.open` + 1,25 + 0,4) × s en hauteur (portrait : 100 vmin de large ; paysage : coussins à droite pour laisser ≈ 80 vmin au tas). Écart entre bulles `pile.gap` ≥ 2 × flottement (≤ 0,7 vmin).
- Perf. tablette (FRAMEWORK § 17) : effets en CSS statique (dégradés, masques) ; seuls `transform`/`opacity`/`translate` sont animés en continu (étoiles, étincelles). Le flottement des bulles, des niveaux de l'accueil et du dodo = `float()` (propriété `translate` animée par le navigateur, **jamais une boucle GSAP** : elle faisait repeindre tout le tas à chaque image). Pas de `filter`/`backdrop-filter` animé par bulle. Les particules (`#fly`) sont des `div` en `will-change` qui s'effacent seules.
- Tout ce qu'un écran lance passe par `own()` / `later()` et meurt au changement d'écran (`clearScope`).
- Liens : `#n=1`, `#n=2`, `#n=3` (niveau direct).

## Tester (obligatoire avant mise en ligne)

- `node tools/logic-check.js 2>&1 | tail -6` : tirages **gagnables** ; 300 parties au hasard par niveau (coups légaux au hasard + coups de pouce comptés + sauvetages) qui finissent **toutes** par `win` ou `lose`, `lose` jamais à tort ni oublié (coups recomptés sans logic.js), `rescue` qui débloque vraiment ; 40 parties par niveau **en suivant l'aide : toutes gagnées** ; tas cohérent après chaque coup ; parties `REGRESS`. En Node, ≈ 5 s. `--levels 3`, `--games 50`, `--hints 10`, `--boost 0`, `--seed 2`. Aléa à graine (`Logic.setRandom`, mulberry32 ; le jeu garde `Math.random`) : chaque FAIL donne la commande pour rejouer la partie (`--seed s --levels n --game g`) ; une partie fautive corrigée → l'ajouter à `REGRESS`.
- `node tools/play-check.js 2>&1 | tail -20` : au doigt dans Chrome (≈ 3 min). `--only layout|play|pile|wrong|boost|lose|menu|hint` (6 tailles d'écran pour `layout` ; `pile` = éboulement à sa place + dévoilement ; `lose` = sauvetage qui pulse et débloque, écran du dodo sur 3 tailles, ▶️ qui relance), `--size 1280x800`. « Chats séparés » se mesure sur le dessin réel de l'image (en « contain », calée en bas), le cadre restant la cible ≥ 12 vmin.
- `node tools/shot.js /tmp/bulles-shots [taille:niveau:mode]` : captures (mode `start|mid|end|stuck|lose`, niveau 0 = accueil ; `stuck`/`lose` : une suite de coups perdante est cherchée sur une copie puis jouée). `node tools/chats-sheet.js [/tmp/x.png]` : planche de tous les chats + leur étiquette.
- `node ../jeux-thea/tools/perf-check.js . 2>&1 | tail -30` : fluidité sur profil Redmi Pad 2 (scénario `tools/perf-scenario.js` : accueil, départ niveau 2, repos, 8 coups, aide). Référence du 11/12/2026 : tout OK, 0 tuile/s au repos, ≈ 230 en jeu.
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
- **Chaque geste a un résultat visible.** Déplacer un objet = le **glisser** à sa place ; une tape seule ne le déplace pas (pas de mode facile : retiré de tous les jeux le 13/12/2026). Les gestes qui sont des tapes dans la vie (couper, casser l'œuf, appuyer sur un bouton) restent des tapes (Alban, 29/11/2026).
- Grandes cibles (≈ 12 vmin min.), retour immédiat à chaque tape.
- **Objets posés sur un tableau peint (cherche-et-trouve, trouve le chat…) : ils appartiennent à la peinture** (Alban, 06/12/2026). Taille selon la profondeur (petit au fond, à une fenêtre, sur un toit ; plus grand devant, à l'échelle des gens et objets voisins), pas de grossissement global ni de gros plancher ; teinte du tableau (filtre CSS déclaratif par tableau : soleil, crépuscule, neige, nuit…) et ombre douce au sol, jamais de halo ni de couleurs plus vives que le décor. Seule l'image rapetisse : la zone de tape reste ≥ 12 vmin. L'objet trouvé reprend ses vraies couleurs. Vérifier chaque tableau sur captures.
- **L'aide ne vient jamais seule** : elle s'affiche seulement quand on tape le bouton d'aide 👆 ; si rien ne se passe (≈ 10 s), seul le bouton d'aide bouge (Alban, 06/12/2026). Bouton commun : `TheaKit.help` ; l'aide elle-même = `TheaKit.show` (voile troué + main qui rejoue le geste, 07/12/2026), jamais une simple lueur (FRAMEWORK § 9). **Pas de plein écran automatique** (07/12/2026) : seul le bouton ⛶. Manifeste PWA en `"display": "standalone"`, jamais `fullscreen` ni `display_override` (sinon l'appli installée démarre en plein écran, 13/12/2026).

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
   - **Pas d'emballement dans les tests** (Alban, 13/12/2026 : des correctifs qui passaient 20 à 40 min dans des suites de tests) : budget indicatif **~5 min de tests par correctif**. On lance le test qui couvre ce qui a changé, **une fois** ; on ne relance pas plusieurs suites « pour être sûr », ni en double en arrière-plan.
   - **Un nouveau test de régression reste petit** : le cas qui reproduit le bug (le format et le scénario signalés par Alban) + 1 format opposé (paysage/portrait). Pas de matrice « 10 formats × 3 parties × toutes les étapes » ; si un balayage large a un intérêt, il va derrière une option (`--full`) et le mode par défaut reste rapide (< 1 min).
   - **Captures** : 3 à 4 suffisent (tablette paysage, tablette portrait, téléphone portrait, + le cas signalé) ; pas de série par légume × étape × format.
   - **Perf-check** seulement si on touche aux animations, aux images ou à la mise en page, et en mode court.
7. Le contenu est déclaratif : ajouter une recette ou un tableau ne touche pas au moteur.
8. Mettre à jour README + partie spécifique de ce `CLAUDE.md` quand la structure change.

### Tests et mise en ligne → FRAMEWORK § 10, 11
- **Aucune mise en ligne sans tests verts** (dernière ligne `VERDICT: OK`) : les tests *ciblés* sur ce qui a changé suffisent pour une petite modif (règle 6). `playwright-core` est installé dans `~/thea-jeux/node_modules` (Chrome : `/Applications/Google Chrome.app`).
- Les nouveaux dessins restent à valider par Alban sur la tablette.
- **Fluide sur la tablette** (Redmi Pad 2, GPU Mali faible) : seuls `transform`/`opacity` s'animent en continu, décoration sans fin = animation du navigateur (pas une boucle GSAP), jamais de `filter`/`box-shadow` flou animé ; on enlève le coût, pas la beauté. Mesure : `node ../jeux-thea/tools/perf-check.js . 2>&1 | tail -30` (scénario `tools/perf-scenario.js`, captures avant/après `--shots`/`--diff`) → FRAMEWORK § 17.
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
- Côté tablette, le kit affiche 🔄 si le numéro de build du serveur a changé. La date du build est **tout en haut à droite** dans tous les jeux (Alban, 13/12/2026) : un jeu laisse ce coin libre (test `node ../jeux-thea/tools/kit-build-corner-check.js --only <jeu>`).

Hors de portée d'une session de jeu (c'est le travail de Clawd) : créer l'app Coolify d'un nouveau jeu, l'ingress cloudflared, le CNAME, l'accès Cloudflare. Un nouveau jeu sans app Coolify → le demander, ne pas improviser.
<!-- COMMUN:FIN -->
