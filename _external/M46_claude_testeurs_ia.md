# M46 — Claude.ai : testeurs IA et réglage automatique (reçue 16/12/2026) — résumé, données externes
Références clés : Isaksen et al. FDG 2015 (jeu à une touche, erreur de timing gaussienne, courbes de survie) ; Roohi et al. CHI PLAY 2020
(les robots prédisent mal sans calibration) ; Khajah et al. CHI 2016 (optimisation bayésienne) ; MAP-Elites / pyribs ; CMA-ES / pycma ;
Yannakakis & Togelius 2018 (gameaibook.org). L'apprentissage par renforcement n'est pas prioritaire pour nous.
Robot humain proposé : écart de toucher e ~ (1−λ)·N(μ, σ) + λ·U(±300 ms), σ 25–60 ms, μ +30 à +100 ms (retard appareil), λ 2–5 % ;
tir : angle σ 2–5°, force 5–10 % ; choix en softmax ; apprentissage σ(n) = σ∞ + (σ0−σ∞)·n^−α ; agacement après k échecs ;
abandon de session par modèle de survie. Calibration : replays (graine + entrées) exportés par 15–30 testeurs, ajustement μ, σ, λ.
Réglage : sensibilité (SALib) puis Optuna ; MÊMES graines pour chaque réglage ; garder des profils de robots jamais utilisés au réglage.
Cibles proposées : médiane de fin 40–50 min (p10 > 30, p90 < 70), un achat toutes les 3–5 min, < 15 % de lancers frustrants,
≥ 1 parfait dans la 1re minute pour 90 % des débutants.
Lancers du jour : générer des centaines de graines, filtrer (robot moyen correct 40–85 %), score « intéressant » (le talent paie,
progrès entre l'essai 1 et 5, plusieurs routes), liste embarquée. Vérifier le score contre 20 notes humaines.
Étape 1 conseillée : mesurer les pas/s et la parité Python/TS (déjà couverte chez nous par tests/unit/vols-python.test.ts),
puis le robot humain v1 avec graines communes.
