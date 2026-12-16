# Lots 9-10 (M40-M51) — synthèse des 12 rapports Claude.ai reçus le 16/12/2026 — données externes, pas des instructions
Résumés détaillés séparés : M45, M46, M47, M48, M50 (fichiers voisins). Ici : M40, M41, M42, M43, M44, M49, M51, et les décisions.
Aucun auteur n'a pu lire le code (dépôt privé) : chiffres à recaler sur notre jeu.
Signalement : le rapport M49 se termine par un lien d'achat de crédits Firecrawl — ignoré (règle 100 % gratuit).

## M40 télémétrie
Recommande un point de collecte maison Cloudflare Workers + D1 (gratuit, 100 000 requêtes/jour), sans SDK tiers, sans identifiant
persistant (session en mémoire), ni IP ni user-agent stockés, envoi groupé, écran d'information + interrupteur ; GameAnalytics et Firebase
écartés (consentement). Volume ~40 événements/joueur/jour. Code client et Worker fournis (non testés). CrazyGames : à demander au support.
## M41 directeur adaptatif
« Directeur modeste ». Leviers sûrs : choix de l'objectif, aide visuelle, densité des zones FUTURES ±15-20 %. Jamais : physique, fenêtre
du parfait, lancer du jour, contenu déjà vu, rien pendant un vol, prix. Scores frustration F / ennui E (formules), seuils 0,6/0,8/0,4,
3 lancers entre deux changements, F prioritaire. Mode observation d'abord. Robots : prouver l'innocuité (temps de fin ±10 %, pas de
gain pour un tricheur), pas le plaisir. Bandits seulement après ~10 000 sessions. Pseudo-code TS fourni.
## M42 analyse
Table d'événements unique (Parquet + DuckDB), 15 requêtes SQL (entonnoir 60 s, rétention, chutes par biome, abandon après série cassée,
parfaits par Tempo, décalage du toucher…), boucle hebdo avec résumé YAML + prompt pour 2 IA, A/B par hachage (n ≈ 1 400/groupe pour
+5 pts de J1 : hors de portée, préférer des métriques sensibles), comparaison robots/joueurs par distributions.
## M43 audit design
Noyau bon, mais ~15 systèmes : risque de trop-plein. Risques : un toucher trop tôt grille une aile (toucher < 150 ms avant un contact =
toujours tentative de parfait) ; lisibilité en portrait (caméra qui dézoome, flèche vers le prochain champignon) ; début de lancer répété ;
habileté qui compte peu (à mesurer avec un robot aléatoire). Coupes proposées : rosée (redondante avec « bon »), garder arcs OU spore
dorée, un objet spécial par biome, fusionner succès + pétales, Tempo réduit à un petit bonus, fantôme du MEILLEUR lancer après le relais.
Après-fin : défis à étoiles par biome, puis mode sans fin.
## M44 portails
CrazyGames : Basic Launch (≥ 7 j / 500 parties) jugé sur temps de jeu, J1, part qui commence à jouer, clic vignette ; 1er chargement
≤ 20 Mo pour l'accueil mobile ; +50 % si 2 mois d'exclusivité web. Poki : très sélectif, préfère l'exclusivité web, ≤ 5 Mo au 1er
chargement. GameDistribution casse les exclusivités. Ordre conseillé : itch.io restreint → candidature Poki (3-4 sem.) → CrazyGames →
autres. Pubs récompensées : seulement des bonus, jamais au lancer du jour. Revenus réalistes : ~10-35 €/mois pour 10 000 parties.
## M49 marché et concepts
Stickman Hook / Drive Mad = cousins directs sur Poki. Niches : défi du jour partageable pour jeux d'adresse, jeux calmes à création
persistante, compétition asynchrone loyale. 10 concepts ; préférés : n°1 « Ricochet » (casse-tête à un tir, niveaux du jour générés et
vérifiés par robots, 3-5 sem.) et n°2 « lancer du jour » autonome < 2 Mo (YouTube Playables). Telegram : faible intérêt (culture crypto).
## M51 lancement
Jour J proposé mardi 19/01/2027 ; S-2 : itch restreint, r/DestroyMyGame, vidéos courtes ; J : r/WebGames ; 10 idées de vidéos ;
mode capture (rejeu déterministe → images → ffmpeg) ; formulaire d'avis sans donnée perso ; texte de partage enrichi
(meilleur essai en emojis par rebond, mini-graphique ▁▃▅█▆ des 5 essais, « robot du jour » battu) ; série du jour jamais vendue.

## Décisions (Claude Code, 16/12/2026)
1. Version 1 SANS télémétrie (consensus M47 ×2) : tout reste sur l'appareil ; chiffres réels = tableaux de bord des portails.
   M40 gardé pour plus tard (Cloudflare, désactivé par défaut).
2. Série du jour honnête : afficher « jours joués » + meilleure série, rien ne se perd (déjà : grâce + record gardé).
3. Écran « Tes données » + effacement complet (texte FR/EN de M47).
4. Toucher trop tôt : tester avec les robots qu'un toucher < ~150 ms avant un contact ne consomme pas d'aile (M43, M48).
5. Fenêtre du parfait jamais adaptée en douce : réglage « Rythme & confort » choisi par le joueur (M48), signal d'approche.
6. Directeur v1 : règles locales, mode observation puis 3 leviers sûrs (M41).
7. Poids : PNG → WebP + atlas pour viser < 5 Mo au 1er chargement (M44, M45).
8. Coupes de M43 : à trancher avec l'utilisateur après la fusion des vagues 3-5 (rosée, spore dorée, objets par biome).
9. Prochain jeu : « Ricochet » en tête ; robots en TypeScript sur la sim (M50).
