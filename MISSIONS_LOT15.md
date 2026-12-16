# Missions — lot 15 (16/12/2026)

Acte 2 complet (4 biomes d'hiver). Ces missions remplacent les teintes provisoires par de vraies images et demandent un regard extérieur.

## M65 — Collines d'hiver du Marais, des Crêtes et de la Grotte — ChatGPT (image), conversation de M16/M64

**But** : les biomes d'hiver 2 à 4 utilisent aujourd'hui les collines d'été teintées de bleu (on dirait un été délavé). Il faut de vraies versions enneigées, comme M64 pour le Pré.
**Outil** : ChatGPT (image), dans la même conversation que M64 (même style). Licence : sortie possédée par l'utilisateur, usage commercial permis (voir ASSETS.md).
**Faire 3 demandes séparées** (une image par biome). Pour chacune, joindre les 2 images du biome :
- Marais : `ref_M65_b2_loin.png` + `ref_M65_b2_pres.png`
- Crêtes : `ref_M65_b3_loin.png` + `ref_M65_b3_pres.png`
- Grotte : `ref_M65_b4_loin.png` + `ref_M65_b4_pres.png`
**Retour** : coller les 3 PNG dans la conversation Claude Code (ou `_inbox/`). Un damier dessiné n'est pas grave : je l'enlève.

Prompt (en anglais, remplacer [BIOME] et [WINTER DETAILS] par la ligne du tableau ci-dessous) :

```
Same game, same style as the winter meadow you just made. Here are the two background hill layers of another biome, "[BIOME]" (far layer and near layer). Redraw BOTH layers as a WINTER version of the same place, in exactly the same cartoon style, line weight and camera.

Requirements:
- Same silhouettes and shapes, so the winter layer can replace the summer one in the game.
- [WINTER DETAILS]
- Colors: white, pale ice blue (#cfe2ff, #eaf5ff), soft lavender shadows, a little desaturated original color of the biome. No sun, no characters, no mushrooms, no text, no logos, no UI.
- The far layer must be lighter and bluer than the near layer (depth haze).
- Output: ONE wide image with a fully TRANSPARENT background (real alpha, not a drawn checkerboard), the far layer on top and the near layer below it, with a clear empty transparent gap between them. Each layer is a horizontal strip, flat at its bottom edge, and the left and right edges should tile seamlessly.
- Wide format, about 2172 x 724 px.
```

| Biome | [BIOME] | [WINTER DETAILS] |
|---|---|---|
| Marais | the Marsh | Frozen ponds with pale blue ice and white cracks, snow on the reeds and cattails, frosted willow shapes, mist turned into light frost. |
| Crêtes | the Ridges | Deep snow on the rocky ridges, snow cornices on the peaks, small icicles under the rock ledges, a few frosted pines bent by the wind. |
| Grotte | the Cave | Frost and blue ice crystals on the rock walls, icicles hanging from the arches, a faint cold blue glow, a little snow at the cave mouths. Keep it dark enough to read as a cave. |

**Critères** : deux bandes séparées par du transparent, bords gauche/droite qui se raccordent, même style que M64, aucune copie d'un autre jeu.

## M66 — Icône des Patins — ChatGPT (image), conversation de M16

**But** : les Patins (gagnés au 1er Printemps de l'acte 2 : rebond moins freiné sur la glace) n'ont pas d'icône ; le panneau du Printemps affiche un flocon provisoire.
**Images jointes** : `ref_M66_foulee.png` et `ref_M66_plongeon.png` (icônes de la boutique, pour le style).

```
Same style as the reference icons I attached (same game shop): chunky cartoon game icon, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, centred, transparent background, square 512x512, readable at 40 px, no text, no letters, no numbers.

Subject: a pair of small cute ice skates for a bouncy mushroom character: short rounded boots in warm red-orange with a cream cuff, shiny silver-blue blades curled at the front, a tiny snowflake sparkle on one blade, a few small ice shards under the blades.
```

**Critères** : fond transparent, lisible à 40 px, même contour prune que les autres icônes.

## M67 — Critique à froid de l'acte 2 — Claude.ai ou ChatGPT (avec images)

**But** : un regard neuf sur l'acte 2 avant publication.
**Images jointes** : `hiver-pre.png`, `hiver-2.png`, `hiver-4.png`, `hiver-fin.png` (captures du jeu, portrait et paysage).

```
You are a senior game designer and UI critic. These are screenshots of "act 2 – Winter" of a small casual web game (a bouncy mushroom is launched with a slingshot over a garden of mushrooms; in winter, some mushrooms are frozen: bouncing on ice is slippery and slows you; a PERFECT bounce on ice thaws it; thawing enough ice relights "relays" that open the door to the next biome, where spring returns).

Without being polite, list:
1. The 5 biggest readability problems (what a new player would not understand in 3 seconds), ranked.
2. Whether frozen vs thawed mushrooms are clearly distinguishable, and how to fix it if not.
3. Whether the top banner and the counter chip are clear, and better short wording (max 6 words) if not.
4. Visual polish issues (contrast, clutter, colors, consistency between biomes).
5. One small idea that would make act 2 feel more special, doable in a day of code.
Answer in French, short bullet points, concrete and actionable.
```

**Retour** : coller la réponse dans la conversation Claude Code.
