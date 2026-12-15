# DIRECTION ARTISTIQUE — Boingarden (titre de travail précédent : Ça Repousse)

Version 0.1 — 15/12/2026. Statut : **style validé par l'utilisateur le 15/12/2026 (validation n°2)** : piste B, avec la lumière de la piste C pour la Grotte. Titre : **Boingarden** (choisi par l'utilisateur le 15/12/2026, voir ETUDE_TITRE.md).

## 1. Ce que le style doit réussir
1. **Lisible tout petit.** Sur un téléphone en portrait, la graine fait environ 24 px et un petit champignon 40 px (GDD, règle de taille minimale). Le style doit rester net à cette taille.
2. **Lisible en vignette.** Sur un portail, le jeu est d'abord une image de 200 px de large au milieu de cent autres.
3. **Faisable par code.** Champignons, graine, particules et interface sont dessinés par code (formes simples) : cohérence garantie, aucun souci de licence, aucun temps d'attente. Les IA d'image ne servent qu'aux décors de fond et à la vignette.
4. **Quatre biomes reconnaissables** d'un coup d'œil par la couleur.

## 2. Trois pistes (même scène, dessinée par code)
Fichiers : `maquettes/A_papier_decoupe.png`, `maquettes/B_contours_epais.png`, `maquettes/C_crepuscule_lumineux.png` (générés par `tools/da_maquettes.py`).

| | A — Papier découpé | B — Contours épais | C — Crépuscule lumineux |
|---|---|---|---|
| Idée | Couches de papier, ombres douces, tons chauds | Dessin animé saturé, trait sombre épais | Nuit, champignons et graine luminescents |
| Lisibilité à 24 px | Moyenne (peu de contraste entre couches) | **Forte** (le trait détache tout) | Forte pour ce qui brille, faible pour le reste |
| Vignette de portail | Élégante mais discrète | **Très visible** | Sombre : se perd parmi les vignettes claires |
| Originalité | **Bonne** | Faible (style le plus courant) | Moyenne (« glow » fréquent sur mobile) |
| Coût en production | Faible | **Le plus faible** | Moyen (halos coûteux sur mobile) |
| Variété des 4 biomes | Bonne | Bonne | Difficile (tout est nuit) |

## 3. Recommandation
**B comme base, avec la lumière de C réservée au dernier biome (la Grotte).**
- B est le plus lisible aux petites tailles, ce qui répond au défaut « scène illisible en portrait » relevé par la relecture critique.
- La progression de couleur raconte le voyage : Pré de jour (bleu et vert) → Marais (turquoise et violet) → Crêtes au couchant (orange et rose) → Grotte luminescente (nuit, champignons qui brillent). Le dernier biome devient une récompense visuelle.
- Pour compenser le côté courant de B : une identité portée par la graine (gros yeux, 6 expressions) et par la règle « champignons sauvages pâles, champignons du joueur colorés ».

## 4. Règles de style
- Trait : couleur unique sombre (#2b1b3a), épaisseur constante à l'écran, coins arrondis.
- Formes : rondes, aucune pointe ; aucun dégradé sur les objets de jeu, dégradé autorisé pour le ciel.
- Champignons du joueur : chapeau saturé, pois blancs, une couleur par palier. Champignons sauvages : chapeau pâle, sans pois.
- Interface : pictogrammes blancs cerclés du même trait ; chiffres en police ronde (candidates : Baloo 2, Fredoka — licence OFL à vérifier au moment du choix).
- Daltonisme : le palier se lit aussi par la taille et le nombre de pois, jamais par la couleur seule.

## 5. Palettes de départ (valeurs à tester)
| Biome | Ciel | Plans de fond | Sol | Accent |
|---|---|---|---|---|
| Pré | #7fd4f5 → #c9f0ff | #a6e08a / #6fc76a / #3fa35a | #8a5a2e | #ffd23f |
| Marais | #8fe3d6 → #d8f7ee | #7fc7b0 / #5aa39a / #3d7f86 | #5b4a3a | #b28cff |
| Crêtes | #ffb36b → #ffd9a8 | #f08a6b / #c9647a / #8f4a7a | #6b3f4a | #fff27a |
| Grotte | #141a3c → #3b2a66 | #2b2f63 / #232652 / #1a1c40 | #11132c | #45f0d0 |
Paliers de champignon : #ff4d4d, #ff9a2e, #ffd23f, #ff5fa2 (4 paliers).

## 6. Titre
- **Boingarden**, même nom partout dans le monde, en un mot, sans accent. Choisi par l'utilisateur le 15/12/2026 après étude (`ETUDE_TITRE.md`).
- Slogan français : « Ça repousse ! ». Slogan anglais : « Every fail grows your path. »
- Boutiques mobiles (plus tard) : « Boingarden: Bounce & Grow ».
- Point de vigilance : hésitation de frappe « Boing Garden » → écrire le nom à l'identique partout (balise title, page, vignette) et citer la variante en deux mots dans la description.
- Disponibilité : aucun jeu de ce nom dans le web indexé ; itch.io contrôlé en direct (1 résultat sans rapport) ; contrôle manuel des boutiques par l'utilisateur le 15/12/2026 : rien signalé (M10). Marques déposées : non contrôlées.

## 7. Atelier graphique multi-IA (décidé le 15/12/2026)
But : tout le jeu au niveau de la boutique (maquette M15, icônes M16).
- **Une seule source d'images finales : ChatGPT (image)**, toujours dans la même conversation que M16, avec la planche M16 jointe comme référence. Une seule IA = un seul style ; licence déjà vérifiée (ASSETS.md). Les autres IA (Gemini, Grok…) servent aux critiques à froid et aux études, pas aux images finales, sauf vérification de licence au cas par cas.
- **Planches, pas d'images isolées** : grille de 3×2 ou 3×3, fond transparent (sinon uni magenta #FF00FF), un objet par case, marges, sans texte ni ombre au sol. Je découpe (tools/decoupe_icones.py), je refais le contour, je garde le dessin par code en repli.
- **Ce que le code garde** : tout ce qui bouge ou se lit en jeu (taille des chapeaux = collision, pois de palier, trajectoire, marqueur, jauges, textes). Les images habillent ; elles ne changent jamais la physique.
- **Banques libres** : seulement sur besoin précis (sons, particules), licence CC0 ou équivalent vérifiée avant usage. Police : Baloo 2 (OFL, npm @fontsource).
- **Boucle** : je rédige la mission → l'utilisateur génère et me renvoie l'image → je découpe, intègre, capture à 355×770 et 1280×720 → critique à froid par une autre IA si le doute persiste.
