# GDD — Ça Repousse (EN : Bounce Garden)

Version 1 — 14/12/2026. Document de conception complet, à valider avant la maquette jouable (phase 5).

**Convention sur les nombres.** Tout nombre de ce document est une **valeur de départ à tester (VDT)**. Seuls les résultats marqués **[SIM]** sortent d'une simulation (voir encadré ci-dessous), et ils ne valent que pour ses hypothèses.

> **[SIM] — ce qui a été simulé, et ses limites.** Un robot joueur (visée sur le champignon le plus lointain atteignable, bruit sur l'angle et la puissance, battement quand le point de chute prévu rate un chapeau) a joué 9 parties complètes (3 graines aléatoires × 3 niveaux d'adresse), pas de temps 1/60 s, avec les paramètres des sections 4 à 7. Achats : toujours l'amélioration la moins chère. **Non simulés** : les règles propres des 4 biomes, l'amélioration Aperçu, les objectifs, un vrai joueur humain. Le temps hors vol (visée + résultat + boutique) est une hypothèse fixe de 9 s par lancer. Le script n'est pas dans le dépôt : à réécrire proprement en phase 5 (`tools/sim`), il servira d'outil d'équilibrage.

---

## 1. Vision et piliers

**Vision en 3 lignes**
1. Un jeu de lancer où chaque crash plante pour toujours un champignon-trampoline à l'endroit de la chute.
2. À force d'échouer, le joueur cultive sa propre piste de rebonds, unique et visible.
3. Quatre biomes, une vraie fin en 60 à 90 minutes, puis un lancer du jour et des jardins à graine imposée.

**Piliers** (chaque décision doit en servir au moins un, sinon elle sort)

| Pilier | Ce que ça impose |
|---|---|
| L'échec est un investissement visible | Aucun lancer ne rapporte rien : au minimum un champignon et des spores. Jamais d'écran « perdu ». |
| Mon jardin est le mien | La piste est persistante, sauvegardée, montrée en entier (mini-piste, panorama de fin). |
| Compris en 5 secondes sans texte | Un seul geste, une seule règle par biome, icônes et nombres seulement. |
| Un doigt, deux orientations | Tout se joue avec un appui : tirer-lâcher, puis toucher. Portrait et paysage. |
| Un périmètre de développeur solo | Pas de moteur physique, pas de serveur, 2 types de champignon, 7 améliorations. |

---

## 2. Les 5 premières secondes et la première minute

Aucun menu au premier lancement : le jeu s'ouvre directement sur la scène. Aucun mot à l'écran pendant toute la première minute.

**Les 5 premières secondes**

| Temps | À l'écran | Son |
|---|---|---|
| 0,0 s | Pré ensoleillé. À gauche, la graine à gros yeux posée sur un lance-pierre en brindille. Devant elle, 3 champignons de départ bien visibles. Une main fantôme fait le geste « tirer en arrière puis lâcher » en boucle. | Ambiance pré, pas de musique forte |
| ~1 s | Le joueur appuie et tire : l'élastique se tend, la graine plisse les yeux, la trajectoire en pointillés apparaît. Au premier lancer seulement, la puissance s'aimante (±15 %) pour que les pointillés finissent sur un champignon de départ, qui se met à briller. | Élastique qui grince, la hauteur du son suit la puissance |
| ~2 s | Lâcher : la graine part, traînée de poussière, la caméra suit. | « Fiou » |
| ~3 s | Elle retombe sur le champignon de départ : « boing », le chapeau s'écrase et se détend, elle repart. | Boing + note de musique |
| ~4–5 s | Elle rate la suite et s'écrase au sol : « pouf », nuage de spores, un champignon pousse à cet endroit exact en 0,4 s. Un compteur de spores s'envole vers le haut de l'écran. | Pouf, pousse (glissando montant), tintement des spores |

**La première minute**

| Temps | Événement | Ce que le joueur comprend |
|---|---|---|
| 5–8 s | La caméra revient au lance-pierre en survolant la piste : le nouveau champignon scintille. La main fantôme réapparaît une dernière fois. | « Il est resté. » |
| 8–20 s | Lancer 2 : rebond sur le champignon de départ, puis sur le sien si la visée suit ; nouveau crash, nouveau champignon. Au 1er vol où il reste un battement, une icône d'aile pulse et la main fantôme tapote une fois. | « Je rebondis sur mes échecs. » « Toucher = battre des ailes. » |
| 20–35 s | Lancer 3 : crash à côté d'un champignon existant → les deux fusionnent en un plus gros (animation d'aspiration + gonflement). | « Proches, ils grossissent. » |
| 35–50 s | Le total de spores atteint le prix de la première amélioration (40) : le bouton boutique (icône de panier-champignon) pulse avec une pastille. Achat en 2 touchers ; la barre de puissance s'allonge visiblement. | « Les spores rendent plus fort. » |
| 50–60 s | Lancer suivant, plus loin. Sur la mini-piste en haut de l'écran, le drapeau du record avance vers l'icône de porte. | « Il y a un but au bout. » |

Règles de mise en scène : pas de logo, pas d'écran-titre, pas de fenêtre d'explication ; le son est coupé tant que le navigateur n'a pas reçu un premier geste (contrainte des navigateurs), il démarre au premier appui.

---

## 3. Contrôles

Un seul « bouton » logique : **appui principal**. Aucune touche du clavier n'est obligatoire.

| Phase | Souris | Tactile | Clavier (facultatif) |
|---|---|---|---|
| Visée | Appuyer n'importe où, tirer vers l'arrière, lâcher. Angle = direction opposée au tirage, puissance = longueur du tirage. | Identique, au doigt. | ←/→ ou A/D : puissance ; ↑/↓ ou W/S : angle ; Espace ou Entrée : lancer |
| Annuler la visée | Ramener le curseur dans la zone morte, ou clic droit | Ramener le doigt dans la zone morte | Échap |
| En vol | Clic n'importe où = un battement | Toucher n'importe où = un battement | Espace |
| Résultat | Clic = relancer tout de suite | Toucher = relancer | Espace |
| Interface | Clic sur les icônes | Toucher (cibles ≥ 48 px) | Tab + Entrée, B = boutique, P ou Échap = pause |

Détails de la visée (VDT) :
- Le tirage peut commencer n'importe où sur l'écran (pas besoin de viser la graine) : indispensable en portrait à une main.
- Zone morte : 24 px. Tirage maximal : 30 % du petit côté de l'écran ; au-delà, la puissance reste à 100 %.
- Puissance : 30 % à 100 %. Angle : 20° à 70° au-dessus de l'horizontale.
- Option « visée en deux touchers » (section 12) pour qui ne peut pas maintenir un glissé.

---

## 4. Boucle de lancer détaillée

Unités : mètres et secondes. Échelle d'affichage : 1 m = 40 px en paysage (référence 1280×720, soit 32 m visibles) ; 24 px en portrait (720×1280, soit 30 m visibles). La caméra dézoome quand la graine monte.

Simulation : pas fixe de **1/120 s**, indépendante de la fréquence d'affichage (accumulateur, interpolation au rendu). Tout est déterministe : mêmes entrées, même vol (nécessaire au lancer du jour).

### 4.1 Paramètres physiques (VDT)

| Paramètre | Symbole | Valeur |
|---|---|---|
| Gravité | g | 20 m/s² |
| Frottement de l'air | — | aucun (la trajectoire entre deux contacts est une parabole exacte) |
| Rayon de la graine | r_g | 0,35 m |
| Point de départ | (x, y) | (0 ; 1,5 m) |
| Vitesse de lancer maximale | V_max | 18 m/s, +2 par niveau de Puissance (34 au niveau 8) |
| Vitesse de lancer | v0 | V_max × puissance (0,30 à 1,00) |
| Vitesse de sortie de rebond plafonnée | V_plaf | 30 m/s |
| Vitesse horizontale minimale après rebond | VX_min | 5 m/s (un champignon ne renvoie jamais en arrière) |

### 4.2 Déroulé et règles exactes

1. **Visée.** Pointillés = parabole exacte du premier vol jusqu'au premier contact : `x(t) = v0·cosθ·t`, `y(t) = 1,5 + v0·sinθ·t − g·t²/2`. Un point tous les 0,08 s. Si le contact prévu est un chapeau, il brille.
2. **Lancer.** `vx = v0·cosθ`, `vy = v0·sinθ`.
3. **Vol.** À chaque pas : `vy −= g·dt ; x += vx·dt ; y += vy·dt`.
4. **Battement** (si stock > 0 et délai écoulé) : `vy = max(vy, 0) + 8` ; `vx += 1,5` ; stock −1 ; délai entre deux battements 0,25 s. Stock de départ : 1 (+1 par niveau de Battements, 6 au maximum). Le stock se recharge à chaque lancer, pas à chaque rebond.
5. **Rebond sur un chapeau.** Un chapeau est un cercle de centre `(x_c, h)` et de rayon `r`. Contact si la graine descend (`vy < 0`), si son centre est au-dessus de `h`, et si `(x − x_c)² + (y − h)² < (r + r_g)²`. Sous le centre, pas de collision : la graine passe derrière le pied.
   - Décalage : `s = clamp((x − x_c) / r, −1, 1)`. Inclinaison de la normale : `φ = s × 20°`. Normale `n = (sin φ, cos φ)`, tangente `t = (cos φ, −sin φ)`.
   - Vitesses d'entrée : `v_n = v·n`, `v_t = v·t`.
   - Sortie : `v_n' = min(max(0,85 × |v_n|, V_min), V_plaf)` ; `v_t' = 0,97 × v_t`.
   - `V_min` = vitesse garantie du champignon (section 5) + bonus de l'amélioration Ressort.
   - Puis `vx = max(VX_min, v_t'·cos φ + v_n'·sin φ)` ; `vy = −v_t'·sin φ + v_n'·cos φ`. La graine est replacée à la surface du cercle.
   - Lecture pour le joueur : toucher la moitié **avant** du chapeau pousse vers l'avant ; la moitié arrière renvoie plus haut mais plus court. C'est la marge d'adresse des battements.
6. **Contact avec le sol** (`y ≤ r_g`).
   - S'il reste un ricochet (amélioration Coque) et que `|vy| > 4` : `vy = −0,5 × vy`, `vx = 0,8 × vx`, ricochet −1.
   - Sinon : **crash**. Le lancer s'arrête, la graine reste sur place.
7. **Plantation.** Un seul champignon par lancer, à l'abscisse exacte du crash (règle de fusion ci-dessous). Si le lancer finit dans la porte du biome, rien n'est planté.
8. **Fusion à la plantation.** Soit `x` le point de crash. S'il existe un champignon `i` tel que `|x − x_i| < r_i + 1,5 m`, le plus proche gagne +1 de masse et **ne bouge pas** ; aucun nouveau champignon n'apparaît. Sinon un champignon de masse 1 est créé en `x`.
9. **Fusion en chaîne.** Après toute croissance : tant que deux voisins se chevauchent (`x_b − x_a < r_a + r_b`), ils fusionnent : masse = somme, position = celle du plus massif (égalité : le plus ancien), type = celui du plus massif.
10. **Résultat.** Spores gagnées (section 6), puis retour au lance-pierre. Un toucher relance sans attendre.

Ordres de grandeur : un rebond à 13 m/s vertical et 12 m/s horizontal donne un saut de 1,3 s et 15,6 m. **[SIM]** : durée moyenne d'un lancer 13 à 20 s selon le biome, maximum observé 24 à 40 s. Les tout premiers lancers durent 2 à 6 s (c'est voulu : essais rapides).

### 4.3 Garde-fous
- Aucun lancer sans gain : toujours des spores et un champignon (ou une masse en plus).
- Aucun blocage possible : `VX_min` interdit le rebond sur place et le retour en arrière.
- Un lancer à puissance minimale touche le sol avant le premier champignon de départ et plante quand même.

---

## 5. Champignons

### 5.1 Type paramétrique
Un champignon = `{x, masse, type}`. Tout le reste se calcule. Un type = 4 nombres et une palette ; en ajouter un ne demande pas de code nouveau.

| Type | Où | Rayon | V_min | Aspect |
|---|---|---|---|---|
| Commun | Partout | ×1 | +0 | Chapeau rouge à pois crème |
| Nénuphar | Crash dans une mare (biome 2) | ×1,4 | −3 m/s | Chapeau vert plat, fleur |

Deux types seulement dans la version 1. Les biomes 3 et 4 modifient le vol, pas les champignons.

### 5.2 Paliers de taille (VDT)

| Palier | Masse minimale | Rayon r | Hauteur du centre h | V_min garantie | Hauteur de saut au-dessus du chapeau | Repère visuel |
|---|---|---|---|---|---|---|
| 1 | 1 | 1,2 m | 1,0 m | 13 m/s | 4,2 m | 1 pois |
| 2 | 2 | 1,6 m | 1,4 m | 14,5 m/s | 5,3 m | 2 pois |
| 3 | 4 | 2,0 m | 1,8 m | 16 m/s | 6,4 m | 3 pois |
| 4 | 7 | 2,5 m | 2,2 m | 17,5 m/s | 7,7 m | 4 pois, collerette |
| 5 (plafond) | 11 | 3,0 m | 2,6 m | 19 m/s | 9,0 m | 5 pois, chapeau doré sur le bord |

Le rayon est multiplié par l'amélioration Chapeau large (+10 % par niveau) ; V_min reçoit le bonus de Ressort.

### 5.3 Croissance
- Un champignon planté sort de terre en 0,4 s à la fin du lancer ; il est actif dès le lancer suivant.
- Il ne grossit que par fusion (crash à moins de `r + 1,5 m`, ou chevauchement avec un voisin qui a grossi). Pas de croissance dans le temps : rien ne change quand le joueur est absent.
- Les champignons ne meurent jamais, ne s'usent jamais.

### 5.4 Plafonds
- **Taille** : palier 5. Un crash qui devrait faire grossir un palier 5 ne change plus sa taille ; il donne une « gerbe » de +50 spores × multiplicateur du biome.
- **Nombre** : 60 champignons par biome. Au-delà, les deux voisins les plus proches du biome fusionnent d'office. **[SIM]** : 25 à 37 champignons par biome au moment du passage de la porte ; le plafond ne devrait donc pas être atteint en partie normale.

### 5.5 Lisibilité
- Le palier se lit de trois façons : taille, nombre de pois, couleur du bord (pas la couleur seule).
- Contour sombre épais ; le décor de fond est désaturé et sans forme ronde rouge.
- Mini-piste en haut de l'écran : tout le biome sur une ligne, un point par champignon (taille selon le palier), drapeau du record, porte au bout.
- En vol, un marqueur au sol indique le point de chute prévu (amélioration Aperçu niveau 1).
- Une fusion est toujours montrée : le petit est aspiré par le gros, qui gonfle.

---

## 6. Économie

Une seule monnaie : les **spores**. Pas de monnaie payante, pas d'attente, pas de hasard dans les gains.

### 6.1 Formule de gain (VDT)

`gain = arrondi_inf( (distance_m + 2 × rebonds) × M_biome × (1 + 0,25 × niveau_Récolte) )`
`      + 200 × M_biome` si la porte est atteinte `+ 50 × M_biome` par gerbe (5.4) `+ récompenses d'objectifs` (section 9).

`M_biome` = 1, 2, 3, 5 pour les biomes 1 à 4. La distance est l'abscisse du crash dans le biome en cours.

### 6.2 Améliorations permanentes

Sept améliorations, 34 niveaux au total. Coût = base × raison^niveau, arrondi. Les six premières ont été simulées avec la formule non arrondie.

| Amélioration (icône) | Effet par niveau | Niv. max | Base × raison |
|---|---|---|---|
| Puissance (lance-pierre) | V_max +2 m/s | 8 | 40 × 2,6 |
| Battements (aile) | +1 battement par lancer | 5 | 80 × 4,5 |
| Ressort (ressort) | V_min de tous les champignons +1 m/s | 5 | 100 × 4,3 |
| Chapeau large (chapeau + flèches) | Rayon de tous les champignons +10 % | 5 | 100 × 4,3 |
| Coque (noix) | +1 ricochet au sol par lancer | 3 | 300 × 10 |
| Récolte (panier) | Gain de spores +25 % | 5 | 60 × 4,5 |
| Aperçu (pointillés) | Voir ci-dessous | 3 | 150 × 5 (non simulé) |

Aperçu : niveau 0 = pointillés du premier vol jusqu'au premier contact, plus l'ombre de la graine au sol ; niveau 1 = marqueur du point de chute pendant le vol ; niveau 2 = pointillés du vol qui suit le premier rebond ; niveau 3 = le chapeau visé en vol brille quand un battement immédiat permettrait de l'atteindre.

**Coûts et effets niveau par niveau (VDT)**

| Niveau acheté | Puissance | Battements | Ressort | Chapeau large | Coque | Récolte | Aperçu |
|---|---|---|---|---|---|---|---|
| 1 | 40 → 20 m/s | 80 → 2 | 100 → +1 | 100 → +10 % | 300 → 1 | 60 → ×1,25 | 150 |
| 2 | 100 → 22 | 360 → 3 | 430 → +2 | 430 → +20 % | 3 000 → 2 | 270 → ×1,5 | 750 |
| 3 | 270 → 24 | 1 600 → 4 | 1 850 → +3 | 1 850 → +30 % | 30 000 → 3 | 1 200 → ×1,75 | 3 750 |
| 4 | 700 → 26 | 7 300 → 5 | 8 000 → +4 | 8 000 → +40 % | — | 5 500 → ×2 | — |
| 5 | 1 800 → 28 | 33 000 → 6 | 34 000 → +5 | 34 000 → +50 % | — | 25 000 → ×2,25 | — |
| 6 | 4 800 → 30 | — | — | — | — | — | — |
| 7 | 12 000 → 32 | — | — | — | — | — | — |
| 8 | 32 000 → 34 | — | — | — | — | — | — |
| **Total** | 51 710 | 42 340 | 44 380 | 44 380 | 33 300 | 32 030 | 4 650 |

Total général : environ 252 800 spores.

**[SIM]** Gains cumulés par biome : environ 10 000 / 23 000–29 000 / 37 000–44 000 / 81 000–134 000. Total d'une partie : 150 000 à 220 000. À la fin, le robot avait presque tout acheté sauf un ou deux derniers niveaux : il reste donc des achats pour l'après-fin, sans que rien ne soit obligatoire pour finir. Niveaux atteints à la sortie de chaque biome (Puissance/Battements/Ressort/Chapeau/Coque/Récolte) : 5/3/2/3/1/3, puis 6/4/3/3/2/4, puis 7/4/4/4/2/4, puis 8/4–5/4/4–5/3/5 (relevé sur une partie par niveau d'adresse).

Règles d'interface de la boutique : pas de remboursement, pas de choix irréversible (tout finit par être achetable), le prochain achat possible est toujours signalé par une pastille.

---

## 7. Biomes

Chaque biome est une piste séparée, avec son propre jardin sauvegardé. Les améliorations et les spores sont communes. Atteindre la porte termine le lancer, débloque le biome suivant et y déplace le lance-pierre (**point de départ avancé** : on ne retraverse jamais un biome fini). On peut revenir dans un biome fini par la carte.

| # | Biome | Règle propre (une seule) | Longueur (VDT) | M_biome | Champignons de départ (x ; masse) | Condition de passage |
|---|---|---|---|---|---|---|
| 1 | Le Pré | **Bulles de pollen** : des bulles fixes en l'air rendent 1 battement quand on les traverse | 240 m | ×1 | (9 ; 2), (18 ; 2), (28 ; 1) | Atteindre la porte (souche creuse) à 240 m |
| 2 | Le Marais | **Mares** : un crash dans l'eau plante un nénuphar (large mais mou) au lieu d'un champignon commun | 280 m | ×2 | (10 ; 2), (21 ; 1) | Porte à 280 m |
| 3 | Les Crêtes | **Vent** : zones visibles de vent arrière ou de face | 320 m | ×3 | (10 ; 2), (22 ; 1) | Porte à 320 m |
| 4 | La Grotte | **Plafond** : une voûte basse renvoie la graine vers le bas | 360 m | ×5 | (10 ; 2), (23 ; 1) | Sortie de la grotte à 360 m → fin |

**[SIM]** (sans les règles propres) : 39 à 53 lancers par biome (relevé sur 3 des 9 parties), 160 à 196 lancers pour tout le jeu, 64 à 83 minutes avec 9 s hors vol par lancer. Chaque biome dure donc environ 15 à 20 minutes. Les règles propres vont plutôt allonger : si la maquette dépasse 90 minutes, raccourcir d'abord les biomes 3 et 4.

Détail des règles (VDT, non simulées) :

| Biome | Paramètres |
|---|---|
| Pré | Une bulle tous les 40 m environ, entre 6 et 9 m de haut, rayon 1 m. Elle réapparaît à chaque lancer. Le stock peut dépasser son maximum de 1. |
| Marais | 40 % du sol en mares de 8 à 20 m de large. Nénuphar : rayon ×1,4, V_min −3 m/s. Une fusion garde le type du plus massif. |
| Crêtes | Zones de 30 à 50 m, alternées avec des zones calmes. Accélération horizontale +4 m/s² (arrière) ou −4 m/s² (face) tant que la graine est dans la zone. En l'air, `vx` ne descend jamais sous 2 m/s. Particules et herbes couchées montrent le sens. |
| Grotte | Plafond à 14 m, avec des passages à 11 m sur 20 à 30 m de long. Contact : `vy = −0,3 × vy`, `vx = 0,9 × vx`, pas de crash. Les gros champignons et les tirs en cloche deviennent risqués : il faut viser plus tendu. |

La disposition (bulles, mares, zones de vent, passages bas) est générée une fois par une graine fixe par biome, identique pour tous les joueurs.

---

## 8. Fin du jeu et après-fin

### 8.1 Fin
- La graine sort de la grotte et atterrit dans **la Clairière** : pas de crash, elle se pose, s'enracine, et devient un champignon-arbre géant.
- La caméra remonte ensuite le chemin en sens inverse : panorama des 4 jardins du joueur, tels qu'il les a plantés. C'est sa partie qu'il regarde, pas une cinématique générique.
- Écran de bilan, en icônes et nombres : nombre de lancers, temps de jeu, champignons plantés, plus gros champignon, meilleure série de rebonds. Bouton de partage (copie d'un texte court dans le presse-papiers).
- Durée : environ 20 s, passable d'un toucher après 3 s.
- Le temps de complétion et le nombre de lancers sont enregistrés comme records (demande relevée dans l'audit).

### 8.2 Après-fin (débloqué par la fin)

| Mode | Règles (VDT) |
|---|---|
| **Lancer du jour** | Un jardin déjà planté, généré à partir de la date (UTC) : biome, règle, 12 à 20 champignons. Équipement imposé, identique pour tous. 3 essais par jour, sans plantation ; le meilleur compte. Historique local des 30 derniers jours et série de jours consécutifs. Résultat partageable en texte. |
| **Jardins imposés** | 12 jardins fournis, plus un champ pour saisir une graine (code de 6 caractères). Jardin de départ et équipement fixés par la graine. 10 lancers **avec** plantation ; score = meilleure distance. Record local par graine. Deux joueurs comparent en s'échangeant le code. |
| **Jardins de l'aventure** | Les 4 biomes restent jouables pour finir les améliorations, les succès et les records. |

Technique : générateur pseudo-aléatoire à graine (mulberry32), graine du jour = hachage de `AAAAMMJJ`. Pas de serveur, donc pas de classement en ligne dans la version 1 (prévu via le SDK CrazyGames, section 14).

---

## 9. Rétention

**Objectifs courts.** Trois objectifs affichés en permanence sous forme d'icône + nombre (exemple : icône de rebond « 5 »). Un objectif rempli donne des spores et est remplacé par le suivant d'une file fixe de 30. Durée visée : un objectif toutes les 2 à 3 minutes.

| Famille | Exemples | Récompense (VDT) |
|---|---|---|
| Distance | Atteindre 60 m, 120 m, 200 m dans le biome en cours | 50 à 500 × M_biome |
| Rebonds | 3, 5, 8, 12 rebonds en un lancer | idem |
| Jardin | Obtenir un palier 3, un palier 5 ; avoir 10 champignons | idem |
| Adresse | Rebondir sans battement 4 fois de suite ; toucher 3 moitiés avant de suite | idem |
| Biome | Traverser 3 bulles en un lancer ; planter 3 nénuphars ; franchir une zone de vent de face ; un lancer sans toucher le plafond | idem |

**Succès** (20, permanents, icône + titre court FR/EN, visibles dans l'écran Records) : premier champignon, première fusion, premier palier 5, chaque porte (4), fin du jeu, fin en moins de 150 lancers, fin en moins de 60 minutes, 20 rebonds en un lancer, 100 champignons plantés, un lancer de 40 s, porte atteinte sans battement, toutes les améliorations, série de 7 lancers du jour, les 12 jardins imposés joués, un jardin de 5 paliers 5, 500 m cumulés en un lancer du jour, ricochet puis rebond.

**Records** (locaux) : meilleure distance par biome (drapeau visible sur la piste), plus longue série de rebonds, plus long vol, nombre de lancers et temps pour finir, meilleur score par jardin imposé, série du lancer du jour.

**Raisons de relancer tout de suite** : relance en un toucher ; le champignon qui vient de pousser scintille ; l'écart au record est montré par le drapeau ; la pastille de la boutique.

**Raisons de revenir demain** : jardin sauvegardé tel quel ; lancer du jour ; objectif en cours.

Repère visé (audit, section 6) : temps de jeu moyen de 10 minutes et plus. Le biome 1 seul dure environ 15 à 20 minutes **[SIM]**.

---

## 10. Juice

Règle générale : chaque événement a un effet visuel et un son ; rien ne dépasse 0,5 s sans pouvoir être coupé par l'action suivante.

| Événement | Visuel | Son |
|---|---|---|
| Tirage de l'élastique | Élastique étiré, graine écrasée, yeux plissés, pointillés | Grincement dont la hauteur suit la puissance |
| Lâcher | Étirement de la graine dans le sens du vol, poussière, léger recul de la caméra | « Fiou » + claquement |
| Vol | Traînée de petites spores, rotation selon la vitesse, yeux qui suivent le prochain chapeau | Souffle d'air dont le volume suit la vitesse |
| Battement | Deux feuilles-ailes s'ouvrent, anneau d'air, stock d'ailes qui perd une icône | « Flap » feutré |
| Rebond | Chapeau écrasé puis détendu (0,25 s), spores projetées, graine aplatie puis étirée, arrêt sur image 40 ms | Boing ; chaque rebond monte d'une note dans une gamme pentatonique |
| Rebond sur la moitié avant | Éclat vers l'avant, traînée plus longue | Boing plus aigu + « whoosh » |
| Série de rebonds (5, 10, 15) | Nombre qui grossit près de la graine, bord d'écran qui pulse | Accord |
| Ricochet au sol (Coque) | Gerbe de terre, fissure sur la coque | « Toc » sec |
| Crash | Nuage « pouf », secousse d'écran 0,15 s, yeux en spirale | Pouf sourd |
| Plantation | Le champignon sort de terre avec rebond d'échelle (0,4 s), petit éclat | Glissando montant + « pop » |
| Fusion | Le petit est aspiré, le gros gonfle, un pois s'ajoute | « Slurp » + gonflement |
| Palier 5 atteint | Bord doré, rayons, confettis de spores | Carillon |
| Gerbe (palier 5 déjà plein) | Fontaine de spores | Pluie de tintements |
| Gain de spores | Les spores volent une à une vers le compteur, qui tressaute | Tintements de plus en plus aigus |
| Record battu | Le drapeau est arraché et replanté plus loin | Fanfare courte (1 s) |
| Achat | L'icône se remplit, onde sur le bouton ; l'effet est visible aussitôt (barre de puissance plus longue, chapeaux qui s'élargissent) | « Ka-ching » végétal (bois + clochette) |
| Bulle de pollen | Éclatement jaune, icône d'aile qui revient | « Pop » + note |
| Mare / nénuphar | Éclaboussure, ronds dans l'eau | « Plouf » |
| Vent | Lignes de vent, graine inclinée | Souffle directionnel |
| Plafond | Poussière et petits cailloux | Choc mat |
| Porte atteinte | Ralenti 0,5 s, la souche s'illumine, changement de décor | Jingle (3 s) |
| Fin | Voir 8.1 | Musique de fin |

Secousses d'écran, arrêts sur image et flashs sont réglables ou désactivables (section 12).

---

## 11. Interface

Principe : icônes et nombres ; un mot seulement là où une icône serait ambiguë (titres de succès, options). Tout texte passe par un fichier de chaînes FR/EN ; langue choisie d'après le navigateur, modifiable.

| Écran | Contenu | Texte |
|---|---|---|
| Jeu (visée) | Scène, mini-piste en haut, compteur de spores, stock de battements, 3 objectifs, boutons boutique / carte / pause | Nombres seulement |
| Jeu (vol) | Mini-piste, distance en cours (nombre + « m »), stock de battements, compteur de rebonds ; le reste se masque | Nombres seulement |
| Résultat (bandeau, pas un écran) | Distance, rebonds, spores gagnées, nouveau champignon ou fusion montré dans la scène ; toucher = relancer | Nombres seulement |
| Boutique | 7 cartes : icône, jauge de niveaux en pastilles, prix, aperçu avant/après en mini-animation | Nombres ; nom en info-bulle |
| Carte | Les 4 biomes en frise + la Clairière ; cadenas sur les biomes fermés ; après la fin : lancer du jour et jardins imposés | Noms des biomes |
| Records et succès | Grille d'icônes, records chiffrés | Titres courts |
| Pause / options | Volume musique, volume effets, langue, options d'accessibilité, effacer la sauvegarde (double confirmation) | Oui |
| Fin | Section 8.1 | Nombres + 1 phrase |

**HUD selon l'orientation**

| Élément | Paysage | Portrait |
|---|---|---|
| Mini-piste | Bandeau en haut, toute la largeur | Idem |
| Spores | Haut gauche | Haut gauche, sous la mini-piste |
| Battements | Bas gauche | Bas centre |
| Objectifs | Haut droite, 3 icônes en colonne | Sous la mini-piste, 3 icônes en ligne |
| Boutique / carte / pause | Bas droite | Bas, de part et d'autre du stock de battements |
| Graine dans le cadre | À 30 % de la gauche | À 30 % de la gauche, caméra plus haute |

Règles : zones tactiles ≥ 48 px, marges de sécurité pour les encoches, aucune information utile dans les 8 % du bord. La mise en page se recalcule au changement d'orientation, y compris en plein vol (la simulation ne s'interrompt pas). Les boutons d'interface n'interceptent pas le toucher pendant le vol (sauf pause).

**Sauvegarde** : `localStorage`, clé versionnée, écrite à chaque fin de lancer et à chaque achat. Contenu : spores, niveaux, par biome la liste `[x, masse, type]`, records, objectifs, succès, options, historique du lancer du jour. Toutes les lectures et écritures passent par un **adaptateur de plateforme** (itch.io aujourd'hui, SDK CrazyGames plus tard : début/fin de partie, sauvegarde, publicité éventuelle).

---

## 12. Accessibilité et options

| Besoin | Réponse |
|---|---|
| Daltonisme | Jamais la couleur seule : paliers = taille + pois + bord ; vent = flèches ; palette testée en simulation deutéranope/protanope |
| Sensibilité au mouvement | Option « effets réduits » : pas de secousse, pas d'arrêt sur image, pas de flash, zoom de caméra adouci. Activée d'office si le navigateur signale `prefers-reduced-motion` |
| Motricité | Un seul appui ; option « visée en deux touchers » (1er toucher : l'angle oscille, 2e : la puissance oscille, 3e : lancer) ; pas d'appui long ni de double toucher obligatoires ; pas de chronomètre de réaction |
| Rythme | Option « vol ralenti » (vitesse du jeu à 80 %), sans pénalité, sauf pour le lancer du jour où elle est signalée dans le résultat |
| Audition | Chaque son a son équivalent visuel ; volumes musique et effets séparés ; muet d'un toucher |
| Lecture | Presque aucun texte ; chiffres ≥ 24 px à l'échelle de référence ; contraste texte/fond ≥ 4,5:1 |
| Clavier | Tout le jeu et tous les menus jouables au clavier |
| Matériel modeste | Option « particules réduites » ; cible 60 images/s sur un téléphone de milieu de gamme, la simulation à pas fixe garantit le même résultat à 30 images/s |
| Langue | FR et EN, changement immédiat |
| Âge 12+ | Aucune violence : la graine fait une grimace comique et repart ; aucun achat, aucun lien externe sans confirmation |

---

## 13. Assets à produire

Style visé : aplats vectoriels, contours épais, formes rondes. Sources possibles : dessin par code (formes et particules), ChatGPT images, Kenney (CC0), selon `OUTILS.md`. Chaque asset final doit avoir une licence commerciale notée dans un registre (`ASSETS_LICENCES.md`, à créer en phase de production).

### 13.1 Sprites et images

| Catégorie | Détail | Quantité |
|---|---|---|
| Graine | Corps + 6 expressions (neutre, plissée, joyeuse, effrayée, sonnée, endormie) + 2 feuilles-ailes | 9 |
| Lance-pierre | Fourche, élastique (segment étirable), socle | 3 |
| Champignon commun | Pied, chapeau, bord doré, pois (assemblés par code selon le palier) | 4 |
| Nénuphar | Feuille, fleur, pois | 3 |
| Champignon-arbre de fin | 1 grande image | 1 |
| Décors par biome | 3 plans de fond en parallaxe + bande de sol + 4 éléments de décor (× 4 biomes) | 32 |
| Clairière de fin | 2 plans + sol | 3 |
| Éléments de règle | Bulle de pollen, mare (bord + surface), ligne de vent + herbe couchée, voûte (bande) + stalactite | 7 |
| Porte | Souche creuse (fermée, illuminée) | 2 |
| Particules | Spore, poussière, éclat, goutte, caillou, confetti, anneau d'air, étoile | 8 |
| Icônes d'interface | 7 améliorations, spores, aile, rebond, distance, boutique, carte, pause, options, son, musique, langue, cadenas, drapeau, relancer, partager, fermer, valider, main fantôme | 25 |
| Icônes d'objectifs | 5 familles | 5 |
| Icônes de succès | 20 | 20 |
| Carte | 4 vignettes de biome + clairière + 2 modes d'après-fin | 7 |
| Publication | Vignette (3 formats CrazyGames), bannière itch.io, icône | 5 |
| **Total** | | **environ 134** |

### 13.2 Sons (jsfxr ou Web Audio en priorité)

| Catégorie | Détail | Quantité |
|---|---|---|
| Lancer | Grincement (boucle), lâcher, souffle de vol (boucle) | 3 |
| Vol | Battement, bulle de pollen | 2 |
| Rebonds | Boing (1 échantillon rejoué sur 8 notes), variante avant, accord de série | 3 |
| Sol | Ricochet, crash, plouf, choc au plafond | 4 |
| Jardin | Pousse, fusion, palier 5, gerbe | 4 |
| Récompenses | Tintement de spore, record, objectif rempli, succès | 4 |
| Interface | Toucher, achat, refus, ouverture, fermeture | 5 |
| Biomes | Vent (boucle), porte | 2 |
| Ambiances | Une boucle par biome (pré, marais, crêtes, grotte) | 4 |
| **Total** | | **31** |

### 13.3 Musiques (ACE-Step v1.5 ou Stable Audio, selon `OUTILS.md`)

| Piste | Durée | Quantité |
|---|---|---|
| Boucle par biome | 60 à 90 s | 4 |
| Boucle de l'après-fin (lancer du jour, jardins imposés) | 60 s | 1 |
| Musique de fin | 30 s | 1 |
| Jingle de porte | 3 s | 1 |
| **Total** | | **7** |

Poids visé : moins de 15 Mo au total (limite initiale CrazyGames : 50 Mo). Musiques en OGG + repli MP3.

### 13.4 Polices
- 1 famille, 2 graisses (chiffres de l'interface et rares textes), ronde et lisible, avec les accents français. Candidates sur Google Fonts : Baloo 2, Fredoka (licence OFL à vérifier et à joindre au moment du choix).

---

## 14. Hors périmètre (à verser dans `IDEES_PLUS_TARD.md`)

- Classements en ligne, comptes, synchronisation entre appareils.
- Publicités récompensées et SDK CrazyGames (seul l'adaptateur est prévu dans la version 1).
- Éditeur de jardins et partage de jardins complets entre joueurs.
- Types de champignons supplémentaires (collant, explosif, téléporteur) et champignons à poser soi-même.
- Personnalisation de la graine (chapeaux, couleurs).
- Cinquième biome, saisons, météo, cycle jour/nuit.
- Prestige ou « nouvelle partie + ».
- Plongeon en vol (appui long) et tout second geste en vol.
- Relief du sol (pentes, marches).
- Ennemis, obstacles mortels, objets à ramasser autres que les bulles de pollen.
- Histoire écrite, dialogues, autres langues que FR et EN.
- Application mobile native, portage Steam.
- Mode deux joueurs.
- Export/import de sauvegarde par code (voir question ouverte 9).

---

## 15. Questions ouvertes

| # | Question | Comment trancher |
|---|---|---|
| 1 | **Risque principal : la progression de la piste.** Le robot a besoin de 39 à 53 lancers par biome. Un humain fera-t-il mieux ou pire ? La première version du réglage (petits chapeaux, pas de visée) n'avançait que de 1,5 m par lancer. | Maquette jouable du biome 1 en priorité, 5 testeurs, mesure du nombre de lancers et du temps jusqu'à la porte |
| 2 | Lancers trop courts au début (2 à 6 s) et moyenne de 13 à 20 s : assez pour la sensation « 10 à 40 s » ? | Maquette ; leviers : V_min plus haut, chapeaux plus larges, 1 ricochet offert |
| 3 | L'adresse du robot change peu le résultat **[SIM]**. Le jeu récompense-t-il assez la maîtrise ? | Comparer testeurs novices et entraînés ; levier : inclinaison de 20° → 30° |
| 4 | Un mauvais crash peut faire grossir un champignon mal placé (masse « gaspillée » près du départ). Frustrant ou acceptable ? | Maquette ; levier : la gerbe de spores dès le palier 4, ou distance de fusion 1,5 → 1,0 m |
| 5 | Les 4 règles de biome n'ont pas été simulées. La Grotte peut rendre les gros champignons contre-productifs : intéressant ou injuste ? | Ajouter les règles au simulateur, puis test |
| 6 | Lancer du jour : 3 essais sans plantation, ou 5 lancers avec plantation ? | Tester les deux après la fin de l'aventure |
| 7 | Portrait : 30 m visibles suffisent-ils pour voir le chapeau suivant (sauts de 15 à 25 m) ? | Maquette sur téléphone ; levier : dézoom, flèche hors champ |
| 8 | Toucher « n'importe où » pour le battement : risque de battement involontaire en voulant ouvrir la pause ? | Test tactile |
| 9 | `localStorage` peut être effacé (navigation privée, iframe de portail). Faut-il un export par code dès la version 1 ? | Vérifier le comportement dans l'iframe itch.io et la doc CrazyGames |
| 10 | Aperçu niveau 1 (marqueur de chute en vol) : amélioration payante ou acquis de base ? Sans lui, les battements se jouent à l'estime. | Maquette avec et sans |
| 11 | Coûts : la partie simulée gagne 150 000 à 220 000 spores pour 252 800 de coûts. Bon reste pour l'après-fin, ou frustration ? | Simulateur + test |
| 12 | Titre anglais « Bounce Garden » : vérifier une dernière fois l'absence d'homonyme sur itch.io, CrazyGames et les boutiques mobiles avant publication. | Recherche au moment de la page du jeu |
