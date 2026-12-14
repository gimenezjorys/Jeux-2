# M07 — Comité de lecture (ChatGPT, présumé : retour collé sans en-tête juste après la question sur les modes de ChatGPT)

Reçu le 14/12/2026.

## Réponse archivée

### 1. Classement
1. C (SILLAGE) — boucle tactique à 5 tirs, montée de multiplicateur et salle du jour : vrai potentiel de rétention web sans plomber un dev solo.
2. H (BASCULE) — règle unique ultra-lisible, circuit en bois satisfaisant sur mobile comme sur desktop, génération procédurale rentable à long terme.
3. A (ÇA REPOUSSE) — l'échec qui devient terrain de jeu est limpide en 5 secondes, mais l'équilibrage de la distance et des biomes demande du soin.
4. B (NUIT NOIRE) — très bonne accroche visuelle et boucle tendue de 45 s, mais le balayage pur sur 10 000 fenêtres risque de fatiguer le doigt et le rendu.
5. D (SOL ÉLASTIQUE) — principe drôle, mais la physique de groupe sur sol déformable génère facilement des bugs de collision frustrants.
6. F (MOI × 12) — fantastique sur le papier, mais 12 fantômes lisibles et synchronisés sans UI illisible est un cauchemar d'UX en solo.
7. E (PATATRAS) — deux phases mal collées (empilage lent puis destruction) qui cassent le rythme court attendu sur portail.
8. G (GRANDE MARÉE) — sculptage de sable précis au doigt + simulation de vagues et douves : trop lourd techniquement, boucle trop molle.

### 2. Fiches (dev solo / accroche 5 s / rejouer demain / originalité)
| | Notes | Défaut le plus grave | Jeux proches | Correction proposée |
|---|---|---|---|---|
| A | 7 / 9 / 6 / 7 | Champignons agglutinés aux mêmes coordonnées : piste chaotique au lieu d'une progression lisible | non vérifié | Un champignon actif par zone de grille, ou fusion de deux champignons proches en ressort géant à angle fixe |
| B | 6 / 9 / 6 / 7 | Balayer frénétiquement 45 s : fatigue sur mobile, imprécision à la souris | non vérifié | Taps sur interrupteurs-clés et vagues d'extinction ; le balayage ne sert qu'aux retardataires |
| C | 7 / 8 / 8 / 8 | Un mur mal placé au 2e tir bloque sa propre ligne : 3 tirs frustrants | non vérifié | Dernier sillage semi-perméable ou destructible par un tir chargé de plein fouet |
| D | 5 / 8 / 6 / 7 | Membrane élastique + dizaines de billes : comportements imprévisibles, blocages durs à déboguer | non vérifié | Sol découpé en 4 ou 5 trampolines indépendants à tension réglable |
| E | 5 / 7 / 5 / 6 | Empilage de formes hétéroclites lent et capricieux : le joueur part avant la chute | non vérifié | Supprimer l'empilage manuel : tour instable générée, à faire basculer au bon angle |
| F | 5 / 7 / 6 / 8 | À 6–8 fantômes superposés, on perd par confusion visuelle | non vérifié | 5 ou 6 clones maximum, couloirs distincts, code couleur par boucle |
| G | 4 / 6 / 5 / 6 | « Creuser consomme du sable » contre-intuitif en 5 s et dur à lire de profil | non vérifié | Blocs et digues pré-taillés avec budget fixe, montée d'eau par paliers rapides |
| H | 8 / 8 / 8 / 7 | Ordre des aiguillages trop dur à anticiper : tâtonnement aveugle | non vérifié | Aperçu clair de l'état de chaque aiguillage ; 2 ou 3 types de billes lisibles (lourde, rebondissante, double) |

### 3. À éliminer d'abord
- G (GRANDE MARÉE) : trop risqué techniquement en solo, lecture visuelle trop lente.
- E (PATATRAS) : deux jeux distincts, physique d'objets asymétriques ingrate à stabiliser en moins de 90 s.

### 4. Deux concepts proposés
- **AIMANTÉ** — on lâche des boulons sur un plateau d'électroaimants qui s'inversent à chaque impact pour guider la chute vers des cibles payantes. 5 s : un boulon frôle un aimant bleu qui l'attire puis passe rouge et repousse le suivant dans un panier doré. Boucle : vagues de 45–60 s, pièces par cible remplie, améliorations permanentes (aimants plus larges, boulons multipliés, cibles bonus). Retour : nouveaux aimants (pulsés, mobiles, ressorts), tableau du jour. Jeux proches : non vérifié.
- **COUPE-CIRCUIT** — on trace en un trait des ponts conducteurs entre batteries et ampoules avant que la surcharge ne fasse fondre le câble. 5 s : un trait relie une pile à une ampoule qui s'allume en cascade, le câble rougit et claque. Boucle : manches de 35–60 s, quota d'ampoules, watts comme monnaie, améliorations (résistance thermique, longueur de trait, relais). Retour : circuits plus denses, composants spéciaux, circuit quotidien. Jeux proches : non vérifié.

## Évaluation (Claude)
- **Fiabilité : moyenne.** Format respecté, mais **aucune recherche web n'a été faite** : les 8 rubriques « jeux proches » et les 2 concepts proposés sont « non vérifié ». L'avis vaut comme jugement de design, pas comme preuve d'originalité. La note d'originalité 7 de H contredit la recherche interne (rayon « tri de billes / marble » saturé, voisin « Marble Gates: Ball Sort Puzzle »).
- **Retenu** : classement comme une voix sur trois ; correctifs A (fusion / un champignon par zone), B (interrupteurs-clés, balayage secondaire), E (tour générée, on ne joue que la bascule), F (plafond de clones, couloirs) ; élimination de G et E cohérente avec la critique interne (G originalité 5, E faisabilité 3).
- **Écarté** : correctif C « tir chargé qui casse le mur » (ajoute une 2e règle ; l'annulation du dernier tir suffit) ; correctif D « 4–5 trampolines » (supprime le geste distinctif de corde ; la carte de hauteurs 1D règle déjà le risque).
- **Concepts proposés** : AIMANTÉ = variante de Bascule (pachinko à état changeant) avec une physique magnétique moins lisible → à fusionner éventuellement comme habillage, pas un 9e concept. COUPE-CIRCUIT = genre « trace un trait » déjà écarté en interne (Un Seul Trait, surexploité). Aucun des deux n'entre dans la sélection.
- Aucune instruction parasite dans la réponse.
