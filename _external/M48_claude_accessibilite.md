# M48 — Claude.ai : accessibilité d'un jeu à une touche (reçue 16/12/2026) — résumé, données externes
Top 3 (pèsent plus que tout le reste) :
1. Ne jamais punir deux fois un toucher : un toucher dans les ~250 ms avant un contact prévu = tentative de parfait, pas un coup d'ailes.
   Chez nous : fenêtre parfait 0,1 s + « bon » 0,08 s si série ; au-delà, un toucher devient un battement. À évaluer avec les robots.
2. Dater le toucher au moment réel (FAIT chez nous : event.timeStamp) + écran de calage de la latence par appareil.
4. Aides au timing : signal d'approche (anneau qui se resserre), tolérance ×1,5/×2/×3, vitesse du jeu 60–100 % (sim intacte),
   ralenti d'approche, « maintenir pour rebondir », parfait automatique. Tempo s'ajoute ; plafond ~250 ms. Les aides ne bloquent rien.
Autres : visée en 2 touchers ; toute entrée déclenche l'action (Espace, Entrée, manette) ; jamais l'info par la couleur seule ;
contraste ≥ 3:1 objets / 4,5:1 texte ; texte ≥ 16 px, boutons ≥ 44 px ; ≤ 3 flashs/s ; prefers-reduced-motion ; jouable sans son ;
pause partout ; 1 jour de grâce par semaine (déjà en place) ; menu « Rythme & confort » (jamais « mode facile »),
phrase « Chacun son tempo. Ces réglages changent la sensation, pas la récompense. » ; une seule suggestion discrète si
le joueur rate 8 parfaits sur 10 dans les 3 premières minutes.
Tests gratuits : émulation daltonisme (Playwright, Emulation.setEmulatedVisionDeficiency), niveaux de gris, contraste,
reducedMotion, flashs (ffmpeg + luminance), partie muette, une main, robots σ × latence × aide en CI.
