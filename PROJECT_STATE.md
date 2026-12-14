# PROJECT_STATE

Dernière mise à jour : 14/12/2026 — Phase 0 (cadrage), en attente des réponses de l'utilisateur.

## Où on en est
- Phase 0 : environnement vérifié, outils gratuits et licences vérifiés (`OUTILS.md`), dossiers `_inbox/` et `_external/` créés, lot 1 de missions envoyé (`MISSIONS.md`).
- Prochaine étape : réponses au cadrage + RETOUR M01–M04 → Phase 1 (audit de marché, recherche propre de Claude en parallèle).

## Environnement (testé le 14/12/2026)
- Session Claude Code dans un conteneur cloud (pas le PC de l'utilisateur), éphémère : tout ce qui compte est commité et poussé sur la branche `claude/determined-wright-kdzgie`.
- Présents : Node 22, npm/pnpm/bun, Python 3.13 (Pillow, numpy), ffmpeg, ImageMagick 6, Chromium + Playwright (WebGL2 OK en headless), git, gh.
- Absents : Godot, sox. Réseau filtré (registres de paquets et GitHub autorisés ; recherche web via l'outil de recherche connecté).
- npm : phaser 4.3.0, vite 8.4.3, typescript 7.0.2 disponibles.
- Échange de fichiers : l'utilisateur dépose dans `_inbox/` via GitHub (branche ci-dessus) ou en pièce jointe dans la conversation.

## Décisions
- En attente de validation : plateforme, monétisation, langues, temps disponible, goûts, public (défauts proposés dans le message de cadrage).
- Par défaut tant que non tranché : tout asset final doit autoriser l'usage commercial.
- Outils écartés pour les assets finaux : Suno, Udio, ElevenLabs, Recraft, Microsoft Designer, Tripo, Kimi, Copilot (licences gratuites non commerciales). Gemini images et Bing : maquettes seulement.

## Problèmes ouverts
- Aucun.

## Missions en attente
- M01 à M04 (voir `MISSIONS.md`).
