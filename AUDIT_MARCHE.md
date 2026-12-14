# AUDIT DE MARCHÉ — version 2 (14/12/2026)

Cible : jeu 2D web (ordinateur + mobile navigateur), gratuit, itch.io puis CrazyGames, 12+, parties de 2 à 10 min.

Sources : **C** = recherche de Claude (5 angles, chaque chiffre relu par un vérificateur, détail dans `_external/P1_recherche_claude.json`) · **G** = Gemini M02 · **K** = Grok M01 · **P** = Perplexity M04. **T** = ChatGPT M03 (publicités) · **V** = Gemini M05 (trailers) · **P6** = Perplexity M06 (vérification de 10 chiffres clés : 12 verdicts confirmés, 1 corrigé).
Fiabilité : « lu » = page source ouverte par un agent ; « est. » = estimation d'un tiers (AppMagic, Gamalytic) ; « 2de main » = chiffre cité par un article, non confirmé à la source.

## 1. Jeux de référence

| Jeu | Genre | Plateforme | Sortie | Signal de succès (source) | Boucle | Ce qui accroche | Faiblesse |
|---|---|---|---|---|---|---|---|
| Bills Must Be Paid | Incrémental actif court | Steam ; démo web | 07/2026 | 330 000 ventes en 20 j, 2 devs, 7 mois ; démo : 138 000 parties sur CrazyGames (HTMAG, lu — C) | Casser des tirelires en manche chronométrée, arbre d'améliorations, facture à payer sinon retour à zéro | Manche < 1 min qui achète toujours quelque chose ; l'échéance ajoute du risque | Cloné avant sa sortie ; jugé court |
| Sir, We Have an Orc Problem | Tower defense incrémental | Steam | 07/2026 | 200 000 ventes en 20 j, 2 devs, 4 mois (HTMAG, lu — C) | Défendre contre 10 000+ ennemis physiques, améliorations permanentes | Spectacle de masse, viral en vidéo courte avant la page Steam | Lourd pour un navigateur mobile |
| Scritchy Scratchy | Incrémental (cartes à gratter) | Steam, mobile, itch | 03/2026 | 650 000+ ventes, 3 M$+ fin 04/2026 (AppMagic, est. — C, G) | Gratter, améliorer, automatiser, prestige | Geste tactile + petites victoires constantes | Thème de jeu d'argent (hors cadre) |
| A Game About Digging A Hole | Incrémental « creuser » (3D) | Steam | 02/2025 | 1 M+ de ventes à 4,99 €, 1 dev, 3–4 semaines (GamesMarkt, lu — C, G) | Creuser, vendre, améliorer, creuser plus profond | Le titre est le pitch ; échelle d'améliorations finie | Très court |
| BALL x PIT | Casse-briques × survivors | Steam, consoles, mobile | 10/2025 | N°1 des jeux « idle » Steam 2025 en copies (AppMagic, lu) ; 2 M+ selon G | Balles qui ricochent, fusion de types, base entre les runs | Physique lisible en 1 s + découverte de builds | Gros budget de contenu |
| Slotbound | Auto-battler à machine à sous | Steam | 11/2026 | 200 000+ en 6 j, 1,33 M$, solo, code assisté par IA déclaré (GamesRadar, lu — C, G) | Tirer le levier pour invoquer des unités, objets qui truquent les chances | Récompense variable à chaque tirage | Thème de jeu d'argent (hors cadre) |
| CloverPit | Roguelite à quota | Steam | 09/2025 | 500 000 en 8 j (Game Developer, lu — C) | Atteindre un quota croissant, charmes qui cassent les maths | Structure Balatro en runs courts | Horreur + jeu d'argent (hors cadre) |
| Balatro | Deckbuilder de score | PC, consoles, mobile | 02/2024 | 1 M en moins d'un mois, solo (GameDiscoverCo, lu — C) | Battre un score cible, jokers multiplicateurs | Le joueur a le droit de « casser » le jeu | Imagerie de poker |
| Drunken Goddess Reflux | Roulette narrative | Steam | 12/2026 | 2 M en 4 jours à 4,99 $ (annonce du dev sur Steam, vérifié par Claude — K, P) | Duel de shots à risque contre une démone | Personnage mémorable + boucle à un verbe | Thème alcool, 12+ limite |
| How to Fish | Pêche physique coop | Steam | 08/2026 | Pic de 373 971 joueurs simultanés (SteamDB via article, 2de main — K, P) | Pêcher, lancer et tirer les poissons en l'air | Chaos physique « clipable » | Coop 3D (hors périmètre) |
| The King is Watching | Roguelite de gestion 2D | Web (prototype) puis Steam | 2023 → 2025 | 2 M+ de parties web puis 600 000+ ventes (blog GameMaker, lu — C) | Les bâtiments ne produisent que là où le roi regarde | Un seul twist lisible en 5 s | Le puzzle d'origine s'essoufflait sans roguelite |
| Stickman Hook | Balancier à un bouton | Poki, mobile | 2018+ | 574 M de parties sur Poki (Game Developer, 2de main — C ; top Poki selon P) | Appuyer pour s'accrocher, relâcher pour voler | Un doigt, niveaux de quelques secondes | Formule ancienne et clonée |
| Level Devil | Plateforme « piège » | Poki | 2023 | 4,4 M de votes Poki (lu) ; ~150 M de parties au 12/2024 selon le développeur (P6), solo sans code | Atteindre la porte pendant que le niveau vous trahit | La surprise fait rire à chaque mort | Chaque gag ne marche qu'une fois |
| Drive Mad | Conduite physique 2D | Poki | 2022 | 18,1 M de parties aux États-Unis sur 12 mois (page Poki, lu — C, P) | Deux boutons, franchir un niveau court sans se retourner | Échouer est drôle, redémarrage instantané | Beaucoup de niveaux faits main |
| Monkey Mart | Gestion arcade / idle | Poki | 2022 | 300 M de parties (2de main — C ; top 10 Poki selon P) | Récolter, remplir les rayons, embaucher, agrandir | Croissance visible, pas d'échec, sauvegarde | Tapis roulant de contenu |
| Space Waves | Arcade à un bouton | CrazyGames | 04/2024 | 6,1 M de votes, n°2 CrazyGames (page lue — C, P) | Maintenir pour monter, relâcher pour descendre | Réessai immédiat, % de progression à chaque mort | Dérivé assumé de Geometry Dash |
| Pixel Flow! | Puzzle de tri « convoyeur » | Mobile | 08/2025 | 31,3 M$ d'achats au T3 2026, n°1 du segment (AppMagic, lu — C, G) | Choisir quelle unité colorée part ensuite ; le plateau se résout seul | Une seule décision, très regardable | Cloné en masse ; difficulté réglée pour vendre |
| Block Blast! | Puzzle de blocs 8×8 | Mobile | 2022–23 | 17,9 M d'installations en 10/2026, n°3 mondial (AppMagic, lu — C) | Poser 3 formes, vider lignes et colonnes | Compris d'emblée, sans chrono | Aucune barrière : 2 000+ clones au S1 2026 |
| Arrows – Puzzle Escape | Puzzle d'ordre « tap-away » | Mobile | 08/2025 | N°1 mondial des téléchargements en 06/2026 (AppMagic, lu — C) | Toucher la flèche qui peut sortir, vider la grille | Zéro règle à apprendre | 871 jeux « arrow » en 2026 contre 86 en 2025 |
| Meowdoku | Déduction sur grille (thème chats) | Mobile | 04/2026 | 17,2 M de téléchargements en 10/2026 (AppMagic, lu — C) | Trouver les chats : un par ligne, colonne et zone | Règle en une phrase, idéal en quotidien | Exige un générateur de grilles solvables |
| enclose.horse | Puzzle quotidien d'optimisation | Web | 12/2025 | ~15 000 joueurs par jour, 2 devs (blog des devs, lu — C) | Une grille par jour, un seul essai, comparer son score | Rendez-vous quotidien + comparaison | Un puzzle par jour à produire |
| Minato | Démineur roguelike | Web (itch) | 11–12/2026 | 442 notes à 4,6/5, top web itch du mois (lu — C, P) | Démineur + modificateurs entre les grilles | Règles connues + variété de run | Signal d'enthousiastes, pas de volume |
| Is This Seat Taken? | Puzzle de contraintes cosy | Steam, Switch, mobile | 08/2025 | ~471 000 ventes, 97 % (Gamalytic, est. — C) | Placer chaque personnage selon ses manies | Contraintes drôles, pas de chrono | Niveaux faits main |
| Vampire Survivors | Survie à tir automatique | Né en HTML5 (Phaser) | 2021 | ~11,8 M de copies Steam (Gamalytic, est. — C) | Bouger seulement, choisir 1 amélioration sur 3 | Un seul contrôle, montées de niveau constantes | Genre saturé de clones |

## 2. Tendances fortes

| # | Tendance | Preuve | Confirmé par |
|---|---|---|---|
| 1 | **Incrémental court, actif et finissable** (manche de 30–90 s → monnaie → amélioration permanente). Meilleur rapport succès/effort pour 1–2 personnes, mais saturation en cours | 440 sorties en 2026 contre 161 en 2025 (incrementalgames.net) ; 57 % jouables en navigateur ; taux de succès Steam en légère baisse (3,05 % → 2,79 %) ; « la barre minimale monte » (HTMAG) | C, G, P (offre simulation/idle +4,5 points sur les portails) — 3 sources |
| 2 | **Une accroche à un seul verbe, comprise en 5 secondes**, souvent dans le titre (creuser, casser, gratter, vider) | A Game About Digging A Hole, Bills Must Be Paid, 10 Million Pixels ; louanges récurrentes sur X | C, G, K — 3 sources |
| 3 | **Sur les portails web, la simplicité gagne** : une entrée, redémarrage instantané, échec drôle | Hypercasual 78,8 % + puzzle 20,6 % des heures CrazyGames ; Blumgi : « mes jeux les plus simples rapportent le plus » ; Poki est passé à 50 % mobile | C, P — 2 sources |
| 4 | **Puzzles de tri, flux et ordre** : c'est là que vont les nouveaux joueurs mobiles ; le match-3 est fermé | ~600 M$ au S1 2026 pour tri/vis/blocs ; 6 des 10 premiers puzzles hybrid-casual du T3 2026 sont des « flow » | C, G — 2 sources |
| 5 | **Roguelites à synergies « qui cassent les maths »** en runs courts ; la variante « manipuler la chance » est la plus chaude | CloverPit, Slotbound, Scritchy Scratchy, Balatro, BALL x PIT | C, G — 2 sources |
| 6 | **Le web gratuit sert de banc d'essai** avant une version payante | The King is Watching (2 M de parties → 600 000 ventes) ; étude Poki : 62 % des joueurs web ont ensuite téléchargé ou acheté un jeu découvert ainsi | C, G, P — 3 sources |
| 7 | **Rejet du « slop IA » et clonage en quelques semaines** | Divulgation IA obligatoire sur r/incremental_games ; CrazyGames refuse clones et asset flips ; Slotbound (IA déclarée, 91 % d'avis positifs) montre que l'exécution prime | C, G, K — 3 sources |
| 8 | **Puzzle quotidien « même grille pour tous »** : ce qui perce le mieux sur le web gratuit hors portails | enclose.horse ~15 000 joueurs/jour ; Clues by Sam 50 000+/jour (post du créateur, confirmé P6) ; hackathon Reddit de 11/2026 dédié aux jeux quotidiens | C, P6 — 2 sources |

Hors périmètre malgré leur poids : coop « friendslop » (multijoueur temps réel), compagnons de bureau (pas du web), micro-horreur (refus), jeux .io (serveurs).

## 3. Mécaniques intemporelles
1. Manche courte → monnaie → amélioration permanente → manche meilleure (jeux Flash à améliorations → Bills Must Be Paid).
2. Choisir 1 amélioration sur 3 et empiler des synergies (Binding of Isaac → Balatro, Vampire Survivors).
3. Physique à une entrée avec échec drôle et redémarrage instantané (corde ninja de Worms → Stickman Hook, Drive Mad).
4. Ricochets et casse-briques (Breakout, Peggle → BALL x PIT, Nubby's Number Factory).
5. Poser des blocs sur une grille, sans chrono (Tetris → Block Blast!).
6. Trier dans des contenants limités ; trouver l'ordre de sortie (Unblock Me → Pixel Flow!, Arrows).
7. Déduction sur grille (Sudoku, démineur → Meowdoku, Minato).
8. Tenter sa chance, s'arrêter à temps (Can't Stop → CloverPit).
9. Le « juice » : rebonds, particules, secousse, micro-pause à l'impact, son sur chaque action.
10. Un défi par jour, identique pour tous, résultat partageable (mots croisés → Wordle).

## 4. Signaux faibles (6–18 mois)
- **Incrémental « inversé » ou de destruction** : Unharvest (100 000 wishlists mais pic de lancement modeste), Every Last Grain (827 notes à 4,8/5 sur itch web).
- **Classique + roguelike** bien noté sur itch web : Minato (démineur), Cult of PiN (flipper), roguelike de dominos en prototype.
- **Échéance forcée dans un incrémental** (la « facture ») : cité par HTMAG comme l'innovation de Bills Must Be Paid.
- **« Multiplier une variable par 10 000 »** plutôt que mélanger deux genres (méthode d'Orc Problem).
- **Enchère descendante comme draft d'auto-battler** (Veggie Brawl, favori GMTK 2026) : aucun jeu commercial ne l'exploite.
- **Coopérer avec ses propres boucles passées** en cycles de 6 s (Count Your Clones, 1er favori GMTK 2026).
- **Niveaux créés par les joueurs** pour un jeu à une mécanique (Honk sur Reddit : 300 000+ abonnés).
- **Nouveaux débouchés web** : YouTube Playables (accès encore restreint), Reddit (jeux quotidiens, fonds développeurs), Wavedash.
- **CrazyGames compte la vignette** : depuis le 23/11/2026, le taux de clic (image, titre, vidéo de 15–20 s) est un 4e critère de sélection.

## 5. Trous du marché
1. **Incrémental à manches courtes conçu d'abord pour le web et le tactile.** Les succès sont pensés pour Steam, le web n'étant qu'une démo ; pourtant une seule démo a fait 138 000 parties sur CrazyGames.
2. **Roguelite « manipuler la chance » sans imagerie de jeu d'argent.** Les trois gros succès utilisent machines à sous ou loterie ; AppMagic juge l'espace « sous-représenté en style et en univers ».
3. **Un classique d'arcade + une méta incrémentale ou roguelite, soigné, pour les portails.** Bien noté sur itch ; le rayon incrémental de CrazyGames est surtout fait de clickers et tycoons génériques.
4. **Incrémental avec une vraie fin et une identité mécanique.** Critiques types : « générique », « vide au bout de 4 h ». Les joueurs demandent un classement de temps de complétion.
5. **Puzzle de tri/flux honnête** : sans plateau trop étroit ni offres d'échec (une offre à 5,99 $ pèse 14,3 % des achats de Bus Traffic Fever).
6. **Puzzle quotidien à forte présence visuelle** : les réussites solo sont textuelles ou austères, donc invisibles en vignette et absentes des portails.
7. **Jeu web léger, portrait + paysage, sans texte d'introduction** : la moitié des joueurs d'un jeu Poki quittaient à l'écran de texte.

## 6. Contraintes de conception tirées de l'audit
- **Repères CrazyGames pour passer en lancement complet** (documentation officielle, confirmée P6) : temps de jeu moyen de 10 min et plus, rétention J1 de 10–15 %, taux de clic de la vignette dans le top 20 % de la catégorie. Ce sont les niveaux des jeux « réussis », pas des seuils éliminatoires. Des parties de 2–10 min doivent donc s'enchaîner grâce à une méta (améliorations, déblocages, défi du jour, sauvegarde).
- **Première minute décisive** : Poki considère qu'en dessous de 50 % de joueurs passant la première minute, l'accroche est ratée.
- **Public** : CrazyGames ~75 % ordinateur (Semrush, est.) ; Poki ~50 % mobile. Souris/tactile seuls, pas de clavier obligatoire.
- **Thèmes à éviter** : jeu d'argent, horreur, alcool ; clones directs (refusés par CrazyGames).
- **Revenus réalistes** : faibles par partie (~1,20 € pour 1 000 parties sur CrazyGames, donnée ancienne de 2018, extrait non vérifié). Le web valide le jeu ; l'argent éventuel vient d'un portage.

## 7. Publicités : ce qui accroche en 3 secondes (M03, mobile uniquement)
- **Les jeux les plus annoncés sont des puzzles de tri, d'ordre et d'association** : Tile Explorer (13 484 créations publicitaires), Royal Match (11 099), Sort Streak, Magic Sort!, Screw Sort 3D, Car Jam (AppGrowing, 25/11/2026). Confirme la tendance 4 (T, C, G — 3 sources).
- **Accroches qui reviennent** : désordre qui devient ordre ; avant/après ; chiffre ou personnage qui grossit ; problème spatial visible d'un coup d'œil ; erreur évidente qu'on veut corriger ; défi « en un coup ».
- **Format dominant** : vidéo (71 à 81 % des pubs), 15 à 30 s, gameplay montré directement dans 28 % des cas (Flixr, 12/2026).
- **La pub teste la demande** : des mécaniques nées dans de fausses pubs sont devenues de vrais jeux à succès (Pull the Pin, tranche 100 M+ sur Google Play ; Rotate Rings en 09/2026).
- **Conséquence pour nous** : la première seconde du jeu doit montrer un désordre lisible et le premier geste doit produire un résultat visible. C'est aussi ce qui fera la vignette et la vidéo d'aperçu exigées par CrazyGames.
- **Réserve** : ChatGPT recommande de faire un tri de couleurs ou un embouteillage. Ce sont les familles les plus clonées de 2026 ; je n'en retiens que le langage visuel, pas le jeu.

## 8. Trailers : les 5 premières secondes (M05, 8 trailers analysés par Gemini)
- **Tous démarrent dans l'action**, sans logo, avec une caméra fixe et lisible et une interface minimale.
- **Une cause et son effet dans les 2 à 3 premières secondes** : casser, gratter, creuser, tomber. Concorde avec les accroches publicitaires (T).
- **Le meilleur modèle pour nous : Bills Must Be Paid.** En 4 secondes on voit le geste, le gain, puis l'enjeu (la facture). Sa boucle complète tient dans un aperçu.
- **Juxtaposer deux mécaniques familières dans la même image** (Slotbound) suffit à faire comprendre un mélange de genres.
- **Rendu accessible à une production 2D par code** : seuls Bills Must Be Paid, Scritchy Scratchy et Level Devil ; les cinq autres reposent sur la 3D ou une densité physique coûteuse.
- Réserve : visionnage réel par Gemini non vérifiable ; la description d'un trailer (Orc Problem) est douteuse.

## 9. Contradictions et points non vérifiés
- CrazyGames : 60 M de joueurs (page officielle, P) contre « 110 M de visites » (G). Retenu : 60 M. Part de revenus : non publiée (P) contre « 40–60 % » (G). Retenu : non publiée.
- Demande web (heures jouées : hypercasual et puzzle) contre offre en hausse (simulation/idle) : un genre peut croître en sorties sans croître en temps de jeu. L'étude CrazyGames n'a pas de catégorie idle/incrémental (P6) : ces jeux y sont soit comptés en hypercasual, soit dans les 0,5 % restants. Elle ne prouve donc ni l'intérêt ni le désintérêt du public web pour l'incrémental ; la seule preuve directe reste la démo de Bills Must Be Paid (138 000 parties sur CrazyGames, confirmé P6).
- Bills Must Be Paid : absent du rapport Gemini alors que c'est la référence la plus proche de notre cadre.
- Confirmés par P6 : Bills Must Be Paid, Orc Problem, The King is Watching, Stickman Hook (574 M, chiffre d'avril 2025), Monkey Mart (300 M+), étude CrazyGames, étude Poki (62 %, 2 000 joueurs interrogés aux États-Unis et au Royaume-Uni), incrementalgames.net (440 contre 161), Pixel Flow!. Corrigé : Level Devil.
- Grok (M01) : 13 des 15 jeux cités non vérifiés ; seuls Drunken Goddess Reflux et How to Fish sont confirmés.
- Publicités : données mobiles uniquement ; rien de fiable sur la publicité des jeux web. Liens de M03 non ouverts par Claude.
