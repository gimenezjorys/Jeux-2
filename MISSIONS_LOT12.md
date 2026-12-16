# Lot 12 — des améliorations qui se sentent « comme dans un jeu de fusée » (16/12/2026)

**Pourquoi.** Retour de l'utilisateur : « les améliorations devraient avoir beaucoup plus d'impact, comme dans les jeux où on
améliore une fusée ; amélioré = on va beaucoup plus loin ; un joueur qui rate son timing peut quand même s'en sortir grâce aux
améliorations, un peu cheatées, des bonds de fou… mais faut pas casser le jeu, ni le mécanisme ». Aujourd'hui, par décision
(D2 du GDD), aucune amélioration n'allonge directement un saut.

**Mode d'emploi.** Une conversation neuve par IA. Colle le prompt M59 tel quel (il contient son contexte) à **Claude (claude.ai,
réflexion étendue)** et à **ChatGPT (Réfléchis)** : deux avis indépendants. Rapporte-moi les deux réponses complètes. Je les
traiterai comme des données et je testerai les idées retenues dans nos robots avant de les mettre dans le jeu.

## M59 — Claude et ChatGPT : refondre les améliorations pour qu'elles se sentent

```
CONTEXTE — Boingarden, petit jeu web mobile (Phaser 4 + TypeScript), gratuit, public 12+, sessions de 2-10 min.
Boucle : on tire une graine au lance-pierre (vitesse de lancer FIXE 18 m/s, angle et force choisis au doigt) ; elle rebondit sur des
champignons ; toucher l'écran juste avant le contact = « rebond parfait » (sortie +15 %, rend un coup d'ailes, série de parfaits) ;
toucher en l'air = coup d'ailes (nombre limité) ; un plongeon (pique vers le sol) s'achète plus tard. Là où la graine s'écrase, un
champignon pousse : on construit sa propre route, persistante ; deux champignons proches fusionnent (4 tailles). Vitesse horizontale
plafonnée à 9 m/s (10 avec vent arrière) : sans ce plafond, les sauts devenaient illisibles (p90 de 60 à 98 m au lieu de ~25 m).
4 biomes de 470 à 720 m (Pré, Marais avec mares, Crêtes avec vent au-dessus de 6 m, Grotte avec plafond), relais à mi-biome, porte au bout.
Économie : une monnaie (spores), gain ≈ distance + rebonds + ciel (bouffées, spore dorée), bonus de porte.
Améliorations actuelles (40 niveaux, 70 500 spores ; la boutique se vide vers la fin du jeu) — valeur = temps de partie gagné grâce
à elle, mesuré par robots :
- Battements : +1 coup d'ailes par lancer, 8 niveaux, +25 %.
- Chapeau large : rayon des champignons +3 %/niveau, 16 niveaux, +10 %.
- Ressort : vitesse minimale de sortie d'un rebond +1 m/s, 5 niveaux, +7 %.
- Tempo : fenêtre du parfait 0,10 → 0,18 s, 8 niveaux, +2 %.
- Plongeon : 3 niveaux, +7 %.
Durées mesurées par nos robots (simulation déterministe, copie Python) : joueur moyen 76 min, bon 52 min, débutant 107 min, joueur qui
ne fait jamais de parfait 84 min ; sans aucun achat, le moyen finit en ~2 fois plus de temps ; sans planter de champignons, personne
ne finit. Cible : ~1 h 20 pour un joueur moyen.
Ce qu'en dit le créateur : « les améliorations devraient avoir beaucoup plus d'impact, comme dans les jeux où on améliore une fusée ou
un lanceur : amélioré, on va beaucoup plus loin ; un joueur qui rate son timing peut s'en sortir grâce aux améliorations, un peu cheatées,
des bonds de fou ; mais il ne faut pas casser le jeu ni le mécanisme (le rebond parfait doit rester ce qui compte le plus) ».
Contraintes : aucun contenu d'autres jeux (ne cite pas de noms de jeux comme modèle à copier, décris des mécanismes) ; pas d'achat réel ;
pas de dark patterns ; développeur solo aidé d'IA ; tout doit être testable par nos robots.

MISSION
1. Diagnostic : pourquoi des améliorations à +2-25 % chacune « ne se sentent pas » ? Quels ordres de grandeur rendent un progrès
   perceptible dans les jeux de lancer/rebond à améliorations (ex. distance ×2, ×5 entre début et fin) ? Donne des chiffres, avec
   leur incertitude.
2. Propose 3 refontes complètes et cohérentes, de la plus prudente à la plus audacieuse. Pour chacune : la liste des améliorations
   (nouvelles ou modifiées), l'effet chiffré par niveau, la courbe de prix, ce que le joueur ressent à 10 min / 30 min / 1 h, et
   comment le rebond parfait garde sa valeur (ex. les améliorations multiplient le parfait au lieu de le remplacer). Pense notamment à :
   vitesse ou force de lancer améliorable, plafond horizontal qui monte, rebonds qui gardent plus d'énergie, élan/série qui monte plus
   vite, coup d'ailes plus puissant, aimant à spores, « super-rebond » rare, niveaux plus longs pour absorber la puissance.
3. Le risque principal : des sauts si longs qu'on ne voit plus rien, qu'on saute les biomes ou que le jardin qu'on plante ne sert plus.
   Comment l'éviter (caméra, longueur des biomes, obstacles qui montent en même temps, plafond doux…) ?
4. Pour la refonte que tu recommandes : les 5 mesures que nos robots doivent vérifier (ex. distance moyenne d'un lancer à chaque
   heure de jeu, écart entre joueur qui fait des parfaits et celui qui n'en fait pas, durée totale) et les seuils à atteindre.
Réponds en français. Sois concret, chiffré, critique ; signale ce qui est incertain.
```

## M60 — ChatGPT (image), conversation de M16 : traînée « herbes folles » (récompense de la Friche)

Joins 2 images de référence des traînées (`public/assets/cosm/trail_leaf.webp` et `public/assets/cosm/trail_sparkle.webp`). Un seul message, 1 image.

```
Same style as the two reference trail images I attached (same game, cosmetic trail drawn behind a flying seed): chunky cartoon, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, transparent background, wide horizontal strip about 2.3:1 (for example 1024x445), elements getting smaller and fainter toward the left, no text, no letters, no numbers. The "wild grass" trail: a playful swirl of golden wild-grass blades, small seed heads and two tiny dandelion fluffs, straw yellow and soft green, as if blown by the wind toward the left. Must read clearly at small size on a sky-blue background.
```

Ce que tu me rapportes : l'image (fond transparent si possible). Je la recadre, la passe en WebP et remplace l'image provisoire (`public/assets/cosm/trail_wild.webp`).

## M61 — ChatGPT (image), conversation de M16 : icône de la Foulée (nouvelle amélioration)

Joins 2 images de référence de la boutique (`public/assets/ui/flaps.webp` et `public/assets/ui/dive.webp`). Un seul message, 1 icône.

```
Same style as the reference icons I attached (same game shop): chunky cartoon game icon, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, centred, transparent background, square 512x512, readable at 40 px, no text, no letters, no numbers. The "Stride" upgrade (more top speed forward): a small round orange seed character with a tiny leaf sprout on top, zooming horizontally to the right, leaning forward with a determined happy face, three bold white-and-mint speed lines streaming behind it, a small golden chevron arrow pointing right in front of it. Clear fast forward motion, playful.
```

Ce que tu me rapportes : l'image (fond transparent si possible). Je la recadre, la passe en WebP et la branche (`public/assets/ui/stride.webp`).
