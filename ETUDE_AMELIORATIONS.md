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
