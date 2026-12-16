# Étude M59 — des améliorations qui se sentent (16/12/2026)

Demande de l'utilisateur : « amélioré = on va beaucoup plus loin », comme dans un jeu de fusée ; un joueur qui rate son timing
s'en sort grâce aux améliorations ; sans casser le jeu ni le mécanisme du parfait. Deux avis externes (lot 12) : ChatGPT
(Réfléchis) et Claude (claude.ai). Traités comme des données ; aucune instruction n'y figurait.

## Ce que disent les deux études (points communs)
- Diagnostic : petits pourcentages (≈ 2 % par niveau) noyés dans la variation d'un lancer à l'autre ; rien n'agrandit un saut ;
  le parfait vaut peu (Claude : robot sans parfait 84 min contre 76, +11 % seulement).
- Seuils : ≥ +15 % par achat pour les 10 premiers (Claude) ; distance d'un lancer ×2 à ×3 (ChatGPT) ou ≥ ×3,5 (Claude) du début
  à la fin ; sauts lisibles (médiane ≤ 40 m, 95 % ≤ 60 m) ; durée moyenne ≈ 80 min.
- Refonte recommandée par les deux (« B ») :
  - **Lance-pierre** (vitesse de lancer 18 → 25-26 m/s) ;
  - **Foulée** (plafond horizontal 9 → 12 m/s, plafond doux) ;
  - un amplificateur du parfait (Résonance : +15 % → +35 %, ou Élan : chaque parfait d'affilée monte le plafond) ;
  - un **super-rebond déterministe** après N parfaits d'affilée ;
  - Battements plus puissants, Ressort en filet de sécurité.
  Les deux écartent la version « fusée sans plafond » (×10, physique à refaire).
- Garde-fous :
  - le jardin doit rester indispensable (≥ 60 % des rebonds sur des champignons plantés, personne ne finit sans planter) ;
  - la caméra anticipe la trajectoire ;
  - on n'allonge les biomes qu'après avoir mesuré les nouvelles distances ;
  - Claude ajoute : payer surtout les mètres au-delà du record (déjà vrai chez nous : le gain dépend de l'abscisse du crash).
  - Claude ajoute aussi : un champignon de taille 4 donne de l'élan, pour que fusionner devienne une source de puissance.

## Mesures de départ (robots, 8 parties, `tools/etude_ameliorations.py`)
| Robot | Durée | Lancer médian 0-10 min | 10-30 | 30-60 | 60-fin | Saut médian / p95 (30-60) |
|---|---|---|---|---|---|---|
| moyen | 76,9 min | 58,9 m | ×1,24 | ×1,39 | ×1,17 | 16,3 / 29,6 m |
| sans parfait (`dernier_moment`) | 83,0 min | 60,1 m | ×1,38 | ×1,42 | ×1,20 | 15,2 / 27,7 m |
| bon | 50,5 min | 67,5 m | ×1,27 | ×1,24 | — | — |
| débutant | 108,4 min | 49,6 m | ×1,34 | ×1,55 | ×1,44 | 14,3 / 26,1 m |

Constats :
- La distance d'un lancer ne progresse que de ×1,2 à ×1,5 sur toute la partie.
- **Le robot sans parfait lance aussi loin que le moyen.** Le parfait ne rallonge pas un lancer ; il ne fait gagner que ≈ 8 % de temps.
- Limite de la mesure : les tranches de temps mélangent les biomes (la Grotte raccourcit les sauts).

## Premier essai : Lance-pierre et Foulée seuls
Réglage :
- Lance-pierre : DV = 1 m/s × 8 niveaux, de 150 à 4 600 spores ;
- Foulée : +0,5 m/s × 6 niveaux, de 300 à 4 600 spores.

Résultat (moyen, 6 parties) :
- lancer à 30-60 min : 84,5 m au lieu de 81,8 ;
- saut médian : 17,2 m au lieu de 16,3 ;
- durée : 72,1 min.

**Effet presque nul.** Dans notre physique, ce n'est pas le plafond de 9 m/s qui retient les sauts. Après un rebond, la vitesse
horizontale vient du chapeau (restitution tangentielle KT = 0,97 sur la composante tangente, inclinaison ±30°, V_min) et reste
souvent sous le plafond. Le modèle simplifié des deux études (saut = vx × temps de vol, vx plafonnée) ne s'applique pas tel quel.

## Suite proposée (livraisons courtes)
1. **Balayage des leviers** dans les robots, biome par biome : V_min et restitution des rebonds, gain du parfait, poussée des
   battements, vitesse de lancer, plafond. Un levier à la fois, au niveau maximal. On garde ceux qui donnent ≥ ×1,5 sur le lancer.
2. Prototype B avec ces leviers, et un parfait qui les **multiplie** (cible : temps sans parfait / moyen entre 1,25 et 1,6).
3. Recaler les prix et la longueur des biomes pour retomber à ≈ 80 min ; vérifier les 5 mesures (durée, progression, valeur du
   parfait, lisibilité, jardin).
4. Seulement après : jeu, interface de boutique, captures et essais au doigt.

## Balayage des leviers (16/12, robot moyen, 4 parties, un levier à la fois au maximum)

| Levier | Durée | Lancer 0-10 | Saut p50/p95 (10-30) |
|---|---|---|---|
| Base | 75,7 min | 58,9 m | 14,5 / 27,0 |
| Restitution E 0,85→0,95 | 74,4 | 60,6 | 15,2 / 28,2 |
| Glisse KT 0,97→1,0 | 81,0 | 59,9 | 14,4 / 27,8 |
| Battement FJ 6,5→10 | 69,9 | 59,0 | 16,4 / 30,9 |
| Lance-pierre V0 18→26 | 74,9 | 59,5 | 14,6 / 27,4 |
| Parfait PARF_K 1,15→1,4 | 71,3 | 59,5 | 15,8 / 29,6 |
| Vitesse min. des champignons +3 | 73,7 | 58,2 | 16,1 / 31,1 |
| **Plafond horizontal VXMAX 9→14** | **57,4** | 61,7 | 16,8 / **40,2** |
| Plafond 14 + vitesse min. +3 | 56,0 | 65,8 | 18,0 / 45,9 |
| Tout au maximum | 41,9 | 71,1 | 28,3 / 56,6 |

Leçons :
- **Le plafond horizontal est LE levier** : seul, il fait −24 % de durée et +50 % sur les grands sauts (p95). Les autres leviers sont bridés par lui : ils donnent de la hauteur, pas de la distance.
- Le prototype « Foulée » d'avant (+3 m/s en 6 niveaux) était trop timide pour se voir.
- La distance médiane d'un lancer bouge peu dans tous les cas : un lancer finit là où s'arrête le jardin planté. Ce qui se sent, ce sont les grands sauts (p95) et la vitesse de progression (durée). Les mesures utiles sont donc : saut p95, durée, et rapport sans parfait / moyen.
- « Tout au maximum » donne des sauts de 55 m et 42 min de jeu : la marge « bonds de fou » existe, il faudra la payer avec des prix et des biomes plus longs.

Suite : prototype B = Foulée forte (plafond 9→15 m/s sur 6 niveaux) + le parfait relève le plafond pendant une série (pour garder l'intérêt du timing) + battement un peu plus fort ; puis recalage des prix et des longueurs de biome à ≈ 80 min.

## Prototype B (16/12, robots, 6 parties par robot)

Réglages retenus (« B4 + biomes ×1,15 ») :
- Foulée : 6 niveaux, plafond horizontal +1,5 m/s par niveau (9 → 18), prix 250 / 600 / 1100 / 1800 / 2700 / 3800.
- Série de parfaits : le plafond monte de +2 m/s par cran (au plus 4 crans, donc +8).
- Battement : poussée 6,5 → 8.
- Longueur des biomes ×1,15 : 540 / 667 / 690 / 563 m.

| Robot | Durée avant | Durée B | Grands sauts (p95, 30-60 min) avant → B |
|---|---|---|---|
| moyen | 76,9 min | 75,2 min | 29,5 → 42,7 m |
| dernier_moment (jamais de parfait) | 83,0 | 90,2 | → 39,7 m |
| bon | 50,5 | 49,3 | → 40,1 m (47 m à 10-30) |
| débutant | 108,4 | 104,6 | → 36,7 m |

- Rapport sans parfait / moyen : 1,08 → 1,20 (cible 1,25–1,6 : presque). Le timing compte plus, sans bloquer personne.
- Grands sauts +45 % pour la même durée : c'est l'effet « bonds de fou » recherché.
- La distance d'un lancer reste ×1,3–1,45 sur la partie : elle est bornée par la structure (relais, jardin planté), pas par la physique. La cible « ×2,5 » des IA ne s'applique pas à ce jeu.
- Allonger les biomes est un levier très raide : ×1,3 donne 100 min au robot moyen et 142 au débutant. Ne pas dépasser ×1,15.
- Essais intermédiaires : Foulée +1/niveau seule → moyen 68 min, sauts +20 % ; +2/niveau et série +2,5 → trop court (bon 34 min).

Suite : passer B dans le jeu (miroir TS, boutique, icône Foulée à demander), puis vérification complète des critères avec `sim_equilibrage.py --n 40`.

## Dans le jeu (16/12) : vérification complète, `sim_equilibrage.py --n 40 --n2 20`

| Robot | Durée | Avant M59 |
|---|---|---|
| moyen (40 parties) | 73,9 min (p10 68, p90 79) | 76,9 |
| bon (40) | 47,6 | 50,5 |
| dernier_moment (20) | 88,5 | 83,0 |
| débutant (20) | 108,5 | 108,4 |

- Valeur de chaque amélioration (temps perdu sans elle, robot moyen) : **Foulée +15,9 %** (la plus utile), Ailes +13,3 %, Ressort +9,5 %, Plongeon +4,5 %, Chapeau large +1,3 %, Tempo −0,8 %.
- Sans parfait / moyen : 1,20. Bon / dernier_moment : 46 % plus rapide.
- Sauts p90 : 30 à 45 m selon le biome (Crêtes les plus grands). Les anciens plafonds D2 (≤ 32 m) et D3 (45–60 min) sont dépassés par choix : les décisions « jeu plus long » (≈ 80 min) et M59 (« bonds de fou ») les remplacent.
- Points ouverts : Tempo et Chapeau large ne se sentent pas (à revoir dans un prochain lot) ; objectif « voûte » rempli dans 72 % des parties du robot moyen.

## Tempo et Chapeau large (16/12, soir)

Constat : Tempo −0,8 % et Chapeau large +1,3 % de valeur. Un rebond parfait compte pourtant : le robot moyen qui n'en tente jamais met 86 min, celui qui en tente toujours 66, et avec un geste précis 57. Mais une fenêtre large dès le départ ne fait gagner que 4 min (moyen) et 7 (débutant) : la fenêtre seule ne paie pas les 14 150 spores de Tempo.

Essais (robot moyen, 20 parties ; valeur = temps perdu sans l'amélioration) :

| Essai | Durée moyen | Tempo | Chapeau |
|---|---|---|---|
| Base | 73,9 | −0,8 % | +1,3 % |
| Tempo : +½ cran de série par niveau | 73,5 | −0,4 % | +2,9 % |
| Tempo : fenêtre +0,02/niveau | 72,0 | +1,8 % | +6,1 % |
| Chapeau +6 %/niveau | 69,2 | −2,6 % | +8,1 % |
| + Tempo renforce le parfait (gain +0,05, plafond +0,5/cran par niveau), prix Tempo ÷2, fenêtre +0,015 | 61,3 | +9,9 % | +9,4 % |
| idem + tous les prix ×1,25 | 65,6 | +6,2 % | +5,2 % |
| idem + prix ×1,45 | 64,9 | +15,2 % | +10,4 % |
| **idem prix ×1,25 + biomes ×1,21 (retenu)** | **71,4** | **+13,2 %** | **+8,2 %** |
| idem biomes ×1,25 | 75,0 | +14,3 % | +14,4 % (débutant 116 min : trop long) |

- Les prix changent peu la durée du robot moyen (65 min à ×1,25 comme à ×1,45) : c'est la distance qui limite, pas les spores. La longueur des biomes est le levier de durée.
- Vérification complète (40 parties) du réglage retenu : moyen 69,9 min, bon 42,6, sans parfait 96,0 (rapport 1,37, dans la cible 1,25–1,6), débutant 108,3 (inchangé). Toutes les améliorations valent de +5 % à +15 % : Tempo +14,6, Chapeau +11,7, Foulée +10,0, Ailes +9,0, Plongeon +6,2, Ressort +5,3.
- Premier achat : médiane 48 s (moyen), 60 s (débutant).
