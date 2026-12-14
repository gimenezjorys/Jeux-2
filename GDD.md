# GDD — Ça Repousse (EN : Bounce Garden)

Version 1.1 — 14/12/2026. Document de conception complet, à valider avant la maquette jouable (phase 5). La version 1.1 remplace les nombres d'équilibrage par ceux réglés avec `tools/sim_equilibrage.py` (section 16).

**Convention sur les nombres.** Tout nombre de ce document est une **valeur de départ à tester (VDT)**, sauf ceux marqués **vérifié par simulation (14/12/2026)** : ceux-là ont été réglés ou confirmés par le simulateur. Les résultats marqués **[SIM]** sont des mesures du simulateur (voir encadré ci-dessous et section 16) ; ils ne valent que pour ses hypothèses. « Vérifié par simulation » veut dire « cohérent pour des robots », pas « agréable pour un humain ».

> **[SIM] — ce qui a été simulé, et ses limites.** Script `tools/sim_equilibrage.py` (Python 3, bibliothèque standard). Il rejoue la boucle des sections 4 à 7 : vol à pas fixe 1/120 s, battements, rebonds, ricochets, crash, plantation, fusions, gains, achats, les 4 règles de biome et une file de 30 objectifs simplifiée. Deux robots : **moyen** (visée bruitée à 1,5° et 2,5 %, 30 % de battements ratés, achète au hasard parmi ce qu'il peut payer, 8 s hors vol par lancer + 6 s par achat) et **bon** (bruit divisé par deux, essaie quelques tirs « de tête » avant de lancer, achète toujours le moins cher, 6 s + 4 s). 300 parties complètes par robot, graines 0 à 299. **Non simulés** : un vrai joueur, le plaisir, la lisibilité réelle, l'aimant du premier lancer, les objectifs d'adresse et de biome. Les temps hors vol sont des hypothèses : ± 2 s par lancer déplacent la fin d'environ ± 5 minutes.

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
| Gravité | g | 16 m/s² — **vérifié par simulation (14/12/2026)** (20 dans la version 1 : vols trop courts) |
| Frottement de l'air | — | aucun (la trajectoire entre deux contacts est une parabole exacte) |
| Rayon de la graine | r_g | 0,35 m |
| Point de départ | (x, y) | (0 ; 1,5 m) |
| Vitesse de lancer maximale | V_max | 18 m/s, +2 par niveau de Puissance (34 au niveau 8) — **vérifié par simulation (14/12/2026)** |
| Vitesse de lancer | v0 | V_max × puissance (0,30 à 1,00) |
| Vitesse de sortie de rebond plafonnée | V_plaf | 30 m/s |
| Vitesse horizontale minimale après rebond | VX_min | 5 m/s (un champignon ne renvoie jamais en arrière) |

### 4.2 Déroulé et règles exactes

1. **Visée.** Pointillés = parabole exacte du premier vol jusqu'au premier contact : `x(t) = v0·cosθ·t`, `y(t) = 1,5 + v0·sinθ·t − g·t²/2`. Un point tous les 0,08 s. Le vol doit donner exactement cette parabole : intégration exacte du pas (`y += vy·dt − g·dt²/2`), comme dans `ARCHITECTURE.md` 3.2 et dans le simulateur. Si le contact prévu est un chapeau, il brille.
2. **Lancer.** `vx = v0·cosθ`, `vy = v0·sinθ`.
3. **Vol.** À chaque pas : `vy −= g·dt ; x += vx·dt ; y += vy·dt`.
4. **Battement** (si stock > 0 et délai écoulé) : `vy = max(vy, 0) + 8` ; `vx += 1,5` ; stock −1 ; délai entre deux battements 0,25 s. Stock de départ : 1 (+1 par niveau de Battements, 6 au maximum). Le stock se recharge à chaque lancer, pas à chaque rebond.
5. **Rebond sur un chapeau.** Un chapeau est un cercle de centre `(x_c, h)` et de rayon `r`. Contact si la graine descend (`vy < 0`), si son centre est au-dessus de `h`, et si `(x − x_c)² + (y − h)² < (r + r_g)²`. Sous le centre, pas de collision : la graine passe derrière le pied. Si deux chapeaux sont touchés au même pas (possible avec Chapeau large), c'est celui dont le centre est le plus proche qui compte.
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
8. **Fusion à la plantation.** Soit `x` le point de crash. S'il existe un champignon `i` tel que `|x − x_i| < r_i + 2,0 m` (**vérifié par simulation (14/12/2026)** ; 1,5 m dans la version 1), le plus proche gagne +1 de masse et **ne bouge pas** ; aucun nouveau champignon n'apparaît. Sinon un champignon de masse 1 est créé en `x`. Dans les règles 8 et 9, `r_i` est le **rayon de base** du palier (× 1,4 pour un nénuphar), **sans** Chapeau large : un achat ne doit pas faire fusionner le jardin. La fusion ne regarde pas le type : un crash dans une mare près d'un champignon commun le fait grossir, sans créer de nénuphar.
9. **Fusion en chaîne.** Après toute croissance : tant que deux voisins se chevauchent (`x_b − x_a < r_a + r_b`), ils fusionnent : masse = somme, position = celle du plus massif (égalité : le plus ancien), type = celui du plus massif.
10. **Résultat.** Spores gagnées (section 6), puis retour au lance-pierre. Un toucher relance sans attendre.

Ordres de grandeur : un rebond à 13 m/s vertical et 12 m/s horizontal donne un saut de 1,6 s et 19,5 m. **[SIM]** : voir section 16 (durée moyenne d'un vol par biome, vols les plus longs, part des vols de moins de 8 s). Les 5 premiers lancers du jeu durent 8 s en moyenne.

### 4.3 Garde-fous
- Aucun lancer sans gain : toujours des spores et un champignon (ou une masse en plus).
- Aucun blocage possible : `VX_min` interdit le rebond sur place et le retour en arrière.
- Un lancer à puissance minimale touche le sol avant le premier champignon de départ et plante quand même (ou fait grossir ce champignon s'il tombe à moins de `r + 2,0 m`).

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

| Palier | Masse minimale | Rayon r | Hauteur du centre h | V_min garantie | Hauteur de saut au-dessus du chapeau (g = 16) | Repère visuel |
|---|---|---|---|---|---|---|
| 1 | 1 | 1,2 m | 1,0 m | 13 m/s | 5,3 m | 1 pois |
| 2 | 2 | 1,6 m | 1,4 m | 14,5 m/s | 6,6 m | 2 pois |
| 3 | 3 | 2,0 m | 1,8 m | 16 m/s | 8,0 m | 3 pois |
| 4 | 5 | 2,5 m | 2,2 m | 17,5 m/s | 9,6 m | 4 pois, collerette |
| 5 (plafond) | 8 | 3,0 m | 2,6 m | 19 m/s | 11,3 m | 5 pois, chapeau doré sur le bord |

Masses minimales 1 / 2 / 3 / 5 / 8 : **vérifié par simulation (14/12/2026)** (1 / 2 / 4 / 7 / 11 dans la version 1 : les paliers 4 et 5 n'apparaissaient presque jamais, section 16). Rayons, hauteurs et V_min : inchangés, **vérifié par simulation (14/12/2026)**.

Le rayon est multiplié par l'amélioration Chapeau large (+10 % par niveau) ; V_min reçoit le bonus de Ressort.

### 5.3 Croissance
- Un champignon planté sort de terre en 0,4 s à la fin du lancer ; il est actif dès le lancer suivant.
- Il ne grossit que par fusion (crash à moins de `r + 2,0 m`, ou chevauchement avec un voisin qui a grossi). Pas de croissance dans le temps : rien ne change quand le joueur est absent.
- Les champignons ne meurent jamais, ne s'usent jamais.

### 5.4 Plafonds
- **Taille** : palier 5. Un crash qui devrait faire grossir un palier 5 ne change plus sa taille ; il donne une « gerbe » de +50 spores × multiplicateur du biome.
- **Nombre** : 60 champignons par biome (**vérifié par simulation (14/12/2026)**). Au-delà, les deux voisins les plus proches du biome fusionnent d'office. **[SIM]** : 22 à 36 champignons par biome en moyenne au passage de la porte, 53 au plus sur 600 parties ; le plafond n'est jamais atteint par un robot qui achète (il l'est sans aucun achat, section 16).
- **À l'écran** : la distance de fusion impose au moins 3,2 m entre deux centres. **[SIM]** : 8 champignons au plus dans une fenêtre de 32 m (largeur visible en paysage). C'est le plafond de lisibilité à tenir ; s'il fallait le baisser, augmenter la distance de fusion (essais : 8 aussi à 2,5 m ; 7 à 3,0 m, mais une série de 5 lancers sans progrès apparaît).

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

`M_biome` = 1, 2, 3, 4 pour les biomes 1 à 4 (**vérifié par simulation (14/12/2026)** ; 1, 2, 3, 5 dans la version 1 : la Grotte rapportait à elle seule plus que tous les prix restants). La distance est l'abscisse du crash dans le biome en cours.

### 6.2 Améliorations permanentes

Sept améliorations, 34 niveaux au total. Coût = base × raison^niveau, arrondi ; **le tableau niveau par niveau ci-dessous fait foi** (c'est lui que le simulateur utilise). Les sept sont simulées ; l'effet d'Aperçu sur un joueur est une hypothèse (battements un peu plus précis).

| Amélioration (icône) | Effet par niveau | Niv. max | Base × raison |
|---|---|---|---|
| Puissance (lance-pierre) | V_max +2 m/s | 8 | 40 × 2,6 |
| Battements (aile) | +1 battement par lancer | 5 | 80 × 4,5 |
| Ressort (ressort) | V_min de tous les champignons +1 m/s | 5 | 100 × 4,3 |
| Chapeau large (chapeau + flèches) | Rayon de tous les champignons +10 % | 5 | 100 × 4,3 |
| Coque (noix) | +1 ricochet au sol par lancer | 3 | 300 × 10 |
| Récolte (panier) | Gain de spores +25 % | 5 | 60 × 4,5 |
| Aperçu (pointillés) | Voir ci-dessous | 3 | 150 × 5 |

Aperçu : niveau 0 = pointillés du premier vol jusqu'au premier contact, plus l'ombre de la graine au sol ; niveau 1 = marqueur du point de chute pendant le vol ; niveau 2 = pointillés du vol qui suit le premier rebond ; niveau 3 = le chapeau visé en vol brille quand un battement immédiat permettrait de l'atteindre.

**Coûts et effets niveau par niveau** — prix inchangés depuis la version 1, **vérifié par simulation (14/12/2026)** avec les gains de la section 6.1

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

**[SIM]** Gains cumulés par biome (robot moyen / robot bon) : environ 9 300 / 7 800, puis 38 400 / 32 600, puis 80 800 / 69 900, puis 115 200 / 109 100. Total d'une partie : 243 600 / 219 300 spores pour 252 790 de prix, dont environ 12 000 venant des objectifs. À la fin, le robot a acheté 33 niveaux sur 34 (33,1 / 32,5 en moyenne) et garde 18 000 à 22 000 spores : il reste un ou deux achats pour l'après-fin, sans que rien ne manque pour finir. Niveaux à la sortie de chaque biome (Puissance/Battements/Ressort/Chapeau/Coque/Récolte/Aperçu, une partie du robot moyen prise au milieu de la série) : 4/3/3/2/1/3/2, puis 6/3/3/4/2/4/3, puis 8/4/4/4/3/5/3, puis 8/5/5/5/3/5/3. Sans aucun achat, le robot moyen met 37 minutes au biome 1, 2 h 27 au biome 2, et ne finit pas le biome 3 en 500 lancers (19 parties sur 20) : les améliorations sont indispensables, la piste seule ne suffit pas.

Règles d'interface de la boutique : pas de remboursement, pas de choix irréversible (tout finit par être achetable), le prochain achat possible est toujours signalé par une pastille.

---

## 7. Biomes

Chaque biome est une piste séparée, avec son propre jardin sauvegardé. Les améliorations et les spores sont communes. Atteindre la porte termine le lancer, débloque le biome suivant et y déplace le lance-pierre (**point de départ avancé** : on ne retraverse jamais un biome fini). On peut revenir dans un biome fini par la carte.

| # | Biome | Règle propre (une seule) | Longueur | M_biome | Condition de passage |
|---|---|---|---|---|---|
| 1 | Le Pré | **Bulles de pollen** : des bulles fixes en l'air rendent 1 battement quand on les traverse | 300 m | ×1 | Atteindre la porte (souche creuse) à 300 m |
| 2 | Le Marais | **Mares** : un crash dans l'eau plante un nénuphar (large mais mou) au lieu d'un champignon commun | 400 m | ×2 | Porte à 400 m |
| 3 | Les Crêtes | **Vent** : zones visibles de vent arrière ou de face | 540 m | ×3 | Porte à 540 m |
| 4 | La Grotte | **Plafond** : une voûte basse renvoie la graine vers le bas | 400 m | ×4 | Sortie de la grotte à 400 m → fin |

Longueurs et multiplicateurs : **vérifié par simulation (14/12/2026)** (240 / 280 / 320 / 360 m et ×1 / 2 / 3 / 5 dans la version 1). La porte est atteinte dès que `x ≥ longueur`, en vol ou au sol.

**Champignons de départ** (x en mètres ; masse) — **vérifié par simulation (14/12/2026)** :

| Biome | Champignons de départ | Rôle |
|---|---|---|
| 1 | (9 ; 3), (18 ; 2), (28 ; 2), (45 ; 2), (62 ; 2), (80 ; 1), (100 ; 1) | Les 3 premiers sont à l'écran au lancement ; les 4 suivants donnent des vols de plus de 8 s dès la 2e minute |
| 2 | (10 ; 4), (21 ; 2), (36 ; 2), (50 ; 2), (80 ; 2), (110 ; 2), (140 ; 2) | Une ligne de champignons « sauvages » tous les 30 m : sans elle (version 1), 66 à 80 % des 5 premiers lancers d'un nouveau biome duraient moins de 8 s |
| 3 et 4 | (10 ; 4), (22 ; 2), (50 ; 2), (80 ; 2), (110 ; 2), (140 ; 2), (170 ; 2) | Idem |

Dans la version 1, il y avait 3 champignons de départ au biome 1 et 2 ensuite. Les champignons de départ sont des champignons ordinaires : ils fusionnent et grossissent comme les autres.

**[SIM]** (avec les règles propres) — robot moyen / robot bon : 24 / 19 lancers au biome 1, 35 / 30 au biome 2, 34 / 29 au biome 3, 46 / 42 au biome 4 ; 139 / 120 lancers pour tout le jeu ; biomes de 11,3 / 8,1 minutes, puis 17,5 / 13,2, puis 16,1 / 13,2, puis 23,4 / 20,6 ; fin en 68 / 55 minutes en moyenne. Détail et dispersion en section 16.

Détail des règles (VDT, sauf mention ; toutes sont simulées) :

| Biome | Paramètres |
|---|---|
| Pré | Une bulle tous les 40 m environ, entre 6 et 9 m de haut, rayon 1 m. Elle réapparaît à chaque lancer. Le stock peut dépasser son maximum de 1. |
| Marais | 40 % du sol en mares de 8 à 20 m de large, aucune dans les 30 premiers mètres. Nénuphar : rayon ×1,4, V_min −3 m/s. Une fusion garde le type du plus massif. |
| Crêtes | Zones de 30 à 50 m, alternées avec des zones calmes de 20 à 40 m ; les 30 premiers mètres sont toujours calmes (les pointillés de visée restent justes). Accélération horizontale +4 m/s² (arrière) ou −4 m/s² (face) tant que la graine est dans la zone. `vx` ne descend jamais sous 2 m/s, y compris après un ricochet. Particules et herbes couchées montrent le sens. |
| Grotte | Plafond à 14 m, avec des passages à 11 m sur 20 à 30 m de long, le premier après 45 m, reliés par des rampes de 4 m. Contact : `vy = −0,3 × |vy|`, `vx` inchangé (**vérifié par simulation (14/12/2026)** ; `vx × 0,9` dans la version 1), pas de crash. Les gros champignons et les tirs en cloche raccourcissent les sauts : il faut viser plus tendu. Avec `vx × 0,9`, chaque niveau de Ressort acheté ralentissait la graine dans la Grotte (le plafond est touché à presque chaque rebond) et le biome durait 24 minutes sur 49. |

La disposition (bulles, mares, zones de vent, passages bas) est identique pour tous les joueurs. Elle est **écrite en dur** dans les données du jeu, pas tirée au hasard au lancement : les longueurs ci-dessus ne valent que pour la disposition de référence ci-dessous (celle du simulateur). **[SIM]** avec trois autres dispositions de vent tirées au hasard, le biome 3 demande 16, 49 ou 73 lancers au lieu de 34.

**Disposition de référence** (mètres) — **vérifié par simulation (14/12/2026)** :

| Biome | Éléments |
|---|---|
| Pré — bulles (x ; hauteur) | (33,5 ; 7), (86 ; 6,5), (127,5 ; 8), (157 ; 7,5), (202,5 ; 6), (234 ; 8), (283,5 ; 7,5) |
| Marais — mares (début–fin) | 30–38, 47–65, 90–105, 122,5–141, 165,5–185, 217,5–231, 247–255, 265,5–278,5, 301–310, 325–342, 371,5–391 |
| Crêtes — vent (début–fin, sens) | 30–77,5 arrière ; 101,5–145,5 face ; 166,5–211,5 arrière ; 238,5–286 arrière ; 320,5–364,5 face ; 399,5–436 arrière ; 471–514 face |
| Grotte — passages bas (début–fin) | 45–73,5 ; 128,5–153 ; 196–218,5 ; 268,5–294 ; 340–361 |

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

**Succès** (20, permanents, icône + titre court FR/EN, visibles dans l'écran Records) : premier champignon, première fusion, premier palier 5, chaque porte (4), fin du jeu, fin en moins de 110 lancers, fin en moins de 50 minutes (seuils **vérifié par simulation (14/12/2026)** : le robot bon finit en 120 lancers et 55 minutes en moyenne, le robot moyen en 139 lancers ; 150 lancers et 60 minutes étaient acquis presque d'office), 20 rebonds en un lancer, 100 champignons plantés, un lancer de 40 s, porte atteinte sans battement, toutes les améliorations, série de 7 lancers du jour, les 12 jardins imposés joués, un jardin de 3 paliers 4 (au lieu de 5 paliers 5 : **[SIM]** un palier 5 n'apparaît que dans 1 partie sur 10), 500 m cumulés en un lancer du jour, ricochet puis rebond.

**Records** (locaux) : meilleure distance par biome (drapeau visible sur la piste), plus longue série de rebonds, plus long vol, nombre de lancers et temps pour finir, meilleur score par jardin imposé, série du lancer du jour.

**Raisons de relancer tout de suite** : relance en un toucher ; le champignon qui vient de pousser scintille ; l'écart au record est montré par le drapeau ; la pastille de la boutique.

**Raisons de revenir demain** : jardin sauvegardé tel quel ; lancer du jour ; objectif en cours.

Repère visé (audit, section 6) : temps de jeu moyen de 10 minutes et plus. Le biome 1 seul dure 11,3 minutes pour le robot moyen, 8,1 pour le bon **[SIM]** : la première porte tombe à peu près au moment où le joueur moyen d'un portail s'en va.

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
| 1 | **Risque principal : la progression de la piste.** Le robot moyen a besoin de 24 à 46 lancers par biome en moyenne, mais de 4 à 74 selon la partie **[SIM]**. Un humain fera-t-il mieux ou pire ? Dans les biomes 2 à 4, les 5 premiers lancers couvrent déjà la moitié du biome en moyenne grâce aux améliorations, puis la distance ne gagne que 2 à 4 m par lancer (section 16). | Maquette jouable du biome 1 en priorité, 5 testeurs, mesure du nombre de lancers et du temps jusqu'à la porte |
| 2 | Durée des vols après réglage **[SIM]** : 16 à 22 s en moyenne, 0,8 % de vols de moins de 8 s après la 2e minute. Le prix : gravité 16 (vol plus flottant) et 7 champignons de départ par biome. Est-ce encore « mon » jardin, et le rythme des rebonds (un toutes les 1,6 à 3 s) reste-t-il vif ? | Maquette ; leviers restants : 1 ricochet offert (essai : peu d'effet), V_min plus haut |
| 3 | L'adresse du robot change peu le résultat **[SIM]** : 120 lancers pour le bon contre 139 pour le moyen (−14 %) ; sur les 13 minutes d'écart, 8 viennent du temps hors vol supposé. Le jeu récompense-t-il assez la maîtrise ? | Comparer testeurs novices et entraînés ; levier : inclinaison de 20° → 30° |
| 4 | Un mauvais crash peut faire grossir un champignon mal placé (masse « gaspillée » près du départ). Frustrant ou acceptable ? **[SIM]** : 3 % des lancers ne donnent ni record, ni nouveau champignon, ni palier ; jamais plus de 4 de suite. | Maquette ; levier : distance de fusion (2,0 m retenue ; 3,0 m donne des séries de 5) |
| 5 | Les 4 règles de biome sont simulées, mais le robot ne joue pas « avec » elles (il ne vise ni les bulles ni les couloirs de vent). La Grotte raccourcit les sauts des gros champignons et de Ressort : intéressant ou injuste ? Le vent rend le biome 3 très sensible à sa disposition (16 à 73 lancers). | Test humain sur la disposition de référence ; si le biome 3 reste trop variable, baisser la force du vent ou fixer plus de zones arrière que de face |
| 6 | Lancer du jour : 3 essais sans plantation, ou 5 lancers avec plantation ? | Tester les deux après la fin de l'aventure |
| 7 | Portrait : 30 m visibles suffisent-ils pour voir le chapeau suivant (sauts de 15 à 25 m) ? | Maquette sur téléphone ; levier : dézoom, flèche hors champ |
| 8 | Toucher « n'importe où » pour le battement : risque de battement involontaire en voulant ouvrir la pause ? | Test tactile |
| 9 | `localStorage` peut être effacé (navigation privée, iframe de portail). Faut-il un export par code dès la version 1 ? | Vérifier le comportement dans l'iframe itch.io et la doc CrazyGames |
| 10 | Aperçu niveau 1 (marqueur de chute en vol) : amélioration payante ou acquis de base ? Sans lui, les battements se jouent à l'estime. | Maquette avec et sans |
| 11 | Coûts : la partie simulée gagne 219 000 à 244 000 spores pour 252 790 de prix ; 33 niveaux sur 34 achetés à la fin. Bon reste pour l'après-fin, ou plus rien à désirer ? | Test ; levier : `M_biome` de la Grotte |
| 13 | Paliers 4 et 5 rares **[SIM]** : même avec les masses 1/2/3/5/8, les champignons à la porte sont à 63 % des paliers 1, 27 % des paliers 2, 9 % des paliers 3 et 1 % des paliers 4 ; un palier 4 apparaît dans 7 parties sur 10, un palier 5 dans 1 sur 10. Les crashs sont trop dispersés pour empiler la masse. Le palier 5, la gerbe et leurs succès sont-ils du contenu mort ? | Maquette ; leviers : masses encore plus basses, ou fusion de deux voisins quand un troisième champignon tombe entre eux |
| 14 | Un champignon de départ du Marais (36 m) est dans la première mare (30 à 38 m). | Décaler la mare ou en faire un nénuphar, au moment de dessiner le biome |
| 12 | Titre anglais « Bounce Garden » : vérifier une dernière fois l'absence d'homonyme sur itch.io, CrazyGames et les boutiques mobiles avant publication. | Recherche au moment de la page du jeu |

---

## 16 Résultats de simulation

Outil : `tools/sim_equilibrage.py`, lancé le 14/12/2026. 300 parties complètes par robot (graines 0 à 299), disposition de référence de la section 7. Définition des robots et hypothèses : encadré **[SIM]** en tête de document.

### 16.1 Paramètres réglés

| Paramètre | Version 1 | Réglé | Pourquoi |
|---|---|---|---|
| Gravité | 20 m/s² | 16 m/s² | Sauts 25 % plus longs en temps : moins de vols de moins de 8 s |
| Champignons de départ | 3 (biome 1), 2 (biomes 2 à 4) | 7 par biome (section 7) | Un biome neuf donnait 66 à 80 % de vols de moins de 8 s sur ses 5 premiers lancers |
| Longueurs des biomes | 240 / 280 / 320 / 360 m | 300 / 400 / 540 / 400 m | Biome 3 fini en 11 lancers (3 minutes), biome 4 en 59 lancers (25 minutes) |
| `M_biome` | 1 / 2 / 3 / 5 | 1 / 2 / 3 / 4 | La Grotte rapportait 152 000 spores sur 197 000 |
| Plafond de la Grotte, effet sur `vx` | × 0,9 | × 1 (inchangé) | Avec × 0,9, Ressort et les gros chapeaux ralentissaient la graine |
| Distance de fusion | r + 1,5 m | r + 2,0 m | Moins de champignons à l'écran, plus de paliers 2 et 3 ; au-delà de 2,5 m, des séries sans progrès |
| Masses des paliers | 1 / 2 / 4 / 7 / 11 | 1 / 2 / 3 / 5 / 8 | Avec les masses de la version 1 : environ 70 % de paliers 1, 28 % de paliers 2, 4 % de paliers 3, presque aucun palier 4 ou 5 |
| Prix des améliorations | tableau 6.2 | inchangé | 33 niveaux sur 34 achetés à la fin |
| Physique des rebonds, battements, ricochets, V_min, rayons | 4.1, 4.2, 5.2 | inchangé | — |
| Plafond de champignons par biome | 60 | 60 (inchangé) ; 8 au plus dans 32 m | Jamais atteint par un robot qui achète |

### 16.2 Mesures (300 parties par robot)

| Mesure | Version 1, robot moyen | Réglé, robot moyen | Réglé, robot bon | Cible |
|---|---|---|---|---|
| Fin du jeu, moyenne (p10 – p90) | 50 min (43 – 56) | **68 min** (57 – 80) | **55 min** (45 – 65) | 60 – 90 / 35 – 60 |
| Parties dans la cible | 3 % | 81 % | 74 % | — |
| Lancers pour finir | 127 | 139 | 120 | — |
| Biome 1 : lancers / minutes | 27 / 11,0 | 24 / 11,3 | 19 / 8,1 | — |
| Biome 2 | 30 / 10,6 | 35 / 17,5 | 30 / 13,2 | — |
| Biome 3 | 11 / 3,3 | 34 / 16,1 | 29 / 13,2 | — |
| Biome 4 | 59 / 24,8 | 46 / 23,4 | 42 / 20,6 | — |
| Durée moyenne d'un vol, par biome | 12 / 12 / 8 / 17 s | 16 / 20 / 20 / 22 s | 15 / 19 / 21 / 23 s | — |
| Vol le plus long | 51 s | 62 s | 64 s | pas de vol sans fin |
| Vols de moins de 8 s après la 2e minute | 22,0 % | **0,8 %** | **0,5 %** | 0 % : **non atteint** |
| Durée des vols après la 2e minute : 1er centile / 5e centile / plus court | 4,8 / 5,2 / 2,8 s | 8,3 / 10,0 / 4,2 s | 8,8 / 10,9 / 4,5 s | — |
| Lancers sans progrès (ni record, ni nouveau champignon, ni palier gagné) | 7,5 % | 3,2 % | 2,5 % | — |
| Plus longue série de lancers sans progrès | 4 | **4** | **3** | 4 au plus : atteint |
| Champignons à la porte, par biome (moyenne) | 25 / 23 / 9 / 40 | 26 / 33 / 32 / 36 | 22 / 29 / 29 / 35 | — |
| Champignons, maximum dans un biome / dans 32 m | 53 / 9 | 53 / 8 | 53 / 8 | 60 / lisible |
| Porte en 10 lancers ou moins (biomes 1 / 2 / 3 / 4) | 0 / 0 / 51 / 0 % | 1 / 0 / 3 / 0 % | 5 / 1 / 5 / 0 % | piste jamais triviale |
| Spores gagnées / niveaux achetés sur 34 | 196 500 / 31,8 | 243 600 / 33,1 | 219 300 / 32,5 | — |

Courbe de distance, robot moyen réglé (moyennes par tranche de 5 lancers ; extraits, du début à la fin du biome) :

| Biome | Distance du vol | Champignons | Durée du vol |
|---|---|---|---|
| 1 (300 m) | 86 → 145 → 180 → 205 → 233 → 254 m | 9 → 28 | 8 → 24 s |
| 2 (400 m) | 193 → 246 → 270 → 308 → 345 m | 10 → 37 | 12 → 34 s |
| 3 (540 m) | 284 → 354 → 380 → 403 → 425 m | 10 → 39 | 14 → 29 s |
| 4 (400 m) | 190 → 212 → 242 → 275 → 302 → 318 m | 10 → 38 | 13 → 32 s |

Autres robots (100 parties chacun, paramètres réglés) : moyen qui achète le moins cher d'abord, 67 minutes ; bon qui achète au hasard, 54 minutes (l'ordre d'achat ne change presque rien) ; débutant (bruit doublé, 60 % de battements ratés, 10 s hors vol), 77 minutes, 1,3 % de vols de moins de 8 s, série sans progrès de 3 au plus ; moyen sans aucun achat (20 parties), aucune fin : biome 2 en 2 h 27, 44 % de lancers sans progrès, séries de 20, plafond de 60 champignons atteint.

### 16.3 Ce que la simulation montre

- **Emballement** : aucun vol de plus de 90 s, aucun biome traversé d'office. Mais les améliorations portent la graine plus que la piste : dès les 5 premiers lancers des biomes 2 à 4, la graine couvre en moyenne la moitié du biome, puis la distance ne gagne que 2 à 4 m par lancer.
- **Zones mortes** : avec achats, aucune. Les crashs se répartissent (au plus 5 à 6 % des crashs d'un biome dans une même tranche de 10 m, toutes parties confondues). Le point le plus chargé est la zone de vent de face du biome 3 (320 à 365 m). Sans achats, la piste se bloque (voir ci-dessus).
- **Vols de moins de 8 s** : le zéro strict n'est pas atteignable tant qu'un tir peut rater le premier chapeau. Les 0,8 % restants sont surtout les 10 premiers lancers du biome 2 et les lancers 6 à 10 du biome 1 ; la moitié sont des tirs qui ratent le premier chapeau.
- **Sensibilité** : ± 2 s de temps hors vol par lancer déplacent la fin d'environ ± 5 minutes. Trois autres dispositions de biome donnent 61, 76 et 98 minutes pour le robot moyen, presque tout l'écart venant du vent du biome 3.

### 16.4 Ce que la simulation ne couvre pas

- **L'adresse d'un humain** : les robots ont un bruit fixe, n'apprennent pas, ne se lassent pas, ne ratent jamais par distraction en dehors du taux fixé. Un joueur réel peut être bien meilleur ou bien pire.
- **Le plaisir** : rien ne dit qu'un vol de 20 s est agréable, que la gravité 16 ne paraît pas molle, ni que 7 champignons de départ ne gâchent pas l'idée « mon jardin ».
- **Le temps hors vol** : visée, lecture du résultat, boutique sont des durées supposées.
- **La lisibilité réelle** : « 8 champignons dans 32 m » est un comptage, pas un test d'écran, encore moins en portrait.
- **Le jeu avec les règles de biome** : le robot ne vise pas les bulles, n'évite pas les mares, ne choisit pas ses tirs selon le vent ou le plafond.
- **Aperçu** : son effet (battements plus précis) est une hypothèse. **Objectifs** : file simplifiée de 30 (distance, rebonds, jardin, durée de vol), sans objectifs d'adresse ni de biome.
- **L'aimant du premier lancer, les 5 premières secondes, l'après-fin** (lancer du jour, jardins imposés) : non simulés.
