# Lots 9 et 10 — prompts pour Claude (claude.ai), 16/12/2026

**Mode d'emploi.** Une conversation neuve par mission. Colle d'abord le bloc CONTEXTE, puis le prompt de la mission, dans le **même message**. Si Claude propose la recherche web ou « Research », active-la. Rapporte-moi la réponse complète (copier-coller ou fichier).

## Bloc CONTEXTE (à coller au début de chaque mission)

```
CONTEXTE — je développe avec une IA un petit jeu web, voici ce qu'il faut savoir.
- Boingarden : jeu web mobile d'abord (portrait et paysage), Phaser 4 + TypeScript + Vite, sans serveur pour l'instant (sauvegarde locale + « code de sauvegarde » à copier). FR/EN. Public 12 ans et plus. Parties de 2 à 10 minutes. Gratuit ; peut-être monétisé plus tard. Publication prévue : itch.io puis CrazyGames.
- Boucle : on tire une graine au lance-pierre ; elle rebondit sur des champignons ; toucher l'écran juste avant le contact fait un « rebond parfait » (plus fort, rend un coup d'ailes) ; toucher en l'air = coup d'ailes (nombre limité). Là où la graine s'écrase, un champignon pousse : on construit sa propre route, persistante ; deux champignons proches fusionnent en plus gros (4 tailles).
- 4 biomes (Pré, Marais avec mares/nénuphars, Crêtes avec vent au-dessus de 6 m, Grotte avec plafond), un relais à mi-biome, une porte au bout, une fin (Clairière) vers 45 min de jeu. Monnaie unique : spores. 4 améliorations (Ailes, Chapeau large, Tempo = fenêtre du parfait, Ressort). Objectifs tournants, 20 succès, « lancer du jour » (même jardin pour tous, 5 essais, série de jours).
- Récent / en cours : série de parfaits qui pousse plus haut et plus loin ; palier « bon » (un toucher manqué de peu garde la série) ; arcs de spores dorées dans le ciel, spore dorée en zone risquée, goutte de rosée qui sauve une série ; marguerite trampoline, champignon incliné, pissenlit ; 20 pétales à collectionner qui débloquent chapeaux et traînées ; fantôme du lancer précédent.
- Technique : simulation déterministe à pas fixe (1/120 s) ; une copie en Python avec des « robots » joueurs (moyen, bon…) sert à l'équilibrage (temps de fin, rythme d'achat) ; tests unitaires + e2e Playwright.
- Contraintes absolues : outils et services 100 % gratuits (offres gratuites OK, jamais d'abonnement) ; licences propres (usage commercial) ; aucun contenu protégé ; pas de dark patterns ; développeur solo aidé par des IA.
Réponds en français. Sois concret, chiffré, critique ; signale ce qui est incertain et date tes sources quand tu en cites.
```

---

## M40 — Collecte des données de jeu (architecture gratuite + loi)

```
MISSION : je veux récupérer les données de chaque partie (événements de jeu) pour comprendre les joueurs et améliorer le jeu.
1. Liste des événements à collecter pour CE jeu (nom, champs, fréquence), en visant le strict utile : début/fin de lancer, distance, rebonds, parfaits, battements, achats, abandon, durée de session, biome, appareil (sans identifier la personne). Estime le volume par joueur et par jour.
2. Compare au moins 6 solutions GRATUITES pour collecter et stocker (ex. PostHog cloud gratuit, GameAnalytics, Supabase, Cloudflare Workers + D1/R2, Firebase Analytics, Plausible auto-hébergé, simple endpoint + fichier) : limites exactes de l'offre gratuite (avec date), ce qui se passe au dépassement, verrouillage, export des données brutes, poids du SDK, compatibilité itch.io (iframe) et CrazyGames.
3. Loi : RGPD + public 12+ (consentement des mineurs selon les pays de l'UE, âge de consentement numérique), loi californienne/COPPA si des moins de 13 ans peuvent jouer, ePrivacy/cookies, règles d'itch.io et de CrazyGames sur la collecte. Peut-on collecter des données ANONYMES sans consentement ? À quelles conditions exactes (pas d'identifiant persistant ? agrégation ?) ? Donne la solution la plus sûre juridiquement.
4. Recommande UNE architecture complète (schéma, code TypeScript minimal du client avec file d'attente hors ligne + envoi groupé, et du point de collecte), avec le texte court de l'écran d'information/consentement en FR et EN.
5. Risques et pièges (adblockers, iframes, quotas, sécurité, faux événements, coût caché).
```

## M41 — Directeur adaptatif (IA intégrée qui ajuste le jeu au joueur)

```
MISSION : concevoir un « directeur » intégré qui adapte chaque lancer et chaque niveau au joueur pour maximiser son plaisir, à partir de ce qu'il fait (et plus tard des données de tous les joueurs).
1. Leviers possibles dans CE jeu, classés par risque pour l'équité et la sensation : placement des arcs de spores et objets, espacement des champignons sauvages, choix des objectifs proposés, moment des récompenses, aide visuelle, difficulté des défis… Lesquels ne doivent JAMAIS bouger (physique, fenêtre du parfait, lancer du jour) et pourquoi.
2. Signaux à mesurer pour estimer l'état du joueur (frustration, ennui, flow) en temps réel : ratés consécutifs, temps entre lancers, abandon de série, achat, retours en arrière… Propose un modèle simple et explicable (score de frustration/ennui) avec seuils de départ.
3. Algorithmes par niveau de maturité : (a) règles fixes ; (b) bandits contextuels (Thompson, LinUCB) qui apprennent quels réglages gardent les joueurs ; (c) modèle de joueur appris sur les données agrégées ; (d) ce qu'un petit modèle embarqué (ou un LLM hors ligne qui analyse les données chaque semaine) pourrait apporter. Pour chacun : données nécessaires, risques, coût, ce qui tourne dans le navigateur sans serveur.
4. Comment utiliser notre simulation déterministe et nos robots Python pour PRÉ-entraîner et tester le directeur avant de le montrer à de vrais joueurs (joueurs simulés de profils différents).
5. Garde-fous : le joueur ne doit pas sentir de triche (exemples de directeurs détestés : élastique de Mario Kart), transparence, bouton pour désactiver, pas de lien avec l'argent.
6. Mesure du succès : métriques, tests A/B, durée, taille d'échantillon minimale réaliste pour un petit jeu.
7. Plan en 3 étapes avec pseudo-code TypeScript de l'étape 1.
```

## M42 — Chaîne d'analyse : des données aux décisions

```
MISSION : une fois les événements collectés, comment les transformer en décisions de design, seul et gratuitement ?
1. Les 15 analyses les plus utiles pour CE jeu (entonnoir de la 1re minute, rétention J1/J7 par cohorte, carte des points de chute par biome, temps entre achats, taux de parfaits par niveau de Tempo, abandons après une série cassée, etc.) : pour chacune, la question qu'elle tranche et la requête (SQL DuckDB) qui la calcule à partir d'une table d'événements que tu définis.
2. Outils gratuits pour le faire (DuckDB, notebooks Python, Metabase open source, Grafana, Evidence.dev, Observable…) : lequel choisir pour un développeur solo, et pourquoi.
3. Une boucle hebdomadaire assistée par IA : agrégats → rapport automatique → hypothèses → changement → test A/B → décision. Donne le format exact du résumé de données à donner à une IA (pour tenir dans un prompt) et le prompt d'analyse lui-même.
4. Tests A/B dans un jeu sans serveur de jeu : répartition stable, durée, significativité avec peu de joueurs (méthodes bayésiennes), pièges (effet nouveauté, saison).
5. Comment comparer les vrais joueurs à nos robots de simulation pour recalibrer les robots.
```

## M43 — Audit game design à froid

```
MISSION : audit honnête et sans complaisance du design décrit dans le contexte, comme un game designer senior de jeux mobiles casual.
1. Les 10 premières minutes : où un joueur décroche-t-il probablement, et pourquoi ? Que faut-il montrer, quand ?
2. La boucle « lancer → s'écraser → planter → relancer » : qu'est-ce qui la rend satisfaisante ou répétitive ? Que manque-t-il pour qu'on dise « encore un » ?
3. La fin à 45 min : que fait le joueur après ? Propose 5 options d'après-fin (mode sans fin, nouveau jeu+, défis, saisons…) avec leur coût et leur intérêt, et classe-les.
4. Rejouabilité, envie de revenir le lendemain : ce qui marche dans les jeux comparables (Tiny Wings, Burrito Bison, Learn to Fly, Alto, jeux CrazyGames à succès) et ce qu'on peut reprendre sans copier.
5. Les 5 risques de design les plus graves et une correction concrète pour chacun.
6. Ce qu'il faudrait SUPPRIMER ou simplifier.
```

## M44 — Publication : exigences des portails

```
MISSION : préparer la publication sur itch.io, CrazyGames, Poki et GameDistribution (et autres portails web pertinents en 2026).
1. Pour chaque portail : conditions d'acceptation (qualité, exclusivité, poids max, temps de chargement, mobile, langues), SDK obligatoire ou non (CrazyGames SDK v3, Poki SDK…), règles sur la pub, la sauvegarde (sauvegarde cloud fournie ?), la collecte de données, les achats ; partage des revenus ; délais de revue. Dates des sources.
2. Ordre de publication conseillé et pourquoi (exclusivités, « soft launch », métriques regardées par les portails).
3. Ce qui fait échouer une soumission le plus souvent.
4. Si monétisation plus tard : pubs récompensées (où les placer dans CE jeu sans casser le plaisir), estimation réaliste des revenus pour 1 000 / 10 000 / 100 000 parties par mois.
5. Checklist finale en cases à cocher avant soumission.
```

## M45 — Audit technique web mobile

```
MISSION : audit technique d'un jeu Phaser 4 + Vite mobile d'abord. Le paquet JS fait ~1,7 Mo (non minifié en gzip ~?) et ~5 Mo d'images PNG (environ 90 fichiers de 20 à 230 Ko), une police woff2.
1. Les 15 optimisations les plus rentables pour le chargement (taille, découpage, atlas de textures, WebP/AVIF vs PNG, compression, préchargement progressif, écran de chargement) avec gain estimé.
2. Performance sur téléphone d'entrée de gamme : pièges de Phaser 4 (WebGL, Graphics redessinés à chaque image, textes, NineSlice, particules), comment mesurer (outils gratuits), cibles (FPS, mémoire, batterie).
3. Hors ligne / PWA, reprise après mise en veille, perte de contexte WebGL, iframe des portails, audio sur iOS (déverrouillage), plein écran, zones sûres (encoche).
4. Robustesse de la sauvegarde locale (quota, navigation privée, effacement Safari après 7 jours) et options gratuites de sauvegarde en ligne.
5. Plan d'action ordonné (impact / effort).
```

---

## M46 — Testeurs IA et réglage automatique

```
MISSION : nous avons une simulation déterministe du jeu et des robots joueurs scriptés (moyen, bon, « dernier moment », « tir fixe »…) en Python pour l'équilibrage. Je veux aller beaucoup plus loin.
1. État de l'art (avec références) du « AI playtesting » et de l'équilibrage automatique : robots par apprentissage par renforcement, algorithmes évolutionnaires, MAP-Elites / qualité-diversité, modèles de joueurs humains, génération procédurale avec fonction de qualité.
2. Pour CE jeu : comment construire des robots qui jouent comme des humains (erreurs de timing réalistes, apprentissage au fil des parties, fatigue), et comment les calibrer sur de vraies données.
3. Réglage automatique : optimiser les paramètres (prix, placement des objets, longueur des biomes) pour atteindre des cibles (temps de fin, rythme d'achat, part de frustration) — méthodes (optimisation bayésienne, CMA-ES), pièges (sur-ajustement aux robots).
4. Génération de niveaux et de lancers du jour « intéressants » automatiquement : comment mesurer « intéressant ».
5. Architecture et plan en étapes, avec ce qui tourne gratuitement sur un ordinateur portable.
```

## M47 — Éthique et règles pour un public 12+

```
MISSION : je veux un jeu qui fait plaisir sans manipuler, pour un public dès 12 ans, avec collecte de données et adaptation au joueur.
1. Règles qui s'appliquent en 2026 (UE : RGPD art. 8, DSA pour mineurs, Code britannique « Age Appropriate Design », PEGI, lois sur les « loot boxes » selon les pays, règles des portails) et ce qu'elles interdisent ou imposent concrètement pour CE jeu.
2. Liste des dark patterns à éviter dans les jeux casual (FOMO, séries punitives, fausses raretés, pression sociale…), et pour chacun, la version honnête qui garde l'effet positif.
3. Une adaptation au joueur (difficulté, récompenses) peut-elle être une manipulation ? Où est la limite ? Proposition de charte courte du studio.
4. Ce qu'il faut afficher au joueur (information, options, effacer ses données) et le texte FR/EN.
```

## M48 — Accessibilité d'un jeu à une touche

```
MISSION : audit d'accessibilité pour CE jeu (une touche, timing, couleurs, sons, mobile).
1. Les 15 mesures les plus utiles (motricité, vision, daltonisme, audition, cognition, photosensibilité), chacune avec effort et effet, en s'appuyant sur les Game Accessibility Guidelines et Xbox Accessibility Guidelines.
2. Le timing du rebond parfait : options d'aide sans casser l'intérêt (fenêtre élargie, ralenti, assistance), et comment les présenter sans stigmatiser.
3. Tests gratuits à faire soi-même.
```

## M49 — Marché des jeux web 2026 + nouveaux concepts

```
MISSION : regard large, pour la suite du studio.
1. Quels genres de jeux web casual marchent le mieux en 2026 sur CrazyGames, Poki et les mini-jeux (Telegram, Discord, YouTube Playables) ? Chiffres et sources datées. Quelles niches sont mal servies ?
2. Ce qui fait le succès d'un jeu web aujourd'hui (temps avant le premier plaisir, sessions, partage, mises à jour).
3. Propose 10 concepts de jeux originaux qui réutilisent notre technique (simulation déterministe à pas fixe + robots d'équilibrage, physique de lancer/rebond, jardin persistant qui se construit, défi du jour partagé, interface mobile). Pour chacun : pitch en 2 phrases, boucle, pourquoi il marcherait, effort estimé pour un solo aidé d'IA, risque. Classe-les.
4. YouTube Playables et Telegram Mini Apps : exigences techniques et intérêt pour nous.
```

## M50 — Mode d'emploi d'un studio solo multi-IA

```
MISSION : je fais des jeux avec une IA de code (Claude Code) qui dirige le projet, et je relaie des demandes à d'autres IA (ChatGPT pour les images, Gemini, Grok, DeepSeek, Claude.ai pour les études et critiques). Je veux industrialiser pour faire le prochain jeu 3× plus vite et mieux.
1. Les étapes d'un projet de jeu web de A à Z, avec pour chacune quelle IA est la plus forte en 2026 (et gratuite), et ce qui doit rester humain.
2. Gabarit réutilisable : structure de dépôt, moteur commun (boucle, sauvegarde, i18n, interface, tests, outil de découpe d'images sur fond magenta, captures automatiques), documents types (GDD, état du projet, missions).
3. Comment obtenir des assets cohérents d'un générateur d'images (style de référence, planches, découpe, contrôle de licence).
4. Musique et sons gratuits et libres pour un usage commercial en 2026 : outils et licences.
5. Les erreurs qui font perdre le plus de temps dans ce genre de studio, et comment les éviter.
```

## M51 — Lancement et communauté sans budget

```
MISSION : faire connaître le jeu sans budget.
1. Plan de lancement sur 4 semaines (avant / jour J / après) : itch.io (devlog, tags, jams), Reddit (quels sous-forums, règles d'autopromotion), TikTok / YouTube Shorts / Instagram, Discord, presse et créateurs de contenu.
2. Les 10 meilleures idées de vidéos courtes pour CE jeu (accroche dans la 1re seconde, ce qu'on filme, durée), et comment produire bande-annonce et GIF gratuitement.
3. Recueillir les retours des joueurs (formulaire, Discord, analyses) et les transformer en mises à jour visibles.
4. Le « défi du jour » partagé comme moteur viral : comment le rendre partageable (format du texte/emoji, image), exemples qui ont marché (Wordle…).
```
