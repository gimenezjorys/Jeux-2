# GDD — Boingarden

Titre : **Boingarden**, en un mot, le même partout dans le monde (choisi par l'utilisateur le 15/12/2026, `ETUDE_TITRE.md`). Slogan français : « Ça repousse ! ». Slogan anglais : « Every fail grows your path. »
Titre de travail précédent : Ça Repousse.

Version 1.2 — 15/12/2026. Document de conception complet, à valider avant la maquette jouable (phase 5). La version 1.2 applique les décisions de direction D1 à D12 et remplace tous les nombres d'équilibrage par ceux réglés avec `tools/sim_equilibrage.py` (section 16). `ARCHITECTURE.md` et `PLAN_PRODUCTION.md` sont alignés sur cette version (v1.2 tous les deux) ; en cas d'écart, ce document fait foi. Les écarts assumés sont listés dans `PLAN_PRODUCTION.md`, section 2.

**Journal des changements, version 1.1 → 1.2**

| Décision | Ce qui change | Où |
|---|---|---|
| D1 Rebond parfait | Toucher juste avant un chapeau : sortie +15 %, un battement rendu. Même toucher que le battement. Inclinaison 20° → 30°. Fenêtre réglée à 0,10 s (0,15 demandé : voir 16.1) | 3, 4.1, 4.2, 6.2, 10 |
| D2 Vitesse horizontale plafonnée | 9 m/s (10 avec vent arrière) au lieu de 16 demandé : à 16, sauts p90 de 60 à 98 m. Un seul battement entre deux rebonds. Les améliorations donnent hauteur, rebonds et fenêtre, pas de longueur. Caméra qui cadre graine et point de chute ; marqueur de chute gratuit | 4, 5.5, 6.2, 11 |
| D3 Durée | Fin en ~85 min (robot moyen), ~55 min (robot bon) depuis la livraison 1 (16/12/2026) : biomes doublés, 3 relais par biome, gains × 0,55. Avant : 41 et 27 min | 1, 7, 16 |
| D4 Améliorations | Récolte retirée. Coque retirée (elle valait 25 à 48 % du temps et écrasait les autres). 5 améliorations, 40 niveaux, prix resserrés | 6.2, 16.3 |
| D5 Objectifs | Liste explicite de 9 types, seuils relatifs au record, remplacés après 10 lancers, une icône par type | 9, 13.1 |
| D6 Paliers | 4 paliers ; palier 5 et gerbe retirés. Chapeau large borné par le voisinage : aucun chevauchement | 5.2, 5.4, 6.2 |
| D7 Première minute | 3 champignons sauvages au premier lancer (pâles, sans pois), les autres poussent ensuite ; aide à la visée (3 premiers lancers) ; première fusion garantie au lancer 3 ; section 2 réécrite d'après les mesures | 2, 5.1, 7 |
| D8 Vent | Seulement au-dessus de 6 m ; 4 zones arrière pour 2 de face ; zones de face de 18 m | 7 |
| D9 Lancer du jour | Débloqué à la première porte ; 5 lancers avec plantation ; essai consommé au lâcher, y compris en aventure | 8.2, 11 |
| D10 Coupes | Jardins imposés et code, Aperçu, classement en ligne, « Jardins de l'aventure » : versés dans `IDEES_PLUS_TARD.md`. Visée par touchers successifs sans rythme. Touche de lancer distincte de la touche de battement | 3, 8.2, 12, 14 |
| D11 Règles exactes | Plancher de plantation à 6 m ; chapeau au centre le plus proche ; ordre exact du pas ; stock plafonné à max + 1 ; bonus de porte une fois par biome ; fin jouée une seule fois. « Les ricochets ne comptent pas » : sans objet, Coque retirée | 4.2, 6.1, 8.1 |
| D12 Portrait | 18 à 20 m visibles ; graine dessinée ≥ 24 px CSS ; chapeau de palier 1 ≥ 40 px CSS ; mini-piste à fenêtre glissante | 4, 11 |

**Convention sur les nombres.** Tout nombre de ce document est une **valeur de départ à tester (VDT)**, sauf ceux marqués **vérifié par simulation (15/12/2026)** : ceux-là ont été réglés ou confirmés par le simulateur. Les résultats marqués **[SIM]** sont des mesures du simulateur (encadré ci-dessous et section 16) ; ils ne valent que pour ses hypothèses. « Vérifié par simulation » veut dire « cohérent pour des robots », pas « agréable pour un humain ».

> **[SIM] — ce qui a été simulé, et ses limites.** Script `tools/sim_equilibrage.py` (Python 3, bibliothèque standard). Il rejoue les sections 4 à 7 et 9 : vol à pas fixe 1/120 s, battement, rebond parfait, rebonds, crash, plantation, fusions, relais, gains, achats, les 4 règles de biome, la liste d'objectifs de la section 9. Cinq robots à graine : **moyen** (visée bruitée à 1,5° et 2,5 %, 30 % de battements non visés, tente 6 rebonds parfaits sur 10 avec 0,07 s d'erreur, achète au hasard parmi ce qu'il peut payer, 8 s hors vol par lancer + 6 s par achat), **bon** (bruits divisés par deux, essaie 6 tirs « de tête », tente 9 rebonds parfaits sur 10, achète le moins cher, 6 s + 4 s), **dernier moment** (= bon, mais bat toujours au dernier moment et ne tente aucun rebond parfait), **tir fixe** (= moyen, mais toujours 40° et 100 %), **sans plantation** (= moyen, mais un crash ne plante rien). 300 parties pour moyen et bon, 60 pour les autres, graines à partir de 0. **Non simulés** : un vrai joueur, le plaisir, la lisibilité, la caméra, le lancer du jour. Les temps hors vol sont des hypothèses.

---

## 1. Vision et piliers

**Vision en 3 lignes**
1. Un jeu de lancer où chaque crash plante pour toujours un champignon-trampoline à l'endroit de la chute.
2. À force d'échouer, le joueur cultive sa propre piste de rebonds, unique et visible.
3. Quatre biomes, une vraie fin en 45 à 60 minutes, et un lancer du jour dès la première porte.

**Piliers** (chaque décision doit en servir au moins un, sinon elle sort)

| Pilier | Ce que ça impose |
|---|---|
| L'échec est un investissement visible | Aucun lancer ne rapporte rien : au minimum un champignon et des spores. Jamais d'écran « perdu ». |
| Mon jardin est le mien | La piste est persistante, sauvegardée, montrée (mini-piste, panorama de fin). Les champignons sauvages sont pâles ; ceux du joueur sont rouges à pois. |
| Compris en 5 secondes sans texte | Un seul geste, une seule règle par biome, icônes et nombres seulement. |
| Un doigt, deux orientations | Tout se joue avec un appui : tirer-lâcher, puis toucher. Portrait et paysage. |
| Un périmètre de développeur solo | Pas de moteur physique, pas de serveur, 2 types de champignon, 4 paliers, 5 améliorations. |

---

## 2. Les 5 premières secondes et la première minute

Aucun menu au premier lancement : le jeu s'ouvre sur la scène. Aucun mot à l'écran pendant la première minute. Les temps ci-dessous sont comptés depuis le premier lâcher et viennent du robot moyen **[SIM]** (8 s hors vol par lancer : un humain sera plus lent ou plus rapide).

**Jusqu'au premier champignon**

| Temps | À l'écran | Son |
|---|---|---|
| Avant le lâcher | Pré ensoleillé. À gauche, la graine à gros yeux sur un lance-pierre en brindille. Devant elle, **3 champignons sauvages** à 8, 14 et 20 m : pâles, sans pois. Une main fantôme fait « tirer en arrière puis lâcher » en boucle. | Ambiance pré |
| Tirage | L'élastique se tend, les pointillés apparaissent. **Aide à la visée** : la puissance s'aimante (± 15 %) pour que les pointillés finissent au plus près du centre d'un chapeau, qui brille. Elle **garde le chapeau choisi** tant qu'un autre ne fait pas nettement mieux (marge 0,25 m ; retour joueur 16/12 : elle « tremblait » entre deux chapeaux). | Grincement, hauteur selon la puissance |
| 0 s | Lâcher : la graine part, la caméra suit. | « Fiou » |
| ~1 à 2 s | Premier rebond sur un champignon sauvage. | Boing + note |
| **3,7 s** (9 parties sur 10 : avant 5,1 s ; au pire 6,5 s) | Crash : « pouf », nuage de spores. | Pouf |
| **+0,4 s** (soit 4,1 s ; 9 sur 10 avant 5,5 s ; au pire 6,9 s) | Le premier champignon du joueur est sorti de terre à cet endroit : rouge, un pois. Les spores s'envolent vers le compteur. | Glissando montant, tintements |

Cible D7 (crash et champignon à l'écran en 6 s environ) : tenue pour la médiane et pour 9 parties sur 10 ; dépassée de 0,9 s dans la pire des 300 parties. Dans 9 parties sur 10, le premier crash plante un champignon neuf ; sinon il tombe contre un sauvage, qui grossit et devient rouge à pois.

**La première minute**

| Temps [SIM] | Événement | Ce que le joueur comprend |
|---|---|---|
| 4–12 s | La caméra revient au lance-pierre en survolant la piste : le champignon neuf scintille. Pendant ce retour, **5 autres sauvages poussent** plus loin (36, 50, 66, 84, 104 m). Gain du lancer 1 : 53 spores (médiane). | « Il est resté. » |
| 12 s | Lancer 2, encore aidé. Rebonds sur les sauvages, puis sur le sien si la visée suit. Nouveau crash. | « Je rebondis sur mes échecs. » |
| **25 s** (9 sur 10 avant 31 s, au pire 42 s) | Les spores atteignent 60 : le bouton boutique pulse. **Premier achat : Battements** (l'aile). Jusque-là, il n'y a aucun battement : toucher en vol ne sert qu'au rebond parfait. | « Les spores rendent plus fort. » |
| 32 s | Lancer 3, dernier lancer aidé. L'icône d'aile pulse en vol, la main fantôme tapote une fois. **Première fusion garantie** : si aucun crash n'a encore fait grossir un champignon, celui du lancer 3 rejoint le champignon le plus proche (le nuage de spores glisse jusqu'à lui), qui gonfle. | « Toucher = battre des ailes. » « Proches, ils grossissent. » |
| 51 s | Lancer 4. Sur la mini-piste, le drapeau du record avance ; l'icône de porte est au bord avec sa distance. | « Il y a un but au bout. » |

**[SIM]** La garantie de fusion sert dans 32 % des parties du robot moyen et 52 % de celles du bon (leurs crashs tombent plus loin des sauvages). Le champignon est alors déplacé de 5 à 6 m (médiane), 8 m au pire pour le moyen, 20 m pour le bon : à surveiller en test (question ouverte 7).

Le rebond parfait n'est pas enseigné dans la première minute : la première fois qu'il réussit par hasard, un éclat et un son propres le signalent ; l'objectif « rebonds parfaits » (section 9) le nomme ensuite par son icône.

Règles de mise en scène : pas de logo, pas d'écran-titre, pas de fenêtre d'explication ; le son démarre au premier appui (contrainte des navigateurs). L'icône du lancer du jour est visible dès le début, avec un cadenas.

---

## 3. Contrôles

Un seul « bouton » logique : **appui principal**. Aucune touche du clavier n'est obligatoire.

| Phase | Souris | Tactile | Clavier (facultatif) |
|---|---|---|---|
| Visée | Appuyer n'importe où, tirer vers l'arrière, lâcher. Angle = direction opposée au tirage, puissance = longueur du tirage. | Identique, au doigt. | ←/→ ou A/D : puissance ; ↑/↓ ou W/S : angle ; **Entrée** : lancer |
| Annuler la visée | Ramener le curseur dans la zone morte, ou clic droit | Ramener le doigt dans la zone morte | Échap |
| En vol | Clic n'importe où = un toucher | Toucher n'importe où | **Espace** |
| Résultat | Clic = relancer | Toucher = relancer | Entrée |
| Interface | Clic sur les icônes | Toucher (cibles ≥ 48 px) | Tab + Entrée, B = boutique, P ou Échap = pause |

Entrée lance, Espace bat : un appui d'Espace resté enfoncé au retour du lance-pierre ne lance jamais.

**Le toucher en vol** fait une seule de deux choses, décidée par le jeu :
- si la graine va toucher un chapeau dans la fenêtre du rebond parfait (0,10 s, section 4.2) : **rebond parfait** ;
- sinon : **battement**, s'il en reste un et si aucun battement n'a été fait depuis le dernier rebond.

Détails de la visée (VDT) :
- Le tirage peut commencer n'importe où sur l'écran : indispensable en portrait à une main.
- Zone morte : 24 px. Tirage maximal : 30 % du petit côté de l'écran.
- Puissance : 30 % à 100 %. Angle : 20° à 70°.
- Option « visée par touchers » (section 12) pour qui ne peut pas maintenir un glissé.

---

## 4. Boucle de lancer détaillée

Unités : mètres et secondes.

**Échelle et caméra** (D2, D12 ; VDT, non simulé)

| | Paysage (référence 1280×720) | Portrait (référence 720×1280) |
|---|---|---|
| Largeur visible au repos | 32 m (1 m = 40 px) | **18 à 20 m** : 20 m si le chapeau de palier 1 (2,4 m de large) fait encore 40 px CSS, sinon 18 m |
| Graine | Dessinée à sa taille de collision : 0,7 m (28 px) | 0,7 m, et **au moins 24 px CSS** quel que soit le zoom |
| Chapeau de palier 1 | 96 px | **≥ 40 px CSS** au zoom de repos (45 px sur un téléphone de 360 px CSS de large à 19 m) |

- **La graine est dessinée à la taille de son cercle de collision** (0,7 m de diamètre) : ce que le joueur voit toucher un chapeau le touche (retour du premier essai, 15/12/2026). Seul le minimum de 24 px CSS la grossit sur petit écran (portrait : environ 1,3 m, soit 0,3 m de débord par côté). Essai écarté : agrandir le cercle de collision à 0,6 m de rayon rend le jeu trop facile [SIM, 300 parties] : D1 tombe à 18,8 % (cible 25 %), fin du robot moyen à 43,5 min (cible 45 à 60), Chapeau large ne vaut plus que 4,9 %.
- **Le marqueur de chute montre le contact réel** : anneau à la place exacte de la graine sur le chapeau visé, qui s'allume ; croix au sol sinon. Il est recalculé après chaque rebond et chaque battement.
- **La caméra cadre toujours la graine et le point de chute prévu** (calculé sans toucher à venir), avec 5 % de marge de chaque côté. Elle dézoome en douceur, **jamais au point qu'un chapeau de palier 1 passe sous 40 px CSS** (D12) : en paysage, jusqu'à 36 m visibles ; en portrait, jusqu'à environ 21 m sur un écran de 360 px (largeur visible maximale = 2,4 m × largeur d'écran en px / 40).
- Si le point de chute sort quand même du cadre, la priorité va à la graine et le point de chute devient une **flèche au bord de l'écran**, avec sa distance.
- Le **marqueur de chute** au sol est affiché dès le premier lancer, sans achat.

Simulation : pas fixe de **1/120 s**, indépendante de la fréquence d'affichage (accumulateur, interpolation au rendu). Tout est déterministe : mêmes entrées, même vol.

### 4.1 Paramètres physiques

Tous **vérifié par simulation (15/12/2026)**, sauf mention.

| Paramètre | Symbole | Valeur |
|---|---|---|
| Gravité | g | 16 m/s² |
| Frottement de l'air | — | aucun |
| Rayon de collision de la graine | r_g | 0,35 m |
| Point de départ | (x, y) | (lance-pierre ; 1,5 m) |
| Vitesse de lancer maximale | V_max | 18 m/s, +2 par niveau de Puissance (24 au niveau 3) |
| Vitesse de lancer | v0 | V_max × puissance (0,30 à 1,00) |
| **Vitesse horizontale maximale** | VX_max | **9 m/s** au lancer, après un rebond, après un battement ; **10 m/s** sous vent arrière (16 demandé par D2 : non tenable, section 16.1) |
| Vitesse horizontale minimale | VX_min | 5 m/s après un rebond et sous vent de face |
| Vitesse normale de sortie plafonnée | V_plaf | 30 m/s |
| Restitution normale / tangentielle | — | 0,85 / 0,97 |
| Inclinaison maximale de la normale | φ_max | 30° |
| Battement | — | `vy = max(vy, 0) + 6,5` ; `vx` inchangé |
| Rebond parfait : fenêtre | W | 0,10 s, +0,01 par niveau de Tempo (0,18 s au niveau 8 ; +0,02 avant la vague 4) |
| Rebond parfait : gain | — | vitesse normale de sortie × 1,15 ; +1 battement |
| Série de parfaits (v1.3, 15/12/2026) | — | gain × (1,15 + 0,05 × min(série − 1 ; 4)) ; vitesse horizontale de sortie au moins 6,5 + 0,25 × min(série − 1 ; 4) m/s (plafond 9) ; série remise à 0 par un rebond non parfait. Affiché dès 2 : chiffre blanc sur une étoile orangée, à droite de la graine (sans « × ») ; la note du parfait monte d'un cran de gamme pentatonique par parfait |

### 4.2 Déroulé et règles exactes

1. **Visée.** Les pointillés montrent le premier vol jusqu'au premier contact : `vx = min(v0·cosθ, 9)`, `vy = v0·sinθ`, `x(t) = x0 + vx·t`, `y(t) = 1,5 + vy·t − g·t²/2`. Un point tous les 0,08 s. Si le contact prévu est un chapeau, il brille. Le plafond de `vx` fait qu'au-delà d'une certaine puissance, tirer plus fort envoie plus haut, pas plus loin.
2. **Lancer.** Au lâcher, l'essai est enregistré (section 11, Sauvegarde). Stock de battements = niveau de Battements (0 à 8).
3. **Pas de simulation** (`dt` = 1/120 s), dans cet ordre exact :
   1. **Toucher** en attente : règle du point 4.
   2. **Vent** (biome 3) : `a_x` = ±2 m/s² si la graine est au-dessus de 6 m dans une zone, d'après sa position **au début du pas** ; sinon 0. Le vent arrière ne pousse plus dès que `vx ≥ 10` ; le vent de face ne freine plus dès que `vx ≤ 5`.
   3. **Intégration exacte** : `x += vx·dt + a_x·dt²/2` ; `y += vy·dt − g·dt²/2` ; `vx += a_x·dt` ; `vy −= g·dt`.
   4. **Bornes** (biome 3) : `vx` ramené entre 5 et 10.
   5. **Bulles** (biome 1) : si le centre de la graine est à moins de 1,5 + 0,35 m du centre d'une bulle pas encore prise pendant ce lancer, elle est prise ; stock +1 si stock < maximum + 1.
   6. **Plafond** (biome 4) : si `y + r_g` dépasse la voûte, `y = voûte − r_g` et `vy = −0,3·|vy|` ; `vx` inchangé.
   7. **Chapeaux** : point 5.
   8. **Porte** : si `x ≥ longueur du biome`, le lancer est fini, porte atteinte.
   9. **Sol** : si `y ≤ r_g`, crash.
4. **Toucher en vol.** Le jeu avance une copie de la graine de `W` secondes sans toucher. Si elle y rebondit sur un chapeau : **rebond parfait armé** (aucun battement n'est dépensé, aucun autre toucher n'est pris avant ce rebond). Sinon : **battement**, si stock > 0 et si aucun battement n'a eu lieu depuis le dernier rebond sur un chapeau (ou depuis le lancer). Un seul battement entre deux rebonds : c'est ce qui empêche les sauts de plus de 32 m. Sinon, le toucher ne fait rien.
5. **Rebond sur un chapeau.** Un chapeau est un cercle de centre `(x_c, h)` et de rayon `r`. Contact si la graine descend (`vy < 0`), si son centre est au niveau de `h` ou au-dessus, et si `(x − x_c)² + (y − h)² < (r + r_g)²`. Sous le centre, pas de collision. **Si deux chapeaux sont touchés au même pas, celui dont le centre est le plus proche compte.**
   - Décalage : `s = clamp((x − x_c) / r, −1, 1)`. Inclinaison : `φ = s × 30°`. Normale `n = (sin φ, cos φ)`, tangente `t = (cos φ, −sin φ)`.
   - Entrée : `v_n = v·n`, `v_t = v·t`.
   - Sortie : `v_n' = max(0,85 × |v_n|, V_min)` ; si rebond parfait, `v_n' × (1,15 + 0,05 × k)` avec `k = min(série − 1, 4)` et stock +1 (si stock < maximum + 1) ; puis `v_n' = min(v_n', 30)`. `v_t' = 0,97 × v_t`. Après le calcul de `v_x`, un rebond parfait garantit `v_x ≥ min(9 ; 6,5 + 0,25 × k)` (au centre d'un chapeau, il avance aussi).
   - `V_min` = vitesse garantie du palier (5.2) + 1 m/s par niveau de Ressort (−3 pour un nénuphar).
   - `vx = min(9, max(5, v_t'·cos φ + v_n'·sin φ))` ; `vy = −v_t'·sin φ + v_n'·cos φ`. La graine est replacée à la surface du cercle.
   - Lecture pour le joueur : la moitié **avant** du chapeau pousse vers l'avant, la moitié arrière renvoie plus haut. Avec `vx` plafonné, la hauteur fait la longueur du saut : plus haut = plus longtemps en l'air = plus loin.
6. **Stock de battements.** Rechargé au maximum à chaque lancer. Une bulle ou un rebond parfait le porte au plus à **maximum + 1**.
7. **Plantation.** Un seul champignon par lancer. Abscisse : celle du crash, avec un **plancher à 6 m du lance-pierre** en service (départ ou relais). Autour du relais, rien ne pousse entre 3 m avant et 6 m après : un crash dans les 3 m qui précèdent plante à 3 m avant le relais, un crash dans les 6 m qui suivent plante à 6 m après. Si le lancer finit dans la porte, rien n'est planté.
8. **Fusion à la plantation.** Soit `x` l'abscisse retenue. Parmi les champignons **non pleins** tels que `|x − x_i| < r_i + 2,0 m`, le plus proche gagne +1 de masse et ne bouge pas ; s'il était sauvage, il devient un champignon du joueur. Sinon un champignon de masse 1 est créé en `x`. `r_i` est le **rayon de base** du palier (× 1,4 pour un nénuphar), sans Chapeau large : un achat ne fait jamais fusionner le jardin.
9. **Palier 4 plein** (masse 5). Il ne grossit plus. Si le crash n'est à portée que de champignons pleins, le champignon neuf pousse **à côté** : à `r + 2,0 m` du centre du plein le plus proche, du côté du crash (de l'autre côté si cela passait sous le plancher de plantation). À sa nouvelle place, la règle 8 s'applique.
10. **Fusion en chaîne.** Tant que deux voisins se chevauchent (`x_b − x_a < r_a + r_b`, rayons de base) : masse = somme, plafonnée à 5 ; position et type = ceux du plus massif (égalité : celui de gauche).
11. **Résultat.** Spores gagnées (section 6), puis retour au lance-pierre. Un toucher relance sans attendre.

**[SIM]** Un vol dure 9 à 12 s en moyenne selon le biome (médiane 9 à 11 s, plus long vol 31 s). Un saut entre deux contacts fait 10 à 18,5 m en médiane (tableau 16.2).

### 4.3 Garde-fous
- Aucun lancer sans gain : toujours des spores, et un champignon ou une masse en plus.
- Aucun blocage : `VX_min` interdit le rebond sur place et le retour en arrière.
- **[SIM]** 3,3 % des lancers du robot moyen ne donnent ni record, ni champignon neuf, ni palier ; jamais plus de 2 de suite (3 pour le robot « dernier moment »).
- Un essai est consommé au lâcher : recharger la page ne permet pas d'annuler un mauvais vol (section 11).

---

## 5. Champignons

### 5.1 Type paramétrique
Un champignon = `{x, masse, type, sauvage}`. Tout le reste se calcule.

| Type | Où | Rayon | V_min | Aspect |
|---|---|---|---|---|
| Commun | Partout | ×1 | +0 | Chapeau rouge à pois crème |
| Nénuphar | Crash dans une mare (biome 2) | ×1,4 | −3 m/s | Chapeau vert plat, fleur |

**Champignons spéciaux (vague 4, 16/12/2026).** Fournis par le jeu à des **places fixes** par biome (`src/data/specials.ts`), les mêmes pour tous (Lancer du jour compris). Ils ne fusionnent pas, ne grossissent pas, ne comptent pas comme champignons du joueur ; rien ne pousse à moins de 1,5 m d'eux (une plantation dans leur zone est décalée au bord, un sauvage du Jour est repoussé après).

| Spécial | Où | Contact | Parfait | Aspect |
|---|---|---|---|---|
| Marguerite trampoline | 1 par biome, tôt (Pré 28 m, Marais 26 — sur l’herbe avant la 1re mare —, Crêtes 35, Grotte 33) ; disque r 1,1 m, centre à 1,4 m | sortie **fixe** 12,5 m/s à 45°, quelle que soit l'arrivée ; la série est **gardée** sans toucher | 14 m/s à 40°, série +1, +1 battement | marguerite géante, le cœur s'écrase, « boing » |
| Polypore incliné | 1 par biome, après le relais (Pré 160 m, Marais 200, Crêtes 200, Grotte 175) ; r 1,2 m, centre à 1,9 m, pente 25° vers l'avant | réflexion sur la pente, vitesse × 1,1 (plancher 9, plafond V_plaf), sortie bornée entre 20° et 70° vers le haut, **jamais vers l'arrière**, vx ≤ 9 ; la série casse comme sur un chapeau (« bon » la garde) | × 1,1 de plus, série +1 | polypore orange sur une souche |
| Pissenlit | un seul, au Pré, à 200 m (avant la porte) ; tête r 1,0 m à 4,2 m | une fois par lancer : vitesse **fixée** 12 m/s à 15° vers le haut pendant 1,5 s (sans gravité ni vent, touchers sans effet), série gardée, puis physique normale (vx ramené à 9) | — | la graine s'accroche à la tête qui perd ses aigrettes |

Les sorties sont plus douces que l'étude (15, 17 et 16 m/s) : chaque spécial de plus raccourcissait la partie d'environ 1 min.

**Sauvage ou planté.** Les champignons fournis par le jeu sont **sauvages** : chapeau pâle, sans pois, mêmes règles que les autres. Dès qu'un crash fait grossir un sauvage, il prend les couleurs du joueur (rouge à pois) : c'est une adoption, montrée par une animation. Les objectifs et les succès ne comptent que les champignons du joueur.

### 5.2 Paliers de taille

Quatre paliers. **Vérifié par simulation (15/12/2026).**

| Palier | Masse minimale | Rayon r | Hauteur du centre h | V_min garantie | Hauteur de saut au-dessus du chapeau | Repère visuel |
|---|---|---|---|---|---|---|
| 1 | 1 | 1,2 m | 1,0 m | 13 m/s | 5,3 m | 1 pois |
| 2 | 2 | 1,6 m | 1,4 m | 14,5 m/s | 6,6 m | 2 pois |
| 3 | 3 | 2,0 m | 1,8 m | 16 m/s | 8,0 m | 3 pois |
| 4 (plafond) | 5 | 2,5 m | 2,2 m | 17,5 m/s | 9,6 m | 4 pois, collerette |

**[SIM]** À la porte, robot moyen : 52 à 66 % de paliers 1, 26 à 33 % de paliers 2, 7 à 13 % de paliers 3, 1 à 2 % de paliers 4. Un palier 4 apparaît dans 88 % des parties du robot moyen, 68 % de celles du bon.

### 5.3 Croissance
- Un champignon planté sort de terre en 0,4 s à la fin du lancer ; il est actif au lancer suivant.
- Il ne grossit que par fusion. Pas de croissance dans le temps : rien ne change quand le joueur est absent.
- Les champignons ne meurent jamais, ne s'usent jamais.

### 5.4 Plafonds
- **Taille** : palier 4, masse 5. Pas de palier 5, pas de gerbe. Un crash contre un palier 4 plein plante à côté (4.2, règle 9).
- **Nombre** : 60 champignons par biome ; au-delà, les deux voisins les plus proches fusionnent d'office. **[SIM]** 28 à 34 champignons par biome à la porte en moyenne, 42 au plus sur 300 parties.
- **À l'écran** : **[SIM]** 6 champignons au plus dans 20 m (largeur du portrait), 8 dans 32 m (paysage).
- **Chapeau large ne crée jamais de chevauchement** : le facteur d'élargissement de chaque champignon est borné par ses voisins, `k_i = min(k, d_ij / (r_i + r_j))` pour chacun de ses deux voisins `j`, avec `k = 1 + 0,03 × niveau` (0,01 un temps pendant la vague 4, rendu après sa revue) et `d_ij` l'écart entre les centres. **[SIM]** 0 chevauchement au niveau 16 sur toutes les parties de tous les robots ; sans la borne, 1 à 6 paires de chapeaux se chevaucheraient dans chaque jardin.

### 5.5 Lisibilité
- Le palier se lit de trois façons : taille, nombre de pois, collerette (pas la couleur seule). Un sauvage se lit par sa taille seule.
- Contour sombre épais ; décor de fond désaturé, sans forme ronde rouge.
- Marqueur de chute au sol, pendant tout le vol, dès le début du jeu.
- Une fusion est toujours montrée : le nuage de spores est aspiré par le champignon, qui gonfle.
- Mini-piste : section 11.

---

## 6. Économie

Une seule monnaie : les **spores**. Pas de monnaie payante, pas d'attente, pas de hasard dans les gains.

### 6.1 Formule de gain

`gain = arrondi_inf( (distance_m × L0 / L + 2 × rebonds) × M_biome × K )`
`      + arrondi_inf( (bouffées + 25 × spores dorées) × M_biome × K )` (ciel habité, 17.1 point 3 : chaque élément une fois par lancer)
`      + 200 × M_biome` la première fois que la porte du biome est atteinte (non réduit) `+ arrondi_inf(récompense d'objectif × M_biome × K)` (section 9).

**Livraison 1 de l'allongement (16/12/2026, `PLAN_ALLONGEMENT.md`)** : chaque biome est deux fois plus long (L = 2 × L0, L0 = longueur d'origine), la distance compte pour L0 / L et tous les gains sauf la porte sont multipliés par **K = 0,55**. La boutique (4 améliorations, prix) n'a pas bougé. Plafond de champignons : 100 par biome.

`M_biome` = 1, 2, 3, 4. La distance est l'abscisse du crash dans le biome, comptée depuis le début du biome (pas depuis le relais). **Vérifié par simulation (15/12/2026).** Aucun multiplicateur de gain n'est à vendre.

### 6.2 Améliorations permanentes

**Refonte du 16/12/2026 (soir, « améliorations qui se sentent ») — fait foi sur le tableau ci-dessous :** six améliorations, 46 niveaux, 92 175 spores (prix ×1,25 arrondis : Ailes 75…5400, Chapeau large 190…6875, Tempo 125…2775, Ressort 110…1625, Plongeon 1125/2375/3750, Foulée 325…4750 ; liste exacte dans `src/data/upgrades.ts`). **Chapeau large +6 %** par niveau (+96 % au maximum, toujours borné par les voisins). **Tempo** : fenêtre +0,015 s par niveau (0,10 → 0,22 s) et, en plus, chaque parfait renvoie plus fort (gain 1,15 + 0,05 par niveau) et chaque cran de série relève davantage le plafond (+2 + 0,5 m/s par niveau). Biomes ×1,21 (569 / 702 / 726 / 593 m). Valeurs mesurées (robot moyen, 20 parties, temps perdu sans elle) : Tempo +14,6 %, Chapeau large +11,7 %, Foulée +10,0 %, Ailes +9,0 %, Plongeon +6,2 %, Ressort +5,3 %. Durées : moyen 69,9 min, bon 42,6, sans parfait 96,0, débutant 108,3 (ETUDE_AMELIORATIONS.md).

Quatre améliorations, 37 niveaux, 64 700 spores au total (**v1.2b, 15/12/2026** : Puissance retirée, prix lissés ; **16/12/2026** : moitié haute de chaque amélioration ×1,2 après la vague 4). Aucune n'allonge directement un saut : elles donnent de la hauteur, des rebonds sauvés ou une fenêtre plus large. **Le tableau niveau par niveau fait foi** (c'est celui du simulateur). Prix : **vérifié par simulation (15/12/2026)**. La vitesse de lancer est fixe (18 m/s).

| Amélioration (icône) | Effet par niveau | Niveaux | Valeur mesurée [SIM] |
|---|---|---|---|
| Battements (aile) | +1 battement par lancer (0 au départ) | 8 | **+25,4 %** |
| Chapeau large (chapeau + flèches) | Rayon de tous les champignons +3 %, borné par les voisins (5.4) | 16 | **+9,6 %** |
| Tempo (métronome) | Fenêtre du rebond parfait +0,01 s (0,10 → 0,18 s) (+0,02 avant la vague 4) | 8 | **+2,3 %** (sous le seuil pour le robot, dont le geste est régulier ; la fenêtre plus large aide surtout un humain irrégulier — à confirmer en test) |
| Ressort (ressort) | V_min de tous les champignons +1 m/s | 5 | **+7,3 %** (60 parties, incertitude d'environ 1 point) |
| Plongeon (graine qui pique) — **livraison 3, 16/12/2026** | En vol, quand l'aile n'est plus disponible dans ce saut (ou qu'il n'en reste plus), un toucher fait piquer : vitesse de descente au moins 10 / 12,5 / 15 m/s. Une fois par saut ; jamais si un contact arrive dans la fenêtre du parfait + « bon » + 0,05 s, ni dans les « bon » + 0,05 s qui suivent un contact (les touchers de rythme, en avance ou en retard, ne deviennent jamais un plongeon). **S'achète à partir du Marais** (M56 : une capacité nouvelle à la porte). Absent du lancer du jour | 3 | **+7,4 %** (robot moyen, 40 parties, 83,7 contre 77,9 min ; le robot ne plonge que pour se poser sur un chapeau qu'il dépasserait) |
| Foulée — **M59, 16/12/2026** | Plafond de vitesse horizontale +1,5 m/s par niveau (9 → 18 m/s ; dans le vent 10 → 19). En plus, pour tous : chaque cran de la série de parfaits relève ce plafond de +2 m/s (au plus 4 crans). Battement 6,5 → 8 m/s et biomes ×1,15 dans la même refonte. Absente du lancer du jour | 6 (250 / 600 / 1100 / 1800 / 2700 / 3800) | robot moyen 74 min (40 parties) ; grands sauts p95 +45 % (ETUDE_AMELIORATIONS.md) |

Valeur = temps supplémentaire pour finir quand l'amélioration est rendue inachetable (robot moyen, 60 parties, référence 41,2 min, 16/12/2026 après la revue de la vague 4). La vague 4 avait affaibli Ressort (+0,5) et Chapeau large (+1 %) pour rallonger la partie : ils ne valaient plus que +3 % chacun, Chapeau large coûtant plus de la moitié des spores. Rendus à +1 m/s et +3 % ; les prix plus hauts (×1,3 et ×1,5 essayés) ne rallongent presque pas la partie (+0,6 et +1,3 min). Puissance a été retirée : elle valait −2,1 % (v1.2), et sa suppression ne change pas la durée de la partie (47,8 contre 48,8 min, 100 parties).

**Prix niveau par niveau**

| Niveau | Battements | Tempo | Ressort | Chapeau large |
|---|---|---|---|---|
| 1 | 60 | 200 | 90 | 150 |
| 2 | 300 | 450 | 200 | 300 |
| 3 | 600 | 750 | 500 | 500 |
| 4 | 900 | 1 050 | 850 | 700 |
| 5 | 1 550 | 1 700 | 1 300 | 900 |
| 6 | 2 150 | 2 300 | — | 1 100 |
| 7 | 3 100 | 3 250 | — | 1 300 |
| 8 | 4 300 | 4 450 | — | 1 500 |
| 9 à 16 | — | — | — | 2 050, 2 300, 2 650, 3 100, 3 600, 4 200, 4 800, 5 500 |
| **Total** | 12 960 | 14 150 | 2 940 | 34 650 |

Plongeon (livraison 3) : 900, 1 900, 3 000 (total 5 800). Formule M56 : délai cible 1,5 / 2 / 2,5 min × revenu par minute du robot moyen là où il l'achète (590 au Marais, 935 aux Crêtes, 1 211 en Grotte). Les quatre lignes d'origine n'ont pas bougé : 5 améliorations, 40 niveaux, 70 500 spores.

**Bilan après les vagues 3 à 5 et leurs revues [SIM, 16/12/2026, 120 parties]** : fin en 41,0 min (moyen, cible 45-60 : **non atteint**) et 26,8 min (bon, cible 30-45 : **non atteint**). C'est la durée d'avant la vague 4 (43,3 / 29,2 min) moins environ 2 min dues aux spéciaux ; choix assumé : des améliorations qui se sentent plutôt qu'une partie plus longue. Leviers s'il faut rallonger : biomes plus longs ou un spécial de moins par biome (environ 1 min chacun) ; les prix ne jouent presque pas. Plus long temps sans achat, 9e décile : 3,1 min (moyen) et 2,0 min (bon). Premier crash au 9e décile : 6,1 / 6,6 s (la marguerite à 28 m allonge le premier vol ; gardée là pour la découverte : à 43 m, médiane du bon 4,9 s mais 9e décile 6,9 s). Ciel : 6 à 7 % du gain.

**Rythme d'achat [SIM v1.2b], mesuré partie par partie** (plus long temps sans achat d'une partie, fin comprise) : 9e décile 3,3 min (robot moyen), 2,3 min (robot bon). **Cible de 2 min non atteinte.** Cause : le robot moyen vide la boutique avant la fin du biome 4. À régler sur la maquette avec des joueurs réels (question ouverte 1).

*Ancien bilan v1.2, pour mémoire :* **[SIM]** Robot moyen : 59 381 spores gagnées (5 597 / 14 816 / 18 711 / 20 258 par biome, dont 5 218 d'objectifs), 39,4 niveaux achetés sur 40. Un achat toutes les 1,16 min en médiane, 1,88 min au 9e décile, fin de partie comprise. **Dans 54 % des parties du robot moyen, tout est acheté avant la fin** : le plus long temps sans achat du biome 4 atteint alors 4,8 min. Robot bon : 48 099 spores, 36,2 niveaux, boutique vidée avant la fin dans 1 % des parties. Niveaux à la sortie de chaque biome (Battements / Tempo / Ressort / Chapeau / Puissance, une partie médiane du robot moyen) : 1/2/5/3/3, puis 4/5/5/7/3, puis 7/8/5/11/3, puis 8/8/5/16/3.

Sans aucun achat, le robot moyen finit quand même, en 103 min (358 lancers) : les améliorations divisent le temps par deux, la piste fait le reste. Sans plantation, il ne finit jamais (0 partie sur 60, bloqué au biome 1) : la piste est indispensable.

Règles de la boutique : pas de remboursement, pas de choix irréversible, le prochain achat possible est signalé par une pastille. **Tant que Battements n'est pas acheté, c'est la seule carte proposée** : le premier achat est toujours l'aile (section 2).

---

## 7. Biomes

Chaque biome est une piste séparée, avec son propre jardin sauvegardé. Améliorations et spores sont communes. Atteindre la porte termine le lancer, débloque le biome suivant et y déplace le lance-pierre. On peut revenir dans un biome fini par la carte ; le bonus de porte n'y est versé qu'une fois.

| # | Biome | Règle propre (une seule) | Longueur | Relais | M_biome |
|---|---|---|---|---|---|
| 1 | Le Pré | **Bulles de pollen** : une bulle traversée rend 1 battement | 470 m | 117,5 / 235 / 352,5 m | ×1 |
| 2 | Le Marais | **Mares** : un crash dans l'eau plante un nénuphar (large mais mou) | 580 m | 145 / 290 / 435 m | ×2 |
| 3 | Les Crêtes | **Vent** en altitude : zones visibles de vent arrière ou de face | 600 m | 150 / 300 / 450 m | ×3 |
| 4 | La Grotte | **Plafond** : une voûte basse renvoie la graine vers le bas | 490 m | 122,5 / 245 / 367,5 m | ×4 |

Depuis la livraison 1, le second tronçon (L0 → L) répète le premier : mêmes bulles, mares, vents, passages et champignons spéciaux, décalés de L0.

**Variantes de la seconde moitié (livraison 2, 16/12/2026).** Une par biome, lisible sans texte, dessinée par le code, qui ne punit jamais. Les éléments sont surtout après le 3e relais : c'est de là qu'on joue le plus longtemps. Rien de tout cela n'existe dans le lancer du jour (longueur L0).

| Biome | Variante | Règle exacte | Places |
|---|---|---|---|
| Pré | Pissenlits en chaîne | Le pissenlit répété (435 m) est remplacé par 3 têtes espacées de 26 m (poussée de 1,5 s puis chute jusqu'à 4,2 m). Chaque pissenlit se prend une fois par lancer, jamais pendant une poussée. | 364, 390, 416 m |
| Marais | Nénuphar en fleur | Un nénuphar planté au-delà de L0 porte un bouton rose. Un rebond **parfait** dessus le fait fleurir : vMin −3 → +2 pour ce rebond. Un rebond normal reste mou. | mares au-delà de 290 m |
| Crêtes | Courants ascendants | Colonne de 6 m sous `windY` : la graine qui y entre monte à vy ≥ 13 m/s, une fois par colonne et par lancer. Elle atteint ainsi le vent arrière qui suit. | 399–405, 453–459, 532–538 m |
| Grotte | Plaques de cristal | Un choc contre la voûte sur une plaque rend un battement, comme une bulle du Pré (borné au stock max + 1), une fois par plaque et par lancer. | 300–306, 398–404, 444–450 m |

Rejetées après critique : l'alternance du vent selon le numéro de lancer (un tir court suffit à retourner le vent), les nénuphars qui coulent (ils ne retirent presque rien et donnent un bonus énorme), l'élan de cristal sur vx (borné à 9, donc invisible). **[SIM]** 60 parties : moyen 82,6 min, bon 53,4, débutant 110 (20/20). Pour le bon, la Grotte (13,7 min) dépasse un peu les Crêtes (12,8).

Longueurs : **vérifié par simulation (15/12/2026)**. La porte est atteinte dès que `x ≥ longueur`, en vol ou au sol.

**Relais (trois par biome, à 25, 50 et 75 % de la longueur).** Le premier lancer dont le vol dépasse un relais l'allume (un vol peut en allumer plusieurs) : un nouveau lance-pierre y sort de terre. Tous les lancers suivants partent du dernier relais allumé. Ses trois sauvages ne poussent pas dans la zone interdite d'un champignon spécial. Trois sauvages poussent alors à 9, 19 et 30 m du relais (masses 2, 2, 1), sauf si la place est déjà prise. Le jardin de la première moitié reste visible et sauvegardé. **[SIM]** relais atteint dans 100 % des parties.

**Champignons sauvages** (x en mètres ; masse) — **vérifié par simulation (15/12/2026)** :

| Biome | Présents au premier lancer | Poussent ensuite |
|---|---|---|
| 1 | (8 ; 2), (14 ; 2), (20 ; 2) | Après le lancer 1 : (36 ; 1), (50 ; 2), (66 ; 1), (84 ; 2), (104 ; 1). Au relais : 126,5 ; 136,5 ; 147,5 |
| 2 | (10 ; 2), (21 ; 2), (40 ; 2), (75 ; 2), (110 ; 2) | Au relais : 154 ; 164 ; 175 |
| 3 | (10 ; 2), (22 ; 2), (50 ; 2), (80 ; 2), (110 ; 2) | Au relais : 159 ; 169 ; 180 |
| 4 | (10 ; 2), (22 ; 2), (50 ; 2), (80 ; 2), (110 ; 2) | Au relais : 131,5 ; 141,5 ; 152,5 |

**[SIM]** Robot moyen / robot bon : 38 / 24 lancers au biome 1, 41 / 29 au biome 2, 32 / 26 au biome 3, 30 / 23 au biome 4 ; biomes de 12,3 / 7,4 min, 14,8 / 10,0, 11,7 / 8,5, 9,9 / 7,3. Le biome 4 est plus court que le biome 3. Détail en section 16.

**Détail des règles** — **vérifié par simulation (15/12/2026)** :

| Biome | Paramètres |
|---|---|
| Pré | 8 bulles, une tous les 25 à 28 m, entre 5 et 6,5 m de haut, rayon 1,5 m. Elles réapparaissent à chaque lancer. Une bulle donne un battement même sans l'amélioration (stock plafonné à maximum + 1). |
| Marais | 39 % du sol en mares de 8 à 19,5 m. Nénuphar : rayon ×1,4, V_min −3 m/s. Une fusion garde le type du plus massif. |
| Crêtes | **Le vent ne souffle qu'au-dessus de 6 m** : près du sol et sur les chapeaux, l'air est calme, les pointillés de visée restent justes tant que le tir reste bas. Accélération ±2 m/s². 4 zones arrière de 22 m, 2 zones de face de 18 m (limite D8 : 30 m). `vx` reste entre 5 et 10 m/s. Lignes de vent dessinées seulement au-dessus de 6 m ; elles montrent le sens. |
| Grotte | Voûte à 11 m, 3 passages bas à 8 m, rampes de 4 m. Contact : `vy = −0,3 × |vy|`, `vx` inchangé, pas de crash. Les gros champignons et Ressort touchent la voûte : sauts plus courts (10 m en médiane), il faut viser plus tendu. |

**Ciel habité** (17.1 point 3, vague 3) — même règle dans les 4 biomes, ne change jamais la physique :

| Élément | Placement (déterministe : graine du biome, ou graine du jour au Jour) | Gain |
|---|---|---|
| Arc de bouffées | D'un chapeau devant le lance-pierre (tiré une fois sur deux) vers le premier des 3 suivants qu'un rebond peut atteindre : sortie verticale = V_min du chapeau (× 1,2 ou × 1,4 si besoin ; Grotte : × 0,7 à 1, sous la voûte), `vx` entre 5 et 9 m/s. 6 à 10 bouffées sur la parabole, au plus un arc tous les 18 m. Recalculé à chaque visée (le jardin change). | 1 × M par bouffée |
| Spore dorée | Une tous les 55 m environ, à partir de 45 m (≤ 2 par 100 m) ; Pré et Marais : 9,5 à 10,9 m ; Crêtes : 8,5 à 9,9 m (dans le vent) ; Grotte : 1 m sous la voûte | 25 × M |

Ramassage : centre de la graine à moins de 0,6 m + 0,35 m de l'élément, à la fin d'un pas ; une fois par lancer.

**Aimant des arcs (16/12/2026, retour joueur « on n'en prend qu'une ou deux »)** : un **rebond parfait sur le chapeau de départ d'un arc** l'allume : il brille, et le **rayon de ramassage** de ses bouffées grandit de **0,8 m** (`skyMagnetR`) ; le halo dessiné montre la vraie zone. Révision 16/12 (retour joueur « trop cheaté », bouffées données en passant à côté) : plus de ramassage d'office à l'aplomb, il faut toucher le halo. **[SIM, 6 parties]** arcs touchés finis : moyen 1,4 %, bon 5,3 %, débutant 1,1 % (rayon +1,2 m : 2,4 / 8,8 / 1,7 %). Historique de la première version, retirée : Un arc pris **en entier** (aimanté ou non) rapporte **8 bouffées de plus** (`skyArcBonus`), avec arpège et étoile. Cause mesurée : les vrais rebonds ne suivent presque jamais la parabole dessinée (agrandir le rayon de ramassage à 2 m ne finissait que 13 % des arcs). **[SIM, 6 parties]** arcs touchés finis : 2,6 % → **28,7 %** (robot moyen), 2,1 % → **9,4 %** (débutant). Durée de partie inchangée (20 parties : moyen 77,1, bon 51,1, débutant 108,9 min, contre 76,1 / 52,0 / 107,2). Outil : `tools/etude_trainees.py`. Le Python (`sky_take`, `S[35]`) suit la même règle ; les vols de référence Python n'ont pas de toucher, l'aimant est vérifié par un test TS (`ciel.test.ts`).

**Disposition de référence** (mètres), identique pour tous, écrite en dur dans les données du jeu :

| Biome | Éléments |
|---|---|
| Pré — bulles (x ; hauteur) | (33,5 ; 5,5), (60 ; 6), (86 ; 5), (112 ; 6,5), (140 ; 5,5), (165 ; 6), (190 ; 5), (215 ; 6,5) |
| Marais — mares (début–fin) | 27–35, 47–65, 90–105, 122,5–141, 165,5–185, 217,5–231, 247–255, 265,5–278,5 |
| Crêtes — vent (début–fin, sens) | 30–52 arrière ; 75–93 face ; 112–134 arrière ; 160–182 arrière ; 205–223 face ; 245–267 arrière |
| Grotte — passages bas (début–fin) | 45–70 ; 120–142 ; 190–212 |

**[SIM]** Dispersion de la durée (écart entre le 1er et le 9e décile) : biome 3, 3,9 min ; biome 2, 4,8 min (robot moyen) ; 3,3 contre 3,9 (robot bon). Le vent ne rend plus le biome 3 plus aléatoire que le biome 2.

---

## 8. Fin du jeu et lancer du jour

### 8.1 Fin
- La graine sort de la grotte et se pose dans **la Clairière** : pas de crash, elle s'enracine et devient un champignon-arbre géant.
- La caméra remonte le chemin en sens inverse : panorama des 4 jardins du joueur, tels qu'il les a plantés.
- Bilan en icônes et nombres : lancers, temps de jeu, champignons plantés, plus gros champignon, meilleure série de rebonds. Bouton de partage (texte court copié dans le presse-papiers).
- Durée : environ 20 s, passable d'un toucher après 3 s.
- **La fin n'est jouée qu'une fois.** Repasser la porte de la Grotte ensuite montre seulement le bandeau de résultat. Le temps et le nombre de lancers de la première fin restent les records.
- Après la fin, les 4 biomes restent ouverts par la carte (rien n'est verrouillé), mais ce n'est pas présenté comme un mode : la raison de revenir est le lancer du jour.

### 8.2 Lancer du jour

| Règle | Valeur (VDT, non simulé) |
|---|---|
| Déblocage | À la première porte (**[SIM]** vers 12 min pour le robot moyen, 7 min pour le bon). L'icône est visible dès le début, avec un cadenas. |
| Jardin du jour | Généré à partir de la date (UTC) : un des 4 biomes, sa règle, 12 à 20 sauvages. Jardin et équipement imposés, identiques pour tous, quelle que soit la progression en aventure. |
| Essais | **5 lancers, avec plantation** : le jardin du jour se construit pendant les 5 lancers, puis disparaît à minuit UTC. |
| Score | Meilleure distance des 5 lancers. Historique local des 30 derniers jours, série de jours consécutifs. Résultat partageable en texte. |
| Récompense | Une fois par jour, au 5e lancer : 50 spores × `M_biome` du biome le plus avancé du joueur (50 à 200), utilisables en aventure. Montant fixe, sans tirage. |
| Essai consommé au lâcher | Section 11, Sauvegarde. Recharger la page ne rend pas un essai. |

Technique : générateur pseudo-aléatoire à graine (mulberry32), graine du jour = hachage de `AAAAMMJJ`. Pas de serveur.

Coupé de la version 1 (versé dans `IDEES_PLUS_TARD.md`) : jardins imposés et code de 6 caractères, classement en ligne, « Jardins de l'aventure » comme raison de revenir.

### 8.3 Friche (mode sans fin, livraison 4)
Ouverte une fois la porte de la Grotte franchie. Entrée : bouton graine de la ligne « Clairière » de la carte, et bouton « Friche » de l'écran de fin.

- **Partie** : une suite de parcelles générées. Chaque parcelle = un biome avec sa règle (pris dans un sac des 4, mélangé à chaque tour, jamais deux fois de suite), le début de sa disposition (bulles, mares, vent, voûte), et 8 à 12 sauvages tirés (jamais plus de 14 m entre deux chapeaux). Pas de relais, d'ascendances ni de cristaux.
- **Longueur** : moitié de la longueur d'origine du biome, +4 m par parcelle, au plus les 3/4.
- **Réserve de graines** : 12 au départ, un lancer en coûte une (débitée au lâcher, recharger ne la rend pas). Franchir la porte en rend +4 (parcelles 1 à 6), +3 (7 à 10), puis +2 ; plafond 15. Plus de graines : fin de partie et bilan.
- **Difficulté** : par la longueur, la part de petits sauvages (33 % → 70 %) et le rendu de graines. L'équipement est celui de l'aventure, relu à chaque parcelle ; pas de boutique, pas d'aide à la visée, pas de fusion forcée, pas de fantôme.
- **Récompense** : un record, « 🚪 portes · mètres dans la dernière parcelle », montré sur la carte, au bilan et dans les Records. Aucune spore. **Pétales (16/12/2026, accord de l'utilisateur)** : 5 pétales hauts, un aux parcelles 2, 4, 6, 8 et 10, aux 3/5 de la parcelle, à 17 m (Grotte : 0,9 m sous la voûte), ramassés une fois pour toujours (ids 20 à 24). L'Herbier a une 5e rangée « Friche » (médaillon graine, sous cadenas tant que la Friche est fermée) ; une 5e traînée, « herbes folles » (`trail_wild`), demande les 25 pétales. Image : M60 (ChatGPT).
- **Réglage** (robots, 60 à 80 parties, équipement au maximum) : moyen ≈ 7 parcelles en ≈ 16 min, débutant ≈ 3 (≈ 3 % de parties à 0), bon ≈ 11 ; 4 lancers par parcelle (p50), 8 (p90). Outil : `tools/sim_friche.py`.
- **Technique** : `src/sim/friche.ts` (pur, FRICHE_GEN 1), partie en cours dans `boingarden:friche`, record dans la sauvegarde (champ facultatif, SAVE_VERSION inchangée). Le jardin du jour ne bouge pas (empreinte figée par un test).

---

## 9. Rétention

### 9.1 Objectifs

Trois objectifs affichés en permanence, chacun sous la forme **une icône + un nombre**, rien d'autre. Une icône par type, toujours la même. La liste ci-dessous est complète ; le simulateur utilise la même.

| Type | Icône | Condition | Seuil au tirage | Biome | Récompense |
|---|---|---|---|---|---|
| Distance | Drapeau | Atteindre N m dans le biome | max(record, 20) + 10, arrondi aux 5 m supérieurs, plafonné à la porte | Tous | 20 × M |
| Rebonds | Chapeau qui rebondit | N rebonds en un lancer | max(3 ; 0,75 × record du biome, arrondi) | Tous | 20 × M |
| Jardin | Trois petits champignons | Avoir N champignons à soi dans le biome | Nombre actuel + 3 | Tous | 20 × M |
| Rebonds parfaits | Chapeau à étoile | N rebonds parfaits en un lancer | max(1 ; 0,75 × record du biome, arrondi) | Tous | 20 × M |
| Palier | Champignon à pois | Avoir un champignon à soi de palier N | Meilleur palier du biome + 1 (2 au minimum, 3 au maximum) | Tous | 40 × M |
| Bulles | Bulle | N bulles en un lancer | Record + 1 (8 au plus) | Pré | 30 × M |
| Nénuphars | Nénuphar | Avoir N nénuphars | Nombre actuel + 1 | Marais | 30 × M |
| Vent | Flèche de vent | Prendre N zones de vent arrière en un lancer | Record + 1 (4 au plus) | Crêtes | 30 × M |
| Voûte | Arche | Passer N passages bas en un lancer | Record + 1 (3 au plus) | Grotte | 30 × M |

Règles :
- **Tirage** dans l'ordre fixe Distance, Rebonds, Jardin, Rebonds parfaits, type du biome, Palier, en sautant un type déjà affiché ou sans objet (seuil au-delà de son maximum). Aucun hasard.
- **Seuils relatifs au record** du joueur dans le biome en cours : un objectif est toujours à portée de ce qu'il a déjà fait ou presque.
- **Un objectif de biome n'apparaît que dans son biome.** Au changement de biome, les trois objectifs sont retirés, puis trois nouveaux sont tirés selon la règle ci-dessus. Le lancer qui atteint la porte ne valide pas d'objectif.
- **Bloqué 10 lancers → remplacé**, sans pénalité. Son type ne revient pas avant le biome suivant (sauf Distance et Jardin, toujours possibles).
- Aucun objectif ne dépend d'un événement rare. **[SIM]** part des parties où chaque type est rempli au moins une fois, robot moyen / bon : Distance, Rebonds, Jardin, Rebonds parfaits 100 / 100 % ; Palier 100 / 99 % ; Nénuphars 100 / 100 % ; Voûte 98 / 98 % ; Vent 95 / 99 % ; Bulles **88 / 91 %** (le plus bas ; 80 % pour le robot à tir fixe, juste à la limite fixée par D5).
- **[SIM]** Robot moyen : 98 objectifs remplis par partie (un toutes les 30 s), 7,5 remplacés pour blocage ; les objectifs font 9 % des gains.

### 9.2 Succès

20 succès permanents, icône + titre court FR/EN, visibles dans l'écran Records. Seuils **vérifié par simulation (15/12/2026)** quand un nombre mesuré est donné (60 parties par robot).

| Succès | Repère [SIM] |
|---|---|
| Premier champignon ; première fusion ; premier rebond parfait | Acquis dans la première minute ou peu après |
| Premier palier 4 | 88 % des parties du robot moyen, 68 % du bon |
| Chaque porte (4) ; fin du jeu | — |
| Fin en moins de 110 lancers | Robot bon : médiane 102, 9e décile 114. Robot moyen : jamais (122 au mieux) |
| Fin en moins de 35 minutes | Robot bon : moyenne 33,2, 9e décile 36,4. Robot moyen : jamais (39,9 au mieux) |
| 15 rebonds en un lancer | Meilleur lancer d'une partie : médiane 13 (moyen), 12 (bon) ; 15 dans 1 partie sur 10 |
| 10 rebonds parfaits en un lancer | Meilleur lancer : médiane 9 (moyen), 12 (bon) |
| Un vol de 25 s | Plus long vol d'une partie : médiane 25 à 26 s, maximum 29 à 31 s |
| 80 champignons plantés | Robot moyen : 86 à 107 par partie ; robot bon : 67 à 85 |
| 3 champignons de palier 3 ou plus dans un biome | Robot moyen : toujours ; robot bon : une partie sur deux |
| Porte atteinte sans battement ; toutes les améliorations ; série de 7 lancers du jour ; porte atteinte dans un lancer du jour | VDT, non mesuré |

**Records** (locaux) : meilleure distance par biome (drapeau sur la piste), plus longue série de rebonds, plus de rebonds parfaits en un lancer, plus long vol, lancers et temps de la première fin, meilleur score et série du lancer du jour.

**Raisons de relancer tout de suite** : relance en un toucher ; le champignon qui vient de pousser scintille ; l'écart au record est montré par le drapeau ; la pastille de la boutique ; un objectif à un ou deux pas. **[SIM]** temps sans record ni achat : médiane 0,39 min, 9e décile 1,04 min (robot moyen) ; 51 à 64 % des lancers ne battent pas le record du biome, par séries de 5 à 7 en médiane, 13 à 19 au pire.

**Raisons de revenir demain** : jardin sauvegardé tel quel ; lancer du jour (dès la première porte) ; objectif en cours.

Repère visé (audit, section 6) : temps de jeu moyen de 10 minutes et plus. **[SIM]** la première porte tombe à 12,3 min pour le robot moyen, 7,4 pour le bon, et elle ouvre le lancer du jour.

---

## 10. Juice

Règle générale : chaque événement a un effet visuel et un son ; rien ne dépasse 0,5 s sans pouvoir être coupé par l'action suivante.

| Événement | Visuel | Son |
|---|---|---|
| Tirage de l'élastique | Élastique étiré, graine écrasée, yeux plissés, pointillés | Grincement dont la hauteur suit la puissance |
| Aide à la visée | Le chapeau visé brille, les pointillés se calent | Petit « clic » |
| Lâcher | Étirement de la graine, poussière, léger recul de la caméra | « Fiou » + claquement |
| Vol | Traînée de spores, rotation selon la vitesse, yeux qui suivent le prochain chapeau, marqueur de chute au sol | Souffle d'air |
| Battement | Deux feuilles-ailes s'ouvrent, anneau d'air, le stock perd une icône | « Flap » feutré |
| Rebond | Chapeau écrasé puis détendu (0,25 s), spores projetées, arrêt sur image 40 ms | Boing ; chaque rebond monte d'une note (gamme pentatonique) |
| Rebond sur la moitié avant | Éclat vers l'avant, traînée plus longue | Boing plus aigu + « whoosh » |
| **Rebond parfait** | Anneau doré sur le chapeau, étoile, la graine part plus haut, une icône d'aile revient | Boing doublé d'un carillon bref |
| Série de rebonds (5, 10, 15) | Nombre qui grossit près de la graine, bord d'écran qui pulse | Accord |
| Crash | Nuage « pouf », secousse 0,15 s, yeux en spirale | Pouf sourd |
| Plantation | Le champignon sort de terre avec rebond d'échelle (0,4 s) | Glissando montant + « pop » |
| Fusion | Le nuage est aspiré, le champignon gonfle, un pois s'ajoute | « Slurp » + gonflement |
| Adoption d'un sauvage | Le chapeau pâle se colore en rouge, les pois apparaissent un à un | Petite montée de notes |
| Palier 4 atteint | Collerette qui se déploie, rayons, confettis de spores | Carillon |
| Plantation à côté d'un palier 4 plein | Le palier 4 repousse le nuage d'un coup d'épaule, le champignon neuf pousse à côté | « Boup » + pousse |
| Gain de spores | Les spores volent vers le compteur, qui tressaute | Tintements de plus en plus aigus |
| Record battu | Le drapeau est arraché et replanté plus loin | Fanfare courte (1 s) |
| Objectif rempli / remplacé | L'icône éclate en spores / s'efface et laisse place à la suivante | Tintement / souffle discret |
| Achat | L'icône se remplit ; effet visible aussitôt (aile en plus, chapeaux qui s'élargissent) | « Ka-ching » végétal |
| Relais allumé | Le second lance-pierre sort de terre, la caméra y glisse, 3 sauvages poussent | Jingle court (1,5 s) |
| Bulle de pollen | Éclatement jaune, icône d'aile qui revient | « Pop » + note |
| Mare / nénuphar | Éclaboussure, ronds dans l'eau | « Plouf » |
| Vent | Lignes de vent au-dessus de 6 m, graine inclinée | Souffle directionnel |
| Plafond | Poussière et petits cailloux | Choc mat |
| Porte atteinte | Ralenti 0,5 s, la souche s'illumine, changement de décor | Jingle (3 s) |
| Fin | Section 8.1 | Musique de fin |

Secousses, arrêts sur image et flashs sont réglables ou désactivables (section 12).

---

## 11. Interface

Principe : icônes et nombres ; un mot seulement là où une icône serait ambiguë (titres de succès, options). Tout texte passe par un fichier de chaînes FR/EN.

| Écran | Contenu | Texte |
|---|---|---|
| Jeu (visée) | Scène, mini-piste, compteur de spores, stock de battements, 3 objectifs, boutons boutique / carte / lancer du jour / pause | Nombres seulement |
| Jeu (vol) | Mini-piste, distance en cours (nombre + « m »), stock de battements, compteur de rebonds ; le reste se masque | Nombres seulement |
| Résultat (bandeau, pas un écran) | Distance, rebonds, spores gagnées ; toucher = relancer | Nombres seulement |
| Boutique | 5 cartes : icône, jauge de niveaux en pastilles, prix, aperçu avant/après en mini-animation | Nombres ; nom en info-bulle |
| Carte | Les 4 biomes en frise + la Clairière ; cadenas sur les biomes fermés ; lancer du jour (cadenas jusqu'à la première porte) | Noms des biomes |
| Records et succès | Grille d'icônes, records chiffrés | Titres courts |
| Pause / options | Volumes, langue, accessibilité, effacer la sauvegarde (double confirmation) | Oui |
| Fin | Section 8.1 | Nombres + 1 phrase |

**Mini-piste à fenêtre glissante** (D12). Elle ne montre pas tout le biome : une fenêtre de 120 m en paysage, 60 m en portrait (VDT), qui glisse avec la graine en vol et se cale sur le lance-pierre en visée. Un point par champignon, de **taille fixe en pixels** selon le palier (6, 8, 10, 12 px CSS), pâle pour un sauvage ; drapeau du record ; relais ; porte. Ce qui est hors fenêtre (record, porte) est rappelé au bord par son icône et sa distance en mètres.

**HUD selon l'orientation**

| Élément | Paysage | Portrait |
|---|---|---|
| Mini-piste | Bandeau en haut, toute la largeur | Idem |
| Spores | Haut gauche | Haut gauche, sous la mini-piste |
| Battements | Bas gauche | Bas centre |
| Objectifs | Haut droite, 3 icônes en colonne | Sous la mini-piste, 3 icônes en ligne |
| Boutique / carte / lancer du jour / pause | Bas droite | Bas, de part et d'autre du stock de battements |
| Graine dans le cadre | Selon le cadrage graine + point de chute (section 4) | Idem |

Règles : zones tactiles ≥ 48 px, marges de sécurité pour les encoches, aucune information utile dans les 8 % du bord. La mise en page se recalcule au changement d'orientation, y compris en plein vol. Les boutons n'interceptent pas le toucher pendant le vol (sauf pause).

**Sauvegarde** : `localStorage`, clés préfixées `boingarden:` (la version est dans les données, `ARCHITECTURE.md` 7.1), derrière un **adaptateur de plateforme** (itch.io aujourd'hui, SDK CrazyGames plus tard). Contenu : spores, niveaux, par biome la liste `[x, masse, type, sauvage]`, relais allumés, records, objectifs en cours et leur âge, succès, options, historique du lancer du jour, **lancer en cours**.

**Essai consommé au lâcher** (aventure et lancer du jour, D9). Au lâcher, la sauvegarde écrit le numéro du lancer, l'angle et la puissance ; pendant le vol, chaque toucher y est ajouté avec son numéro de pas. Si la page est rechargée en plein vol, le lancer est **rejoué à l'identique** (la simulation est déterministe) jusqu'au dernier toucher enregistré, puis se termine sans autre toucher ; son résultat est appliqué (plantation, gains, essai du jour décompté). Fermer l'onglet n'annule donc jamais un vol. La fin du lancer et chaque achat écrivent aussi la sauvegarde.

---

## 12. Accessibilité et options

| Besoin | Réponse |
|---|---|
| Daltonisme | Jamais la couleur seule : paliers = taille + pois + collerette ; sauvage = sans pois ; vent = flèches ; palette testée en simulation deutéranope/protanope |
| Sensibilité au mouvement | Option « effets réduits » : pas de secousse, d'arrêt sur image ni de flash, zoom de caméra adouci. Activée d'office si le navigateur signale `prefers-reduced-motion` |
| Motricité | Un seul appui. Option **« visée par touchers »** : boutons − / + pour l'angle, − / + pour la puissance, un bouton Lancer ; des touchers successifs, **aucun rythme, aucune oscillation, aucun chronomètre**. Pas d'appui long ni de double toucher obligatoires |
| Rythme | Option « vol ralenti » (jeu à 80 %), sans pénalité, signalée dans le résultat du lancer du jour. La fenêtre du rebond parfait est comptée en temps de jeu : elle s'allonge d'autant |
| Audition | Chaque son a son équivalent visuel ; volumes musique et effets séparés ; muet d'un toucher |
| Lecture | Presque aucun texte ; chiffres ≥ 24 px à l'échelle de référence ; contraste ≥ 4,5:1 |
| Petits écrans | Graine ≥ 24 px CSS, chapeau de palier 1 ≥ 40 px CSS au zoom de repos, points de mini-piste de taille fixe (sections 4 et 11) |
| Clavier | Tout le jeu et tous les menus jouables au clavier ; Entrée lance, Espace bat |
| Matériel modeste | Option « particules réduites » ; cible 60 images/s sur un téléphone de milieu de gamme ; le pas fixe garantit le même résultat à 30 images/s |
| Langue | FR et EN, changement immédiat |
| Âge 12+ | Aucune violence ; aucun achat, aucun lien externe sans confirmation ; aucune mécanique de hasard payant ou gratuit |

---

## 13. Assets à produire

Style visé : aplats vectoriels, contours épais, formes rondes. Sources possibles : dessin par code, ChatGPT images, Kenney (CC0), selon `OUTILS.md`. Chaque asset final a sa licence commerciale notée dans `ASSETS_LICENCES.md` (à créer en production).

### 13.1 Sprites et images

| Catégorie | Détail | Quantité |
|---|---|---|
| Graine | Corps + 6 expressions (neutre, plissée, joyeuse, effrayée, sonnée, endormie) + 2 feuilles-ailes | 9 |
| Lance-pierre | Fourche, élastique (segment étirable), socle ; le relais réutilise les trois, plus un fanion | 4 |
| Champignon commun | Pied, chapeau rouge, chapeau sauvage pâle, pois, collerette (assemblés par code selon le palier) | 5 |
| Nénuphar | Feuille, fleur, pois | 3 |
| Champignon-arbre de fin | 1 grande image | 1 |
| Décors par biome | 3 plans de fond en parallaxe + bande de sol + 4 éléments de décor (× 4 biomes) | 32 |
| Clairière de fin | 2 plans + sol | 3 |
| Éléments de règle | Bulle de pollen, mare (bord + surface), ligne de vent + herbe couchée, voûte (bande) + stalactite | 7 |
| Porte | Souche creuse (fermée, illuminée) | 2 |
| Particules | Spore, poussière, éclat, goutte, caillou, confetti, anneau d'air, étoile | 8 |
| Icônes d'interface | 5 améliorations, spores, aile, rebond, distance, boutique, carte, pause, options, son, musique, langue, cadenas, drapeau, relancer, partager, fermer, valider, main fantôme, lancer du jour, marqueur de chute, flèche hors champ, moins, plus | 28 |
| Icônes d'objectifs | Une par type, 9 types ; Distance et Rebonds reprennent les icônes d'interface | 7 |
| Icônes de succès | 20 | 20 |
| Carte | 4 vignettes de biome + clairière | 5 |
| Publication | Vignette (3 formats CrazyGames), bannière itch.io, icône | 5 |
| **Total** | | **139** |

Par rapport à la version 1.1 (environ 134) : −2 icônes d'amélioration, −1 bord doré, −2 vignettes de modes coupés ; +1 chapeau sauvage, +1 collerette, +1 fanion de relais, +5 icônes d'interface, +2 icônes d'objectifs.

### 13.2 Sons (jsfxr ou Web Audio en priorité)

| Catégorie | Détail | Quantité |
|---|---|---|
| Lancer | Grincement (boucle), lâcher, souffle de vol (boucle), clic d'aide à la visée | 4 |
| Vol | Battement, bulle de pollen | 2 |
| Rebonds | Boing (1 échantillon rejoué sur 8 notes), variante avant, rebond parfait, accord de série | 4 |
| Sol | Crash, plouf, choc au plafond | 3 |
| Jardin | Pousse, fusion, adoption, palier 4, plantation à côté | 5 |
| Récompenses | Tintement de spore, record, objectif rempli, objectif remplacé, succès | 5 |
| Interface | Toucher, achat, refus, ouverture, fermeture | 5 |
| Biomes | Vent (boucle), porte, relais | 3 |
| Ambiances | Une boucle par biome | 4 |
| **Total** | | **35** |

Par rapport à la version 1.1 (31) : −ricochet, −gerbe ; +aide à la visée, +rebond parfait, +adoption, +plantation à côté, +objectif remplacé, +relais.

### 13.3 Musiques (ACE-Step v1.5 ou Stable Audio, selon `OUTILS.md`)

| Piste | Durée | Quantité |
|---|---|---|
| Boucle par biome | 60 à 90 s | 4 |
| Boucle du lancer du jour | 60 s | 1 |
| Musique de fin | 30 s | 1 |
| Jingle de porte | 3 s | 1 |
| **Total** | | **7** |

Poids visé : moins de 15 Mo au total (limite initiale CrazyGames : 50 Mo). Musiques en OGG + repli MP3.

### 13.4 Polices
- 1 famille, 2 graisses, ronde et lisible, avec les accents français. Candidates sur Google Fonts : Baloo 2, Fredoka (licence OFL à vérifier et à joindre au moment du choix).

---

## 14. Hors périmètre (versé dans `IDEES_PLUS_TARD.md`)

Coupé par la version 1.2 :
- Jardins imposés et code de 6 caractères ; « Jardins de l'aventure » comme mode d'après-fin.
- Classement en ligne (y compris via le SDK CrazyGames).
- Amélioration Aperçu (niveau 1 devenu gratuit, niveaux 2 et 3 coupés), Coque et ricochets, Récolte.
- Palier 5 et gerbe.
- Dispositions de biome tirées au hasard.

Déjà hors périmètre :
- Comptes, synchronisation entre appareils.
- Publicités récompensées et SDK CrazyGames (seul l'adaptateur est prévu).
- Éditeur de jardins et partage de jardins complets.
- Types de champignons supplémentaires et champignons à poser soi-même.
- Personnalisation de la graine.
- Cinquième biome, saisons, météo, cycle jour/nuit.
- Prestige ou « nouvelle partie + ».
- Plongeon en vol (appui long) et tout second geste en vol.
- Relief du sol.
- Ennemis, obstacles mortels, objets à ramasser autres que les bulles.
- Histoire écrite, dialogues, autres langues que FR et EN.
- Application mobile native, portage Steam.
- Mode deux joueurs.
- Export/import de sauvegarde par code (question ouverte 12).

---

## 15. Questions ouvertes

| # | Question | Comment trancher |
|---|---|---|
| 1 | **Rythme d'achat en fin de partie** [SIM v1.2b] : le plus long temps sans achat d'une partie dépasse 2 min (9e décile 3,3 min, robot moyen), car la boutique se vide avant la fin du biome 4. (Puissance, ancienne question 1, a été retirée.) | Maquette : mesurer avec des joueurs ; si confirmé, prix du haut de gamme relevés ou niveaux ajoutés |
| 2 | **Viser ne rapporte rien [SIM]** : le robot à tir fixe (40°, 100 %) finit en 47,7 min, le robot moyen en 48,8. L'adresse est dans le vol (battement placé, rebond parfait : 30 % d'écart), pas dans la visée. | Maquette ; leviers : sauvages plus espacés au départ, cible à viser dans chaque biome |
| 3 | **Vitesse horizontale 9 m/s au lieu de 16** : seule valeur qui tient « saut médian ≤ 20 m, p90 ≤ 32 m ». La graine paraît-elle lente ? Le saut médian dure au moins 1,6 à 2 s. | Maquette ; si trop lent, relâcher la cible de longueur de saut plutôt que le plafond seul |
| 4 | **Fenêtre du rebond parfait 0,10 s au lieu de 0,15** : à 0,15, Tempo ne valait que 0,2 à 2 %. 0,10 s (12 pas, 6 images à 60 Hz) est-il jouable au doigt, avec la latence tactile ? | Test sur téléphone ; si trop dur, remonter la base et accepter un Tempo plus faible |
| 5 | **Portrait** : le saut médian demande déjà un dézoom au-delà de 18 à 20 m ; au dézoom maximal (36 m), le chapeau de palier 1 tombe à 24 px CSS le temps du saut. | Maquette sur téléphone ; leviers : dézoom limité à 28 m + flèche, ou marqueur seul |
| 6 | **Aucun battement avant le premier achat** (60 spores, vers 25 s). Le toucher en vol ne fait alors rien, sauf rebond parfait ou bulle. Frustrant ou bonne mise en scène de l'aile ? | Maquette ; levier : offrir le niveau 1 de Battements |
| 7 | **Première fusion forcée** au lancer 3 dans 32 % (moyen) à 52 % (bon) des parties, avec un déplacement de 5 à 6 m, jusqu'à 20 m. Lisible ou tricherie visible ? | Maquette ; leviers : sauvages plus serrés, ou garantie au lancer 4 |
| 8 | **Boutique vidée avant la fin** dans 54 % des parties du robot moyen (1 % pour le bon) : jusqu'à 4,8 min sans achat dans la Grotte. Les achats de +3 % (Chapeau large) se voient-ils ? | Test ; leviers : prix de Chapeau large, niveaux en plus, ou M de la Grotte |
| 9 | **Plus long temps sans achat par partie** : 2,4 min en médiane, 2,7 au 9e décile (robot moyen). La cible D4 est tenue au 9e décile de tous les intervalles (1,88 min), pas pour le pire intervalle de chaque partie. | Direction : préciser la lecture voulue |
| 10 | **Séries sans record** : 51 à 64 % des lancers, 13 à 19 de suite au pire. Les objectifs et les achats comblent-ils le creux (temps sans record ni achat : 1,04 min au 9e décile) ? | Maquette du biome 1, 5 testeurs |
| 11 | Deux détails de disposition : le sauvage de relais du Marais à 175 m est dans une mare (165,5–185) ; le relais de la Grotte (122,5 m) est sous un passage bas (120–142). | Décaler au moment de dessiner les biomes, puis relancer le simulateur |
| 12 | `localStorage` peut être effacé (navigation privée, iframe de portail). Export par code dès la version 1 ? | Vérifier dans l'iframe itch.io et la doc CrazyGames |
| 13 | Rechargement en plein vol : le lancer se termine sans autre toucher. Acceptable, ou faut-il rendre la main au joueur à l'instant de la coupure ? | Test ; la règle « un essai lâché est consommé » ne change pas |
| 14 | Toucher « n'importe où » en vol : risque de battement involontaire en visant la pause, ou de battement à la place d'un rebond parfait tapé trop tôt. | Test tactile |
| 15 | Objectif Bulles : rempli dans 88 à 91 % des parties, 80 % pour le tir fixe, juste à la limite de D5. | Baisser les bulles de 0,5 m si un test humain passe sous 80 % |
| 16 | **Tranché (15/12/2026)** : titre « Boingarden » (`ETUDE_TITRE.md`), documents renommés. Reste : les marques déposées n'ont pas été contrôlées. | Décision de l'utilisateur avant la publication (`PLAN_PRODUCTION.md`, J9) |

---

## 16 Résultats de simulation

### 16.0 Mise à jour v1.2b (15/12/2026) — fait foi sur les points qu'elle couvre

Après la vérification indépendante : Puissance retirée, prix lissés (6.2), critère d'achat mesuré partie par partie. Commande : `python3 tools/sim_equilibrage.py --valeur battements,ressort,chapeau,tempo` (223 s sur 4 cœurs).

| Mesure | Cible | Robot moyen | Robot bon | Verdict |
|---|---|---|---|---|
| Bon plus rapide que « dernier moment » | ≥ 25 % | — | 26,7 % (32,1 contre 43,9 min) | atteint |
| Saut médian / p90, biomes 1 à 4 | ≤ 20 / ≤ 32 m | 14,5/23 ; 15/24,5 ; 17/28,5 ; 10/16,5 | 15/25 ; 16/28 ; 18,5/31,5 ; 10/16 | atteint |
| Fin du jeu, moyenne | 45–60 / 30–45 min | 46,6 min (300/300) | 32,5 min (300/300) | atteint |
| Biome 4 plus court que biome 3 | oui | 9,7 contre 11,3 min | 6,9 contre 8,2 min | atteint |
| Temps sans record ni achat, p90 | ≤ 3 min | 1,02 min | 0,76 min | atteint |
| Plus long temps sans achat d'une partie, p90 | ≤ 2 min | 3,30 min | 2,29 min | **non atteint** |
| Valeur de chaque amélioration | ≥ 8 % | 8,2 à 19,8 % | — | atteint (Ressort au seuil) |
| Objectif le moins rempli | ≥ 80 % des parties | Bulles 89 % | 91 % | atteint |
| Chevauchements de chapeaux | 0 | 0 | 0 | atteint |
| Premier crash après le lâcher, médiane / p90 | ≤ 6 s | 3,7 / 5,1 s | 4,8 / 4,9 s | atteint |
| Première fusion | avant le lancer 4 | lancer 3 | lancer 3 | atteint |
| Écart p10–p90, biome 3 contre biome 2 | biome 3 ≤ biome 2 | 4,0 contre 4,6 min | 2,9 contre 4,0 min | atteint |

**Limites connues du simulateur (relevées par la vérification indépendante, non corrigées)** :
- Les robots en savent plus qu'un joueur : ils simulent l'effet d'un battement avant de taper et comparent plusieurs tirs complets avant de viser. L'écart « bon contre dernier moment » est donc sans doute optimiste ; les vraies valeurs se mesureront sur la maquette avec des joueurs.
- Quelques chiffres cités ailleurs dans ce document (section 2, succès de 9.2, densités de l'architecture) viennent de robots annexes qui ne tournent pas avec la commande par défaut : à considérer comme valeurs de départ à tester.
- Le tableau 16.2 ci-dessous date de la v1.2 (avec Puissance) ; il reste valable pour les mesures que 16.0 ne reprend pas.


Outil : `tools/sim_equilibrage.py`, lancé le 15/12/2026. **Les résultats de la version 1.1 (14/12/2026 : fin en 68 / 55 min, 7 améliorations, 5 paliers) sont remplacés par ceux-ci et ne valent plus.**

Pour reproduire : `python3 tools/sim_equilibrage.py` (environ 2 min 30 sur 4 cœurs). 300 parties pour les robots moyen et bon, 60 pour les trois autres, 60 par amélioration interdite ; le tableau « cibles / mesures » est imprimé à la fin.

### 16.1 Paramètres réglés

| Paramètre | Version 1.1 | Version 1.2 | Pourquoi |
|---|---|---|---|
| Vitesse horizontale maximale | aucune | 9 m/s (10 sous vent arrière) | À 16 m/s (valeur de D2) : saut médian 20 à 22 m, p90 60 à 98 m, fin en 11 à 13 min |
| Battement | `vy + 8`, `vx + 1,5`, jusqu'à 6 enchaînés | `vy + 6,5`, `vx` inchangé, un seul entre deux rebonds | Tous les sauts de plus de 32 m venaient de battements enchaînés |
| Stock de battements de départ | 1 | 0 | Avec 1, Battements ne valait que 5 % |
| Rebond parfait | — | fenêtre 0,10 s, +0,02 par niveau ; sortie × 1,15 ; +1 battement | À 0,15 s (valeur de D1), Tempo valait 0,2 à 2 % |
| Inclinaison maximale | 20° | 30° | D1 |
| Paliers | 5 (masses 1/2/3/5/8) | 4 (masses 1/2/3/5) | D6 |
| Palier 4 plein | gerbe de spores | plante à côté | Sans cette règle : jusqu'à 39 lancers de suite sans progrès dans la Grotte |
| Chapeau large | +10 % × 5 | +3 % × 16, borné par les voisins | D6 ; achats plus fréquents (D4) |
| Améliorations | 7, 34 niveaux, 252 790 spores | 5, 40 niveaux, 58 790 spores | D4 ; Coque valait 25 à 48 % du temps et ramenait Chapeau large et Tempo sous 2 % |
| Longueurs des biomes | 300 / 400 / 540 / 400 m | 235 / 290 / 300 / 245 m, relais à mi-longueur | D3 |
| Sauvages | 7 par biome, tous présents | 3 puis 5 au biome 1 ; 5 aux biomes 2 à 4 ; 3 au relais | D7 |
| Vent | ±4 m/s², partout, zones de 30 à 50 m | ±2 m/s², au-dessus de 6 m, 4 zones arrière de 22 m et 2 de face de 18 m | D8 |
| Grotte | voûte 14 m, passages 11 m | voûte 11 m, passages 8 m | Abaissée avec la hauteur des sauts, pour que la règle du biome reste présente |
| Bulles | 7, rayon 1 m, 6 à 9 m de haut | 8, rayon 1,5 m, 5 à 6,5 m | Abaissées et élargies pour rester sur la trajectoire des sauts, plus bas qu'en 1.1 (objectif Bulles, D5) |
| Objectifs | file fixe de 30 | 9 types, seuils relatifs au record | D5 |
| Inchangés | g = 16, restitution 0,85 / 0,97, rayons, hauteurs, V_min, distance de fusion r + 2,0 m, M = 1/2/3/4, 60 champignons par biome | | |

### 16.2 Cibles et mesures

| Décision | Mesure | Cible | Robot moyen | Robot bon | Verdict |
|---|---|---|---|---|---|
| D1 | Bon plus rapide que « dernier moment » (mêmes graines) | ≥ 25 % | — | 30,0 % (33,3 contre 47,6 min) | atteint |
| D2 | Saut médian / p90, biome 1 | ≤ 20 / ≤ 32 m | 14,5 / 23,0 | 15,0 / 25,0 | atteint |
| D2 | Saut médian / p90, biome 2 | ≤ 20 / ≤ 32 m | 15,5 / 25,5 | 16,5 / 29,0 | atteint |
| D2 | Saut médian / p90, biome 3 | ≤ 20 / ≤ 32 m | 17,5 / 28,5 | 18,5 / 31,5 | atteint (marge de 0,5 m) |
| D2 | Saut médian / p90, biome 4 | ≤ 20 / ≤ 32 m | 10,0 / 16,5 | 10,0 / 16,0 | atteint |
| D3 | Fin du jeu, moyenne (p10 – p90) | 45–60 / 30–45 min | 48,8 (45,0 – 52,6) | 33,2 (30,6 – 36,4) | atteint |
| D3 | Parties finies | toutes | 300 / 300 | 300 / 300 | atteint |
| D3 | Biome 4 plus court que biome 3 | durée 4 < durée 3 | 9,9 contre 11,7 min | 7,3 contre 8,5 min | atteint |
| D3 | Temps sans record ni achat, p90 | ≤ 3 min | 1,04 (max 4,0) | 0,77 (max 2,3) | atteint |
| D3 | Lancers sans record, biomes 1 / 2 / 3 / 4 | à rapporter | 64 / 63 / 57 / 51 % | 53 / 55 / 51 / 39 % | — |
| D3 | Plus longue série sans record, médiane (max), par biome | à rapporter | 7 (19), 7 (19), 5 (14), 5 (13) | 5 (11), 5 (11), 4 (12), 3 (10) | — |
| D4 | Temps entre deux achats, p90, fin comprise | ≤ 2 min | 1,88 (médiane 1,16) | 1,41 (médiane 0,87) | atteint |
| D4 | Plus long temps sans achat, par biome : médiane / p90 / max (min) | à rapporter | 1,6 / 1,9 / 2,4 ; 2,0 / 2,3 / 2,8 ; 2,0 / 2,3 / 2,7 ; 2,3 / 2,7 / 4,8 | 1,1 / 1,3 / 1,6 ; 1,5 / 1,7 / 2,3 ; 1,5 / 1,7 / 2,1 ; 1,7 / 2,0 / 2,2 | — |
| D4 | Valeur de chaque amélioration | ≥ 8 % | Battements +18,8 ; Tempo +11,3 ; Ressort +9,3 ; Chapeau large +8,6 ; **Puissance −2,1** | non mesuré | **non atteint pour Puissance (écart : 10,1 points)** ; atteint pour les 4 autres |
| D5 | Type d'objectif le moins souvent rempli | ≥ 80 % des parties | Bulles 88 % | Bulles 91 % | atteint |
| D5 | Objectifs remplacés pour blocage, par partie | à rapporter | 7,5 sur 105,7 | 4,9 sur 87,3 | — |
| D6 | Chevauchements de chapeaux au niveau maximal | 0 | 0 | 0 | atteint |
| D7 | Premier crash après le lâcher : médiane / p90 / max | ≤ 6 s environ | 3,7 / 5,1 / 6,5 s | 4,8 / 4,9 / 5,0 s | atteint (max du robot moyen : +0,5 s) |
| D7 | Premier champignon sorti de terre | ≤ 6 s environ | 4,1 / 5,5 / 6,9 s | 5,2 / 5,3 / 5,4 s | atteint à p90, dépassé de 0,9 s au pire |
| D7 | Première fusion au plus tard | avant le lancer 4 | lancer 3 | lancer 3 | atteint (par garantie dans 32 % / 52 % des parties) |
| D7 | Premier achat : médiane / p90 / max | à rapporter | 25 / 31 / 42 s | 21 / 27 / 33 s | — |
| D8 | Écart p10–p90 de durée, biome 3 contre biome 2 | biome 3 ≤ biome 2 | 3,9 contre 4,8 min | 3,3 contre 3,9 min | atteint |

Autres mesures :

| Mesure | Robot moyen | Robot bon |
|---|---|---|
| Lancers pour finir | 141 | 102 |
| Lancers par biome (min – max) | 38 (22–55), 41 (28–57), 32 (20–49), 30 (19–44) | 24 (14–38), 29 (16–42), 26 (14–37), 23 (17–34) |
| Minutes par biome | 12,3 / 14,8 / 11,7 / 9,9 | 7,4 / 10,0 / 8,5 / 7,3 |
| Durée moyenne d'un vol, par biome | 9,4 / 11,9 / 11,8 / 10,3 s | 10,3 / 12,9 / 12,2 / 11,2 s |
| Vol le plus long | 31 s | 30 s |
| Sauts de plus de 36 m, par biome | 0,0 / 0,1 / 0,4 / 0,0 % | 0,0 / 0,1 / 1,0 / 0,0 % |
| Champignons à la porte, par biome (max) | 31 / 34 / 31 / 28 (42) | 26 / 29 / 28 / 24 (36) |
| Champignons, maximum dans 20 m / 32 m | 6 / 8 | 5 / 8 |
| Lancers sans progrès (série max) | 3,3 % (2) | 2,3 % (2) |
| Spores gagnées / niveaux achetés sur 40 | 59 381 / 39,4 | 48 099 / 36,2 |
| Boutique vidée avant la fin | 54 % des parties | 1 % |

Courbe de distance, robot moyen (moyennes par tranche de 5 lancers) :

| Biome | Distance du vol | Champignons | Durée du vol |
|---|---|---|---|
| 1 (235 m) | 43 → 63 → 88 → 127 → 158 → 175 → 185 → 194 m | 10 → 31 | 6 → 12 s |
| 2 (290 m) | 52 → 69 → 87 → 125 → 179 → 211 → 227 → 239 m | 7 → 32 | 8 → 15 s |
| 3 (300 m) | 58 → 87 → 133 → 194 → 226 → 246 → 259 m | 8 → 31 | 8 → 16 s |
| 4 (245 m) | 49 → 77 → 124 → 167 → 190 → 204 → 212 m | 7 → 28 | 7 → 14 s |

Le saut de distance au milieu de chaque ligne est le relais.

### 16.3 Les autres robots (60 parties chacun)

| Robot | Fin | Lancers | Ce que ça montre |
|---|---|---|---|
| Dernier moment (= bon sans adresse en vol) | 47,6 min (60 / 60) | 153 | Battements placés et rebonds parfaits valent 30 % du temps : l'adresse en vol compte |
| Tir fixe (= moyen, 40° et 100 %) | 47,7 min (60 / 60) | 136 | Aussi rapide que le robot moyen (48,8) : **viser ne rapporte rien** (question ouverte 2) |
| Sans plantation | 0 partie finie sur 60 | — | Bloqué au biome 1 (64 m en moyenne au 50e lancer, 96 % de lancers sans progrès) : la piste plantée est indispensable |
| Moyen sans aucun achat | 103,1 min (60 / 60) | 358 | Les améliorations divisent le temps par 2,1 |
| Débutant (bruits doublés, 60 % de battements non visés, 10 s hors vol) | 65,2 min (60 / 60) | 174 | Finit ; temps entre achats p90 2,48 min ; boutique vidée avant la fin dans 98 % des parties |
| Moyen qui achète le moins cher | 48,5 min (60 / 60) | 140 | L'ordre d'achat ne change presque rien |

### 16.4 Ce que la simulation montre

- **Longueur des sauts** : tenue dans les 4 biomes avec `vx` à 9 m/s et un seul battement par arc. La marge est mince au biome 3 pour le robot bon (p90 31,5 m pour 32).
- **Valeur des améliorations** : ce qui sauve un rebond (battement, chapeau plus large, fenêtre plus large) vaut 9 à 19 % ; ce qui change la forme des vols sans en sauver (Puissance) ne vaut rien, parce que la piste plantée est accordée aux vols d'avant l'achat.
- **Rythme** : un record ou un achat toutes les 23 s en médiane, moins de 1,04 min neuf fois sur dix (robot moyen). Le creux est en fin de Grotte, quand la boutique est vide.
- **Sensibilité** : le temps hors vol supposé (8 s par lancer, 6 s par achat) fait environ la moitié de la durée du robot moyen. ± 2 s par lancer déplacent la fin d'environ ± 5 min.

### 16.5 Ce que la simulation ne couvre pas

- **L'adresse d'un humain** : bruits fixes, pas d'apprentissage, pas de lassitude. La fenêtre de 0,10 s est jouée avec une erreur gaussienne de 0,07 s (moyen) ou 0,035 s (bon), sans latence d'écran.
- **Le plaisir** : rien ne dit qu'une graine à 9 m/s est agréable, ni que 51 à 64 % de lancers sans record se supportent.
- **Le temps hors vol** : visée, lecture du résultat, boutique sont des durées supposées.
- **La caméra et la lisibilité** : « 6 champignons dans 20 m » est un comptage, pas un test d'écran. Les tailles en pixels CSS, le dézoom et la mini-piste ne sont pas simulés.
- **Le jeu avec les règles de biome** : le robot ne vise pas les bulles, n'évite pas les mares, ne choisit pas ses tirs selon le vent ou la voûte.
- **L'aide à la visée et la garantie de fusion** sont simulées comme des règles, pas comme une mise en scène.
- **Le lancer du jour, la sauvegarde au lâcher, la fin** : non simulés.
- **La valeur des améliorations** n'est mesurée que pour le robot moyen, sur 60 parties.

## Révision 15/12/2026 — après le premier essai joueur (J1)

- **Première minute** : la clarté passe avant « aucun mot ». Le 1er lancer reste sans mot ; ensuite, indices contextuels courts (icône + quelques mots, FR/EN) au moment où ils servent : anneau de timing du rebond parfait (doré pendant la fenêtre, décalé du retard d'entrée), main + « Touche au contact ! » avec léger ralenti, « Touche en l'air : coup d'ailes ! » après l'achat des Ailes. Chaque aide s'arrête après 3 réussites (ou 3 affichages après une première réussite, 8 sans réussite). L'anneau reste toujours affiché.
- **Nom** : l'amélioration « Battements » s'appelle **Ailes** pour le joueur ; l'action est un « coup d'ailes ».
- **Boutique** : effet chiffré actuel → suivant affiché en permanence, aperçu animé avant/après, toucher une carte la sélectionne, achat par le bouton prix ; cartes verrouillées visibles (« Achète d'abord les Ailes »).
- **Musique (13.3)** : l'ambiance du pré est remplacée par une musique d'aventure générative synthétisée (fa majeur, 88 bpm, sans fichier ni licence). Une musique composée reste possible plus tard si l'écoute ne convainc pas.

## 17. Plan « jeu complet » (15/12/2026) — synthèse critique des études M30 à M35

Sources : `_external/M30_M34_resume.md`, `M31_gemini_etude.md`, `M32_grok_economie.md`, `M33_claude_elements.md`, kit M35.
Règle de tri : on garde ce que plusieurs études proposent **et** qui répond à une plainte du joueur (frustration, « haut mais pas loin »,
ciel vide, interface basique, progrès invisibles). On refuse ce qui joue à la place du joueur, punit, ajoute un écran avant le lancer
ou un deuxième timing que « toucher au contact ».

### 17.1 Ce qui est décidé
1. **Série de parfaits** (vague 1, en cours) : chaque parfait de suite rend le suivant plus fort et **pousse en avant**.
   Contacts à 3 issues : **+1** (parfait), **garde** (« bon » : juste hors fenêtre, la série reste sans monter), **casse** (raté).
   **Fait (15/12/2026)** : gain +0,05 par cran (4 crans), poussée vx ≥ 6,5 + 0,25 × cran au centre et à l'avant du chapeau
   (décalage ≥ −0,3 ; l'arrière renvoie toujours haut) ; palier « bon » = 0,08 s au-delà de la fenêtre du parfait, ou 0,08 s
   après le contact (la série perdue est rendue) — seulement quand une série est en cours. [SIM 120 parties] fin du jeu :
   robot moyen 43,5 min, robot bon 29,2 min (cibles 45–60 / 30–45 : un peu court, à recaler avec la vague 3 qui ajoute des spores).
   Son : gamme pentatonique qui monte d'une note par parfait ; arrêt sur image ~45 ms au parfait seulement.
2. **Interface au style du jeu** (vague 2) : kit M35 (bois, champignons, crème), nouvelle spore, pause avec curseurs et interrupteurs.
3. **Ciel habité** (vague 3) :
   - **Arcs de spores** : 6–10 bouffées dorées sur une bonne trajectoire, qui montrent sans mot où viser ; ≤ 15 % du gain d'un lancer.
   - **Spore dorée** : +25 × M_biome, toujours dans un endroit risqué (haut, près du plafond) ; ≤ 2 par 100 m.
   - **Goutte de rosée** : gagnée tous les 4 parfaits de suite (jamais achetée, 1 au plus) ; transforme une casse en garde.
   Placement déterministe (graine du biome) ; le Jour utilise la graine du jour, pareil pour tous.
   **Fait (16/12/2026)** : `src/sim/sky.ts` (placement, section 7 « Ciel habité »), ramassage dans `stepFlight`
   (événement `spore`), gain en 6.1 ; goutte dans `bounce.ts` (ordre : parfait, puis « bon », puis goutte, sinon casse ;
   événements `dew` / `dewSave`), perdue à la fin du lancer. SIM_VERSION 3, GEN_VERSION 3. Même calcul dans
   `tools/sim_equilibrage.py` ; concordance : 56 vols pas à pas (dont 8 sauvés par la goutte) et 24 ciels
   (`tests/fixtures/ciel-python.json` : positions au 1e-9 près et ramassages identiques).
   Rendu : bouffées = spore du kit (petite), dorée plus grosse avec halo pulsé, goutte bleue qui tourne autour de la graine,
   éclat bleu + son quand elle sauve la série ; gamme qui monte d'une note par bouffée d'un même arc.
   [SIM 120 parties] ciel = 6,7 % (robot moyen : bouffées 2,1 + dorées 4,6) et 7,4 % (bon) du gain distance + rebonds
   (cible ≤ 15 %) ; dorée prise dans 25 à 29 % des lancers ; robots non guidés par les arcs (un joueur qui les suit gagne plus).
   Fin du jeu : avant / après = 43,5 / 43,8 min (moyen), 29,2 / 28,7 min (bon) : les gains du ciel ne raccourcissent pas
   la partie (le robot moyen vide déjà la boutique dans 51 → 76 % des parties). **Prix inchangés** : essais à prix × 1,3
   (44,6 / 29,3 min) et × 1,8 (46,4 / 29,5 min, rythme d'achat D4 dégradé 3,0 → 3,4 min) : les prix ne ramènent pas le
   robot bon dans 30–45 min ; le levier est ailleurs (longueurs, physique), décision à prendre avec les essais joueurs.
4. **Champignons spéciaux** (vague 4) : **marguerite trampoline** (sortie fixe 45°, garde sans toucher, +1 si parfait) et
   **polypore incliné** (renvoie vers l'avant). Ils sont fournis par le jeu à des places fixes, ne fusionnent pas, rien ne pousse à 1,5 m d'eux.
   **Pissenlit** : un seul gros jouet, avant la porte du Pré (1,5 s de poussée, puis physique normale).
   **Fait (16/12/2026)** : règles et places en 5.1 (1 marguerite + 1 polypore par biome, pissenlit au Pré à 200 m), même
   règle dans `src/sim/specials.ts` et `tools/sim_equilibrage.py` (vols de référence qui touchent les trois), SIM_VERSION 3,
   GEN_VERSION 3 ; rendu `src/render/specials.ts` (cœur qui s'écrase, aigrettes qui s'envolent ; effets réduits respectés).
   Sorties adoucies (12,5 / 14 / 12 m/s au lieu de 15 / 17 / 16) et Tempo +0,01 s par niveau. Ressort et Chapeau large,
   affaiblis un temps (+0,5 m/s, +1 %), sont revenus à +1 m/s et +3 % après la revue (voir 6.2 et son bilan).
   Revue : aide à la visée qui ne vise plus les spéciaux, zone « rien ne pousse » respectée à côté d'un plein, anciens
   jardins migrés au chargement, marguerite du Marais à 26 m (hors de la 1re mare). Chiffres d'avant la revue : [SIM 120 parties] fin du jeu : robot moyen 43,5 → 48,2 min,
   bon 29,2 → 29,5 min (cible 30–45 : encore un peu court). Revers : boutique vidée plus tôt par rapport à la fin
   (plus long temps sans achat p90, moyen 3,1 → 5,1 min) ; premier crash p90 6,1 s (moyen), la marguerite allonge le 1er vol.
5. **Collection et cosmétiques** (vague 5) : **5 pétales arc-en-ciel par biome**, à places fixes, certains seulement atteignables en série ;
   ils débloquent dans un ordre connu des peaux de graine, traînées et chapeaux. Écran « Herbier » = collection (possédé / manquant / où).
   Pas de deuxième monnaie : les pétales se collectionnent, ne se dépensent pas. Les cosmétiques ne changent jamais la physique.
   **Fait (16/12/2026)** : 20 pétales à places fixes (`src/data/petals.ts`) : par biome 3 sur des vols ordinaires (3,5–9 m)
   et 2 hauts (17–18 m ; Grotte : 10,2 m au ras de la voûte) qu'une série de parfaits atteint (sondage simulation : sans série,
   l'apogée reste vers 14–17 m). Ramassage côté jeu (segment parcouru par la graine, rayon 0,85 m), jamais dans la sim ni les
   spores ; pas pendant le lancer du jour. Éclat arc-en-ciel + carillon, le pétale s'envole vers le bouton de la carte.
   Sauvegarde : champs facultatifs `petals`, `hat`, `trail` des options (migration douce, code de sauvegarde inclus).
   Tenues dans un ordre connu : chapeau feuille 1, gland 3, traînée étincelles 5, champignon 7, traînée feuilles 9,
   couronne de fleurs 11, traînée bulles 13, paille 15, traînée arc-en-ciel 17, sorcier 20 ; une tenue débloquée est portée
   aussitôt. Chapeau collé au corps dans toutes les poses ; traînée = copies le long du chemin, en fondu (2 copies sans
   scintillement en effets réduits). Herbier (bouton pétale à côté de la coupe, carte) : 4 × 5 emplacements, puis tenues
   (toucher = porter, retoucher = enlever). Porte : rangée des 5 emplacements du biome. Pas de succès « 20 pétales »
   (les succès sont dans `src/sim`, hors du périmètre de cette vague).
6. **Lisibilité** (vague 6) : fantôme du lancer précédent pendant la visée (**fait** : pointillés pâles et croix à la chute, par biome
   et place du lance-pierre, à partir du 3e lancer, jamais au lancer du jour, effacé 3 s après le début du tirage) ; « directeur » à
   règles fixes qui ne touche qu'au placement des arcs de spores (plus près de la chute moyenne après 3 lancers courts), jamais à
   la physique, coupé pendant le Jour (**repoussé** : d'abord en observation seulement, voir `IDEES_PLUS_TARD.md`).

### 17.2 Ce qui est refusé (versé dans `IDEES_PLUS_TARD.md`)
Bourdon, canon, portail, grenouille (enlèvent le contrôle ou ajoutent un autre timing) ; ronces, flaques punitives ; consommables avant
lancer ; coffres au hasard ; deuxième monnaie ; prestige « replanter » ; multijoueur, classement mondial ; IA en temps réel.

### 17.3 Garde-fous
- Toute règle qui change la physique passe aussi dans la simulation Python de référence (`tools/`) et dans le test de concordance.
- Après les vagues 3 et 4 : relancer l'équilibrage (rythme d'achat, temps de fin ~45–50 min, gain des arcs ≤ 15 %).
- La première minute reste sans mot ; chaque nouvel élément apparaît d'abord seul, sur la trajectoire la plus courante.


## 18. Acte 2 — Hiver (16/12/2026, 4 biomes)

Étude : `ETUDE_HIVER.md` (M62 Claude, M63 ChatGPT, mesures robots). Les 4 biomes sont faits : Pré d'hiver → Marais gelé → Crêtes enneigées → Grotte de givre, chacun copie gelée du jardin de l'aventure pour ce biome.

- **Accès** : après la Clairière, ligne « Pré d'hiver » sur la carte. Mode à part comme la Friche : pas de spores gagnées, pas de boutique, pas d'objectifs, pas de sauvages, pas de pétales. Les niveaux d'améliorations de l'aventure s'appliquent.
- **Jardin** : copie gelée du jardin du Pré au moment d'entrer (l'aventure n'est pas modifiée). Sauvegarde à part (`boingarden:hiver`).
- **Glace** : sur un chapeau gelé sans parfait, rebond vertical ×0,55, élan horizontal ×1,08 (plafond de vitesse ×1,15) : on glisse loin mais bas. Un parfait (fenêtre ×0,8) fait fondre le chapeau pour de bon et donne un rebond parfait normal.
- **Relais** : le relais k se rallume quand on l'atteint après N dégels faits devant le lance-pierre depuis le relais précédent, N = min(8, ⌈0,6 × chapeaux gelés de la section⌉), 0 s'il y en a moins de 3.
- **Porte** : fermée (la graine s'y arrête) tant que tous les relais ne sont pas rallumés. La porte = le Printemps : tout le jardin dégèle, bilan « Printemps ! ».
- **Mesures robots** : ~10–12 min pour le Pré, aucun mur > 10 lancers, la glace change le lancer 38–51 % du temps, ~30 % de lancers sans progrès.
- **Ciel** : pas de bouffées ni de spores dorées en hiver (rien à gagner, elles promettaient des « +n » fictifs).
- **Combo de dégel** : 3 dégels parfaits de suite font aussi fondre les chapeaux gelés à 1,5 m bord à bord ; un contact sans parfait remet le compte à zéro.
- **Patins** : gagnés au 1er Printemps ; sur la glace le rebond vertical passe de ×0,55 à ×0,70.
- **Enchaînement** : après chaque Printemps, « Continuer » mène au biome d'hiver suivant ; après la Grotte, « Tout l'hiver a refleuri ». Sauvegarde gen 2 (gen 1 migrée au Pré).
- **Souvenir** : au Printemps, un cœur marque l'emplacement du plus ancien champignon planté par le joueur.
- **Musique** : humeur « hiver » (progression qui part du vi, rythmes plus clairsemés, boîte à musique, sans shaker) jusqu'au Printemps.
- **Mesures robots (acte 2 entier, n=4/source)** : débutant 44 min (34–54), moyen 37 (34–44), bon 39 (33–46) ; toutes les parties finies ; pire série sans progrès 9 ; pire biome 28 min (débutant, Marais).
- **À vérifier avec un humain** : 3 joueurs sur 5 comprennent « parfait = dégel » en 5 lancers ou moins.
