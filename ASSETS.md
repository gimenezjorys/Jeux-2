# ASSETS — registre des éléments externes du jeu final

Règle : seul un élément dont la licence autorise l'usage commercial entre dans le jeu. Le reste ne sert que de maquette.

| Fichier(s) dans le jeu | Origine | Outil | Licence / conditions | Vérifié le | Source archivée |
|---|---|---|---|---|---|
| public/assets/ui/flaps.png, wideCap.png, tempo.png, spring.png, spore.png, seed.png | Mission M16 : planche de 6 icônes générée par l'utilisateur, découpée par tools/decoupe_icones.py (fond retiré, contour refait) | ChatGPT (génération d'image) | Conditions d'utilisation OpenAI : l'utilisateur possède la sortie (« you own the Output ») ; usage commercial permis. Réserve : une image générée n'est probablement pas protégeable par le droit d'auteur (d'autres pourraient la réutiliser). | 15/12/2026 | _external/M16_icones_chatgpt.png |
| public/assets/bg/hills_far.png, hills_near.png | M17 : 2 couches de collines, détourées par tools/decoupe_collines.py (halo retiré, voile de profondeur) | ChatGPT (image) | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 15/12/2026 | _external/M17_collines_far_chatgpt.png, _external/M17_collines_near_chatgpt.png |
| public/assets/mush/*_cap.png, *_stem.png | M18 : 6 champignons, coupés en chapeau + pied par tools/decoupe_champignons.py | ChatGPT (image) | Idem | 15/12/2026 | _external/M18_champignons_chatgpt.png |
| public/assets/seed/{idle,pull,flap,bounce,crash}.png | M19 : graine en 6 poses (5 utilisées), découpées par tools/decoupe_graine.py | ChatGPT (image) | Idem | 15/12/2026 | _external/M19_graine_poses_chatgpt.png |
| public/assets/ui/{pause,shop,daily,star,flag,bounces,play,close}.png | M21 : 9 icônes du HUD (8 utilisées), découpées par tools/decoupe_planche.py | ChatGPT (image) | Idem | 15/12/2026 | _external/M21_icones_hud_chatgpt.png |
| public/assets/props/{sling,stump,cloud,daisy,pinkflower,yellowflower,grass,bush}.png | M20 : accessoires du pré (fond transparent), recadrés par tools/decoupe_transparente.py | ChatGPT (image) | Idem | 15/12/2026 | _external/M20_accessoires_chatgpt.png |
| public/assets/bg/b2_*.png, b3_*.png, b4_*.png | M22-M24 : couches de collines Marais, Crêtes, Grotte, découpées par tools/decoupe_couches.py | ChatGPT (image) | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 15/12/2026 | _external/M22_marais_couches_chatgpt.png, M23_cretes_couches_chatgpt.png, M24_grotte_couches_chatgpt.png |
| public/assets/ui/{map,sunrise,trophy,biome1..5}.png | M25 : icônes carte, lancer du jour, coupe, 5 médaillons de biome (tools/decoupe_transparente.py) | ChatGPT (image) | Idem | 15/12/2026 | _external/M25_icones_chatgpt.png |
| public/assets/ui/dive.webp | M58 : icône du Plongeon (livraison 3), recadrée et réduite en 256 px | ChatGPT (image) | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 16/12/2026 | _external/M58_plongeon_chatgpt.png |
| public/assets/ui/stride.webp | M61 : icône de la Foulée (M59), damier peint retiré (fond rendu transparent), recadrée, 256 px | ChatGPT (image) | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 16/12/2026 | _external/M61_stride_chatgpt.png |
| public/assets/ui/{coin,obj_garden,obj_tier,obj_bubbles,obj_lilies,obj_wind,obj_vault,relay,record}.webp | M57 : spore (monnaie), 6 icônes d'objectifs, relais et record de la barre de progression (tools/decoupe_planche.py, nénuphar au seuil 170) | ChatGPT (image) | Idem | 16/12/2026 | _external/M57_icones_chatgpt.png |
| public/assets/ach/*.png (20) | M26 : planche des 20 succès, découpée par tools/decoupe_taches.py | ChatGPT (image) | Idem | 15/12/2026 | _external/M26_succes_chatgpt.png |
| itch/vignette.png, itch/vignette@2x.png | M29 : vignette de la page itch.io (illustration sans texte) ; titre ajouté par tools/vignette.py en Baloo 2 (SIL OFL 1.1, déjà utilisée par le jeu) | ChatGPT (image) | Idem | 15/12/2026 | _external/M29_vignette_chatgpt.png |
| Police « Baloo 2 » (graisse 700, latin), intégrée au build | Ek Type, paquet npm @fontsource/baloo-2 5.3.1 | — | SIL Open Font License 1.1 : usage commercial et intégration permis ; ne pas vendre la police seule | 15/12/2026 | node_modules/@fontsource/baloo-2/LICENSE |

## Maquettes seulement (jamais dans le jeu)
- _external/M15_maquette_boutique_chatgpt.png : maquette de la boutique (référence visuelle).
- _external/M24_voute_non_utilisee.png : roche de voûte illustrée, écartée (ses pointes dépassent la ligne de collision réelle).
- _external/M22_variante_damier_rejetee.png : faux damier de transparence peint dans l'image, inutilisable.

## Tout le reste
Graphismes dessinés par code (Phaser Graphics), sons et musique générés par code (Web Audio) : aucun élément externe. 
| Kit d'interface (panneau bois, lignes, boutons, pastilles, piste, spore, interrupteurs, croix, ruban) — `public/assets/kit/` | ChatGPT image (M35), conversation de M16 | Même conditions que M16 : usage commercial permis par les conditions d'OpenAI (sorties appartenant à l'utilisateur) | Planches d'origine dans `_external/M35_kit_interface_*` ; découpe `tools/decoupe_magenta.py` |
| Objets du ciel (bouffée, spore dorée, rosée, plume en bulle, pissenlit, pétale) — `public/assets/fx/` | ChatGPT image (M36), conversation de M16 | Mêmes conditions que M16 | Planche `_external/M36_objets_ciel_chatgpt.png` ; halos recolorés en or |
| Marguerite trampoline, polypore sur souche — `public/assets/props/daisy_tramp.png`, `shelf.png` | ChatGPT image (M37, variante B) | Mêmes conditions que M16 | Planches `_external/M37_speciaux_*` ; champignon sauvage neuf en réserve |
| Chapeaux et traînées de la graine — `public/assets/cosm/` | ChatGPT image (M38) | Mêmes conditions que M16 | Planche `_external/M38_tenues_chatgpt.png` |
| Traînée « herbes folles » — `public/assets/cosm/trail_wild.webp` | ChatGPT image (M60, 16/12/2026), recadrée et réduite à 256×111 | Mêmes conditions que M16 | Original `_external/M60_trail_wild_chatgpt.png` |
| public/assets/bg/w1_far.webp, w1_near.webp | M64 : collines enneigées du Pré d'hiver (acte 2) ; damier dessiné retiré par remplissage depuis les bords, découpe tools/decoupe_couches.py | ChatGPT (image), conversation de M16 | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 16/12/2026 | _external/M64_hiver_collines_chatgpt.png |
| public/assets/bg/w2_*, w3_*, w4_*.webp | M65 : collines d'hiver du Marais, des Crêtes et de la Grotte (acte 2) ; vrai fond transparent, découpe tools/decoupe_collines.py | ChatGPT (image), conversation de M16 | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 17/12/2026 | _external/M65_hiver_{marais,cretes,grotte}_chatgpt.png |
| public/assets/ui/patins.webp | M66 : icône des Patins (panneau du Printemps) | ChatGPT (image), conversation de M16 | Comme M16 : sortie possédée par l'utilisateur, usage commercial permis | 17/12/2026 | _external/M66_patins_chatgpt.png |
