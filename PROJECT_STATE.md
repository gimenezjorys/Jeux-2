# PROJECT_STATE

Dernière mise à jour : 14/12/2026 — Phase 3 (conception) : révision v1.2 en cours après relecture critique ; validation n°2 obtenue le 15/12/2026 (style B + Grotte en C) ; étude du titre faite (ETUDE_TITRE.md) : titre choisi par l'utilisateur le 15/12/2026 : « Boingarden » (slogan FR « Ça repousse ! ») ; contrôle manuel des boutiques fait par l'utilisateur (M10, rien signalé) ; marques déposées non contrôlées. GDD, ARCHITECTURE et PLAN parlent encore de « Ça Repousse / Bounce Garden » : à aligner à la fin de la révision v1.2. Validation n°1 obtenue le 14/12/2026 : concept « Ça Repousse ».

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
