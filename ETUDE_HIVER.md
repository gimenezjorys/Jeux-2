# Étude Hiver — acte 2 sur le Pré (16/12/2026)

Sources : M62 (Claude) et M63 (ChatGPT), résumées dans `_external/M62_hiver_claude.md` et `_external/M63_hiver_chatgpt.md`.
Outil : `tools/etude_hiver.py`. Un robot joue l'acte 1. Le robot moyen rejoue ensuite le Pré sous la neige, sur le jardin
du Pré laissé par ce robot (débutant, moyen ou bon), avec l'équipement de fin de jeu. Les champignons hérités sont gelés,
ceux plantés en hiver sont chauds. La règle de glace vit dans `sim_equilibrage.advance` (inactive hors de l'étude, vols de
référence inchangés).

## Ce sur quoi les deux IA s'accordent
- Garder le parfait au centre : ne jamais l'interdire pendant tout l'acte.
- La glace est un outil (on glisse), pas une pénalité. Le dégel est définitif.
- On plante toujours des champignons normaux. Ne rien effacer. Ne pas exiger 100 %.
- Prototype sur le Pré seul. Tout l'art par le code, sauf une image du Pré en hiver.

## Mesures (robot moyen en hiver, 6 à 8 parties par jardin)

| Règle | Porte des relais | Durée (jardin débutant / moyen / bon) | Glace change le tir | Sans progrès (série max) |
|---|---|---|---|---|
| R1 M62 (parfait = dégel) | distance | 2,0 / 2,1 / 3,7 min | 66–70 % | 3–12 % (1) |
| R2 M63 (chaud dégèle 2 voisins) | distance | 2,3 / 4,1 / 5,2 min | 77–83 % | 9–27 % (3) |
| R1 | N dégels dans le tronçon (M62) | 13,0 / 9,0 / 8,3 min, une partie à 43 min | 42–66 % | 15–20 % (**28**) |
| R2 | N dégels dans le tronçon | **bloqué** (0/18 finies) | — | 97 % |
| **R1** | **N dégels devant le lance-pierre, où qu'ils soient** | **10,3 / 12,3 / 11,3 min** (4,6–21,9) | 38–51 % | 26–33 % (10) |

N = min(8, ⌈0,6 × gelés du tronçon⌉), 0 si moins de 3 gelés.

## Leçons
1. **Sans porte liée au dégel, l'Hiver est vide.** Avec l'équipement de fin de jeu, on traverse le Pré hérité en 2 à 9 lancers.
   C'est le vrai risque, qu'aucune des deux IA n'avait vu.
2. **La glace se sent** : elle change le point d'arrivée de plus de 5 m dans 38 à 83 % des lancers (seuil M62 : 35 %).
3. **R2 (dégel par contagion) bloque** : la chaleur ne franchit pas les trous du jardin. Le robot ne plante pas exprès
   à côté des gelés ; un joueur le ferait peut-être, mais M63 le décrit lui-même comme une corvée de jardinage. Écartée.
4. **R1 avec une porte « dégels devant le lance-pierre »** tient presque tous les critères. Durée stable quel que soit
   le jardin hérité (écart max/min 1,2, seuil 1,6), aucune partie bloquée, série sans progrès ≤ 10 (seuil 12).
5. Restent hors cible : la durée (11 min pour un biome, cible 15–25) et la part de lancers sans record ni dégel (~30 %,
   seuil M62 20 %). Le « vrai choix » glisse/parfait (critère 2 de M62) n'est pas mesuré : le robot tente le parfait au
   hasard, il ne choisit pas.

## Proposition
- Garder **R1 + porte « dégels devant le lance-pierre »** pour le prototype dans le jeu, sur le Pré seul.
- 11 min par biome × 4 biomes ≈ 45 min d'acte 2 si l'on décline. On ne décline qu'après un test humain (3 personnes
  sur 5 comprennent « parfait = dégel » en 5 lancers ou moins, sans texte).
- Avant de coder, à décider par l'utilisateur : acte 2 dans la campagne, ou d'abord en « Friche givrée » / « lancer du
  jour givré » (plan J1 de M62, moins risqué, utile même si l'acte 2 est abandonné).


## Suite (16/12, nuit 6)

La règle retenue (R1, relais « degel2 ») est dans le jeu : « Pré d'hiver » sur la carte après la Clairière (GDD §18). Reste à faire : essai humain, puis Patins, repère du premier champignon, image d'hiver dédiée (mission ChatGPT) et les 3 autres biomes si l'essai plaît.

## Acte 2 complet (16/12, nuit 8)

Ajouts : 4 biomes enchaînés, Patins (rebond glace ×0,70 après le 1er Printemps), combo de dégel (3 parfaits sur glace de suite → chapeaux gelés à 1,5 m fondent aussi). Mesure `tools/etude_hiver.py --biomes 1 2 3 4 --patins`, R1 + degel2, n=4 par source :

| Robot | Acte 2 (min) | Plage |
|---|---|---|
| débutant | 44,4 | 33,7–54,2 |
| moyen | 37,3 | 34,2–44,3 |
| bon | 39,2 | 32,6–46,3 |

Toutes les parties finies ; pire série sans progrès : 9 lancers ; pire biome seul : 28 min (débutant, Marais). Les robots « bons » ne sont pas plus rapides : la glace casse leurs grands vols, c'est voulu (tout le monde re-apprend).
