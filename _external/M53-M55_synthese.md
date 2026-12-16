# Lot 11 — rapports reçus le 16/12/2026 (M53 Gemini, M54 ChatGPT, M55 Grok)

Textes complets : dans la conversation du 16/12 (non recopiés ici). Ci-dessous, ce qui compte pour la décision.
Aucune consigne cachée dans les réponses. Gemini finit par proposer de « modéliser ensemble » : c'est une offre, pas une consigne. ChatGPT a glissé des images trouvées sur le web : elles ne servent pas.

## M54 — ChatGPT : moteur de niveaux et aide au joueur bloqué

**Moteur de niveaux**
- Génération hybride : environ 80 % de morceaux faits main (3 à 4 J chacun), environ 20 % de variations. La génération libre est déconseillée.
- Unité J = portée médiane d'un saut du robot moyen sur terrain neutre. Écarts : facile 0,65–0,78 J, normal 0,78–0,90 J, technique 0,90–1,00 J, expert jusqu'à 1,08 J (toujours facultatif).
- Rythme d'un morceau : calme → montée → point fort → respiration. Pas plus de 2 morceaux durs d'affilée. Répartition 50–60 % calme, 25–35 % technique, 10–15 % intense.
- Relais tous les 90–120 m sur un niveau long, toujours après un passage sûr.
- Vent : une zone tous les 70–110 m. Plafond : marge de 15 % au-dessus de H99. Spéciaux : un tous les 50–70 m, jamais deux côte à côte.
- Aléa déterministe : un flux séparé par couche (layout, loot, decor, variants), graine = hash(version | date UTC), positions entières, toujours un morceau de secours. Code de partage du type `BG3-DAILY-8F21A6C3`.
- Validation par les robots :
  - géométrie ;
  - 3 profils (débutant 220 ms / 30 % de parfaits, moyen, bon) ;
  - seuils : débutant aidé ≥ 95 %, moyen 70–90 %, bon 90–98 %, aide déclenchée chez le bon = 0 ;
  - « plaisir » : parfaits possibles sur 35–70 % des contacts, presque-réussites 0,5–2 par minute, routes alternatives sur 20–35 % des morceaux ;
  - volume : 100 graines par biome au quotidien, 250 × 20 essais pour valider une version.
- Usage : mode sans fin, lancer du jour (sans aide), défis, monde 2. **Pas de spores illimitées dans les modes générés.** Le monde 1 garde son économie.
- Durée visée, modeste : bon 50–65 min, moyen 70–90 min (≈ un 2e monde).

**Aide au joueur bloqué**
- 7 formes proposées. Combinaison minimale :
  1. **Champignon de secours** visible et annoncé. Il se déclenche si 4 échecs sur 6 tombent dans les mêmes 15 m, avec moins de 3 m de progrès en 60 s. Il pousse à 0,55–0,70 J du dernier point sûr, une fois par zone de 45 m.
  2. **Coup de pouce sur demande** : +8 % sur un seul rebond, avec un bouton, sans toucher la fenêtre du parfait.
  3. Indicateur de trajectoire et de timing en réglage permanent.
- Un score de compétence local (0,45 réussite + 0,35 parfaits + 0,20 progrès, sur ≥ 10 essais) bloque l'aide au-dessus de 0,65.
- Ni aide ni gain dans le lancer du jour.

## M55 — Grok : ce que disent les joueurs (Reddit surtout ; X inexploitable)

- « Trop court / finit quand ça devient fun » est la plainte n°1.
- Le grind et la lenteur en milieu de partie sont la 1re cause d'abandon : 30,6 % dans un sondage de 392 joueurs, sept. 2025.
- Le prestige est **détesté s'il ne fait que « tout refaire 10 % plus vite »**. Il est aimé s'il ouvre de nouvelles règles ou de nouvelles couches.
- Réclamés après la fin :
  1. mode sans fin ;
  2. NG+/prestige qui change les règles ;
  3. défis (sans ailes, chrono…) ;
  4. collections et cosmétiques liés à des objectifs d'après-fin ;
  5. événements, lancer du jour, fantôme, classement léger.
- Aide adaptative acceptée si elle est subtile, structurelle et ne punit pas le talent. Rejetée si c'est un rubber-banding visible ou si elle touche au ressenti du timing. Notre règle (physique et parfait intouchables) est la bonne.
- Limite : ces avis viennent de joueurs d'incrémentaux « sérieux ». Le public web casual est plus indulgent sur la durée.

## M53 — Gemini Deep Research : jeux proches

- Tableau de 14 jeux. Les jeux de lancer avec améliorations durent 1 h 30 à 12 h. Les jeux sans économie compensent par 100 niveaux et plus.
- Les durées sont des « estimations » et plusieurs chiffres ne sont pas sourcés : par exemple « un classement relatif double la rétention J7 », ou « 70 %+ motivés par des graines à physique distincte ». **À prendre comme des idées, pas comme des faits.**
- Diagnostic juste et nouveau : **une fois l'« autoroute » de gros champignons tracée, le jeu devient automatique**. Le jardin persistant finit par tuer la tension.
- 5 leviers proposés :
  1. Prestige « Floraison » : on replante tout contre des graines ancestrales qui donnent des *mutations* changeant les règles.
  2. Champignons périssables. ⚠ C'est contraire à l'âme du jeu (« ta route reste »), mais le problème qu'ils visent est réel.
  3. **Types de graines débloqués par les pétales**, chacune avec une physique distincte : légère et planeuse, lourde, aimant à spores. Cela fait de chaque biome et de chaque lancer du jour un petit puzzle.
  4. Jardin infini fait de segments validés par les robots.
  5. Un directeur qui n'agit que sur le placement des spores et des gouttes, par exemple une traînée de spores qui dessine la bonne trajectoire.

## Convergences (3 sur 3)

1. **Mode sans fin** fait de morceaux faits main, validés par nos robots, après la Clairière. Il donne records et collection, pas de spores à l'infini.
2. **Défis et variantes qui changent les règles** plutôt que des +%.
3. **Aide visible et structurelle**. Le champignon de secours est cité deux fois et colle à l'identité du jeu. Jamais de physique cachée ; rien dans le lancer du jour.
4. **Collection d'après-fin** : pétales, succès plus durs.

## Divergences à trancher

- **Durée visée** : ChatGPT dit 70–90 min de campagne puis le sans fin. Gemini et M52 visent 3 h ou plus.
- **Prestige / remise à zéro** : Gemini pour. Grok met en garde contre « refaire pareil ». Le compromis serait un monde 2 ou une saison avec des règles transformées, sans effacer le jardin.
- **Jardin qui se fige** : faut-il des champignons périssables (non : contraire à l'esprit) ou un autre moyen de garder de la tension (nouveaux mondes, défis à contraintes, graines différentes) ?

En attente de M52 (plan heure par heure) et de M56 (économie) avant le plan final.

---

# Suite : M52 et M56 (Claude), reçus le 16/12/2026

Les deux n'ont pas pu lire le dépôt : la conversation claude.ai ne voyait que le README. Leurs valeurs de départ sont donc des hypothèses.

## M52 — plan pour un jeu 3 à 5 fois plus long
- Aucun levier ne fait ×5 seul. Les plus rentables :
  1. un monde 2 aux règles transformées (on réutilise la géométrie) ;
  2. des mécaniques ajoutées aux biomes existants (+3 à 6 min chacune, 2 à 4 jours) ;
  3. un mode sans fin fait de tronçons validés par les robots (environ 30 tronçons au minimum).
- Allonger un biome sans rien de nouveau, c'est du remplissage.
- **Prestige déconseillé** : il détruit le jardin du joueur.
- 3 plans comparés :
  - A, tout fait main (8 biomes, 70 à 90 jours) : intenable ;
  - B, méta-progression et génération : de l'usure, à refuser ;
  - **C, recommandé** : deux actes, puis un acte 2 « Hiver » sur le jardin même du joueur (champignons givrés), et 2 nouveaux biomes (Canopée avec lianes, Sources chaudes avec geysers).
- 3 capacités : plongée, accroche, éclosion. Mode sans fin « Friche » ouvert vers 1 h. Fin « Printemps » avec un écran-souvenir du jardin.
- Version minimale qui double la durée (livrables 1 à 9, environ 20 jours) : environ 85 à 100 min pour le joueur moyen. Le livrable 7, l'hiver sur 100 jardins de robots, est le test décisif. Version complète : environ 48 jours.
- Critères pour les robots :
  - moins de 3 min sans achat ni déblocage (p50), moins de 6 min (p90) ;
  - une nouveauté au moins toutes les 8 min la 1re heure, puis toutes les 12 min ;
  - un mur de 12 lancers sans progrès au maximum ;
  - au moins 40 % des champignons plantés re-touchés ;
  - au plus 45 % du temps sur du déjà-vu ;
  - boutique vide à ±10 % de la fin.
- Règle sur les systèmes : **un système ajouté = un système fusionné** (objectifs + étoiles → « Carnet »).
- Selon M52, CrazyGames (Basic Launch) juge la durée de jeu ET la rétention J1. Donc effort d'abord sur la 1re heure. *À vérifier : agent de vérification lancé le 16/12.*

## M56 — économie pour un jeu plus long
- **L'économie seule ne peut pas allonger honnêtement** : multiplier les prix, c'est du grind. Elle apporte +10 à 20 % au mieux. Le reste doit venir du contenu.
- Capacités débloquées gratuitement aux portes, puis leurs niveaux achetés en spores :
  - aimant ;
  - rebond guidé ;
  - plongeon ;
  - aigrette (planer) ;
  - greffe ;
  - bouture ;
  - luciole (aperçu de trajectoire).
- Pas de 2e monnaie farmable. Seulement environ 15 « points de saison », impossibles à farmer.
- Formule de prix unique : prix = délai cible (1 à 4 min) × revenu par minute mesuré du robot moyen dans le biome d'achat × poids. Au moins ×1,3 entre deux niveaux. Itérer 2 à 3 fois sur la simulation.
- Chaque niveau doit se voir : au moins +10 % ou une unité entière. Idée propre à notre moteur : **dans la boutique, la même trajectoire en fantôme au niveau n et au niveau n+1**.
- Règle « 1 + 1 + 1 + 3 » pour chaque biome : un obstacle nouveau, une capacité qui y répond, 6 à 8 achats, 3 défis dont un dans un ancien biome.
- Les modes ne paient pas de spores. Le lancer du jour se joue avec un équipement normalisé (*à vérifier dans notre code*).
- Contre-proposition sur la cible « jamais plus de 2 min sans achat » : la remplacer par une nouveauté toutes les 3 min au p90. Sinon il faudrait des achats à +1 %, invisibles.
- Mise en garde : M56 propose de réduire le Chapeau à 6 niveaux et le Tempo à 4. **Contraire à ta consigne : la boutique actuelle ne bouge pas.** Seules les nouvelles lignes suivront cette règle.
