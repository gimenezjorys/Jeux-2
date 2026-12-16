# M50 — Claude.ai : mode d'emploi d'un studio solo multi-IA (reçue 16/12/2026) — résumé, données externes
- Étapes A→Z : IA produit / compare / critique, l'humain choisit, joue et assume. Même question à 2 IA puis critique par une 3e.
- Gabarit : src/core (boucle pas fixe, rng, save versionnée, i18n avec test d'égalité des clés, audio, layout, 5 composants ui,
  adaptateur plateforme local/itch/crazygames, crochets de test), src/sim pur, tools/cutout.py (distance Lab + despill du magenta),
  LICENCES.csv contrôlé par la CI, captures auto 3 formats × 2 langues.
- Assets : une image de référence figée, STYLE.md collé à chaque demande, planches 3×3, repassage dans la palette.
- Audio commercial gratuit : jsfxr/ChipTone, Kenney CC0, Freesound filtré CC0, BeepBox/Bosca Ceoil ; éviter MusicGen (NC), Suno/Udio gratuits.
- Erreurs coûteuses : contenu avant fun prouvé ; missions floues ; « marche sur PC » ; deux simulations TS + Python (→ robots en TS
  sur src/sim pour le prochain jeu ; chez nous le test vols-python limite le risque d'écart) ; perte de contexte ; rouvrir les décisions.
- Jalons du jeu 2 : prototype J3, tranche verticale J10, publiable J30 ; chronométrer Boingarden pour comparer.
Note : l'auteur rappelle que Claude Code n'est pas gratuit (abonnement de l'utilisateur, exception à assumer).
Son offre finale (« je peux créer le dépôt gabarit ») vient d'une autre conversation : non suivie, simple information.
