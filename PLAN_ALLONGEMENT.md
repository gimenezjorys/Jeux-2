# Plan pour allonger Boingarden (proposition du 16/12/2026, à valider)

Sources : M52 à M56 (_external/M53-M55_synthese.md), mesures de nos robots, lecture du code, critique adverse. Le jeu actuel n'a pas été modifié.

## Mesures des robots (16/12, 60 parties par robot, version actuelle)

| | Joueur moyen | Bon joueur |
|---|---|---|
| Aujourd'hui | 41,2 min, 117 lancers | 26,6 min, 81 lancers |
| Biomes ×1,5 sans autre changement | 91,4 min, 223 lancers | 60,3 min, 156 lancers |

Leçon de la 2e ligne : allonger fait plus que doubler la durée, mais c'est du remplissage.
- Le joueur gagne 142 000 spores pour 64 700 d'achats : **la boutique est vide dès les Crêtes**.
- Il passe ensuite 13 à 23 min par biome sans rien à acheter.
- Allonger seul est donc exclu. Ça ne vaut qu'avec des relais (on repart d'un terrain vide, la boucle la plus amusante), des variantes et des achats nouveaux.

## Ce qui est écarté
- Prestige qui efface le jardin.
- Champignons qui fanent.
- Prix gonflés.
- 2e monnaie qu'on peut farmer.
- « Plongée » par appui long : incompatible avec le toucher actuel (battement et parfait se décident à l'appui).
- Stalactites qui punissent.
- Toute aide cachée dans la physique ou la fenêtre du parfait, et toute aide dans le lancer du jour.

## Ordre proposé (chaque livraison est jouable et mesurée)

1. **Doubler par les données (1 à 2 jours)**
   - 2 à 3 relais par biome. L'ancien relais de mi-biome reste le relais n°1 : aucune sauvegarde n'est cassée.
   - Biomes allongés de +40 à 60 %, remplis avec les spéciaux qui existent déjà.
   - Distance qui rapporte des spores plafonnée à la longueur actuelle, pour que la boutique ne se vide pas trop tôt.
   - Dans le simulateur : un robot faible, et les mesures « champignons re-touchés » et « murs de lancers sans progrès ».
   - Cible : robot moyen à 75–85 min, boutique vide à ±10 % de la fin, pas de mur de plus de 12 lancers.
2. **Une variante par biome, sans texte à lire (2 à 3 jours)**
   - Pré : pissenlit ascenseur (données seules).
   - Marais : nénuphars qui coulent.
   - Crêtes : rafales annoncées et visibles.
   - Grotte : une variante qui ne punit pas.
   - Captures aux 2 tailles, puis 3 essais par de vrais joueurs.
3. **Première capacité, sans geste nouveau (2 à 3 jours)** — *faite le 16/12 : le Plongeon (GDD 6.2)*, avec sa propre ligne d'achat. La piste la plus sûre d'après le code : « 2e toucher dans le même saut = plongée » (le toucher est aujourd'hui ignoré à ce moment-là). Les 4 améliorations actuelles ne bougent pas. Le prix suit la formule de M56 (délai cible × revenu par minute mesuré).
4. **Friche, le mode sans fin (1 à 2 jours)** — *faite le 16/12 (GDD 8.3) ; pétales de paliers en attente d'accord*
   - Le générateur du lancer du jour, déjà écrit, enchaîne des jardins toujours différents.
   - Récompense : des records. Les pétales seulement sur des paliers uniques (environ 15 au maximum).
   - **Point de publication itch.io** : environ 1 h 20 de campagne, plus le mode sans fin.
5. *Non faite (16/12) : le robot débutant ne bute jamais (20 parties : au plus 1 lancer de suite sans progrès, 5,4 min au pire sans record ni achat). Rien à ajouter, donc pas de Carnet non plus.* **Aide au joueur vraiment bloqué (1 jour), seulement si le robot faible bute.** Un champignon sauvage de secours pousse près du dernier point sûr, visible et annoncé. Fusion objectifs + étoiles en un « Carnet », pour ne pas ajouter de système.
6. *Étude préparée le 16/12 (M62, M63, MISSIONS_LOT13.md) avant tout code.* **Prototype Hiver sur le Pré seul (2 à 3 jours)**, puis on décide si on le poursuit. Les nouveaux biomes faits main (Canopée, Sources chaudes) viennent ensuite, si l'on vise les 3 h. **Fait le 16/12 (nuit, 6) : « Pré d'hiver » jouable depuis la carte (GDD §18) ; essai humain à faire avant les 3 autres biomes.**

## Plus tard (avec la collecte anonyme, M40)
- Caler les seuils de l'aide et de la difficulté sur de vrais joueurs.
- Graines différentes débloquées par les pétales (Gemini).
- Lancer du jour enrichi (modificateur de la semaine, code à partager).

## Rappel plateforme (vérifié le 16/12, texte paraphrasé)
- CrazyGames, Basic Launch : 4 indicateurs comparés aux autres jeux. Durée de jeu, rétention J1, conversion vers le jeu, taux de clic. Aucun seuil publié ; « les bons jeux font souvent 10–15 % de J1 ».
- Poki : pas de J1 dans le test. Durée de plus de 3 min exigée à l'étape « Player Fit ».
- Donc : la 1re heure et la raison de revenir le lendemain comptent autant que la durée totale.
