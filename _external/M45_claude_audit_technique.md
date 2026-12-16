# M45 — Claude.ai : audit technique web mobile (reçue 16/12/2026) — résumé, données externes
L'auteur n'a pas pu lire le code (dépôt privé) ; chiffres = ordres de grandeur. Nos mesures du 16/12 : JS 1,73 Mo brut / 470 Ko gzip (déjà minifié),
110 PNG = 6,7 Mo (21 Mo décodés en mémoire, sous la cible de 100 Mo), audio procédural (aucun fichier), police via @fontsource.
Recommandations retenues (ordre d'impact) :
1. Images en WebP q80–85 (−60 à −80 %), à la taille d'affichage (≤ 2×), puis 4–6 atlas → ~1,5 Mo.
2. Sauvegarde : try/catch, deux emplacements alternés A/B + CRC + version, écriture sur pagehide.
3. Veille : pause, plafond du pas de temps, reprise de l'audio, revérifier la date du jour.
4. Densité de rendu plafonnée à 2 (FAIT 16/12) ; mode économie auto si p95 > 20 ms.
5. Perte du contexte WebGL → rechargement (FAIT 16/12, la sauvegarde rend la reprise sans perte).
6. Text mis à jour seulement quand la valeur change ; Graphics fixes en texture ; masquer la route hors champ.
7. Écran de chargement HTML/CSS dans index.html ; chargement par biome.
8. CSS tactile (touch-action, overscroll-behavior), zones sûres ≥ 16 px même en iframe.
9. Pas de service worker sur les portails ; PWA seulement sur notre propre hébergement.
10. Sauvegarde en ligne plus tard : SDK CrazyGames (données) ou Cloudflare Worker + code court.
Mises en garde : iPhone sans API plein écran ; règle Safari des 7 jours sans visite ; itch et CrazyGames = deux sauvegardes séparées.
