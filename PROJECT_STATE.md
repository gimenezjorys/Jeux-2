# PROJECT_STATE

Dernière mise à jour : 15/12/2026 — Phase 5 en cours : prototype gris J0 codé et testé (lien jouable privé : https://claude.ai/artifact/99HWkSZTV7rbTB6dQaTo2B). Reste de J0 : essais à la main (10 lancers, rebond parfait sur ordinateur et téléphone).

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
- Aucune. Comité de lecture complet (M07, M08, M09 intégrées). Recommandation : Ça Repousse (82/110). En attente de la validation n°1 de l'utilisateur.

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
