# Page itch.io — brouillon (15/12/2026, acte 2 ajouté le 17/12/2026)

Sources vérifiées le 15/12/2026 : doc officielle itch.io « Your first itch.io page » (vignette au rapport 315×250, conseillée 630×500 ; jusqu'à 10 tags). À relire par l'utilisateur avant mise en ligne. Rien n'est publié.

## Réglages
- Type : HTML5, jouable dans le navigateur ; « Mobile friendly » coché ; orientation : les deux.
- Taille d'intégration : 960 × 600, bouton plein écran activé (le jeu s'adapte à toute taille).
- Prix : gratuit (« No payments »). Pas de don demandé au lancement.
- Classification : tout public (12+ visé), pas de violence.
- Langues : anglais, français.

## Titre
Boingarden

## Accroche courte (tagline, ~100 caractères)
- EN : Fling a seed, bounce on mushrooms, crash to grow your garden. One more launch?
- FR : Lance une graine, rebondis sur les champignons, plante ton jardin en t'écrasant. Encore un lancer ?

## Tags proposés (10)
casual, physics, cute, relaxing, short, singleplayer, 2d, mobile, incremental, cartoon
(Choix à confirmer : regarder les tags des 10 jeux HTML5 gratuits les plus joués du même genre avant de publier.)

## Description (EN, affichée en premier)
**Every crash grows something.**

Pull the slingshot, let go, and bounce your little seed across mushroom caps. Where it lands, a new mushroom sprouts — and next launch, you bounce even further.

- 🍄 Bounce, flap, and nail **perfect bounces** for extra height
- 🌱 Your garden is your road: every miss becomes a new springboard
- 🗺️ 4 biomes with their own twist: marsh lily pads, mountain wind, a low cave ceiling… and a secret glade at the end
- ❄️ **Act 2 – Winter**: your own garden comes back frozen. Seeds slide on ice, a perfect bounce melts it. Bring spring back to all 4 biomes.
- 🌾 **Wildland**: endless random plots once the adventure is over, until your last seed
- ☀️ **Daily Launch**: the same garden for everyone today, 5 tries, keep your streak
- 🏆 20 achievements and personal records
- 📱 Plays in your browser, on phone or computer. Sessions of 2 to 10 minutes. Saves automatically.

Free, no ads, no account.

## Description (FR)
**Chaque chute fait pousser quelque chose.**

Tire le lance-pierre, lâche, et fais rebondir ta petite graine sur les chapeaux des champignons. Là où elle tombe, un nouveau champignon pousse — et au lancer suivant, tu iras plus loin.

- 🍄 Rebondis, bats des ailes, réussis des **rebonds parfaits**
- 🌱 Ton jardin est ta route : chaque raté devient un tremplin
- 🗺️ 4 biomes avec leur règle : nénuphars du marais, vent des crêtes, voûte de la grotte… et une clairière au bout
- ❄️ **Acte 2 – Hiver** : ton propre jardin revient gelé. La graine glisse sur la glace, un rebond parfait la fait fondre. Ramène le printemps dans les 4 biomes.
- 🌾 **La Friche** : une suite sans fin de parcelles au hasard une fois l'aventure finie
- ☀️ **Lancer du jour** : le même jardin pour tous aujourd'hui, 5 essais, garde ta série
- 🏆 20 succès et des records
- 📱 Dans le navigateur, sur téléphone ou ordinateur. Parties de 2 à 10 minutes. Sauvegarde automatique.

Gratuit, sans pub, sans compte.

## Images (prêtes dans `itch/`, 15/12/2026)
- Captures 1280×720 : `1-pre.png` (vol dans le Pré), `2-marais.png`, `3-cretes.png`, `4-grotte.png`, `5-carte.png`, `6-jour.png` (bilan du lancer du jour), `7-hiver.png` (acte 2, Pré d'hiver ; ajoutée le 17/12/2026).
- GIF 400 px, 9 s, 3 Mo : `lancer.gif` (un vrai lancer avec 4 rebonds parfaits ; refait par `node tools/itch_gif.cjs`).
- Vignette 630×500 : `vignette.png` (et `vignette@2x.png` en 1260×1000) — illustration M29 (ChatGPT), titre en Baloo 2 posé par `tools/vignette.py`.
- Jeu : `npm run itch` crée `itch/boingarden-web.zip` (index.html à la racine, 89 fichiers, 5 Mo ; non commité, refait à chaque fois).

## Mise en ligne (à faire par l'utilisateur, compte itch.io gratuit)
1. itch.io → « Upload new project » ; « Kind of project » : HTML.
2. Envoyer `boingarden-web.zip`, cocher « This file will be played in the browser ».
3. Taille 960 × 600, cocher « Mobile friendly » et « Fullscreen button ».
4. Coller la description, les tags, la vignette, les captures et le GIF ci-dessus.
5. Laisser en « Draft » ou « Restricted » d'abord, tester sur téléphone et ordinateur, puis passer en « Public ».

## À vérifier avant publication
- Les textes « sans pub » et « sans compte » restent vrais (CrazyGames impose des pubs : adapter la page là-bas).
- Liens et crédits des assets : ASSETS.md.
