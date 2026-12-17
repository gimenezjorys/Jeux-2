# PROJECT_STATE

Dernière mise à jour : 17/12/2026 (soir) — Images M65 (collines d'hiver Marais, Crêtes, Grotte) et M66 (icône Patins) intégrées ; critiques M67 (ChatGPT + Claude) : glace des champignons gelés bien plus visible, dégel avec arrêt sur image et éclats, textes de la règle et des Patins clarifiés (_external/M67_critiques_acte2.md). Reste de M67 : compteur et icône du relais, taille du bandeau en portrait, décor qui se réchauffe par relais. Avant (17/12) — Hiver : plus de bouffées de spores dans le ciel (aucune spore à gagner en hiver), pastille du relais compacte en portrait ; page itch (brouillon) avec l'acte 2, la Friche et une capture d'hiver. Avant (16/12, nuit, 8) — Acte 2 complet : 4 biomes d'hiver enchaînés (Pré, Marais gelé, Crêtes enneigées, Grotte de givre), Patins au 1er Printemps (glace moins freinante), combo de dégel (3 parfaits sur glace de suite font fondre les voisins), cœur souvenir au Printemps, musique d'hiver ; collines d'hiver du Pré (M64) intégrées. Robots : acte 2 en 37–44 min. Missions M65 (collines d'hiver des 3 autres biomes), M66 (icône Patins), M67 (critique à froid) envoyées (MISSIONS_LOT15.md). Avant (nuit, 7) — Hiver : le bandeau de résultat apprend la règle (chapeaux dégelés ×n ; « Glissé ! Un parfait fait fondre la glace » ou « Dégel ! Un de plus pour le relais ») et une petite gerbe de givre marque chaque glissade. Mission M64 préparée (collines d'hiver, ChatGPT, MISSIONS_LOT14.md). Avant (nuit, 6) — Acte 2 Hiver dans la campagne : « Pré d'hiver » ouvert sur la carte après la Clairière. Ton jardin du Pré y est copié gelé (l'aventure ne change pas) : sur la glace la graine glisse (rebond ×0,55, élan ×1,08), un parfait (fenêtre ×0,8) fait fondre le chapeau ; chaque relais se rallume après N dégels devant le lance-pierre ; porte fermée tant que les relais dorment ; la porte = Printemps, tout refleurit. Pas de spores ni boutique (mode à part comme la Friche). Testé : unitaires, e2e Hiver, captures 2 tailles. Pas encore testé par un humain. Avant (nuit, 5) — Hiver : M62 et M63 reçues, mesurées avec les robots (ETUDE_HIVER.md, tools/etude_hiver.py). Retenu pour le prototype : glace qui fait glisser, parfait qui dégèle, relais rallumés après N dégels ; ~11 min par biome. En attente : choix acte 2 ou « Friche givrée » d'abord. Avant (nuit, 4) : Livraison 5 non faite : le robot débutant ne bute jamais (au plus 1 lancer de suite sans progrès). Sauvage du relais sur la place d'un spécial : décalé au bord au lieu de disparaître (SIM_VERSION 11). Hiver : étude M62/M63 préparée (MISSIONS_LOT13.md) avant le prototype. Avant (nuit, 3) : Retour joueur : les bouffées d'un arc allumé ne sont plus données d'office (rayon de ramassage +0,8 m, le halo montre la vraie zone ; SIM_VERSION 10) ; l'aide à la visée garde son chapeau (ne tremble plus entre deux). Avant : Tempo et Chapeau large refaits : Tempo renforce chaque parfait, Chapeau large +6 %/niveau, prix ×1,25, biomes ×1,21 (SIM_VERSION 9) ; toutes les améliorations valent +5 à +15 % ; icône Foulée M61 intégrée. Avant : M59 dans le jeu : nouvelle amélioration Foulée (plafond de vitesse 9 → 18 m/s), la série de parfaits relève ce plafond, battement 8, biomes ×1,15 (SIM_VERSION 8) ; robots : moyen 74 min, grands sauts +45 % ; icône Foulée dessinée en attendant M61. Avant : retours du 16/12 traités : souche, cran de visée, traînées aimantées, pétales de la Friche ; étude M59 des améliorations envoyée aux IA. Avant : livraison 4 (Friche) faite. Avant : 15/12/2026 (soir) — Phase 5 : jeu complet de A à Z, art illustré des 4 biomes et des 20 succès intégré, couche rétention faite (bandeau « raté de peu », spores en vol, jour ouvert au relais, série avec jour pardonné, code de sauvegarde) ; lien : https://claude.ai/artifact/99HWkSZTV7rbTB6dQaTo2B. M28 (critique des vraies captures) intégrée : lisibilité revue.

## Où on en est
- Phase 0 : environnement vérifié, outils gratuits et licences vérifiés (`OUTILS.md`), dossiers `_inbox/` et `_external/` créés, lot 1 de missions envoyé (`MISSIONS.md`).
- Phase 1 : `AUDIT_MARCHE.md` v1 rédigé (recherche de Claude + M01, M02, M04). M03, M05, M06 intégrés : audit v2, phase 1 terminée. Phase 2 : génération des concepts lancée en parallèle.

## Environnement (testé le 14/12/2026)
- Session Claude Code dans un conteneur cloud (pas le PC de l'utilisateur), éphémère : tout ce qui compte est commité et poussé sur la branche `claude/determined-wright-kdzgie`.
- Présents : Node 22, npm/pnpm/bun, Python 3.13 (Pillow, numpy), ffmpeg, ImageMagick 6, Chromium + Playwright (WebGL2 OK en headless), git, gh.
- Absents : Godot, sox. Réseau filtré (registres de paquets et GitHub autorisés ; recherche web via l'outil de recherche connecté).
- npm : phaser 4.3.0, vite 8.4.3, typescript 7.0.2 disponibles.
- Échange de fichiers : l'utilisateur dépose dans `_inbox/` via GitHub (branche ci-dessus) ou en pièce jointe dans la conversation.

## Décisions
- Cadrage validé par l'utilisateur (14/12/2026) : web (ordinateur + mobile navigateur), itch.io puis CrazyGames ; gratuit à jouer, monétisation possible plus tard → licences commerciales exigées ; FR + EN ; pas d'horreur/gore ni jeu d'argent ; grand public 12+, parties de 2 à 10 min ; utilisateur disponible sans limite (lots de missions enchaînés dès que possible) ; PC avec carte graphique dédiée (≥ 4 Go VRAM) → ACE-Step en local possible pour la musique.
- Par défaut tant que non tranché : tout asset final doit autoriser l'usage commercial.
- Outils écartés pour les assets finaux : Suno, Udio, ElevenLabs, Recraft, Microsoft Designer, Tripo, Kimi, Copilot (licences gratuites non commerciales). Gemini images et Bing : maquettes seulement.

- Phase 2 : 20 concepts générés et critiqués en interne, 8 retenus dans `CONCEPTS.md`.

- Titre : « Ça Repousse » libre (itch.io + web, 15/12/2026) ; « Bounce Garden » sans homonyme exact mais voisins proches (Glow Bounce Garden, Bee Garden: Bounce & Bloom) → titre anglais à trancher, voir DIRECTION_ARTISTIQUE.md §6.

## Problèmes ouverts
- Aucun.

## Missions en attente
- Aucune.

## Règle de travail ajoutée par l'utilisateur (15/12/2026)
Chaque aspect du jeu, jusqu'au détail, est étudié et optimisé pour attirer et garder le plus de joueurs : sources, alternatives, critique adverse, mesure quand c'est possible, puis le meilleur choix. S'applique à : titre, vignette, description, tags, première minute, récompenses, équilibrage, sons, textes. Dans le respect des contraintes du projet (gratuit, licences, pas de mécanique de jeu d'argent, 12+).

## Règle de travail ajoutée par l'utilisateur (15/12/2026, 2)
Travail efficace : dimensionner chaque tâche à sa vraie difficulté, ne pas tourner en rond, ne pas consommer la limite d'usage pour rien. Les études lourdes (plusieurs agents) sont réservées aux décisions qui changent le jeu ; le reste se fait directement. Une tâche anormalement longue est arrêtée et redécoupée.


## J0 — prototype gris (15/12/2026)

| Élément | État |
|---|---|
| J0-1 squelette (Vite 8.4.3, TypeScript 7.0.2, Phaser 4.3.0, vitest, Biome, Playwright) | testé |
| J0-2 à J0-6 simulation pure (vol, rebond, rebond parfait, jardin, fusion, palier 4 plein, plafond 60, aide à la visée) | testé (vitest) |
| J0-7 32 vols du simulateur Python rejoués pas à pas en TypeScript | testé : mêmes événements aux mêmes ticks, positions à 1e-6 m |
| J0-8 scène grise, J0-9 entrées (tirer-lâcher, clavier, toucher daté), J0-10 montage haute densité et caméra | testé (fumées 1, 2, 6 sur paysage 1280×720 et portrait Pixel 7) |
| J0-11 sauvegarde simple `boingarden:A` | testé (fumée 3 : 10 lancers, relue après rechargement) |
| J0-12 crochet `?test=1` | testé ; panneau de réglage des valeurs : **prévu**, reporté (non nécessaire aux essais) |
| 10 lancers à la main, rebond parfait au doigt sur téléphone | **à faire par l'utilisateur** |

Correction du simulateur Python : la bulle n'était vérifiée que sur une partie de son rayon de capture (1,4 m au lieu de 1,85 m) ; corrigé, effet négligeable sur l'équilibrage.

## J1 — biome 1 complet (15/12/2026)

Testé : `npm run check` vert (99 tests unitaires, 22/22 Playwright en paysage et portrait : fumées 1 à 8, boutique, pause, relais, porte, captures). Partie complète jouée par robot de gestes jusqu'à la porte (lancer 70, relais au lancer 26). Build 447 Ko gzip (budget 520).

| Tâche | Statut |
|---|---|
| J1-1 à J1-6 économie, équipement, bulles, relais, porte, sauvegarde v2 + essai consommé au lâcher | testé |
| J1-7, J1-8 interface, mini-piste, boutique (4 cartes, Puissance retirée en v1.2b) | testé ; aperçu avant/après des cartes : **prévu** |
| J1-9 première minute sans texte | testé par captures ; à juger par l'utilisateur |
| J1-10, J1-11 vues style B, juice | testé (captures, test daltonien simulé) |
| J1-12 sons de synthèse | codé, sans erreur ; **non écouté** |
| J1-13 objectifs, J1-14 clavier/pause, J1-15 FR/EN | testé |
| J1-16 page itch.io privée | **prévu** |
| J1-17 mesures | exposées en `?test=1` ; export **prévu** |
| J1-18 robot TypeScript | **prévu** |

Corrigé après revue : graine dessinée derrière les chapeaux en vol + anneau de la vraie zone de contact quand elle est grossie ; champignons pas encore dessinés mais déjà en collision (pousse forcée dès la visée) ; pois 1 à 4 par palier + petit pois à la masse 4 (chaque fusion se voit) ; flèche de bord aussi en visée ; nombres ≥ 24 px.

Ouvert : info-bulle de la boutique en texte dans la première minute (GDD 2 contre GDD 11, à trancher) ; Chapeau large (+3 %) presque invisible → aperçu avant/après à faire ; sauvages « après le lancer k » comptés sur le total des lancers (à corriger avant le biome 2) ; police Baloo 2/Fredoka non embarquée (MA09) ; iPhone/Safari non essayés.

## Retours du 1er essai joueur (15/12/2026)

Traités, testés automatiquement (109 tests unitaires, 32/32 e2e) : musique générative d'aventure à la place de l'ambiance, son de visée doux, passe anti-agression ; anneau de timing du rebond parfait (doré = toucher maintenant marche, décalé du retard d'entrée), ralenti + main + indices, aides qui restent tant que le joueur n'a pas réussi ; coups d'ailes enseignés après l'achat ; boutique avec effets chiffrés, aperçu, cartes verrouillées visibles ; son de vol coupé en pause.
Non vérifié : écoute réelle (aucune sortie audio ici), vrai téléphone. Ouvert : fuite éventuelle de nœuds audio sur longue session (non mesurée) ; musique composée si la générative ne convainc pas.

## Boutique refaite + icônes illustrées (15/12/2026)
- Testé : boutique en lignes fixes (icône / textes / bouton prix), 1 colonne au téléphone, 2 en paysage ; style « en relief » de la maquette M15 ; pastilles de niveau ; barre de progression vers le prix ; gros bouton « Relancer ! ». Captures 355×770, 360×640, 1280×720 regardées.
- Testé : petites corrections (soleil hors du HUD, jauge de visée dans la terre, bandeau de résultat avec gros bouton vert, objectifs plus lisibles, effacement en rouge dans la pause).
- Testé : icônes M16 (ChatGPT) dans la boutique, le compteur de spores, les prix, le bandeau et la porte ; repli automatique sur les icônes dessinées si une image manque. Licence : ASSETS.md.
- Études M11–M16 reçues et archivées dans _external/.
- Prévu : rebond parfait plus « juteux » (arrêt sur image court, éclair doré, vibration) ; graine illustrée en vol (l'image seed.png est prête) ; achats : rythme à vérifier (D4).

## Atelier graphique multi-IA, lot 4 (15/12/2026)
- Testé (captures 355×770 et 1280×720 + vérification complète) : HUD et panneaux en relief crème, couleurs plus vives, police Baloo 2 embarquée ; collines illustrées M17 en parallaxe (répétées en miroir) ; champignons M18 (chapeau calé sur le rayon de collision, pied étiré à la hauteur, pois de palier et contour visé dessinés par-dessus) ; graine M19 (5 expressions, tournée et écrasée par le code) ; icônes HUD M21.
- Repli : chaque image manquante laisse revenir le dessin par code.
- Écarts connus : la graine illustrée passe toujours devant les chapeaux (avant : derrière quand elle frôle un bord) ; une petite encoche dans la couche de collines lointaines ; le regard de la graine ne suit plus la trajectoire.
- M20 intégrée : lance-pierre illustré (élastique toujours dessiné par code), souche-porte avec halo doré, nuages en parallaxe lente, fleurs, herbe et buissons au sol. Le lance-pierre relais garde son dessin pendant qu'il sort de terre. Souche-porte non regardée en capture (couverte par le test e2e « relais et porte »).

## Rebond parfait plus juteux (15/12/2026)
- Codé et couvert par les tests (unitaires + e2e « rebond parfait ») : arrêt sur image 95 ms (au lieu de 40), éclair doré plein écran 220 ms, petite secousse, vibration 28 ms (téléphones qui la gèrent), double anneau et plus d'étincelles ; tintement qui monte d'un ton à chaque parfait d'affilée (3 fois au plus), puis une étincelle aiguë. « Effets réduits » : pas d'arrêt, pas de secousse, pas de vibration, éclair très léger.
- Non vu à l'œil : l'éclair (trop bref pour une capture) ; à juger en jouant.
- Mesure : le rendu illustré coûte ~15 % d'images/s sur la machine de test sans GPU (9,5 → 8 en portrait) ; délai de la fumée 7 porté à 60 s.

## J2 à J7 — le jeu complet (15/12/2026)
- **Testé** (unitaires + e2e paysage et portrait + captures regardées) :
  - J2 Marais : mares, nénuphars (gros chapeau mou), carte des biomes, écran de porte avec « biome suivant », retour au Pré, chaque biome garde son jardin.
  - J3 Crêtes : zones de vent au-dessus de 6 m (arrière qui pousse, de face qui freine), bandes et traits animés.
  - J4 Grotte : voûte basse avec passages hauts, la graine rebondit mollement sur la roche ; ciel sombre, cristaux, stalactites.
  - J5 Fin : porte de la Grotte → la Clairière, arbre-champignon qui pousse, bilan en 6 chiffres, Partager (presse-papiers), continuer à jouer.
  - J6 Lancer du jour (ouvert après la porte du Pré) : même jardin pour tous à la même date UTC (biome, sauvages, équipement imposé), 5 essais consommés au lâcher, jardin du jour gardé entre les essais et au rechargement, récompense unique au 5e essai (50 × M du biome le plus avancé), série de jours, bilan avec barres des derniers jours, compte à rebours, texte de partage `Boingarden #AAAAMMJJ · g1 — N m`. Pastille soleil sur le bouton carte quand le jour attend. Clé séparée `boingarden:jour`.
  - J7 : 20 succès permanents (GDD 9.2) vérifiés après chaque lancer et chaque achat, bandeau « Succès ! » (icône seule pendant la première minute, règle « aucun mot »), écran Records depuis la coupe de la carte (distance par biome, rebonds, parfaits, plus long vol, fin du jeu, jour et série).
- Vérification complète (`npm run check`) passée le 15/12/2026 ; seuls 2 tests avaient cassé (bandeau de succès avec des mots dans la première minute), corrigés et repassés.
- **Codé non testé en vrai** : la sensation du vent et de la voûte au doigt ; le lancer du jour sur deux appareils (même date → même jardin vérifié par tests unitaires seulement) ; le partage sur téléphone (presse-papiers refusé dans certaines iframes : rien n'est alors affiché comme copié).
- **Prévu** : art final des biomes 2 à 4, icônes de succès et de carte (lot 5, MISSIONS.md) ; page itch.io.

## Images du lot 5 + rétention (15/12/2026, soir)
- **Testé** (unitaires 138, e2e ciblés, captures 355×770 et 1280×720 regardées) :
  - M22-M26 intégrées : collines propres au Marais, aux Crêtes et à la Grotte (couche proche teintée pour rester derrière le jeu), médaillons de biome, carte, soleil du jour, coupe, 20 icônes de succès (voile + cadenas si non obtenu). Roche de voûte M24 écartée (pointes sous la ligne de collision).
  - Bandeau « raté de peu » : barre du biome, relais, porte, record, écart en mètres quand le lancer n'est pas un record.
  - Spores en vol : « +2×M » au point de chaque rebond, gain du lancer en direct dans la pastille de vol, tintement montant (une octave au plus, 80 ms d'écart minimum) ; rien de tout ça au lancer du jour (il ne paie pas de spores).
  - Lancer du jour ouvert dès le relais du Pré (avant : porte du Pré) ; un biome pas encore ouvert y est un aperçu avec sa règle.
  - Série du jour : un jour manqué isolé pardonné, au plus un tous les 7 jours joués, affiché (« jours pardonnés : n ») ; calculé depuis l'historique, rien de stocké. Partage : clé du jour + barre de 10 cases emoji (🚪 si porte) + série.
  - Code de sauvegarde (pause) : « Copier mon code » / « Coller un code » (presse-papiers, sinon boîte de saisie), confirmation avant de remplacer, alerte si le navigateur ne garde rien. Code `BG1.` + base64url de la sauvegarde (somme FNV) et du jour.
  - Revue indépendante (workflow, 3 angles + vérification adverse) : 3 bogues confirmés, corrigés.
- **Codé non testé en vrai** : coller un code sur téléphone (lecture du presse-papiers selon le navigateur) ; tintement en vol à l'oreille.
- **Critiques M27** reçues sur les planches et non sur le jeu : retenu ce qui était vérifiable (`_external/M27_critiques_planches_recues.md`).

## Lisibilité d'après M28 (15/12/2026, soir)
- **Testé** (`npm run check` complet : unitaires 140, e2e 40/40 ; captures 355×770 et 1280×720 regardées) :
  - Interface agrandie en paysage sur grand écran (×1 à ×1,3 selon la taille ; ×1,2 à 1280×720), jamais sur téléphone.
  - Noms sous les boutons du bas (Boutique, Carte, Pause) après la première minute.
  - Distance de la porte avec son unité (« 235 m »).
  - Carte : multiplicateur avec l'icône de spore ; biome fermé : « Passe la porte : <biome précédent> ».
  - Bilan du jour : date en toutes lettres, légende des barres (« tes derniers jours (m) »), bouton vert « Retour », soleil qui ne cache plus le titre.
- Écarté de M28 après vérification : l'explication des contrôles existe déjà (main animée à la visée, la capture était prise en vol) ; les noms des succès s'affichent déjà au toucher.
- **Prévu** : légende du panneau de résultat (champignon +N) si un joueur bute dessus.

## Revue M28 + préparation itch.io (15/12/2026, soir)
- **Testé** (`npm run check` complet : unitaires 140, e2e 40/40 ; captures regardées en 355×770, 740×360 et 1280×720) :
  - Revue indépendante des changements M28 (workflow, 2 angles + vérification adverse) : 5 problèmes confirmés, tous corrigés — indices et « Parfait ! » placés sous le vrai HUD agrandi, épaisseur du contour de texte suivant l'échelle, récompenses d'objectif qui ne se chevauchent plus (« +160 » + spore), bilan du jour resserré sur téléphone en paysage (sans historique).
  - Récompense d'objectif suivie de l'icône spore.
  - Bandeau d'arrivée dans un biome et bandeau de succès : glissent ensemble au lieu de laisser une boîte vide un instant.
  - Dossier `itch/` : 6 captures, GIF d'un vrai lancer, `npm run itch` (zip prêt à envoyer), marche à suivre dans ITCH_PAGE.md. Crochet de test `autoPerfect` (rebonds parfaits et battements automatiques, pour les captures seulement).
- Vignette M29 intégrée (`itch/vignette.png`, titre en Baloo 2). Page itch.io : tout est prêt.
- **Prévu** : mise en ligne en brouillon sur itch.io par l'utilisateur (ITCH_PAGE.md).

## Vagues 1 et 2 du plan « jeu complet » (15/12/2026) — artefact 1797375797-4ebb
- **Testé** (check complet : 163 unitaires, 40 e2e ; captures 355×770 et 1280×720 regardées) :
  série de parfaits (gain +0,05 par cran, poussée vers l'avant au centre/à l'avant du chapeau, chiffre + son qui monte ; depuis le fantôme : étoile sans « × », gamme pentatonique) ;
  palier « bon » (toucher manqué de peu = série gardée) ; référence Python identique sur 48 vols ;
  mise en page Pause / Boutique / HUD ; interface au kit M35 (panneaux bois, cartes, boutons, pastilles, piste, spore, interrupteur).
- **Codé non testé** : son du « bon » à l'écoute ; vrai téléphone.
- **Équilibrage** : fin du jeu 43,5 min (moyen) / 29,2 min (bon), un peu sous les cibles : à recaler avec la vague 3.
- **Prévu** : vague 3 (arcs de spores, spore dorée, goutte de rosée), puis 4, 5, 6 (GDD 17). Petits restes : curseur de volume du kit,
  rubans de titre, ligne « ici » de la carte au style du kit, Pause trop serrée sous 640×360 (revue).

## Vagues 3, 5, interface, fantôme + décisions des études M40-M51 (16/12/2026) — branche `integ`, pas encore publiée
- **Testé** (219 unitaires, e2e ciblés pause/porte/pétales ; captures 355×770, 1280×720 et 740×360 regardées) :
  - Fusion de la vague 3 (arcs de spores, spore dorée, goutte de rosée), de la vague 5 (pétales, Herbier, tenues),
    de l'interface (curseur de volume du kit, rubans, lignes de carte) et du fantôme (lancer précédent en pointillés,
    gamme des parfaits, arrêt sur image de 45 ms).
  - Décision 2 : « jours joués » (compteur qui ne baisse jamais) + série, dans les Records et le bilan du jour.
  - Décision 3 : ligne 🔒 dans la Pause (bouton cadenas dans l'en-tête sur écran bas) et écran « Tes données ».
  - Décision 5 : « Rythme & confort » (bouton de la Pause) : tolérance du parfait ×1 / ×1,5 / ×2 (plafond 0,25 s, jamais
    réduite), vitesse du jeu 100 / 80 / 60 % (horloge seulement, sim intacte), effets réduits ; choisis par le joueur,
    jamais ajustés en douce ; la tolérance du lâcher est gardée pour le rejeu d'un vol interrompu. ×1 = référence Python inchangée.
    Une seule bulle discrète « Trop rapide ? Essaie Rythme & confort › » si 8 parfaits sur 10 sont ratés dans les 3 premières
    minutes (jamais en défi du jour, jamais si le confort est déjà élargi).
  - M48 : 4 paliers de champignons distincts en daltonisme (deutéranopie, protanopie, tritanopie) et en niveaux de gris
    (taille + points du chapeau), vérifié par émulation Chromium.
  - Décision 7 : images en WebP (`tools/en_webp.py`) : build 8,5 → 3,4 Mo ; atlas inutiles pour l'instant.
  - M39 : cadre de sélection doré, barre continue du Chapeau large, Effacer en terracotta, textes ≥ 13 px.
  - Revues adverses : interface (fin en portrait court, ruban de la Carte, Records sur écran bas, glissé collé) et
    vague 3 (ciel décalé pendant le résultat) corrigés ; porte en deux colonnes quand la hauteur manque.
- Vague 4 fusionnée : marguerite (trampoline, garde la série), polypore incliné (après le relais), pissenlit (Pré, 200 m) ;
  série au contact partagée chapeaux / spéciaux (`streakAtContact`) ; SIM_VERSION et GEN_VERSION à 4.
- Décision 4 : un toucher dans la fenêtre du parfait + 80 ms avant un contact donne « bon », jamais une aile perdue, même
  sans série (robots : effet nul sur la durée). Goutte de rosée : un toucher juste après le contact qu'elle a sauvé la rend.
- Revue vague 3 : jamais 3 dorées dans 100 m (écart 58 m). Référence Python : le vent bornait vx trop tard après un lancer
  (bug ancien, révélé par le placement des dorées) ; les ciels de référence comparent maintenant la position et le pas de fin
  de chaque vol dans les 4 biomes (spéciaux et ciel compris).
- Revue vague 5 : ramassage des pétales à chaque pas (le test échouait en portrait), carte visible en vol pour l'envol du
  pétale, Herbier en 2 colonnes couché, son de refus sur une tenue verrouillée ; tous les pétales atteignables (robots :
  le plus rare, 18 m au Pré, 3 % des parties du robot moyen sans le viser, 53 % du bon).
- Revue fantôme : clé biome + place du lance-pierre, montré à partir du 3e lancer, jamais au lancer du jour ; GDD à jour.
- Bulle « Trop rapide ? Essaie Rythme & confort › » (M48), une seule fois.
- Prix : moitié haute ×1,2 (64 700 spores en tout) ; plus long temps sans achat p90 du moyen 5,6 → 3,1 min.
- e2e « Lancer du jour » : date figée par `page.clock` (échouait depuis le 16/12).
- Revue vague 4 : l'aide à la visée ne vise plus les spéciaux ; à côté d'un palier 4 plein, la plantation ne revient plus
  dans la zone d'un spécial ; les anciens jardins sont migrés au chargement ; marguerite du Marais à 26 m (elle couvrait
  la 1re mare) ; test de concordance des places TS / Python.
- Équilibrage après la revue (120 parties) : Ressort et Chapeau large rendus à +1 m/s et +3 % (ils ne valaient plus que +3 %) ;
  valeurs : Battements +25 %, Chapeau large +9,6 %, Ressort +7,3 %, Tempo +2,3 %. Fin : moyen 41,0 min, bon 26,8 min
  (**sous les cibles 45 / 30 min** : choix assumé, les prix ne rallongent presque pas ; leviers notés en GDD 6.2).
- Check complet vert (typecheck, lint, 252 tests unitaires, build, 44 e2e) ; captures 355×770 et 1280×720 regardées ;
  page jouable republiée (16/12/2026). Le lien `node_modules` commité par erreur pendant une fusion est retiré.
- Retour après une partie complète (16/12) : « super bien mais super court ». Corrigé : barre de progression refaite
  (rainure remplie, relais, record, médaillon du biome suivant), icônes de la boutique dans leur carte. Lot 11 de missions
  (MISSIONS_LOT11.md) : allonger le jeu 3 à 5 fois (niveaux à plusieurs checkpoints, moteur de niveaux, aide discrète honnête
  au joueur bloqué, économie), et icônes (spore, objectifs) — ces icônes attendent M57.
- **Testé (16/12, d709f61)** : icônes M57 intégrées (spore-pièce dans tout le HUD et la boutique, 6 objectifs illustrés, relais lance-pierre grisé tant qu'éteint, record fanion étoilé) ; check complet vert (44 e2e) ; page jouable republiée (1797412329-ad8b). M53, M54, M55 reçus, résumés dans _external/M53-M55_synthese.md.
- **Testé (16/12) — livraison 1 de l'allongement** (PLAN_ALLONGEMENT.md, validée par « Comptinue ») : biomes deux fois plus longs
  (470 / 580 / 600 / 490 m, le 2e tronçon répète le 1er), 3 relais par biome à 25/50/75 %, gains × 0,55 avec la distance
  ramenée à la longueur d'origine (porte non réduite), boutique inchangée, 100 champignons max par biome. Sauvegardes
  anciennes reprises (relais allumé → 1er relais). Lancer du jour inchangé. Robots (60 parties) : fin moyen 83,9 min
  (avant 41), bon 55,1 (avant 27), débutant 113,5 min, 20/20 finies. Effet connu : plus long temps sans achat p90 du moyen
  6,1 min (avant 3,1), surtout en Grotte — la livraison 3 ajoute une ligne de boutique. Check complet vert (252 unitaires,
  44 e2e) ; captures 355×770 et 1280×720 regardées (3 relais sur la barre et la mini-piste).
- **Testé (16/12) — livraison 2, une variante par biome dans la seconde moitié** (GDD 7, tableau des variantes) :
  pissenlits en chaîne (Pré), nénuphar en fleur sur un parfait (Marais), courants ascendants (Crêtes), plaques de cristal
  qui rendent un battement (Grotte). Proposition critiquée par 2 agents : 3 idées sur 4 remplacées. Miroir Python et
  nouvelle référence tests/fixtures/variantes-python.json (40 vols pas à pas, 8 par biome où la variante sert, contrôlée
  par mutation). Robots (60 parties) : moyen 82,6 min, bon 53,4, débutant 110 (20/20). Captures 355×770 et 1280×720
  regardées. Un défaut trouvé et corrigé : seul le 1er pissenlit d'un biome était dessiné. SIM_VERSION 6 ; jardin du
  jour inchangé (GEN_VERSION 4). Revue du diff : zones interdites qui se chevauchaient (pissenlit 390 / polypore 395)
  fusionnées en TS et en Python, bouton du nénuphar qui flottait avant la pousse ; corrigés, test de non-régression.
- **Testé (16/12) — livraison 3, le Plongeon** (GDD 6.2) : 5e ligne de boutique, 3 niveaux (900 / 1 900 / 3 000, formule M56),
  ouverte à partir du Marais. En vol, le toucher qui était ignoré (aile déjà prise dans ce saut, ou plus d'aile) fait piquer
  la graine (10 / 12,5 / 15 m/s), une fois par saut, jamais juste avant ni juste après un contact. Les 4 améliorations d'origine et le
  lancer du jour sont inchangés (SIM_VERSION reste 6 : aucun vol sans plongeon ne change). Miroir Python et politique du
  robot (plonger pour se poser sur un chapeau qu'il dépasserait) ; nouvelle référence tests/fixtures/plongeon-python.json
  (40 vols pas à pas, contrôlée par mutation). Robots (40 parties) : moyen 77,9 min (avant 82,6), bon 52,8, débutant 107,3
  (20/20) ; valeur du Plongeon +7,4 % ; plus long temps sans achat p90 du moyen 4,9 min (avant 6,1), la boutique n'est
  plus vidée avant la fin. Revue du diff : un toucher de rythme en retard devenait un plongeon, et le test e2e de la
  boutique attendait 4 lignes ; corrigés (règle ajoutée en TS, Python et référence, contrôlée par mutation). Boutique : 1 colonne de 5 cartes en portrait, 2 colonnes en paysage avec « Relancer » dans la
  6e case (vérifié en 355×770, 1280×720 et 740×360). Icône dessinée par le code en attendant M58. Check complet vert
  (342 unitaires, 44 e2e) ; page jouable republiée (1797422232-0907).
- **Testé (16/12) — livraison 4, la Friche** (GDD 8.3) : mode sans fin ouvert après la Grotte (bouton graine de la Clairière
  sur la carte, bouton « Friche » de l'écran de fin). Parcelles générées (sac des 4 biomes, 8 à 12 sauvages, écart ≤ 14 m),
  réserve de 12 graines (+4/+3/+2 par porte, plafond 15), record « 🚪 portes · mètres » sur la carte, au bilan et dans les
  Records ; aucune spore. Réglage par robots (`tools/sim_friche.py`, export de 400 parties de 30 parcelles) : moyen ≈ 7
  parcelles en ≈ 16 min, débutant ≈ 3, bon ≈ 11. Jardin du jour figé par un test d'empreinte (60 dates). Fumée navigateur et
  e2e (entrée, porte → parcelle suivante, rechargement en cours de partie, bilan, record, retour sans spores) ; captures
  355×770 et 1280×720 regardées, 3 défauts corrigés (texte sous le bouton de la carte, sous-titre d'arrivée trop long,
  « 1 doors »). Check complet vert (351 unitaires, 46 e2e) ; page jouable republiée avec l'icône M58 (1797425267-e932).
- **Testé (16/12, soir) — retours du joueur** : (1) **souche** posée au sol avec une vraie collision (dessus plat, rebond
  compté), SIM_VERSION 7, références Python régénérées, robots inchangés (moyen 76,1 min, bon 52,0, débutant 107,2) ;
  (2) **cran de visée** : en tirant près du tir précédent, la visée s'y accroche (déclic, vibration, élastique et pastille
  dorés), on s'en dégage en tirant plus loin (pas pendant l'aide des 3 premiers lancers ni au lancer du jour) ;
  (3) **traînées dorées** : un parfait sur le chapeau de départ d'un arc l'aimante, ses bouffées viennent à la graine ;
  arc complet = +8 bouffées, arpège et étoile. Arcs finis 2,6 % → 28,7 % (robot moyen), 2,1 % → 9,4 % (débutant), durée
  inchangée ; (4) **pétales de la Friche** (accord donné) : 5 pétales hauts aux parcelles 2/4/6/8/10, rangée Friche dans
  l'Herbier, traînée « herbes folles » à 25 (image provisoire, M60). Captures 355×770 et 1280×720 regardées. Check complet
  vert (358 unitaires, 46 e2e, après mise à jour du test qui comptait 4 traînées) ; page jouable republiée (1797432409-d9c2).
- **Prévu** : M59 (améliorations « qui se sentent », Claude + ChatGPT) puis prototype dans les robots ; M60 (image).
- **Codé, non testé par un humain** : la Friche au doigt (durée réelle d'une partie, envie de rejouer).
- **Codé, non testé par un humain** : le Plongeon au doigt (sensation, découverte par le seul texte de la carte).
- **Prévu** : 3 essais par de vrais joueurs sur les variantes et le Plongeon ; livraisons 4 à 6 de PLAN_ALLONGEMENT.md
  (aide seulement si prouvée, Hiver) ; coupes M43 et ordre de publication à trancher.

## M59 : améliorations qui se sentent (16/12/2026, nuit)
- Testé : balayage des leviers dans les robots (le plafond de vitesse horizontale est le seul levier décisif), prototype B, vérification complète 40 parties (ETUDE_AMELIORATIONS.md). Dans le jeu : Foulée (6 niveaux, boutique 6 lignes vue en 355×770 et 1280×720), plafond relevé par la série, battement 8, biomes ×1,15 ; vols de référence Python régénérés (SIM_VERSION 8), 358 tests unitaires verts, e2e complet lancé (8 échecs = anciennes longueurs et nombre de lignes, corrigés, relancés verts). Jardin du jour inchangé (GEN_VERSION 4).
- Codé non testé au doigt : la sensation en vol avec la Foulée au maximum (à faire jouer par l'utilisateur).
- Prévu : icône M61 (ChatGPT) ; revoir Tempo et Chapeau large, qui ne se sentent pas (−1 % et +1 %).

## Tempo et Chapeau large (16/12/2026, nuit, 2)
- Testé : études robots (ETUDE_AMELIORATIONS.md), vérification 40 parties, 358 tests unitaires, e2e complet (4 échecs = prix et longueurs, corrigés et relancés verts), captures boutique et grands chapeaux en 355×770 et 1280×720. Icône Foulée M61 (damier retiré, pastille verte) vue dans la boutique.
- Codé non testé au doigt : sensation de Tempo (parfaits plus forts) et des grands chapeaux.
- Note : après le 1er relais du Pré, un des 3 sauvages tombait sur la place du polypore et n'était pas planté. Corrigé (nuit, 4) : il pousse au bord de la zone.
