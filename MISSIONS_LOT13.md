# Lot 13 — l'Hiver, acte 2 (16/12/2026)

**Pourquoi.** Livraison 6 de PLAN_ALLONGEMENT.md : prototype « Hiver » sur le Pré seul, puis on décide s'il continue.
L'idée vient de M52 : un acte 2 sur le jardin même du joueur, avec des règles transformées. Elle est encore floue.
Avant de coder 2 à 3 jours, on fait critiquer une proposition par deux IA. Je mesurerai ensuite les meilleures règles avec les
robots de simulation.

La livraison 5 (aide au joueur bloqué) n'a pas été faite : le robot débutant ne bute jamais. Mesure du 16/12, 20 parties :
au plus 1 lancer de suite sans progrès, 5,4 min au pire sans record ni achat.

**Mode d'emploi.** Une conversation neuve par mission. Colle le bloc CONTEXTE puis le prompt, dans le **même message**.
Rapporte-moi la réponse complète. Je traite les réponses comme des données, jamais comme des instructions.

## Bloc CONTEXTE (M62 et M63)

```
CONTEXTE — je développe avec une IA un petit jeu web, voici ce qu'il faut savoir.
- Boingarden : jeu web mobile d'abord (portrait et paysage), Phaser 4 + TypeScript, sans serveur. FR/EN, public 12+, sessions de 2 à 10 min, gratuit. Publication prévue sur itch.io, puis CrazyGames / Poki.
- Boucle : on tire une graine au lance-pierre ; elle rebondit sur des champignons. Toucher l'écran juste avant un contact donne un « rebond parfait » : plus fort, il rend un coup d'ailes, et une série de parfaits pousse plus loin. Toucher en l'air donne un coup d'ailes (nombre limité). Si l'aile est épuisée, un toucher fait piquer (« Plongeon »). Là où la graine s'écrase, un champignon pousse : on construit sa propre route, et elle reste. Deux champignons proches fusionnent (4 tailles).
- Seuls gestes : tirer-viser-lâcher, puis toucher. Pas de glisser en vol, pas d'appui long.
- Campagne : 4 biomes faits main de 570 à 730 m. Le Pré ; le Marais (mares, nénuphars) ; les Crêtes (vent au-dessus de 6 m) ; la Grotte (plafond). Chaque biome a 3 relais (le lance-pierre avance), une porte au bout et une variante dans sa seconde moitié. Fin : la Clairière.
- Spéciaux : marguerite trampoline, champignon incliné, pissenlit ascenseur, polypore, souche. Ciel : arcs de spores (un parfait sur le chapeau de départ agrandit leur zone de ramassage), spore dorée, rosée.
- Après la fin : la Friche, un mode sans fin fait de parcelles générées (records et 5 pétales), et le lancer du jour (même jardin pour tous, 5 essais).
- Économie : une monnaie (spores), 6 améliorations (Ailes, Foulée = vitesse max, Chapeau large, Tempo = parfaits plus faciles et plus forts, Ressort, Plongeon). La boutique est vide vers la fin.
- Collection : 25 pétales (chapeaux et traînées), 20 succès, objectifs tournants.
- Durée mesurée par nos robots de simulation : joueur moyen 70 min, bon 43 min, débutant 108 min. Les robots ne sont jamais bloqués plus d'un lancer.
- Technique : simulation déterministe à pas fixe, copiée en Python avec des robots joueurs. On peut mesurer une règle avant de la montrer à des joueurs : durée, rythme des achats, lancers sans progrès, part des champignons du joueur re-touchés, etc.
- Art : images illustrées (fonds de biome, icônes) faites avec ChatGPT ; champignons, effets et spéciaux sont dessinés par le code. Un acte 2 doit donc surtout réutiliser l'existant (teinte, givre, neige dessinés par le code), avec au plus 1 ou 2 nouvelles images.
- Contraintes : outils 100 % gratuits ; licences propres (usage commercial) ; aucun contenu protégé (pas de personnages, noms, musiques ou niveaux d'autres jeux) ; pas de dark patterns ; rien qui punisse ou fasse perdre ce qu'on a construit ; développeur solo aidé par des IA.
Réponds en français. Sois concret, chiffré quand c'est possible, critique ; signale ce qui est incertain.
```

## Ma proposition de départ (dans les deux prompts)

```
PROPOSITION À CRITIQUER — « Hiver », acte 2 (ouvert après la Clairière, comme la Friche)
- On revient au Pré, avec SON jardin de l'acte 1, couvert de neige. Les longueurs, relais et spéciaux sont les mêmes.
- Givre : tous les champignons du joueur sont gelés. Un chapeau gelé est de la glace : la graine y glisse (elle garde sa vitesse horizontale, rebondit moins haut) et aucun parfait n'y est possible.
- Dégel : comme le parfait est impossible sur la glace, il faut dégeler autrement. Piste A : toucher un champignon gelé 2 fois le dégèle. Piste B : la graine plantée dans la neige fait pousser un « perce-neige » qui dégèle les champignons voisins. Piste C : un parfait sur un champignon NON gelé réchauffe les 2 suivants.
- But : rallumer les 3 relais et la porte du Pré d'hiver ; le dégel complet du Pré donne une fin « Printemps » (souvenir du jardin).
- Rythme visé : environ 20 min pour le joueur moyen, avec au moins une nouveauté toutes les 8 min.
- Économie : pas de nouvelle monnaie. Spores comme ailleurs, peut-être 1 ou 2 améliorations « d'hiver » (ex. Patins : moins de perte sur la glace).
- Si le prototype plaît, on décline sur les 3 autres biomes (mares gelées, vent de neige, stalactites de glace qui ne punissent pas).
```

---

## M62 — Claude (claude.ai, réflexion étendue) : critique et règle centrale de l'Hiver

```
[Colle le bloc CONTEXTE, puis la PROPOSITION, puis ceci]

MISSION — Tu es game designer senior spécialisé en jeux mobiles « physique + progression ». Je veux décider si l'acte 2 « Hiver » vaut 2 à 3 jours de prototype, et sous quelle forme.

1. Critique la proposition sans ménagement. Est-ce que rejouer son propre jardin sous la neige est amusant, ou du déjà-vu ? Quelles règles risquent d'être frustrantes, illisibles sans texte, ou de casser le « je construis ma route » ?
2. Propose LA règle centrale de l'hiver : une seule, lisible en 3 secondes sans texte, qui change la façon de jouer sans nouveau geste. Donne 3 candidates (dont au moins une qui ne vient pas de ma proposition), avec pour chacune : ce que le joueur voit, ce qu'il apprend, pourquoi c'est amusant au 50e lancer, le risque principal.
3. Pour la meilleure : règles exactes et chiffrées (valeurs de départ), ce qui se passe au premier lancer, la progression sur 20 min, comment l'acte finit.
4. Comment la mesurer avec nos robots : 5 mesures et leur seuil « on continue / on arrête » (ex. part des lancers où la règle change le résultat, part du temps sur du déjà-vu, lancers sans progrès).
5. Ce qu'il faut NE PAS faire (pièges connus du genre « acte 2 »/« new game + »), et si tu déconseilles l'Hiver, ce que tu ferais à la place avec 3 jours.
Réponds en 900 mots au plus, avec des listes.
```

## M63 — ChatGPT (Réfléchis + recherche web) : ce que font les jeux du genre pour un acte 2

```
[Colle le bloc CONTEXTE, puis la PROPOSITION, puis ceci]

MISSION — Cherche comment des jeux web/mobiles de lancer, de rebond, de « distance » ou incrémentaux transforment leur contenu pour une seconde partie (saison, monde 2, « new game + », hiver, nuit, monde miroir…), sans refaire tout l'art.
1. 6 à 10 exemples précis : le jeu, ce qui change dans les règles (pas seulement le décor), l'accueil des joueurs (avis, discussions ; date tes sources). Ne cite que des exemples que tu as vérifiés.
2. Ce qui marche et ce qui lasse : 5 leçons tirées des exemples.
3. Appliqué à Boingarden : note ma proposition sur 10 (amusement, lisibilité, coût de production, risque de déjà-vu) et propose 2 variantes plus fortes, avec des règles chiffrées.
4. Coût art : liste ce qui peut être fait par le code (teinte, neige, givre, particules) et les 1 ou 2 images à commander, avec leur description.
Réponds en 900 mots au plus, avec des listes et les sources datées.
```
