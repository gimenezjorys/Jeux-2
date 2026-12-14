# PLAN DE PRODUCTION — Ça Repousse (EN : Bounce Garden)

Version 1 — 14/12/2026. Associé à `GDD.md` v1.1 et `ARCHITECTURE.md` v1.1. Couvre les phases 4 à 8.

**Conventions**
- **VDT** = valeur de départ à tester. Tout nombre de ce plan est une VDT, sauf ceux repris du GDD avec la mention **[SIM]** (vérifiés par simulation le 14/12/2026, valables pour des robots seulement).
- Aucune date ni durée : les jalons sont ordonnés, pas planifiés. Un jalon commence quand le précédent a sa « définition de fini » verte.
- **Seul** = Claude le fait sans rien attendre. **Relais** = dépend de l'utilisateur (mission IA externe, essai sur vrai appareil, testeurs, compte itch.io).
- Règle d'or : **le code n'attend jamais un asset** (section 3). Une mission en retard ne bloque aucun jalon avant J8.
- GDD x.y et ARCH x.y renvoient aux sections des deux documents.

---

## 1. Vue d'ensemble

| Jalon | Phase | Contenu | Sortie |
|---|---|---|---|
| J-DA | 4 Direction artistique | Style, palette, planche de référence, gabarits d'assets | **Validation n°2** |
| J0 | 5 Production | Prototype gris : lancer + plantation + fusion, sauvegarde minimale | Lien jouable interne |
| J1 | 5 | MVP : biome 1 complet (boutique, bulles, porte, HUD, 2 orientations) | **Validation n°3** |
| J2 | 5 | Biome 2, Marais (mares, nénuphar, carte) | Build jouable |
| J3 | 5 | Biome 3, Crêtes (vent) | Build jouable |
| J4 | 5 | Biome 4, Grotte (plafond) | Build jouable |
| J5 | 5 | Fin (Clairière, panorama, bilan) | Partie finissable de bout en bout |
| J6 | 5 | Après-fin (lancer du jour, jardins imposés) | Build complet en contenu |
| J7 | 6 Rétention | 30 objectifs, 20 succès, records, juice complet, réglage sur données humaines | Build réglé |
| J8 | 7 Qualité | Accessibilité, performance réelle, navigateurs, sauvegarde, assets finaux et licences | Candidat à la livraison |
| J9 | 8 Livraison | Page itch.io, zip, contrôles sur la page réelle | Jeu publié |

Dépendances entre jalons : J-DA et J0 peuvent avancer en parallèle (J0 est gris, il ne dépend pas du style). J2, J3, J4 sont indépendants entre eux côté code (une règle = un cas de `BiomeRule`), mais se font dans l'ordre pour suivre la courbe d'améliorations. J6 exige la vérification croisée du déterminisme (ARCH 11, risque 4).

---

## 2. Écarts à corriger avant le premier code (constatés à la lecture)

`ARCHITECTURE.md` v1.1 décrit encore le GDD v1 sur plusieurs points. À aligner **avant J0** (tâche J0-0), sinon les tests seront écrits sur de mauvaises valeurs.

| # | ARCHITECTURE v1.1 | GDD v1.1 (fait foi) |
|---|---|---|
| 1 | Test `garden` : fusion à moins de `r + 1,5 m` (9.1) | `r + 2,0 m` [SIM] (4.2 point 8) |
| 2 | Plafond de la Grotte : `vx × 0,9` (4.3) | `vx` inchangé [SIM] (7) |
| 3 | Disposition générée depuis `layoutSeed` (4.5) | Disposition de référence **écrite en dur** (7) : 16 à 73 lancers au biome 3 selon le tirage [SIM] |
| 4 | Premier champignon du Pré « (9 m, masse 2) » (4.3) | (9 ; 3), et 7 champignons de départ par biome (7) |
| 5 | Succès « fin en moins de 60 minutes » (4.6) | 50 minutes et 110 lancers [SIM] (9) |
| 6 | Simulateur cité : `sim_equilibrage_v0.py`, pas de 1/60 s (9.3, annexes M et T) | `tools/sim_equilibrage.py`, pas de 1/120 s, intégration exacte ; les deux fichiers existent dans `tools/` |
| 7 | Alerte « part des lancers de moins de 6 s » (9.3) | Seuil de 8 s (16.2) |
| 8 | Alerte « biome 1 de moins de 10 min » (9.3) | Robot bon : 8,1 min [SIM] → l'alerte sonnerait d'office |

Décisions d'architecture encore marquées « à valider » et à trancher à J0 ou J1 : fusion sur le rayon de base (annexe B, déjà reprise par le GDD), abscisse de plantation minimale de 6 m (annexe P), forme du nénuphar plat ou en dôme (annexe C, **avant** toute image de nénuphar), graine affichée derrière le chapeau en montée (annexe R).

---

## 3. Stratégie de substituts : le code n'attend jamais un asset

| Règle | Mise en œuvre | Vérification |
|---|---|---|
| Un manifeste unique | `src/data/assetManifest.ts` : pour chaque clé (image, son, musique), taille en mètres ou en px de référence, point d'ancrage, et la source : `généré` (substitut) ou `fichier` | Test unitaire : toute clé utilisée dans le code existe dans le manifeste |
| Tout a un substitut dessiné par code | `BootScene` fabrique chaque texture manquante avec `Graphics` + `generateTexture()` (ARCH 6.2) : formes plates, contour épais, couleur par famille. Jamais de carré rose muet : le substitut est lisible | Capture Playwright du jeu avec `public/assets/` vide : jouable, aucune requête en échec |
| Un fichier absent ne casse rien | Le chargeur bascule sur le substitut et écrit un avertissement en mode dev seulement | Scénario de fumée « assets absents » |
| Mêmes dimensions et même ancrage | Un asset final remplace le substitut sans toucher au code ni aux collisions : la collision vient de `sim`, jamais de l'image | Test : boîte englobante de l'image finale dans la tolérance du manifeste (VDT ± 10 %) |
| Sons de substitut par synthèse | Les 31 effets sont produits par Claude (Web Audio ou fichiers issus de jsfxr, domaine public). Ils peuvent rester définitifs si la validation les accepte | Table `sounds.ts` complète dès J1 ; aucun identifiant sans son |
| Musique facultative | Silence ou ambiance procédurale tant que la piste n'est pas reçue ; chargée à la demande (ARCH 10.1) | Le jeu se joue son coupé du début à la fin |
| Remplacement = dépôt de fichier | L'utilisateur dépose dans `_inbox/` ; Claude détoure, redimensionne, met en atlas, inscrit la ligne dans `ASSETS_LICENCES.md`, passe la clé à `fichier` | `npm run check` échoue si un fichier de `public/assets` n'a pas sa ligne de licence (ARCH 12, règle 21) |
| État visible | Commande `npm run assets:status` : nombre de clés encore en substitut, par famille | Sortie jointe à chaque fin de jalon |

Conséquence : chaque jalon est démontrable avec 0 asset externe. Les assets finaux ne deviennent bloquants qu'à **J8**.

---

## 4. Jalons détaillés

### J-DA — Direction artistique (phase 4) → validation n°2

**But.** Fixer un style que Claude peut tenir seul sur la plus grande part des assets, et qui reste lisible en vignette et sur téléphone.

| # | Tâche | Qui |
|---|---|---|
| DA-1 | Écrire `DIRECTION_ARTISTIQUE.md` : piliers visuels (aplats, contours épais, formes rondes — GDD 13), interdits (rond rouge dans le décor — GDD 5.5), 3 pistes de style | Seul |
| DA-2 | Maquette par code des 3 pistes sur la même scène (graine, lance-pierre, 3 champignons, sol, ciel) en SVG/canvas, capturée en 1280×720 et 390×844 | Seul |
| DA-3 | Mission de recherche de style : 3 planches générées (une par piste) pour comparer avec le rendu par code | Relais (MA01) |
| DA-4 | Palette par biome (ciel, sol, accent) + test daltonien simulé (deutéranope, protanope) | Seul |
| DA-5 | Trancher la part « code » et la part « image générée » (section 5) ; trancher le nénuphar (annexe C) | Utilisateur |
| DA-6 | Gabarit de mission d'image : format, fond, taille, contour, phrase de style commune, image de référence à joindre | Seul |
| DA-7 | Choix de la police (Fredoka ou Baloo 2, OFL à joindre) et maquette des chiffres du HUD | Seul |
| DA-8 | Maquette de la vignette (la « promesse en une image » : crash → champignon → rebond) | Seul |

**Fini quand** : (1) une capture de référence par orientation, validée ; (2) palette des 4 biomes passant le test daltonien ; (3) `DIRECTION_ARTISTIQUE.md` et gabarit de mission commités ; (4) tableau des missions de la section 5 confirmé ou corrigé ; (5) **validation n°2** de l'utilisateur.

**Risques.** Style impossible à tenir d'un lot généré à l'autre → parade : la référence est le rendu par code, les images générées ne servent qu'aux décors. Style trop riche pour le budget de dessin (ARCH 6.1) → la maquette DA-2 mesure déjà le nombre d'objets.

---

### J0 — Prototype gris jouable : lancer + plantation (phase 5)

**But.** Répondre à la question ouverte n°1 du GDD (la piste progresse-t-elle de façon agréable ?) le plus tôt possible, sans aucun habillage.

| # | Tâche (petite, testable) | Test |
|---|---|---|
| J0-0 | Aligner `ARCHITECTURE.md` sur le GDD v1.1 (section 2) | Relecture : 0 écart restant |
| J0-1 | Squelette : Vite + TypeScript + Phaser 4.3.0 + vitest + Biome + Playwright, scripts d'ARCH 1.2, `check` vert sur un projet vide | `npm run check` |
| J0-2 | `core` : `mulberry32`, `fnv1a32`, `sinDeg`/`cosDeg` | Valeurs figées, écart < 1e-7 |
| J0-3 | `data/tuning.ts`, `tiers.ts`, champignons de départ du Pré (GDD 4.1, 5.2, 7) | Test : tableaux = GDD ligne par ligne |
| J0-4 | `sim/flight.ts` : pas exact, battement, garde-fou `MAX_TICKS` | Parabole analytique à 1e-9 ; `predictPath` = vol réel |
| J0-5 | `sim/bounce.ts` : chapeau, sol, crash (sans ricochet) | Cas `s` = −1, 0, +1 ; `V_min`, `V_plaf`, `VX_min` |
| J0-6 | `sim/garden.ts` : plantation, fusion `r + 2,0 m`, chaîne, plafond de 60 | Jardin toujours trié, sans chevauchement |
| J0-7 | Portage du robot : `tools/sim` rejoue le biome 1 avec le **même** `src/sim` | Écart avec `sim_equilibrage.py` < 10 % (VDT) sur lancers et minutes du biome 1 |
| J0-8 | `GameScene` grise : sol, cercles, graine, lance-pierre, caméra de suivi, pointillés | Capture |
| J0-9 | `InputController` + `aimMath` : tirer-lâcher souris et tactile, toucher = battement | Tests de bornes ; fumée scénario 2 |
| J0-10 | Montage haute densité + `viewport.ts` (portrait et paysage) | Tests à 6 tailles ; fumée scénario 4 |
| J0-11 | Sauvegarde minimale A/B du jardin et des spores | Fumée scénario 3 |
| J0-12 | Crochet `?test=1` et panneau de réglage des VDT (dev) | Fumée scénario 1 |
| J0-13 | 30 rejeux de référence du biome 1 | `stateHash` figés |

**Fini quand** : `npm run check` vert ; fumée 1 à 4 vertes sur les deux profils ; captures paysage et portrait ; 10 lancers enchaînés à la main sans erreur ; le robot TypeScript retrouve les ordres de grandeur [SIM] du biome 1 (24 lancers pour le robot moyen).

**Seul / relais.** Tout seul. Relais (non bloquant) : essai du lien sur 2 téléphones dont un iPhone (ARCH 11, risque 2), ressenti de la gravité 16 et des 7 champignons de départ (questions 2 et 7).

**Risques.** Réflexes Phaser 3 (risque 1) → lire `node_modules/phaser/skills/` avant chaque sujet. Montage haute densité non confirmé sur vrai téléphone (risque 2) → repli `Scale.RESIZE`. Le portage TypeScript diverge du simulateur Python → J0-7 le détecte avant tout réglage.

---

### J1 — MVP : biome 1 complet → validation n°3

**But.** Une tranche complète et agréable du Pré, de la première seconde à la porte : c'est elle qui valide ou invalide le jeu.

| # | Tâche | Test |
|---|---|---|
| J1-1 | `economy.ts` + `upgrades.ts` : gain, 7 améliorations, 34 niveaux | Coûts et totaux = GDD 6.2 |
| J1-2 | `loadout.ts` : effets de Puissance, Battements, Ressort, Chapeau large, Coque (ricochet), Récolte | Un test par effet |
| J1-3 | Aperçu niveaux 0 à 2 (niveau 3 reporté à J7) | Test `predictPath` avec rebond |
| J1-4 | Règle du Pré : 7 bulles de la disposition de référence | Bulle = +1 battement, une fois par vol |
| J1-5 | Porte à 300 m : fin de lancer, +200 spores, rien n'est planté | Test + capture |
| J1-6 | `gameState.ts` : actions, `SaveService` complet (validation, `recovered`, `corrupt`, `tooNew`) | 500 sauvegardes abîmées sans exception ; fumée 5 |
| J1-7 | `UiScene` : mini-piste, spores, battements, bandeau de résultat, relance d'un toucher | Captures aux 2 orientations ; cibles ≥ 48 px |
| J1-8 | Boutique : 7 cartes, pastille du prochain achat, effet visible aussitôt | Fumée : achat puis rechargement |
| J1-9 | Première minute sans texte : main fantôme, aimant du 1er lancer, icône d'aile (GDD 2) | Capture à 0 s, 5 s, 20 s ; aucune chaîne affichée |
| J1-10 | Vues : `MushroomView` (taille + pois + bord), `SeedView` (6 expressions en substitut), fusion animée | Capture des 5 paliers côte à côte |
| J1-11 | Juice de base : rebond (écrasement, note montante), crash, plantation, gain de spores | Un événement de simulation = un effet (table `Juice.ts`) |
| J1-12 | `AudioManager` + effets de substitut du biome 1 ; sons d'avant-geste jetés | Fumée : aucune erreur son |
| J1-13 | Objectifs minimaux du biome 1 (distance, rebonds, jardin) pour que l'économie corresponde au [SIM] | Test de la file |
| J1-14 | Clavier pour un lancer complet ; pause ; options de volume | Fumée 6 |
| J1-15 | i18n FR/EN en place (peu de chaînes) | Mêmes clés des deux côtés |
| J1-16 | `WebAdapter` + `MemoryAdapter` ; `pack` ; dépôt sur une page itch.io **privée** | Sauvegarde retrouvée dans l'iframe (question 9) |
| J1-17 | Mesures de partie : lancers et minutes jusqu'à la porte, durée des vols (affichées en `?test=1`) | Tableau exporté pour les testeurs |

**Fini quand** : `check` vert ; fumée 1 à 7 vertes ; une partie complète du Pré jouée à la main sur ordinateur et sur téléphone ; chargement avant le premier lancer sous le budget (ARCH 10.3) ; mesures de 5 testeurs relevées (lancers et minutes jusqu'à la porte, part de joueurs dépassant la première minute) ; **validation n°3**.

**Seul / relais.** Code, substituts, sons de synthèse : seul. Relais : lot d'images du socle et du Pré (MA02, MA04) — souhaité pour la validation, **non bloquant** ; page itch privée (compte de l'utilisateur) ; 5 testeurs ; 2 téléphones.

**Risques.** Risque principal du projet (GDD 15, question 1) : un humain progresse autrement que le robot → le MVP mesure avant de construire 3 autres biomes ; leviers prêts dans le panneau de réglage (distance de fusion, masses des paliers, champignons de départ). Battement involontaire en visant la pause (question 8). `localStorage` cloisonné en iframe (risque 5) → J1-16 le teste tôt. **Si la validation n°3 échoue, on règle le Pré ; on ne passe pas à J2.**

---

### J2 — Biome 2, Le Marais

**But.** Prouver qu'un biome s'ajoute par les données, et poser tout ce qui est commun aux biomes suivants.

| # | Tâche | Test |
|---|---|---|
| J2-1 | Type `lily` (rayon ×1,4, V_min −3 m/s), fusion qui garde le type du plus massif | Tests `garden` |
| J2-2 | 11 mares de la disposition de référence ; crash dans l'eau → nénuphar | Test `biomeRules` |
| J2-3 | Trancher la question 14 (champignon de départ à 36 m dans la mare 30–38) | Donnée corrigée + rejeu |
| J2-4 | Passage de porte : transition, déblocage, lance-pierre déplacé, jardin par biome sauvegardé | Fumée : porte puis rechargement |
| J2-5 | Carte : frise des biomes, cadenas, retour dans un biome fini | Capture |
| J2-6 | Chargement de l'atlas du biome à la porte précédente | Aucune requête en échec ; budget de poids |
| J2-7 | Objectifs du Marais ; chaque objectif porte son biome (ARCH annexe H) | Test : aucun objectif impossible affiché |
| J2-8 | Robot : biome 2 avec le code du jeu | Ordres de grandeur [SIM] (35 lancers, robot moyen) |
| J2-9 | Rejeux de référence du Marais | Empreintes figées |

**Fini quand** : Pré puis Marais joués d'une traite ; `check` vert ; captures aux 2 orientations ; mare et nénuphar lisibles sans texte (essai sur un testeur).
**Seul / relais.** Seul ; relais non bloquant : MA05 (décors du Marais).
**Risques.** Nénuphar « plat » dont l'image ne correspond pas au cercle de collision (annexe C). Fuite d'écouteurs à la relance de scène (risque 12) → fumée 7 rejouée après changement de biome.

---

### J3 — Biome 3, Les Crêtes

**But.** Le vent, biome le plus sensible à sa disposition.

| # | Tâche | Test |
|---|---|---|
| J3-1 | Règle du vent : 7 zones de référence, ±4 m/s² (VDT), plancher de `vx` à 2 m/s | Tests `biomeRules` |
| J3-2 | Aperçu exact dans le vent (les 30 premiers mètres sont calmes) | `predictPath` = vol réel |
| J3-3 | Lisibilité du sens : lignes de vent, herbes couchées, flèches (jamais la couleur seule) | Capture ; essai sur un testeur sans explication |
| J3-4 | Objectifs des Crêtes ; rejeux ; robot | [SIM] 34 lancers, robot moyen |
| J3-5 | Mesure humaine du biome 3 (question 5) | Lancers jusqu'à la porte relevés |

**Fini quand** : 3 biomes joués d'une traite ; `check` vert ; le sens du vent est compris sans texte.
**Seul / relais.** Seul ; relais non bloquant : MA06.
**Risques.** Variabilité (16 à 73 lancers selon la disposition [SIM]) → disposition en dur ; levier : force du vent ou part de zones arrière. Lignes de vent coûteuses en particules sur mobile → plafond de particules (ARCH 6.1).

---

### J4 — Biome 4, La Grotte

**But.** Le plafond, et la fin de la courbe d'améliorations.

| # | Tâche | Test |
|---|---|---|
| J4-1 | Plafond en ligne brisée continue (14 m, 5 passages à 11 m, rampes de 4 m), `vy = −0,3 × |vy|`, `vx` inchangé | Jamais de blocage sur 5 000 lancers à graine fixe |
| J4-2 | Caméra et dézoom sous plafond ; voûte en bande répétée | Captures aux 2 orientations |
| J4-3 | Aperçu niveau 2 avec plafond | `predictPath` = vol réel |
| J4-4 | Objectifs de la Grotte ; rejeux ; robot | [SIM] 46 lancers, robot moyen |
| J4-5 | Contrôle de l'économie complète par le robot TypeScript | 33 niveaux sur 34 à la fin [SIM], fin dans 60–90 min (robot moyen) |

**Fini quand** : 4 biomes joués d'une traite jusqu'à 400 m dans la Grotte ; `check` vert ; rapport `npm run balance` joint.
**Seul / relais.** Seul ; relais non bloquant : MA07.
**Risques.** Le plafond pénalise Ressort et les gros champignons : « injuste » pour un humain (question 5). Biome le plus long (23 min [SIM]) → risque de lassitude avant la fin ; levier : longueur du biome.

---

### J5 — Fin du jeu

**But.** Une vraie fin, courte, qui montre au joueur **son** jardin.

| # | Tâche | Test |
|---|---|---|
| J5-1 | Sortie de la Grotte → Clairière : atterrissage sans crash, enracinement, champignon-arbre | Capture |
| J5-2 | Panorama : la caméra remonte les 4 jardins sauvegardés (passable après 3 s, VDT) | Fumée avec une sauvegarde de fin de partie |
| J5-3 | Bilan en icônes et nombres ; records de temps et de lancers | Test des records |
| J5-4 | Partage : texte court, presse-papiers avec repli « texte à copier » | Test de l'adaptateur ; essai dans l'iframe itch |
| J5-5 | Déblocage de l'après-fin sur la carte ; `finished` sauvegardé | Rechargement après la fin |
| J5-6 | Jeu de sauvegardes de test (début, chaque porte, fin) dans `tests/fixtures/` | Chargées par la fumée |

**Fini quand** : une sauvegarde « juste avant la sortie » mène à la fin puis à la carte sans erreur ; 3 captures (Clairière, panorama, bilan) ; fin passable d'un toucher.
**Seul / relais.** Seul ; relais non bloquant : MA08 (Clairière, champignon-arbre), musique de fin (MA11).
**Risques.** Panorama de 4 × 60 champignons hors budget de dessin → vues par réserve, caméra seule en mouvement. Presse-papiers refusé en iframe (risque 14).

---

### J6 — Après-fin

**But.** Une raison de revenir demain, sans serveur.

| # | Tâche | Test |
|---|---|---|
| J6-1 | `sim/daily.ts` : `generateDaily(dateKey)`, `generateSeeded(code)`, sous-flux par usage | Empreintes figées pour 5 dates ; 10 000 graines valides |
| J6-2 | Vérification croisée Chromium / Firefox / WebKit des empreintes de rejeu | Playwright, 3 moteurs, mêmes `stateHash` |
| J6-3 | Lancer du jour : 3 essais (VDT), sans plantation, essai décompté au lâcher, historique de 30 jours, série | Tests ; rechargement en plein vol = essai perdu |
| J6-4 | Jardins imposés : 12 codes choisis à la main + saisie d'un code de 6 caractères, 10 lancers avec plantation | Tests ; record par code, 50 au plus |
| J6-5 | Texte de partage avec marqueur `g<version>` et marque « vol ralenti » | Test |
| J6-6 | Essai des deux variantes du lancer du jour (question 6) | Avis de testeurs |
| J6-7 | Migration de sauvegarde si le format a changé depuis J1 | Fichier `save-v1.json` migré |

**Fini quand** : deux navigateurs différents donnent le même jardin et le même vol pour une même date et les mêmes entrées ; `check` vert ; captures de la carte après la fin, d'un lancer du jour et d'un jardin imposé.
**Seul / relais.** Seul ; relais : essai sur Safari iOS réel, piste d'après-fin (MA11).
**Risques.** Déterminisme entre navigateurs (risque 4) → J6-2 est un préalable, pas une finition. Horloge de l'appareil modifiable : accepté en v1.

---

### J7 — Rétention (phase 6)

**But.** Atteindre les repères de l'audit (temps de jeu moyen de 10 min et plus, première minute franchie) avec des données humaines, pas seulement le robot.

| # | Tâche | Test |
|---|---|---|
| J7-1 | File complète des 30 objectifs (5 familles), 3 affichés en icône + nombre | Un objectif rempli toutes les 2 à 3 min (VDT) pour le robot |
| J7-2 | 20 succès, écran Records et succès | Un test par succès |
| J7-3 | Raisons de relancer : drapeau du record, scintillement du dernier champignon, pastille boutique | Captures |
| J7-4 | Aperçu niveau 3 (calcul espacé, ARCH risque 13) | Temps d'image dans le budget |
| J7-5 | Juice complet (table du GDD 10), tous réglables par « effets réduits » | Liste cochée événement par événement |
| J7-6 | Session de test : 5 à 10 joueurs, mesures par biome | Tableau : minutes, lancers, abandons, première minute |
| J7-7 | Réglage sur ces données ; chaque changement de règle = `SIM_VERSION + 1` + rejeux régénérés | `balance` + rejeux verts |
| J7-8 | Trancher les questions ouvertes 2, 3, 4, 10, 11, 13 du GDD | GDD mis à jour, plus de « à valider » |

**Fini quand** : temps de jeu moyen mesuré ≥ 10 min et plus de la moitié des testeurs dépassent la première minute (repères de l'audit, section 6) ; ou, à défaut, écart chiffré et décision de l'utilisateur ; GDD et simulateur alignés sur les valeurs finales.
**Seul / relais.** Code et réglage : seul. Relais : testeurs, relevé des mesures (export du jeu, pas de serveur).
**Risques.** Trop peu de testeurs pour conclure → mesures présentées comme indicatives. Paliers 4 et 5 rares [SIM] : contenu mort (question 13). Dérive du périmètre par ajout d'idées → `IDEES_PLUS_TARD.md`.

---

### J8 — Qualité (phase 7)

**But.** Un candidat à la livraison : propre sur vrais appareils, tous assets finaux et licenciés.

| # | Tâche | Test |
|---|---|---|
| J8-1 | Intégration des assets finaux restants ; `assets:status` = 0 substitut non voulu | Sortie de la commande |
| J8-2 | Audit des licences : `ASSETS_LICENCES.md` complet (source, outil, offre, date, invite), CGU revérifiées à la date d'intégration | Relecture ligne par ligne ; `check` |
| J8-3 | Accessibilité (GDD 12) : effets réduits, visée en deux touchers, vol ralenti, clavier complet (`FocusNav`), contrastes ≥ 4,5:1 | Fumée clavier sur tous les panneaux ; captures daltoniennes |
| J8-4 | Performance sur vrais téléphones ; qualité dynamique | Temps d'image relevé ; budgets d'ARCH 6.1 |
| J8-5 | Navigateurs : Chrome, Firefox, Safari ordinateur ; Chrome Android ; Safari iOS | Grille de contrôle cochée |
| J8-6 | Son : déverrouillage, double format, hauteur variable sur iOS | Essai réel |
| J8-7 | Budgets de poids et nombre de fichiers | `npm run size` |
| J8-8 | Relecture FR et EN ; aucun texte dans la première minute | Test i18n + relecture humaine |
| J8-9 | Robustesse : deux onglets, navigation privée, fermeture en plein vol, sauvegarde d'un ancien build | Scénarios de fumée ajoutés |
| J8-10 | Contenu 12+ : pas de lien externe sans confirmation, aucune marque | Relecture |
| J8-11 | Vérifier l'absence d'homonyme pour « Bounce Garden » (question 12) | Recherche notée dans `PROJECT_STATE.md` |

**Fini quand** : `check` vert sur le build `itch` ; grille navigateurs × appareils cochée ; 0 asset sans ligne de licence ; 0 erreur console sur une partie complète ; zip sous le budget de poids.
**Seul / relais.** Seul : tests automatiques, intégration, audit. Relais : **bloquant ici** — derniers assets, essais sur vrais appareils, relecture EN par un outil tiers.
**Risques.** CGU d'un outil changées entre la génération et la livraison → date et capture de l'offre notées à la génération ; substitut par code en dernier recours. Safari iOS (son, stockage, barre d'adresse).

---

### J9 — Livraison itch.io (phase 8)

**But.** Publier, vérifier sur la page réelle, laisser la porte ouverte à CrazyGames.

| # | Tâche | Qui |
|---|---|---|
| J9-1 | `npm run check` puis `npm run pack` : zip avec `index.html` à la racine | Seul |
| J9-2 | Textes de la page FR + EN, mentions de licence exigées (police, sons éventuels) | Seul |
| J9-3 | Images de page : bannière, icône, 5 captures, GIF ou courte vidéo des 5 premières secondes (captures Playwright + ffmpeg) | Seul |
| J9-4 | Création de la page (type HTML, cadre, plein écran, adapté au mobile), dépôt du zip, en brouillon | Relais |
| J9-5 | Contrôles sur la page réelle (ARCH 10.2, point 4) : sauvegarde, son, plein écran, rotation, partage | Relais + grille fournie |
| J9-6 | Correctifs éventuels, nouveau zip, passage en public | Seul puis relais |
| J9-7 | Étiquette git de version, `PROJECT_STATE.md` à jour, liste de ce qui manque pour CrazyGames (adaptateur, 3 vignettes, vidéo d'aperçu) | Seul |

**Fini quand** : page publique jouable sur ordinateur et téléphone ; grille de contrôle cochée sur la page réelle ; sauvegarde retrouvée après rechargement sur 3 navigateurs ; version étiquetée.
**Risques.** Comportement propre à l'iframe d'itch (stockage, presse-papiers, premier geste hors du jeu) → déjà essayé en page privée à J1. Titre déjà pris.

---

## 5. Missions d'assets externes à anticiper

Numéros indicatifs (MA = mission d'asset), à inscrire dans `MISSIONS.md` au moment de l'envoi. Quantités : GDD 13, toutes VDT. Licences : état de `OUTILS.md` au 14/12/2026, **à revérifier le jour de la génération**.

**Principe proposé (à confirmer à la validation n°2).** Claude produit seul tout ce qui est forme simple ou paramétrique ; le relais ne sert qu'à ce que le code fait mal : décors peints, personnage expressif, musique.

| ID | Contenu | Qté | Outil gratuit (principal → repli) | Licence commerciale | Pour le jalon | Substitut en attendant |
|---|---|---|---|---|---|---|
| MA01 | Planches de recherche de style (3 pistes) | 3 | ChatGPT images → Adobe Firefly. Gemini images : maquettes seulement | ✅ ChatGPT, ✅ Firefly ; ❓ Gemini (jamais en final) | J-DA | Maquettes par code |
| MA02 | Graine (corps, 6 expressions, 2 ailes) + lance-pierre (3 pièces) | 12 | ChatGPT images → Leonardo | ✅ / ✅ (Leonardo reste propriétaire, licence non exclusive) | J1 | Disque à gros yeux dessiné par code |
| MA03 | Champignon commun (4 pièces), nénuphar (3 pièces) | 7 | **Claude seul** (formes par code) ; mission seulement si la DA choisit un rendu peint | — | J1, J2 | — |
| MA04 | Décors du Pré : 3 plans, sol, 4 éléments ; bulle de pollen ; porte (2 états) | 11 | ChatGPT images → Adobe Firefly | ✅ / ✅ (hors fonctions bêta et modèles partenaires) | J1 | Dégradés et collines par code |
| MA05 | Décors du Marais (8) + mare (bord, surface) | 10 | idem | idem | J2 | idem |
| MA06 | Décors des Crêtes (8) + ligne de vent, herbe couchée | 10 | idem ; vent et herbe : Claude seul | idem | J3 | idem |
| MA07 | Décors de la Grotte (8) + voûte, stalactite | 10 | idem | idem | J4 | idem |
| MA08 | Clairière (2 plans, sol) + champignon-arbre | 4 | idem | idem | J5 | idem |
| MA09 | Icônes : 25 d'interface, 5 d'objectifs, 20 de succès, 7 de carte | 57 | **Claude seul** (SVG) ; repli Kenney (CC0) | ✅ CC0 | J1 → J7 | — |
| — | Particules | 8 | **Claude seul** | — | J1 | — |
| — | Effets sonores | 27 | **Claude seul** : Web Audio, jsfxr (domaine public) | ✅ | J1 → J7 | — |
| MA10 | Ambiances en boucle (pré, marais, crêtes, grotte) | 4 | Pixabay → Freesound filtré CC0 (noter l'identifiant) → synthèse par Claude | ✅ Pixabay ; ⚠️ Freesound (CC0 seulement) | J7 | Bruit filtré par code |
| MA11 | Musiques : 4 boucles de biome, 1 d'après-fin, 1 de fin, 1 jingle de porte | 7 | ACE-Step 1.5 en local (MIT) → acemusic.ai, **modèle ACE-Step v1.5 uniquement** → Stable Audio web (50 crédits/mois ≈ 12 pistes) | ✅ / ✅ sous condition de modèle / ✅ | J1 (boucle du Pré, jingle), puis J8 | Silence |
| MA12 | Police (1 famille, 2 graisses, accents FR) | 1 | Google Fonts (Fredoka ou Baloo 2) | ✅ OFL, fichier de licence à joindre | J-DA | Police système |
| MA13 | Illustration clé pour vignette et bannière (si le montage de captures ne suffit pas) | 1 | ChatGPT images | ✅ | J9 | Montage de captures du jeu |
| MA14 | Détourage et agrandissement des images reçues | selon lots | rembg avec `-m u2net` ou `-m birefnet-general` ; Upscayl | ⚠️ modèle par défaut de rembg interdit ; licence du modèle Upscayl à vérifier | à chaque lot | — |

Total relayé si le principe est retenu : environ 57 images, 7 musiques, 4 ambiances (VDT), sur les 134 images, 31 sons et 7 musiques du GDD 13.

**Outils interdits pour tout asset final** (rappel `OUTILS.md`) : Suno, Udio, ElevenLabs, Recraft, Microsoft Designer, Tripo, Kimi, Copilot ; Gemini images et Bing en maquette seulement ; éléments de la bibliothèque Canva.

**Règles communes aux missions d'image**
- Une mission = un lot cohérent, avec le gabarit DA-6 et l'image de référence jointe ; même outil pour tous les lots de décor.
- Demandé : PNG, fond uni contrasté (le détourage se fait après), sans texte, sans logo, sans personnage ni style d'une œuvre existante.
- À rapporter avec chaque fichier : outil, offre (gratuite), date, invite exacte. Sans ces 4 éléments, l'asset n'entre pas dans `public/assets`.
- Un lot refusé (style incohérent) ne bloque rien : le substitut reste.

**Autres relais (hors assets)**

| Besoin | Jalon | Bloquant ? |
|---|---|---|
| Essai sur 2 téléphones dont un iPhone | J0, J1, J8 | J8 seulement |
| Page itch.io privée (compte de l'utilisateur) | J1 | Non (repli : essai local) |
| 5 testeurs sur le Pré, mesures relevées | J1 | Oui pour la validation n°3 |
| 5 à 10 testeurs sur le jeu entier | J7 | Oui pour clore J7 |
| Relecture critique externe (GDD, page du jeu, textes EN) par ChatGPT ou DeepSeek | J-DA, J8 | Non |
| Publication de la page | J9 | Oui |

---

## 6. Questions ouvertes du GDD : où elles se tranchent

| Question (GDD 15) | Jalon |
|---|---|
| 1 Progression de la piste | J1 (5 testeurs) |
| 2 Durée et rythme des vols, gravité 16 | J0 (ressenti), J1 |
| 3 Récompense de la maîtrise | J7 |
| 4 Masse « gaspillée » | J1, J7 |
| 5 Règles de biome jouées par un humain | J2, J3, J4 |
| 6 Format du lancer du jour | J6 |
| 7 Portrait : 30 m visibles | J0 |
| 8 Battement involontaire | J1 |
| 9 `localStorage` en iframe, export par code | J1 (page privée) |
| 10 Aperçu niveau 1 payant ou acquis | J1 |
| 11 Coûts et reste pour l'après-fin | J4, J7 |
| 12 Titre anglais | J8 |
| 13 Paliers 4 et 5 rares | J7 |
| 14 Champignon de départ dans une mare | J2 |

---

## 7. Risques transverses

| Risque | Parade |
|---|---|
| Le plaisir humain contredit le simulateur | Validation n°3 sur le seul biome 1 avant tout autre contenu |
| Un asset externe en retard ou refusé | Substituts (section 3) ; rien de bloquant avant J8 |
| Licence d'un outil qui change | Vérification le jour de la génération, preuve notée, substitut par code en repli |
| Incohérence de style entre lots générés | Référence = rendu par code ; un seul outil pour les décors ; lots par biome |
| Dérive entre GDD, architecture, simulateur Python et code | Section 2 ; après J0-7, **une seule** source de règles (`src/sim`), le script Python sort du dépôt |
| Périmètre qui grossit | Tout ajout va dans `IDEES_PLUS_TARD.md` ; aucun jalon n'ajoute de mécanique |
| Conteneur éphémère | Commit et envoi à chaque fin de tâche verte ; `PROJECT_STATE.md` tenu à jour |
