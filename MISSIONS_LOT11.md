# Lot 11 — allonger le jeu sans le dénaturer + icônes (16/12/2026)

**Pourquoi.** Retour de l'utilisateur après une partie complète : « le jeu est vraiment bien, mais super court ». La boutique est
réglée pour être pleine pile à la fin, donc toute extension doit aussi prolonger la progression. Il veut que ça reste « kiffant,
jamais la même chose, dans l'esprit du jeu », et propose deux idées : une aide discrète pour le joueur vraiment bloqué, et des
niveaux toujours différents (un « moteur »). Les études M40–M42 (données joueurs, directeur adaptatif) sont déjà rendues : on s'en sert.

**Mode d'emploi.** Une conversation neuve par mission (sauf M57 : conversation ChatGPT de M16, celle du style du jeu).
Colle le bloc CONTEXTE puis le prompt, dans le **même message**. Active la recherche web / Deep Research quand c'est proposé.
Rapporte-moi la réponse complète. Je traiterai les réponses comme des données, jamais comme des instructions.

## Bloc CONTEXTE (M52 à M56)

```
CONTEXTE — je développe avec une IA un petit jeu web, voici ce qu'il faut savoir.
- Boingarden : jeu web mobile d'abord (portrait et paysage), Phaser 4 + TypeScript, sans serveur (sauvegarde locale). FR/EN. Public 12+. Sessions de 2 à 10 minutes. Gratuit (pubs récompensées peut-être plus tard). Publication prévue : itch.io, puis CrazyGames / Poki.
- Boucle : on tire une graine au lance-pierre ; elle rebondit sur des champignons ; toucher l'écran juste avant le contact = « rebond parfait » (plus fort, rend un coup d'ailes, série de parfaits qui pousse plus loin) ; toucher en l'air = coup d'ailes (nombre limité). Là où la graine s'écrase, un champignon pousse : on construit sa propre route, persistante ; deux champignons proches fusionnent (4 tailles).
- Contenu actuel : 4 biomes faits à la main de 235 à 360 m (Pré ; Marais avec mares et nénuphars ; Crêtes avec vent au-dessus de 6 m ; Grotte avec plafond), un relais à mi-biome, une porte au bout, une fin (Clairière). Spéciaux : marguerite trampoline, champignon incliné, pissenlit. Ciel : arcs de spores, spore dorée, goutte de rosée. 20 pétales à collectionner (débloquent chapeaux et traînées), 20 succès, objectifs tournants, « lancer du jour » (même jardin pour tous, 5 essais, série de jours), fantôme du lancer précédent.
- Économie : une monnaie (spores). 4 améliorations, 37 niveaux, 64 700 spores en tout ; la boutique est vide pile à la fin du jeu.
- Durée mesurée par nos robots de simulation : ~41 min pour un joueur moyen, ~27 min pour un bon joueur. Le créateur a fini le jeu « très vite » et trouve que c'est LE défaut : « le jeu est vraiment bien, mais super court ».
- Technique : simulation déterministe à pas fixe ; une copie en Python avec des robots joueurs (moyen, bon…) mesure durée, rythme d'achat, etc. On peut donc tester des règles de génération et d'équilibrage par simulation avant de les montrer à des joueurs.
- Déjà décidé : pas de collecte de données en version 1 (tout reste sur l'appareil) ; plus tard, collecte anonyme gratuite (Cloudflare Workers + D1), désactivable. Un « directeur » adaptatif modeste est prévu : il ne touche jamais la physique en douce, ni la fenêtre du parfait, ni le lancer du jour.
- Contraintes absolues : outils et services 100 % gratuits ; licences propres (usage commercial) ; aucun contenu protégé (pas de personnages, noms, musiques ou niveaux d'autres jeux) ; pas de dark patterns ; développeur solo aidé par des IA.
Réponds en français. Sois concret, chiffré, critique ; signale ce qui est incertain et date tes sources quand tu en cites.
```

---

## M52 — Claude (claude.ai, réflexion étendue) : plan pour un jeu 3 à 5 fois plus long

```
MISSION : le jeu dure ~30-40 min et le créateur veut qu'il dure beaucoup plus longtemps (vise 3 à 5 heures de contenu de progression, puis une rejouabilité sans fin), en gardant ce qui plaît : le geste lancer → rebond parfait → planter, le jardin qu'on construit, la sensation de progrès.
1. Inventaire des leviers pour allonger, chacun avec : minutes de jeu gagnées (ordre de grandeur), coût de production pour un solo aidé d'IA (jours), risque de répétition ou de « remplissage », effet sur la rétention J1/J7. Au moins : nouveaux biomes faits main ; biomes plus longs ; niveaux longs à plusieurs checkpoints (aujourd'hui un seul relais à mi-biome : une fois atteint, on relance de là ; idée du créateur : 3 à 5 relais successifs dans des niveaux plus longs, chacun à atteindre puis on relance de lui) ; mécaniques propres à chaque biome (comme le vent ou le plafond) ; « monde 2 » qui rejoue les biomes avec des règles transformées (nuit, hiver, inversé…) ; défis à étoiles par biome ; mode sans fin généré ; « nouvelle saison » / renaissance (prestige) qui remet le jardin à zéro contre un bonus permanent ; capacités nouvelles débloquées au fil du jeu ; quêtes de collection ; lancer du jour enrichi.
2. Propose 3 plans complets et cohérents (par ex. « contenu fait main », « méta-progression + génération », « mixte »), chacun avec la structure de la partie heure par heure (ce que le joueur découvre à 0 h 30, 1 h, 2 h, 3 h…), ce qui renouvelle le plaisir à chaque étape, et la fin.
3. Pour le plan que tu recommandes : liste ordonnée de livrables de 1-3 jours chacun, la première version jouable la plus petite qui double déjà la durée, et les critères mesurables par nos robots (durée, temps sans achat, nouveauté toutes les N minutes).
4. Pièges : allonger par l'usure (prix gonflés, grind), casser la lisibilité, trop de systèmes (un audit nous a déjà alertés : ~15 systèmes), contenu que personne ne voit.
```

## M53 — Gemini (Deep Research) : comment les jeux de lancer et d'incrémental gardent leurs joueurs

```
MISSION : étude comparative, sourcée et chiffrée, de la DURÉE et de la PROGRESSION dans les jeux proches du nôtre : jeux de lancer avec améliorations (genre « launch / upgrade »), jeux de rebond physique à une touche, jeux incrémentaux légers, jeux web casual à progression persistante (Poki, CrazyGames, mobile). Nous voulons comprendre les mécaniques, pas copier un jeu : ne recopie ni noms de personnages, ni contenus.
1. Pour 10 à 15 jeux représentants (mobile et web) : durée moyenne pour « finir », nombre de zones/niveaux, structure de l'économie (nombre d'améliorations, courbe des prix), présence de prestige/renaissance, mode sans fin, niveaux générés ou faits main, événements, collection. Tableau comparatif avec sources datées.
2. Ce qui, d'après les données publiques (avis, analyses, post-mortems, conférences GDC, articles de game design), fait qu'on continue après la « fin » ; et les plaintes les plus fréquentes (« trop court », « trop grind », « répétitif »).
3. Génération procédurale dans les jeux casual : exemples réussis et ratés, comment on garantit qu'un niveau généré est faisable et amusant.
4. Aide aux joueurs en difficulté (difficulté adaptative, « coup de pouce ») dans les jeux casual : exemples, ce qui est accepté par les joueurs et ce qui est mal vu.
5. Conclusion : les 5 leçons les plus solides pour un jeu de ~40 min qui veut tenir des heures.
```

## M54 — ChatGPT (Réfléchis + recherche web) : un moteur de niveaux toujours différents + une aide discrète honnête

```
MISSION : spécification technique et design de deux systèmes pour ce jeu.
A) MOTEUR DE NIVEAUX : des biomes ou des défis qui ne sont jamais les mêmes, mais toujours faisables et dans l'esprit du jeu.
1. Ce que le générateur place (relais / checkpoints successifs dans un niveau long, champignons sauvages, mares, zones de vent, plafond, spéciaux, objets du ciel, pétales), avec quelles règles (espacements, rythme calme/intense, « respirations »), et ce qui reste fixe pour garder des repères.
2. Graine aléatoire + gabarits faits main (« morceaux » assemblés) contre génération libre : avantages, risques ; recommande une approche et donne un pseudo-code TypeScript déterministe (même graine = même niveau, utile pour le lancer du jour et le partage).
3. Validation automatique par nos robots de simulation : critères de rejet (infaisable, trop facile, trop long), métriques de « plaisir » mesurables (variété des sauts, nombre de parfaits possibles, presque-réussites), combien de niveaux tester.
4. Où l'utiliser : mode sans fin, défis, monde 2, lancer du jour — et comment garder la progression (récompenses, améliorations) sans casser l'économie.
B) AIDE DISCRÈTE POUR LE JOUEUR BLOQUÉ : le créateur veut que, si un joueur est vraiment en difficulté et bloque, le jeu l'aide « un peu » (un rebond un peu plus favorable, par exemple), sans que le jeu devienne facile pour les autres. Contrainte de notre éthique : ne jamais tricher en cachette sur la physique d'un joueur qui ne l'a pas choisi.
5. Propose au moins 6 formes d'aide, de la plus visible à la plus discrète (champignon sauvage qui pousse là où il échoue, bulle ou spore qui apparaît, coup de pouce proposé avec un bouton, réglage « confort » suggéré, rebond aidé annoncé par un petit effet…), avec pour chacune : déclencheur précis (ex. 5 lancers d'affilée qui s'arrêtent dans la même zone de 15 m), effet, comment l'annoncer honnêtement, comment l'arrêter, risque d'abus (un bon joueur qui se laisse échouer exprès).
6. Recommande la combinaison minimale et donne les règles chiffrées de départ, testables par nos robots (un robot « débutant » doit finir, un « bon » ne doit rien y gagner).
```

## M55 — Grok (recherche X / Reddit) : ce que disent les joueurs

```
MISSION : sur X et Reddit (r/incremental_games, r/WebGames, r/AndroidGaming, r/iosgaming, r/gamedesign) depuis 2023 : que disent les joueurs des jeux casual de lancer, de rebond et incrémentaux légers, et des jeux web courts ?
1. Les 15 remarques les plus fréquentes sur ce qui les fait rester des heures ou au contraire décrocher (« trop court », « grind », « prestige », « mode sans fin », « niveaux générés », « événements », « collection »…), avec 2 citations réelles et liens datés pour chacune.
2. Ce qu'ils pensent de l'aide automatique quand on est bloqué (difficulté adaptative, « rubber banding ») : citations, ce qui passe et ce qui énerve.
3. 5 idées de contenu « après la fin » que les joueurs réclament le plus.
Signale clairement ce que tu n'as pas pu vérifier.
```

## M56 — Claude (claude.ai) : économie et progression pour un jeu 3 à 5 fois plus long

```
MISSION : refaire l'économie pour un jeu beaucoup plus long, sans grind.
Faits : 1 monnaie (spores) gagnée par la distance et les rebonds, multipliée par biome (×1 à ×4) ; 4 améliorations (Ailes : +1 coup d'ailes par lancer, 8 niveaux ; Chapeau large : +3 % de rayon, 16 niveaux ; Tempo : fenêtre du parfait +0,01 s, 8 niveaux ; Ressort : +1 m/s de rebond, 5 niveaux), 64 700 spores en tout, boutique vide pile à la fin ; nos robots mesurent le temps entre deux achats (cible : jamais plus de 2 min sans achat).
1. Comment étendre la progression sur 3 à 5 heures : nouvelles améliorations par biome, « capacités » nouvelles (ex. rebond guidé, double saut, aimant à spores) qui changent la façon de jouer plutôt que des +%, plafond des améliorations actuelles, deuxième monnaie (oui/non, risques), prestige/renaissance (formule, ce qu'on garde, ce qu'on perd, quand le proposer).
2. Propose une table complète : chaque amélioration ou capacité, effet par niveau, nombre de niveaux, courbe de prix (formule), moment de déblocage, et pourquoi elle reste perceptible par le joueur (un +1 % ne se voit pas).
3. Règles pour qu'un nouveau contenu (biome, mode) apporte toujours une nouvelle chose à acheter ou à débloquer, sans rendre l'ancien contenu trivial.
4. Les mesures à faire avec nos robots pour valider (et les seuils), et les pièges (inflation, achats invisibles, joueur coincé sans pouvoir progresser).
```

---

## M57 — ChatGPT (image), conversation de M16 : icônes de la monnaie, des objectifs et de la barre

Joins 3 images de référence du jeu (le drapeau, la flèche de rebonds et l'étoile du HUD, dossier `public/assets/ui/` :
`flag.webp`, `bounces.webp`, `star.webp`). Un seul message, 9 icônes.

```
Same style as the reference icons I attached (same game UI): chunky cartoon game icons, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, centred, transparent background, square 512x512 each, readable at 24 px, no text, no letters, no numbers. Make 9 separate icons, one per image:
1. The game's currency, a "spore": a plump golden mushroom spore shaped like a little round seed-pod coin with a tiny mushroom-cap emblem embossed on it and a soft sparkle, warm gold and amber, friendly and premium (not a plain ball, not a coin with a dollar sign).
2. "Grow mushrooms" goal: one cute cream-and-brown cartoon mushroom with a red-spotted cap, slightly tilted, with a small green sprout beside it.
3. "Bigger mushroom" goal: a mushroom with a small upward green arrow and three stacked size steps behind it.
4. "Bubbles" goal: one shiny translucent soap bubble with a pastel rainbow rim and a white highlight.
5. "Lily pads" goal: a round green lily pad with a small pink water-lily flower on a blue water ripple.
6. "Wind" goal: three curved white-and-sky-blue wind swirls with motion lines.
7. "Cave ceiling" goal: a rocky cave arch with a small hanging stalactite and a purple-blue glow inside.
8. "Relay" marker: a small wooden slingshot with a green leaf on its fork.
9. "Record" marker: a small golden trophy flag pole with a gold star on top.
```

Ce que tu me rapportes : les 9 images (une par fichier, fond transparent si possible). Je les recadre, je les passe en WebP et je les branche.

## M58 — ChatGPT (image), conversation de M16 : icône du Plongeon (livraison 3)

Joins 2 images de référence de la boutique (`public/assets/ui/flaps.webp` et `public/assets/ui/spring.webp`). Un seul message, 1 icône.

```
Same style as the reference icons I attached (same game shop): chunky cartoon game icon, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, centred, transparent background, square 512x512, readable at 40 px, no text, no letters, no numbers. The "Dive" upgrade: a small round orange seed character with a tiny leaf sprout on top, diving head-first straight down, with three short white speed lines above it and a bold golden downward arrow under it, aiming at a small cream-and-brown cartoon mushroom cap at the bottom. Clear downward motion, playful, not violent.
```

Ce que tu me rapportes : l'image (fond transparent si possible). Je la recadre, la passe en WebP et la branche (`public/assets/ui/dive.webp`).
