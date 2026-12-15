# PLAN DE PRODUCTION — Boingarden

Titre de travail précédent : Ça Repousse.

Version 1.2 — 15/12/2026. Associé à `GDD.md` v1.2 (fait foi) et `ARCHITECTURE.md` v1.2. Couvre les phases 4 à 8.

**Journal des changements, version 1 → 1.2**

| Sujet | Ce qui change | Où |
|---|---|---|
| Titre | « Boingarden » choisi par l'utilisateur le 15/12/2026 ; contrôle d'homonymes fait (`ETUDE_TITRE.md`, M10), rangé dans J-DA ; contrôle des marques déposées en J9 | 1, J-DA, J9 |
| Direction artistique | Validation n°2 obtenue le 15/12/2026 : style B (contours épais), lumière réservée à la Grotte (`DIRECTION_ARTISTIQUE.md`) ; missions d'images réduites aux décors | J-DA, 5 |
| Écarts GDD / architecture | Liste close (section 2) : aucune contradiction ouverte, 11 précisions explicites | 2 |
| Tailles | Taille relative S / M / L par jalon (VDT) ; liste de coupes ordonnée | 1, 7 |
| J0 | Réduit à vol + rebond + rebond parfait + plantation + fusion + entrées + écran + sauvegarde simple ; rejeux figés, sauvegarde A/B et vérification entre moteurs déplacés après la validation n°3 (J2-0) | J0, J2 |
| J0-7 | Coupé en deux : vol identique pas à pas sur entrées fixes (J0-7), robot plus tard (J1-18) | J0, J1 |
| Lancer du jour | Débloqué à la **première porte** (GDD D9), seul mode en plus de l'aventure en version 1 | 1, J6 |
| Chiffres | Ceux du GDD v1.2 (5 améliorations, 4 paliers, longueurs 235 / 290 / 300 / 245 m, 139 images, 35 sons, 7 musiques) ; Upscayl retiré | partout |

**Conventions**
- **VDT** = valeur de départ à tester. Tout nombre de ce plan est une VDT, sauf ceux repris du GDD avec la mention **[SIM]** (mesurés par `tools/sim_equilibrage.py` le 15/12/2026, valables pour des robots seulement).
- Aucune date. Un jalon commence quand le précédent a sa « définition de fini » verte.
- **Taille** (VDT) : effort relatif, **S** ≈ la moitié d'un M, **L** ≈ le double. Sert à ordonner les coupes (section 7), pas à planifier.
- **Seul** = Claude le fait sans rien attendre. **Relais** = dépend de l'utilisateur (mission IA externe, vrai appareil, testeurs, compte itch.io).
- Règle d'or : **le code n'attend jamais un asset** (section 3). Une mission en retard ne bloque aucun jalon avant J8.
- GDD x.y et ARCH x.y renvoient aux sections des deux documents.

---

## 1. Vue d'ensemble

| Jalon | Phase | Contenu | Taille (VDT) | Sortie |
|---|---|---|---|---|
| J-DA | 4 Direction artistique | Style, palettes, titre | M | **Validation n°2 obtenue (15/12/2026)** |
| J0 | 5 Production | Prototype gris : vol, rebonds, rebond parfait, plantation, fusion, entrées, écran, sauvegarde simple | M | Lien jouable interne |
| J1 | 5 | MVP : biome 1 complet (première minute, relais, boutique, objectifs, porte, HUD, 2 orientations, essai consommé au lâcher) | L | **Validation n°3** |
| J2 | 5 | Consolidation technique (A/B, rejeux figés, moteurs) + biome 2, Marais | M | Build jouable |
| J3 | 5 | Biome 3, Crêtes (vent en altitude) | S | Build jouable |
| J4 | 5 | Biome 4, Grotte (voûte) ; économie complète ; fin de la contre-vérification Python | S | Build jouable |
| J5 | 5 | Fin (Clairière, panorama, bilan), jouée une fois | S | Partie finissable de bout en bout |
| J6 | 5 | Lancer du jour (débloqué à la 1re porte) | M | Build complet en contenu |
| J7 | 6 Rétention | 20 succès, records, juice complet, réglage sur données humaines | M | Build réglé |
| J8 | 7 Qualité | Accessibilité, performance réelle, navigateurs, assets finaux et licences | L | Candidat à la livraison |
| J9 | 8 Livraison | Page itch.io, zip, contrôles sur la page réelle, marques | S | Jeu publié |

**Décision : en plus de l'aventure, la version 1 n'a que le lancer du jour, débloqué à la première porte (GDD D9)** (GDD 8.1, 8.2, D10). Les 4 biomes restent ouverts par la carte, sans être présentés comme un mode. Jardins imposés, codes de jardin et classement en ligne sont dans `IDEES_PLUS_TARD.md`.

Dépendances : J2, J3, J4 sont indépendants côté code (une règle = un cas de `BiomeRule`), mais se font dans l'ordre pour suivre la courbe d'améliorations et la contre-vérification Python. J6 exige la vérification entre moteurs (J2-0).

---

## 2. Écarts entre GDD v1.2 et ARCHITECTURE v1.2 (liste close)

État au 15/12/2026 : **aucune contradiction ouverte**. ARCHITECTURE v1.2 reprend toutes les règles du GDD v1.2 (ordre du pas, plancher de plantation, centre le plus proche, g = 16, rebond parfait, plafond de vitesse, caméra, sauvegarde au lâcher, lancer du jour, dispositions en données, fonctions retirées). Les 8 écarts de la version 1 de ce plan sont corrigés.

Les seuls points restants sont des **précisions** : l'architecture fixe ce que le GDD ne dit pas, en suivant le simulateur quand il tranche. La liste est close : un nouvel écart y est ajouté avant d'écrire du code, et un écart qui change une règle de jeu remonte dans le GDD.

| # | Point | GDD v1.2 | ARCHITECTURE v1.2 | Nature |
|---|---|---|---|---|
| 1 | Écriture pendant le vol | 11 : chaque toucher est ajouté à la sauvegarde | Clé séparée `boingarden:vol` écrite au lâcher et à chaque toucher ; sauvegarde complète en fin de lancer (ARCH 7.2) | Précision |
| 2 | Vol interrompu puis jeu mis à jour | Muet | Rejoué avec les règles courantes, essai consommé (ARCH 7.4) | Précision |
| 3 | Lancer du jour : disposition, relais, masses | 8.2 : « un des 4 biomes, sa règle, 12 à 20 sauvages » | Disposition de référence du biome tiré, porte à sa longueur, pas de relais, sauvages de masse 1 à 3 (ARCH 8) | Précision, à confirmer à J6 |
| 4 | Instant d'un toucher | Muet | Daté par l'horodatage de l'événement, pas par l'image suivante (ARCH 3.3) | Précision, AVP |
| 5 | Fusion en chaîne de deux sauvages | 4.2 point 10 : type du plus massif | Reste sauvage seulement si les deux l'étaient (comme le simulateur) | Précision |
| 6 | « Sauf si la place est déjà prise » (sauvages qui poussent) | 7 | Place prise si `|x − x_i| < r_i + r_sauvage + 0,5 m` (simulateur) | Précision |
| 7 | Objectifs Vent et Voûte | 9.1 : « prendre N zones », « passer N passages » | Zone prise = graine au-dessus de 6 m dans la zone ; passage compté s'il est entièrement entre le lance-pierre et le crash (simulateur) | Précision |
| 8 | Caméra quand graine et chute ne tiennent pas en hauteur | 4 : cadrage des deux, dézoom jusqu'à 36 m | Priorité à la graine ; le marqueur passe en flèche de bord (ARCH 6.5) | Précision |
| 9 | Pointillés | 4.2 : un point tous les 0,08 s | Un point tous les 10 pas (0,083 s) | Arrondi au pas |
| 10 | Durée maximale d'un vol | Muet | 120 s (simulateur : 240 s ; [SIM] vol le plus long 31 s) | Précision |
| 11 | Garantie de fusion vers un palier 4 plein | 2 : « rejoint le champignon le plus proche » | Le plus proche, même plein ; sa masse reste alors à 5 (comme le simulateur) | Précision |

---

## 3. Stratégie de substituts : le code n'attend jamais un asset

| Règle | Mise en œuvre | Vérification |
|---|---|---|
| Un manifeste unique | `src/data/assetManifest.ts` : pour chaque clé, taille en mètres ou en px de référence, ancrage, source `généré` ou `fichier` | Test : toute clé utilisée existe dans le manifeste |
| Tout a un substitut dessiné par code | `BootScene` fabrique chaque texture manquante (`Graphics` + `generateTexture()`), dans le style B (contour sombre épais, aplats) | Capture du jeu avec `public/assets/` vide : jouable, aucune requête en échec |
| Un fichier absent ne casse rien | Bascule sur le substitut, avertissement en mode dev seulement | Fumée « assets absents » |
| Mêmes dimensions, même ancrage | La collision vient de `sim`, jamais de l'image | Boîte englobante dans la tolérance du manifeste (± 10 %) |
| Sons de synthèse | Les 35 sons du GDD 13.2 (31 effets + 4 ambiances) existent dès leur premier usage, faits par Claude (Web Audio ou jsfxr, domaine public) ; ils peuvent rester définitifs | Table `sounds.ts` complète ; aucun identifiant sans son |
| Musique facultative | Silence ou ambiance procédurale jusqu'à réception ; chargée à la demande | Le jeu se joue son coupé |
| Remplacement = dépôt de fichier | Dépôt dans `_inbox/` ; Claude détoure, redimensionne, met en atlas, inscrit `ASSETS_LICENCES.md`, passe la clé à `fichier` | `check` échoue si un fichier de `public/assets` n'a pas sa ligne de licence |
| État visible | `npm run assets:status` : clés encore en substitut, par famille | Jointe à chaque fin de jalon |

Chaque jalon est démontrable avec 0 asset externe. Les assets finaux ne deviennent bloquants qu'à **J8**.

---

## 4. Jalons détaillés

### J-DA — Direction artistique (phase 4) → validation n°2 — **fait**

Taille M. **Validation n°2 obtenue le 15/12/2026** : style B (contours épais), lumière de la piste C réservée à la Grotte (`DIRECTION_ARTISTIQUE.md`).

| # | Tâche | État |
|---|---|---|
| DA-1 | `DIRECTION_ARTISTIQUE.md` : piliers, interdits, 3 pistes | **Fait** |
| DA-2 | Maquette par code des 3 pistes (`tools/da_maquettes.py`, `maquettes/`) | **Fait** |
| DA-3 | Planches générées par IA pour comparer (MA01) | **Abandonnée** : le choix s'est fait sur les maquettes par code |
| DA-4 | Palettes des 4 biomes et des 4 paliers | **Fait** (valeurs de départ, `DIRECTION_ARTISTIQUE.md` §5) ; test daltonien simulé reporté à J1-10 |
| DA-5 | Part « code » et part « image générée » | **Fait** : graine, champignons, particules, interface par code ; IA pour les décors et la vignette seulement. Forme du nénuphar : reportée à J2-3 |
| DA-6 | Gabarit de mission d'image (format, fond, taille, contour, phrase de style, référence jointe) | À faire avant la mission MA02 (J1) |
| DA-7 | Police (Baloo 2 ou Fredoka, OFL à joindre) et chiffres du HUD | Reporté à J1-7 |
| DA-8 | Maquette de la vignette | Reporté à J9-3 |
| DA-9 | Titre : étude, choix, contrôle d'homonymes | **Fait (15/12/2026)** : « Boingarden », slogans « Ça repousse ! » / « Every fail grows your path. » (`ETUDE_TITRE.md`) ; contrôle manuel des boutiques M10, rien signalé. Résultat : voir `PROJECT_STATE.md`. Marques déposées : J9-8 |

---

### J0 — Prototype gris jouable (phase 5)

**Taille M.** **But.** Savoir le plus tôt possible si le vol plafonné à 9 m/s, le rebond parfait à 0,10 s et la piste plantée sont agréables (GDD 15, questions 3, 4, 5), sans habillage. Contenu limité à : vol + rebond + rebond parfait + plantation + fusion + entrées + écran + sauvegarde simple.

| # | Tâche (petite, testable) | Test |
|---|---|---|
| J0-0 | Aligner `ARCHITECTURE.md` sur le GDD | **Fait (15/12/2026)** : ARCH v1.2, liste close en section 2 |
| J0-1 | Squelette : Vite + TypeScript + Phaser 4.3.0 + vitest + Biome + Playwright, scripts d'ARCH 1.2 ; retrait de `tools/sim_equilibrage_v0.py` (obsolète) | `npm run check` sur un projet vide |
| J0-2 | `core` : `mulberry32`, `fnv1a32`, `sinDeg`/`cosDeg` | Valeurs figées, écart < 1e-9 |
| J0-3 | `data` : `tuning.ts` (GDD 4.1), `tiers.ts` (4 paliers), biome 1 (235 m, relais, sauvages 3 + 5 + 3, 8 bulles) | Tableaux = GDD ligne par ligne |
| J0-4 | `sim/flight.ts` : pas exact dans l'ordre du GDD 4.2, `vx` plafonné à 9, toucher → battement (un seul entre deux rebonds) ou rebond parfait (regard en avant), `MAX_TICKS`, `predictPath` | Parabole à 1e-9 ; cas du rebond parfait (ARCH 9.1) ; `predictPath` = vol réel |
| J0-5 | `sim/bounce.ts` : chapeaux (30°, centre le plus proche, `V_min`, `V_plaf`, bornes de `vx`), sol | Cas `s` = −1, 0, +1 |
| J0-6 | `sim/garden.ts` + `gardenView.ts` : plancher de 6 m, fusion `r + 2,0`, palier 4 plein, chaîne, 60, sauvages, garantie de fusion au lancer 3 ; Chapeau large borné | Jardin trié, écart ≥ 2,4 m ; 0 chevauchement au niveau 16 |
| J0-7 | **Vol identique pas à pas sur entrées fixes** : `tools/export_vols.py` (une trentaine de vols du simulateur Python, un pas à la fois) → `tests/fixtures/vols-python.json` ; test TypeScript | Mêmes événements aux mêmes ticks, positions à 1e-6 m (ARCH 9.1). Le robot vient plus tard (J1-18) |
| J0-8 | `GameScene` grise : sol, cercles (sauvages pâles, du joueur colorés), graine, lance-pierre, pointillés, caméra qui cadre graine + point de chute, marqueur de chute | Captures |
| J0-9 | Entrées : tirer-lâcher souris et tactile, toucher daté, Entrée lance / Espace touche, aide à la visée aux 3 premiers lancers | Tests de bornes ; fumée 2 et 6 |
| J0-10 | Montage haute densité + `viewport.ts` + `camera.ts` : portrait et paysage, tailles minimales (graine ≥ 24 px CSS, chapeau de palier 1 ≥ 40 px CSS), dézoom jusqu'à 36 m | Tests à 6 tailles ; fumée 4 |
| J0-11 | Sauvegarde simple : un emplacement `boingarden:A` (jardin, spores, compteur de lancers), validation de base | Fumée 3 |
| J0-12 | Crochet `?test=1` et panneau de réglage des valeurs (dev) | Fumée 1 |

**Déplacé après la validation n°3** (J2-0) : rejeux de référence figés, sauvegarde A/B, vérification croisée des moteurs.

**Fini quand** : `check` vert ; fumées 1 à 4 et 6 vertes sur les deux profils ; J0-7 vert ; captures paysage et portrait où la graine fait au moins 24 px CSS et le chapeau de palier 1 au moins 40 px CSS ; 10 lancers enchaînés à la main sans erreur ; au moins un rebond parfait réussi à la main sur ordinateur et sur téléphone (sinon la question 4 remonte à la direction).

**Seul / relais.** Seul. Relais non bloquant : lien essayé sur 2 téléphones dont un iPhone (ARCH risques 2 et 7) ; ressenti de la vitesse (question 3), de la fenêtre (question 4), du portrait (question 5).

**Risques.** Réflexes Phaser 3 → lire `node_modules/phaser/skills/`. Montage haute densité non confirmé sur téléphone → repli `Scale.RESIZE`. Fenêtre de 0,10 s injouable au doigt → mesure dès J0, levier dans `tuning.ts`.

---

### J1 — MVP : biome 1 complet → validation n°3

**Taille L.** **But.** Une tranche complète du Pré, de la première seconde à la porte : c'est elle qui valide ou invalide le jeu.

| # | Tâche | Test |
|---|---|---|
| J1-1 | `economy.ts` + `upgrades.ts` : gain, 5 améliorations, 40 niveaux, prix du GDD 6.2 ; Puissance gardée à 3 niveaux en attendant la décision sur la question 1 | Prix et total (58 790) = GDD 6.2 |
| J1-2 | `loadout.ts` : Battements (stock), Tempo (fenêtre), Ressort, Chapeau large borné, Puissance (+ lancer aidé suivant) | Un test par effet |
| J1-3 | Règle du Pré : 8 bulles de la disposition de référence, stock plafonné à max + 1 | Bulle = +1 battement, une fois par vol |
| J1-4 | Relais à 117,5 m : allumage, lance-pierre déplacé, 3 sauvages, zone sans pousse | Tests `garden` ; capture |
| J1-5 | Porte à 235 m : fin de lancer, +200 spores une fois, rien planté | Test + capture |
| J1-6 | `gameState.ts` + `SaveService` (un emplacement, validation, `corrupt`, `tooNew`) + **essai consommé au lâcher** (clé `boingarden:vol`, rejeu au rechargement, ARCH 7.4) | 500 sauvegardes abîmées ; fumées 5 et 8 |
| J1-7 | `UiScene` : mini-piste à fenêtre glissante (points de taille fixe), spores, stock, 3 objectifs, bandeau de résultat, relance d'un toucher ; police choisie (DA-7) | Captures aux 2 orientations ; cibles ≥ 48 px |
| J1-8 | Boutique : 5 cartes, pastille du prochain achat, effet visible aussitôt | Fumée : achat puis rechargement |
| J1-9 | **Première minute scriptée** (GDD 2) : 3 sauvages pâles, 5 qui poussent après le lancer 1, main fantôme, aide à la visée (lancers 1 à 3), aile au premier achat, garantie de fusion au lancer 3, icône du lancer du jour cadenassée, aucun texte | Captures à 0, 5 et 25 s ; aucune chaîne affichée |
| J1-10 | Vues : `MushroomView` (4 paliers, pois, collerette, sauvage pâle, adoption), `SeedView` (6 expressions en substitut), fusion animée ; test daltonien simulé des palettes (DA-4) | Capture des 4 paliers et d'un sauvage côte à côte |
| J1-11 | Juice de base : rebond, rebond parfait (anneau doré, carillon), crash, plantation, gain | Un événement de simulation = un effet (`Juice.ts`) |
| J1-12 | `AudioManager` + sons de synthèse du biome 1 | Fumée : aucune erreur son |
| J1-13 | `objectives.ts` complet (9 types en données) ; ceux du Pré joués (Distance, Rebonds, Jardin, Rebonds parfaits, Bulles, Palier) | Tests du GDD 9.1 |
| J1-14 | Clavier complet pour un lancer ; pause ; volumes | Fumée 6 |
| J1-15 | i18n FR/EN | Mêmes clés |
| J1-16 | `WebAdapter` + `MemoryAdapter` ; `pack` ; page itch.io **privée** « Boingarden » | Sauvegarde et rechargement en plein vol dans l'iframe (question 12) |
| J1-17 | Mesures en `?test=1` : premier crash et premier champignon après le lâcher, premier achat, première fusion, lancers et minutes jusqu'au relais et à la porte, temps sans record ni achat, rebonds parfaits tentés / réussis | Tableau exporté pour les testeurs |
| J1-18 | **Robot TypeScript** du biome 1 (portage des robots Python, ARCH 9.3) | À 10 % du Python : 38 / 24 lancers, 12,3 / 7,4 min (moyen / bon) [SIM] |

**Fini quand** : `check` vert ; fumées 1 à 8 vertes ; une partie complète du Pré à la main sur ordinateur et sur téléphone ; chargement sous le budget (ARCH 10.3) ; mesures de 5 testeurs (premier crash à 6 s environ, temps sans record ni achat, minutes jusqu'à la porte, part qui dépasse la première minute) ; **validation n°3**.

**Seul / relais.** Code, substituts, sons : seul. Relais : décors du Pré (MA02) souhaités, **non bloquants** ; page itch privée ; 5 testeurs ; 2 téléphones.

**Risques.** Un humain progresse autrement que le robot (questions 2, 6, 7, 10) → mesurer avant de construire 3 autres biomes ; leviers dans le panneau de réglage. Battement involontaire (question 14). `localStorage` cloisonné en iframe (question 12) → J1-16. **Si la validation n°3 échoue, on règle le Pré ; on ne passe pas à J2.**

---

### J2 — Consolidation technique, puis biome 2, Le Marais

**Taille M.** **But.** Durcir ce qui a été reporté de J0, puis prouver qu'un biome s'ajoute par les données.

| # | Tâche | Test |
|---|---|---|
| J2-0a | Sauvegarde A/B (ARCH 7.2) | Alternance ; écriture interrompue simulée |
| J2-0b | Rejeux de référence figés du Pré (`stateHash`) | Empreintes figées |
| J2-0c | Vérification croisée Chromium / Firefox / WebKit des empreintes de rejeu | Playwright, 3 moteurs, mêmes `stateHash` |
| J2-1 | Type `lily` (rayon × 1,4, V_min −3 m/s), fusion qui garde le type du plus massif | Tests `garden` |
| J2-2 | 8 mares de la disposition de référence ; crash dans l'eau → nénuphar | Test `biomeRules` |
| J2-3 | Forme du nénuphar (calotte bombée, ARCH annexe C) ; question 11 : sauvage de relais à 175 m dans la mare 165,5–185 | Donnée corrigée + simulateur Python relancé |
| J2-4 | Porte : transition, déblocage, lance-pierre déplacé, jardin par biome sauvegardé ; icône du lancer du jour décadenassée | Fumée : porte puis rechargement |
| J2-5 | Carte : frise des biomes, cadenas, retour dans un biome fini (bonus de porte déjà versé) | Capture |
| J2-6 | Chargement de l'atlas du biome à la porte précédente | Budget de poids |
| J2-7 | Objectif Nénuphars ; rejeux figés du Marais | Tests ; empreintes |
| J2-8 | Robot TypeScript, biome 2 | À 10 % du Python : 41 / 29 lancers [SIM] |

**Fini quand** : Pré puis Marais joués d'une traite ; `check` vert ; 3 moteurs d'accord ; mare et nénuphar lisibles sans texte (un testeur).
**Seul / relais.** Seul ; relais non bloquant : MA03.
**Risques.** Fuite d'écouteurs à la relance de scène → fumée 7 après changement de biome.

---

### J3 — Biome 3, Les Crêtes

**Taille S.**

| # | Tâche | Test |
|---|---|---|
| J3-1 | Vent : 6 zones de référence (4 arrière de 22 m, 2 de face de 18 m), ±2 m/s² seulement au-dessus de 6 m, `vx` entre 5 et 10 | Tests `biomeRules` |
| J3-2 | Pointillés et point de chute exacts dans le vent | `predictPath` = vol réel |
| J3-3 | Lignes de vent au-dessus de 6 m, sens par la forme (jamais la couleur seule) | Capture ; un testeur sans explication |
| J3-4 | Objectif Vent ; rejeux figés ; robot | À 10 % du Python : 32 / 26 lancers ; écart p10–p90 du biome 3 ≤ celui du biome 2 (D8) [SIM] |
| J3-5 | Mesure humaine du biome 3 | Lancers et minutes jusqu'à la porte |

**Fini quand** : 3 biomes joués d'une traite ; `check` vert ; sens du vent compris sans texte.
**Seul / relais.** Seul ; relais non bloquant : MA04.
**Risques.** [SIM] marge mince sur la longueur des sauts (p90 31,5 m pour 32, robot bon) → surveiller ; levier : longueur des zones arrière.

---

### J4 — Biome 4, La Grotte ; économie complète

**Taille S.**

| # | Tâche | Test |
|---|---|---|
| J4-1 | Voûte continue (11 m, 3 passages bas à 8 m, rampes de 4 m), `vy = −0,3·|vy|`, `vx` inchangé | Jamais de blocage sur 5 000 lancers |
| J4-2 | Question 11 : relais à 122,5 m sous le passage bas 120–142 | Donnée corrigée + simulateur Python relancé |
| J4-3 | Caméra sous la voûte ; lueur de la Grotte en halos ADD (style C réservé à la Grotte) | Captures aux 2 orientations ; budget d'appels de dessin |
| J4-4 | Objectif Voûte ; rejeux figés ; robot | À 10 % du Python : 30 / 23 lancers ; biome 4 plus court que le biome 3 [SIM] |
| J4-5 | Économie complète par le robot TypeScript | Fin 45–60 min (moyen), 30–45 min (bon) ; 39,4 niveaux sur 40 (moyen) ; tous les critères du GDD 16.2 [SIM] |
| J4-6 | **Fin de la contre-vérification Python** : écarts relevés dans `PROJECT_STATE.md`, puis `tools/sim_equilibrage.py` archivé (`tools/archive/`) ; `src/sim` devient la seule source | Rapport `npm run balance` joint |

**Fini quand** : 4 biomes joués d'une traite jusqu'à la porte de la Grotte ; `check` vert ; rapport `balance` joint.
**Seul / relais.** Seul ; relais non bloquant : MA05.
**Risques.** Boutique vidée avant la fin (question 8) et plus long temps sans achat (question 9) → réglage en J7.

---

### J5 — Fin du jeu

**Taille S.**

| # | Tâche | Test |
|---|---|---|
| J5-1 | Sortie de la Grotte → Clairière : pas de crash, enracinement, champignon-arbre | Capture |
| J5-2 | Panorama : la caméra remonte les 4 jardins (réserve de 24 vues, ARCH 6.3) ; passable après 3 s | Fumée avec une sauvegarde de fin |
| J5-3 | Bilan en icônes et nombres ; records de la première fin | Tests des records |
| J5-4 | Partage : texte court, repli « texte à copier » | Essai dans l'iframe itch |
| J5-5 | Fin jouée une seule fois : `finished` sauvegardé ; repasser la porte ensuite → bandeau seulement | Rechargement après la fin |
| J5-6 | Sauvegardes de test (début, chaque porte, fin) dans `tests/fixtures/` | Chargées par la fumée |

**Fini quand** : une sauvegarde « juste avant la sortie » mène à la fin puis à la carte ; 3 captures ; fin passable d'un toucher.
**Seul / relais.** Seul ; relais non bloquant : MA06, musique de fin (MA08).

---

### J6 — Lancer du jour (débloqué à la première porte)

**Taille M.** **But.** Une raison de revenir demain, sans serveur. C'est le seul mode en plus de l'aventure en version 1 ; tant que J6 n'est pas fait, l'icône reste cadenassée dans les builds.

| # | Tâche | Test |
|---|---|---|
| J6-1 | `sim/daily.ts` : `generateDaily(dateKey)` (ARCH 8) | Empreintes figées pour 5 dates ; 10 000 dates valides |
| J6-2 | Déblocage à la première porte (icône visible et cadenassée depuis J1) | Test d'état |
| J6-3 | 5 lancers avec plantation dans le jardin du jour ; essai consommé au lâcher (mécanisme de J1-6) ; score = meilleure distance | Tests ; rechargement en plein vol = essai décompté |
| J6-4 | Récompense : 50 × `M_biome` une fois par jour au 5e lancer ; historique de 30 jours ; série | Tests |
| J6-5 | Texte de partage avec `g<version>` et marque « vol ralenti » | Test |
| J6-6 | Vérification entre moteurs sur 5 dates (reprend J2-0c) | 3 moteurs, mêmes jardins et vols |
| J6-7 | Migration de sauvegarde si le format a changé depuis J1 | Fichier `save-v1.json` migré |
| J6-8 | Confirmer la précision n° 3 de la section 2 (disposition, pas de relais, masses) | GDD 8.2 complété si besoin |

**Fini quand** : deux navigateurs donnent le même jardin et le même vol pour une même date et les mêmes entrées ; `check` vert ; captures de la carte après la fin et d'un lancer du jour.
**Seul / relais.** Seul ; relais : Safari iOS réel, musique du lancer du jour (MA08).
**Risques.** Horloge de l'appareil modifiable : accepté (aucun classement en version 1).

---

### J7 — Rétention (phase 6)

**Taille M.** **But.** Atteindre les repères de l'audit (temps de jeu moyen ≥ 10 min, première minute franchie) avec des données humaines.

| # | Tâche | Test |
|---|---|---|
| J7-1 | 20 succès (GDD 9.2), écran Records et succès | Un test par succès |
| J7-2 | Raisons de relancer : drapeau du record, scintillement du dernier champignon, pastille | Captures |
| J7-3 | Juice complet (GDD 10), tout réglable par « effets réduits » | Liste cochée événement par événement |
| J7-4 | Session de test : 5 à 10 joueurs, mesures par biome | Minutes, lancers, abandons, première minute, lancers sans record |
| J7-5 | Réglage sur ces données ; chaque changement de règle = `SIM_VERSION + 1` + rejeux régénérés + GDD mis à jour | `balance` et rejeux verts |
| J7-6 | Trancher les questions ouvertes restantes (section 6) | GDD mis à jour |

**Fini quand** : temps de jeu moyen mesuré ≥ 10 min et plus de la moitié des testeurs dépassent la première minute ; ou écart chiffré et décision de l'utilisateur ; GDD aligné sur les valeurs finales.
**Seul / relais.** Code et réglage : seul. Relais : testeurs.
**Risques.** Trop peu de testeurs → mesures indicatives. Dérive du périmètre → `IDEES_PLUS_TARD.md`.

---

### J8 — Qualité (phase 7)

**Taille L.**

| # | Tâche | Test |
|---|---|---|
| J8-1 | Assets finaux restants ; `assets:status` = 0 substitut non voulu | Sortie de la commande |
| J8-2 | Audit des licences : `ASSETS_LICENCES.md` complet, CGU revérifiées à la date d'intégration | Relecture ligne par ligne |
| J8-3 | Accessibilité (GDD 12) : effets réduits, visée par touchers, vol ralenti, clavier complet (`FocusNav`), contrastes ≥ 4,5:1, tailles minimales en portrait | Fumée clavier sur tous les panneaux ; captures daltoniennes |
| J8-4 | Performance sur vrais téléphones ; qualité dynamique | Budgets d'ARCH 6.1 |
| J8-5 | Navigateurs : Chrome, Firefox, Safari ordinateur ; Chrome Android ; Safari iOS | Grille cochée |
| J8-6 | Son : déverrouillage, double format, hauteur variable sur iOS | Essai réel |
| J8-7 | Poids et nombre de fichiers | `npm run size` |
| J8-8 | Relecture FR et EN ; aucun texte dans la première minute | Test i18n + relecture |
| J8-9 | Robustesse : deux onglets, navigation privée, rechargement en plein vol, sauvegarde d'un ancien build | Scénarios de fumée |
| J8-10 | Contenu 12+ : pas de lien externe sans confirmation, aucune marque de tiers | Relecture |

**Fini quand** : `check` vert sur le build `itch` ; grille navigateurs × appareils cochée ; 0 asset sans licence ; 0 erreur console sur une partie complète ; zip sous le budget.
**Seul / relais.** Relais **bloquant ici** : derniers décors, vrais appareils.

---

### J9 — Livraison itch.io (phase 8)

**Taille S.**

| # | Tâche | Qui |
|---|---|---|
| J9-1 | `npm run check` puis `npm run pack` : `boingarden-<version>-itch.zip`, `index.html` à la racine | Seul |
| J9-2 | Page « Boingarden » FR + EN : nom écrit à l'identique partout, slogans, variante « Boing Garden » citée dans la description, mentions de licence | Seul |
| J9-3 | Vignette (maquette DA-8, illustration MA10 ou montage de captures), bannière, icône, 5 captures, GIF des 5 premières secondes (Playwright + ffmpeg) | Seul |
| J9-4 | Création de la page (HTML, cadre, plein écran, adapté au mobile), adresse `…itch.io/boingarden` si libre, en brouillon | Relais |
| J9-5 | Contrôles sur la page réelle (ARCH 10.2 point 4) | Relais + grille |
| J9-6 | Correctifs, nouveau zip, passage en public | Seul puis relais |
| J9-7 | Étiquette git, `PROJECT_STATE.md`, liste de ce qui manque pour CrazyGames | Seul |
| J9-8 | **Marques déposées** : contrôle de « Boingarden » (INPI, EUIPO, USPTO, classes 9 et 41) avant le passage en public (GDD 15, question 16) | Relais (décision de l'utilisateur) |

**Fini quand** : page publique jouable sur ordinateur et téléphone ; grille cochée sur la page réelle ; sauvegarde retrouvée sur 3 navigateurs ; version étiquetée.

---

## 5. Missions d'assets externes à anticiper

Quantités : GDD 13 (139 images, 35 sons, 7 musiques). Licences : `OUTILS.md` au 14/12/2026, **à revérifier le jour de la génération**. Numéros indicatifs, inscrits dans `MISSIONS.md` à l'envoi.

**Principe validé (validation n°2, `DIRECTION_ARTISTIQUE.md` §1)** : Claude produit par code tout ce qui est forme simple ; les IA d'image ne servent qu'aux décors de fond et à l'illustration de la vignette.

**Faits par Claude seul (103 images)** : graine 9, lance-pierre 4, champignon commun 5, nénuphar 3, éléments de règle 7, porte 2, particules 8, icônes 55 (28 d'interface, 7 d'objectifs, 20 de succès), vignettes de la carte 5 (montages des décors), images de publication 5 (montage de captures et de MA10). Effets sonores 31 (Web Audio, jsfxr, domaine public).

| ID | Contenu | Qté (GDD 13) | Outil gratuit (principal → repli) | Licence commerciale | Jalon | Substitut |
|---|---|---|---|---|---|---|
| MA01 | Planches de recherche de style | — | — | — | — | **Abandonnée** (style validé sur maquettes par code) |
| MA02 | Décors du Pré : 3 plans + sol + 4 éléments | 8 | ChatGPT images → Adobe Firefly → Leonardo | ✅ / ✅ (hors bêta et modèles partenaires) / ✅ | J1 | Dégradés et collines par code |
| MA03 | Décors du Marais | 8 | idem | idem | J2 | idem |
| MA04 | Décors des Crêtes | 8 | idem | idem | J3 | idem |
| MA05 | Décors de la Grotte (la lueur est ajoutée par code) | 8 | idem | idem | J4 | idem |
| MA06 | Clairière (2 plans + sol) + champignon-arbre | 4 | idem | idem | J5 | idem |
| MA07 | Ambiances en boucle (pré, marais, crêtes, grotte) | 4 | Pixabay → Freesound CC0 (identifiant noté) → synthèse par Claude | ✅ ; ⚠️ Freesound CC0 seulement | J7 | Bruit filtré par code |
| MA08 | Musiques : 4 boucles de biome, lancer du jour, fin, jingle de porte | 7 | ACE-Step 1.5 en local (MIT) → acemusic.ai, **modèle ACE-Step v1.5 uniquement** → Stable Audio web | ✅ / ✅ sous condition de modèle / ✅ | J1 (Pré, jingle), puis J8 | Silence |
| MA09 | Police (1 famille, 2 graisses, accents FR) | 1 | Google Fonts (Baloo 2 ou Fredoka) | ✅ OFL, licence jointe | J1 | Police système |
| MA10 | Illustration clé de la vignette (si le montage de captures ne suffit pas) | 1 (hors des 139) | ChatGPT images | ✅ | J9 | Montage de captures |
| MA11 | Détourage des images reçues | selon lots | rembg avec `-m u2net` ou `-m birefnet-general` | ⚠️ le modèle par défaut de rembg est interdit | à chaque lot | — |

Total relayé : **36 images de décor** (+ 1 illustration facultative), 4 ambiances, 7 musiques. Aucun agrandissement par IA : Upscayl est retiré, la licence de ses modèles n'étant pas vérifiée dans `OUTILS.md` ; les décors sont demandés directement à la bonne taille.

**Outils interdits pour tout asset final** (`OUTILS.md`) : Suno, Udio, ElevenLabs, Recraft, Microsoft Designer, Tripo, Kimi, Copilot ; Gemini images et Bing en maquette seulement ; bibliothèque Canva.

**Règles communes aux missions d'image**
- Une mission = un lot (un biome), avec le gabarit DA-6, l'image de référence `maquettes/B_contours_epais.png` et la palette du biome ; même outil pour tous les lots de décor.
- PNG, fond uni contrasté, sans texte, sans logo, sans personnage ni style d'une œuvre existante, aucune forme ronde rouge (GDD 5.5).
- À rapporter avec chaque fichier : outil, offre, date, invite exacte. Sinon, l'asset n'entre pas dans `public/assets`.
- Un lot refusé ne bloque rien : le substitut reste.

**Autres relais (hors assets)**

| Besoin | Jalon | Bloquant ? |
|---|---|---|
| Essai sur 2 téléphones dont un iPhone | J0, J1, J8 | J8 seulement |
| Page itch.io privée (compte de l'utilisateur) | J1 | Non (repli : essai local) |
| 5 testeurs sur le Pré | J1 | Oui pour la validation n°3 |
| 5 à 10 testeurs sur le jeu entier | J7 | Oui pour clore J7 |
| Contrôle des marques déposées | J9 | Oui avant le passage en public |
| Publication de la page | J9 | Oui |

---

## 6. Questions ouvertes du GDD (section 15) : où elles se tranchent

| Question | Jalon |
|---|---|
| 1 Puissance ne vaut rien [SIM] | Décision de direction avant J1-1 ; sinon gardée à 3 niveaux et mesurée en J1 |
| 2 Viser ne rapporte rien [SIM] | J1 (testeurs), J7 |
| 3 Vitesse horizontale 9 m/s | J0 (ressenti), J1 |
| 4 Fenêtre du rebond parfait 0,10 s au doigt | J0 (téléphone), J1 |
| 5 Portrait : dézoom jusqu'à 36 m | J0 |
| 6 Aucun battement avant le premier achat | J1 |
| 7 Première fusion forcée | J1 |
| 8 Boutique vidée avant la fin | J4 (robot), J7 |
| 9 Lecture de la cible « temps sans achat » | Décision de direction avant J4-5 |
| 10 Séries sans record | J1, J7 |
| 11 Deux détails de disposition | J2-3, J4-2 |
| 12 `localStorage` effacé, export par code | J1-16 |
| 13 Rechargement en plein vol | J1 (testeurs) |
| 14 Toucher n'importe où en vol | J1 |
| 15 Objectif Bulles | J1, J7 |
| 16 Titre | **Tranché (15/12/2026)** : Boingarden ; marques déposées en J9-8 |

---

## 7. Liste de coupes, dans l'ordre

Si le projet déborde, on coupe dans cet ordre, de haut en bas, une ligne à la fois, en notant la coupe dans `IDEES_PLUS_TARD.md`. Gains en taille relative (VDT).

| Ordre | Coupe | Gain | Jalon touché |
|---|---|---|---|
| 1 | Musique du lancer du jour : reprendre la boucle du biome du jour | 1 musique | J6 |
| 2 | Succès : 20 → 10 (garder premier champignon, première fusion, premier rebond parfait, portes, fin) | 10 icônes, 10 tests | J7 |
| 3 | Expressions de la graine : 6 → 3 (neutre, plissée, sonnée) | 3 images, animations | J1, J7 |
| 4 | Effets secondaires du GDD 10 : séries de rebonds, plantation à côté, adoption, vent directionnel → effets génériques | ~5 sons, ~4 effets | J7 |
| 5 | Parallaxe : 3 plans → 2 par biome | 4 décors + 1 plan de Clairière | J2 à J5 |
| 6 | Panorama de fin → 4 vues fixes des jardins + bilan | ~½ S | J5 |
| 7 | Historique et série du lancer du jour → meilleur score du jour seulement | ~½ S | J6 |
| 8 | (retiré : le lancer du jour est la principale raison de revenir, GDD D9 ; il ne se coupe pas) | — | — |
| 9 | Un biome (dernier recours) : la durée cible D3 ne tient plus | S + re-simulation | J3 ou J4 — **décision de direction** |

**Jamais coupé** : première minute (GDD 2), rebond parfait, essai consommé au lâcher, tailles minimales en portrait, accessibilité du GDD 12 (effets réduits, visée par touchers, clavier), FR et EN, sauvegarde robuste, licences.

---

## 8. Risques transverses

| Risque | Parade |
|---|---|
| Le plaisir humain contredit le simulateur | Validation n°3 sur le seul biome 1 avant tout autre contenu |
| Un asset externe en retard ou refusé | Substituts (section 3) ; rien de bloquant avant J8 ; 36 images seulement en relais |
| Licence d'un outil qui change | Vérification le jour de la génération, preuve notée, substitut par code |
| Incohérence de style entre lots | Référence `maquettes/B_contours_epais.png` ; un seul outil pour les décors ; un lot par biome |
| Dérive entre GDD, architecture, simulateur Python et code | Liste close (section 2) ; vols pas à pas (J0-7) ; contre-vérification des robots à chaque jalon de biome ; le Python est archivé après J4, puis `src/sim` est la seule source |
| Périmètre qui grossit | Tout ajout va dans `IDEES_PLUS_TARD.md` ; liste de coupes (section 7) |
| Conteneur éphémère | Commit et envoi à chaque fin de tâche verte, quand l'utilisateur l'autorise ; `PROJECT_STATE.md` tenu à jour |
