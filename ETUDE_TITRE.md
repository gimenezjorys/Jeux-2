# ÉTUDE DU TITRE — 15/12/2026

Statut : **titre choisi par l'utilisateur le 15/12/2026 : « Boingarden »** (2e de l'étude, 29/35 ; en un seul mot, un seul g). Slogan français : « Ça repousse ! ». Contrôle manuel des boutiques fait par l'utilisateur (M10) : rien signalé. La recommandation « Reboing » ci-dessous est conservée pour mémoire.
Brut complet (57 candidats, fiches de disponibilité) : `_external/P4_etude_titre_brut.json`.

---

# Partie 1 — Comment un joueur trouve un jeu par son nom

## Conclusion en 5 lignes
- **Sur itch.io, le titre est le seul texte qui compte dans la recherche** ; les tags ne servent qu'aux pages de navigation.
- **Sur CrazyGames et Poki, le titre ne fait pas monter le jeu** : le classement suit l'engagement des joueurs. Le titre sert à être cliqué, retenu, puis retapé dans Google.
- **Les joueurs tapent « <titre> game », « <titre> poki », « <titre> online », « <titre> unblocked »** : il faut donc un titre dont la requête exacte nous appartient.
- **« Bounce Garden » est noyé** dans un voisinage de titres quasi identiques ; **« Ça Repousse » se cherche mal** (le « Ç » est replié en « Ca »).
- Le format gagnant est **2 mots, 2 à 4 syllabes, un mot concret du gameplay + un mot distinctif**, identique partout dans le monde.

## 1. Recherche et listing sur les portails

**itch.io** (doc officielle, https://itch.io/docs/creators/getting-indexed)
- La recherche est optimisée pour la recherche directe par titre, « since that is how the majority of people use search ».
- Le texte de la page et les tags ne deviennent pas des requêtes : « Tags are only for our browsing pages, which are separate from search ».
- Avertissement officiel : un titre d'une lettre ou d'un seul mot anglais courant peut être « difficult or impossible to search for ».
- Les pages de navigation montent avec les visites réelles, les abonnés, les collections et les devlogs. La page « Most Recent » est décrite comme « a very bad place to launch ».
- Ce sont des utilisateurs du forum, pas itch.io, qui rapportent que la recherche compare aussi l'URL et le nom du créateur, plafonne à environ 60 résultats sans pagination, et ne garantit plus la tête aux correspondances exactes (https://itch.io/t/3818776/new-search-backend, fil ouvert par l'admin leafo le 2024-06-06). L'admin y confirme seulement qu'il n'y aura probablement pas de pagination.
- Tests faits pour cette étude sur https://itch.io/search :
  - « bounce garden » : aucun jeu de ce nom exact dans les 14 premiers résultats, mais Bloom & Bounce, Bouncy Garden Fox, Orb Garden, Bounce Together.
  - « bounce » et « garden » : la liste renvoyée s'arrête à 54 résultats pour chacun, tous des titres commençant par ce mot dans les 14 premiers.
  - « ça repousse » : 758 correspondances, avec en tête « Ca Đêm », « Ca'la », « CA_Fog ». L'accent est replié et le titre est noyé.

**CrazyGames**
- Classement (FAQ officielle, https://docs.crazygames.com/faq/) : « rankings are driven by player engagement metrics such as play count, average playtime, retention, conversion, and player feedback ». S'y ajoutent l'appareil, le pays, une part de personnalisation et un coup de pouce initial aux nouveaux jeux.
- Règle de nom (https://docs.crazygames.com/requirements/quality/) : le jeu ne doit pas être « easily confused with another that features a similar name », ni utiliser un identifiant commun. Exemple donné : « Super Chess » est acceptable, « Chess » non.
- Le nom doit refléter fidèlement le type de jeu (même page).
- Sur https://www.crazygames.com/hot, plusieurs URL portent un suffixe de 3 lettres : `hole-io-uyt`, `clean-slate-pnn`, `airport-tycoon-iwz`, `kick-the-buddy-yxa`. Mon interprétation, non documentée : le slug propre était déjà pris. Un nom unique donnerait donc une URL propre.
- L'apostrophe casse le slug : `bear-s-fish-farm` (même page).
- Fonctionnement de la barre de recherche interne : non vérifié (aucune doc publique trouvée).

**Poki**
- Le catalogue est sélectionné (candidature via https://developers.poki.com/guide/share, où le titre est un champ obligatoire).
- Le nom fait partie des critères quand un jeu ressemble trop à un autre (https://developers.poki.com/guide/content-player-safety, extrait de recherche, page non lue en entier).
- Algorithme de recherche et de classement : non vérifié. Un développeur publié cite le taux de clic et la conversion en partie comme métriques suivies (https://kuyimobile.substack.com/p/my-game-production-process-and-how, témoignage non officiel).

## 2. Comportement sur Google

- **Motifs de requête observés** (requêtes associées de type Google Trends, monde, 12 mois, via le fournisseur firecrawl-trends) :
  - « monkey mart » → « monkey mart game » (100), « monkey mart poki » (78), « monkey mart online » (35) (https://trends.firecrawl.dev/explore?q=monkey+mart&date=today+12-m).
  - « drive mad » → « drive mad games » (96), « poki drive mad » (57), « drive mad online » (18), « drive mad unblocked poki » (en hausse de 110 %) (https://trends.firecrawl.dev/explore?q=drive+mad&date=today+12-m).
- **Titre fait d'une expression courante = requête perdue.** Pour « learn to fly », le jeu ne représente que 13 sur 100, derrière « learn how to fly » (100) et Foo Fighters (21) (https://trends.firecrawl.dev/explore?q=learn+to+fly&date=today+12-m). « Drive mad » est aussi parasité par « drive me mad » (34).
- **Titre distinctif = requête possédée.** Pour « monkey mart », toutes les requêtes associées concernent le jeu.
- Google compose le titre affiché à partir de la balise `<title>`, des titres de la page et du texte des liens entrants (https://developers.google.com/search/docs/appearance/title-link). Il faut donc écrire le nom de façon identique partout.
- Aucune source officielle ne chiffre un « bonus de correspondance exacte » : non vérifié.
- Volumes de recherche de « bounce » ou « garden » : non mesurés.

## 3. Conventions de nommage des portails (19 exemples réels)

Titres reconstitués à partir des slugs d'URL des pages https://poki.com/en/popular et https://www.crazygames.com/hot.

| Schéma | Exemples |
|---|---|
| Verbe ou action + chute | Drive Mad, Slice Master, Ragdoll Hit, Coin Run |
| Personnage ou animal + lieu ou métier (allitération fréquente) | Monkey Mart, Meerkat Miner, Mister Mine, Blumgi Zoo, Rusty Roadtrip |
| Rime ou jeu de mots | Level Devil, House of Hazards |
| Mot-clé de genre + twist | Stickman Hook, Subway Surfers |
| Mot inventé, 2 ou 3 syllabes | Longcat, Plonky, Hexellent, Windlings, Toonle, Motherload |

- 2 mots dominent, entre 6 et 16 caractères, rarement un chiffre.
- Les titres remplis de mots-clés existent (« Escape Tsunami for Brainrots », « Airline Pilot Simulator 3D ») mais relèvent du clone de tendance, pas d'une marque durable (jugement personnel).

## 4. App stores (portage mobile éventuel)

- **Apple** : nom de 30 caractères maximum, sous-titre de 30 caractères maximum (https://developer.apple.com/app-store/product-page/).
- La recherche Apple s'appuie sur la pertinence textuelle (« title, subtitle, keywords, and primary category ») et sur le comportement (téléchargements, notes). Le champ de mots-clés fait 100 caractères, sans répéter les mots du nom, et sans noms de concurrents ni marques (https://developer.apple.com/app-store/search/).
- **Google Play** : titre de 30 caractères maximum, description courte de 80, mots-clés répétitifs interdits (https://support.google.com/googleplay/android-developer/answer/9898842 et https://support.google.com/googleplay/android-developer/answer/9859152).
- **Schéma à viser** : « Marque: 2 ou 3 mots-clés » dans le titre, et le genre dans le sous-titre (par exemple « Launch, Bounce & Merge »).
- Test App Store (États-Unis) sur « bounce garden » : « Bunny Bounce: Garden Hop », « Bee Garden: Bounce & Bloom », « Peggle Garden », « Bounce ». Le voisinage est saturé.
- Steam : 0 résultat pour « bounce garden ».
- Google Play : non testé.

## 5. Pièges

- **Accents et apostrophes** : le « Ç » est replié en « Ca » (test itch ci-dessus) et l'apostrophe devient « -s- » dans le slug CrazyGames. Les claviers QWERTY et mobiles rendent « ç » pénible à taper (bon sens, non sourcé).
- **Mots génériques** : itch.io et CrazyGames les déconseillent explicitement (sources en section 1).
- **Collisions** : le duo « Bounce » + « Garden » est déjà très exploité sur itch.io et l'App Store.
- **Marques déposées** : CrazyGames réserve les noms de licence à leur détenteur et Apple refuse les termes protégés. Aucune recherche INPI, EUIPO ou USPTO n'a été faite : non vérifié, à faire sur le nom final.
- **Orthographe difficile** : la recherche itch.io n'a pas toujours corrigé les fautes (« thats » ne trouvait pas « That's not my Neighbor », selon un utilisateur dans https://itch.io/t/3818776/new-search-backend).
- **Nom FR différent du nom EN** : il scinde les requêtes, les liens et le bouche-à-oreille en deux marques. Apple recommande de localiser la fiche, ce qui n'impose pas de changer le nom. Recommandation : un nom mondial unique, le français dans le sous-titre ou le slogan (« Ça repousse ! » ferait un bon slogan FR).
- **Homonymes hors jeu vidéo** : chanson, film, expression courante (cas « learn to fly » et « drive me mad »).

## 6. Mémorabilité (preuves)

- **Fluidité** : les noms plus faciles à traiter sont mieux rappelés (« Meaning or Sound? The Effects of Brand Name Fluency on Brand Recall… », https://www.researchgate.net/publication/280180469, résumé seulement). Les noms difficiles à prononcer sont jugés plus risqués (Song & Schwarz 2009, https://www.researchgate.net/publication/271767633).
- **Symbolisme sonore** : le son d'un nom inventé transmet des attributs. « Frosh » est jugé plus crémeux que « Frish » (Yorkston & Menon, https://web.stanford.edu/class/linguist62n/yorkston.pdf). Pour un jeu rond et rebondissant, privilégier les voyelles « o », « ou », « a » et les consonnes b, p, m.
- **Plosives initiales** (b, p, t, k) : mieux mémorisées selon Lowrey et al. 2003, cité par https://ans-names.pitt.edu/ans/article/download/2688/2455 et https://www.jstor.org/stable/27363166 (citations de seconde main).
- **« 2 à 3 syllabes = optimum »** : affirmé par un blog commercial (https://vibelo.ai/blog/what-makes-a-good-brand-name), sans étude primaire vérifiée.
- **Verbe + nom, allitération, rime** : confirmés empiriquement par les titres de la section 3, pas par une étude.
- **Court n'est pas une règle absolue** : c'est la mémorisation et la possibilité de retrouver le nom qui priment (https://www.fixgamingchannel.com/fix-access-one-word-game-titles/).

## Grille de notation (8 critères, total 100)

Noter chaque critère de 0 à 5, multiplier par le poids, diviser par 5.

| # | Critère | Poids | Comment le tester |
|---|---|---|---|
| 1 | Unicité de la requête exacte | 20 | Zéro titre identique ou quasi identique sur itch.io, CrazyGames, Poki, App Store, Play, Steam. « <nom> game » sur Google ne renvoie rien de dominant. |
| 2 | Mémorabilité à l'oral | 15 | 2 à 4 syllabes, 2 mots maximum, rythme, allitération ou rime. Retenu après une seule écoute. |
| 3 | Orthographe et saisie | 15 | Une seule graphie possible à l'oreille, ASCII pur, tapable sur mobile par un joueur de 12 ans non anglophone. |
| 4 | Évocation du jeu | 15 | Suggère rebond, pousse ou graine et le ton mignon. Promesse exacte (exigence CrazyGames). |
| 5 | Ancrage sur un mot-clé cherché | 10 | Contient ou évoque un mot que les joueurs tapent (bounce, seed, launch, grow, merge), sans être générique. |
| 6 | Validité mondiale FR + EN | 10 | Même nom partout, prononçable dans les deux langues, pas de sens gênant. |
| 7 | Sécurité juridique et disponibilité | 10 | Pas de marque en classes 9 et 41, slug et domaine ou pseudo libres. |
| 8 | Extensibilité | 5 | Tient en 30 caractères avec un sous-titre, supporte une suite et une icône ou un logo lisible. |

Seuil conseillé : au moins 75 sur 100, et aucune note inférieure à 3 sur les critères 1, 3 et 7.

## 8 règles de nommage

1. **Un seul nom mondial**, en ASCII : pas d'accent, de cédille, d'apostrophe ni de signe de ponctuation. Le français vit dans le slogan.
2. **Deux mots** (ou un mot-valise de 3 syllabes maximum), entre 6 et 16 caractères.
3. **Un mot concret du gameplay plus un mot distinctif.** Jamais deux mots génériques ensemble : « Bounce Garden » échoue sur ce point.
4. **Posséder la requête exacte** : rejeter tout nom ayant un homonyme ou quasi-homonyme sur itch.io, CrazyGames, Poki ou les stores, ou correspondant à une expression, une chanson ou un film courants.
5. **Test du téléphone** : dicté une fois, le nom doit être réécrit sans faute par un francophone et par un anglophone.
6. **Sons ronds et rebondissants** : plosive initiale (b, p), voyelles ouvertes, allitération ou rime, sur le modèle de Monkey Mart et Level Devil.
7. **Le titre promet exactement le jeu.** Pas de « 3D », « Simulator » ou « .io » trompeurs, pas de bourrage de mots-clés : ceux-ci vont dans le sous-titre, les tags et la description.
8. **Vérifier avant d'adopter, puis figer une graphie unique** : marques (INPI, EUIPO, USPTO), slug libre sur chaque portail, résultats Google pour « <nom> game » et « <nom> unblocked ». Ensuite, même écriture dans la balise `<title>`, le titre de page, l'URL et les fiches.

## Limites
- Recherche interne de CrazyGames et de Poki non documentée publiquement.
- Aucun volume de recherche chiffré, aucune vérification de marques.
- Titres des portails déduits des slugs d'URL.
- Deux études académiques citées de seconde main, deux autres lues en résumé ou extrait seulement.
- Plusieurs pages lues depuis un cache daté du 2026-12-14.

---

# Partie 2 — Candidats, disponibilité, classement

## 1. Tri

- **Verdict « pris »** : aucun des 58 candidats.
- **Non vérifié (check = null)** : aucun, tous ont une fiche de contrôle.
- **Écartés du classement, verdict « risque » (38)** :
  - Mots-valises : Sproingle, Bopshroom, Sprouncy, Bouncap, Sporoing, Faceplanter, Plantastrophe, Boingshroom, Crashroom, Sproutback.
  - Deux mots anglais : Flop Garden, Mushroom Mile, Crash Garden, Mushroom Rebound, Seed Catapult, Bounce Grove, Sprout Rocket, Fling Sprout, Sprout Sling, Bounce Botany, Seed Rebound, Fling Fungus, Launch Seedling, Mushroom Ricochet, Mushroom Catapult, Flop Crop, Crash Bloom, Splat Sprout, Boing Bloom, Flop Grow, Crash & Sprout.
  - Français : Plantage, Plante Toi, Tombe Pousse, Plouf Pousse, Ca Repousse.
  - Titre de travail : Bounce Garden.
- **Restent en lice (20, verdict « libre »)** : Reboing, Boingarden, Sprounce, Mushboing, Seed Ricochet, Champiboing, Sproutapult, Shrounce, Boingspore, Thud Bud, Graboing, Boingrow, Trampilz, Tramploom, Mycoboing, Sproing Seed, Bounce Regrow, Seed Flop, Oups Pousse, Germoing.

## 2. Notation (top 10)

La grille reçue était tronquée (coupée à « itch.io et CrazyGa… »). J'ai reconstruit 7 critères à partir des conclusions de l'étude, chacun noté sur 5. Les notes sont mon jugement, pas une mesure.

- **A** : requête exacte possédable.
- **B** : voisinage et risque de confusion ou de correction automatique.
- **C** : plaisant et mémorable.
- **D** : se prononce et s'écrit sans faute en FR et EN.
- **E** : dit le jeu (rebond, pousse, échec).
- **F** : connotation propre pour un public 12+.
- **G** : format (longueur, slug propre, sans accent ni apostrophe).

| # | Titre | A | B | C | D | E | F | G | Total /35 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Reboing** | 5 | 3 | 4 | 5 | 3 | 5 | 5 | **30** |
| 2 | Boingarden | 4 | 4 | 4 | 4 | 4 | 5 | 4 | 29 |
| 3 | Sprounce | 5 | 2 | 4 | 3 | 4 | 5 | 5 | 28 |
| 4 | Mushboing | 5 | 2 | 4 | 3 | 4 | 4 | 5 | 27 |
| 5 | Seed Ricochet | 3 | 3 | 3 | 4 | 4 | 5 | 4 | 26 |
| 6 | Champiboing | 5 | 3 | 4 | 3 | 3 | 5 | 3 | 26 |
| 7 | Sproutapult | 5 | 3 | 3 | 2 | 4 | 5 | 3 | 25 |
| 8 | Shrounce | 5 | 4 | 3 | 2 | 3 | 3 | 5 | 25 |
| 9 | Boingspore | 5 | 3 | 3 | 4 | 3 | 3 | 4 | 25 |
| 10 | Thud Bud | 4 | 4 | 4 | 2 | 2 | 3 | 5 | 24 |

Les 10 autres sont à 23 ou moins : Graboing, Boingrow, Trampilz, Tramploom, Mycoboing, Sproing Seed, Bounce Regrow, Seed Flop, Oups Pousse, Germoing.

## 3. Re-vérification du top 5

**Ce qui a échoué**
- Firecrawl a refusé le lot de 20 recherches (5 titres × itch.io, App Store, Google Play, Steam) : crédits épuisés, HTTP 402, recharge annoncée dans environ 9 h 30.
- L'accès direct est bloqué par le réseau de la session pour itch.io, store.steampowered.com, itunes.apple.com et play.google.com. Ces hôtes doivent être autorisés dans les réglages réseau pour refaire le contrôle.
- **Les 4 stores, les slugs itch.io et les domaines ne sont donc pas re-vérifiés directement.**

**Ce qui a été fait** : 8 recherches web fraîches le 2026-12-15.

| Titre | Jeu au nom exact | Nouveau par rapport aux fiches | Slug itch et domaines .com / .io / .games |
|---|---|---|---|
| Reboing | Aucun dans le web indexé (2 requêtes, dont une ciblée stores) | Voisins supplémentaires : « Rebounder » (https://www.gematsu.com/games/rebounder, https://sonicsketcher.itch.io/rebounder). Rebounce de Hasbro confirmé (https://www.geekyhobbies.com/rebounce-rules/). | Aucune page indexée pour reboing.com, reboing.io, reboing.games ou reboing.itch.io. Existence réelle : **non vérifié** (pas de WHOIS). |
| Sprounce | Aucun | Rien de neuf. Le moteur dérive vers « Sprong » (https://mobygames.com/game/158309/sprong) et « Sproing » (https://www.thegamecrafter.com/games/sproing). | Aucune page indexée ; le moteur renvoie des pages Sprunki (https://itch.io/games-like/4093504/sprunkidsagain). **Non vérifié.** |
| Boingarden | Aucun | Rien de neuf. Dérive vers Boing Boing et Bogaarden (https://en.wikipedia.org/wiki/Bogaarden). | **Non vérifié** (non cherché). |
| Mushboing | Aucun | Correction vers « Mushboom » (https://wikiofmana.com/wiki/Mushboom) et « Mushaboom » de My Singing Monsters (https://www.ifanzine.com/?p=153334). | **Non vérifié** (non cherché). |
| Seed Ricochet | Aucun | **Aggravant** : Seedsong (https://sproutkite.itch.io/seedsong) est décrit comme une graine qu'on lance, qui rebondit « with every ricochet » et prend racine, avec un type de graine nommé « Sprout ». Concept et vocabulaire quasi identiques. | **Non vérifié** (non cherché). |

**Contrôles directs antérieurs** (faits par les agents précédents, pas refaits ici) :
- Sprounce et Reboing : Steam 0 résultat.
- Boingarden : itch.io 1 résultat sans rapport.
- Mushboing : itch.io 9 résultats approchants, aucun exact (voisins MushBounce, MushBonk).
- Seed Ricochet : aucun titre avec les deux mots dans les 54 premiers résultats itch.io.
- **Reboing n'a jamais été contrôlé en direct sur itch.io, l'App Store ni Google Play.** C'est le premier contrôle à faire avant d'adopter le nom.

## 4. Recommandation : « Reboing »

**Pourquoi lui**
- « Re » + « boing » dit le rebond et « on recommence après l'échec ».
- Il se lit, se dit et s'écrit pareil en français et en anglais : 7 lettres, 2 syllabes, sans accent, slug propre `reboing`.
- Le mot exact n'apparaît nulle part dans le web indexé, donc les requêtes « reboing … » seraient à nous dès l'indexation.
- Il n'a ni voisinage Sprunki (défaut de Sprounce) ni connotation « shroom » ou « mush ».

**Ses faiblesses**
- Il ne dit pas « ça pousse » : le sous-titre et le visuel doivent le faire.
- Il a des voisins en « Rebounce » : jeu Steam (https://store.steampowered.com/app/3948040/Rebounce/), app iOS, jeu Hasbro.
- Tant que le jeu n'est pas indexé, les moteurs corrigeront vers « Rebound », « Rebounce », voire « rebooting » (ce dernier est mon jugement, non sourcé).

**Nom et sous-titres**
- **Nom** : « Reboing » seul sur itch.io, CrazyGames et Poki ; écrit à l'identique dans la balise `<title>`, les liens et les réseaux.
- **Stores mobiles, titre** (30 caractères max) : « Reboing: Bounce & Grow ».
- **Sous-titre EN** : « Launch, Crash, Grow Your Path ».
- **Sous-titre FR** : « Rebondis, plante-toi, repousse » (30 caractères).
- **Rapport avec le français** : même nom partout, pas de nom d'affichage FR séparé. « Ça repousse ! » devient le slogan français (page, écran-titre, bande-annonce), ce qui garde l'idée du titre de travail sans le problème du « Ç ».

**Requêtes à gagner**
- À nous dès l'indexation : « reboing », « reboing game », « reboing jeu », « reboing online », « reboing unblocked », « reboing itch », « reboing crazygames », « reboing poki ».
- Requêtes génériques (« mushroom bounce game », « seed launcher game », « jeu de lancer champignon ») : à viser par la description et les tags, sans promesse de premier rang.

**Tags**
- itch.io : `launcher`, `physics`, `upgrades`, `cute`, `casual`, `2d`, `mushrooms`, `incremental`, `singleplayer`, `arcade`. Ils servent aux pages de navigation, pas à la recherche. Existence exacte de chaque tag : non vérifié.
- CrazyGames : catégorie Casual ou Arcade ; tags souhaités launch, upgrade, physics, mouse, mobile, 1 player. Liste officielle non vérifiée, et c'est le portail qui tranche.

**Slogan**
- EN : « Every fail grows your path. »
- FR : « Chaque raté fait pousser ton chemin. »

**Dauphins**
1. **Boingarden** (29) : garde l'image de « Bounce Garden » en un mot possédable. Défaut : hésitation « Boing Garden » / « Boinggarden » à la frappe.
2. **Sprounce** (28) : le plus « marque » et dit rebond + pousse. Défauts : le son « spr-ounce » est difficile en français, et il risque d'être pris pour un mod Sprunki sur itch.io.

Si la pousse doit absolument être dans le nom, prendre Boingarden.

## 5. Limites

- **Ceci n'est pas une recherche d'antériorité juridique.** Aucune base de marques (INPI, EUIPO, USPTO, OMPI) n'a été interrogée, pour aucun titre.
- **À faire par un humain avant d'adopter « Reboing »** :
  1. Taper « Reboing » dans la recherche d'itch.io, de l'App Store (FR et US), de Google Play et de Steam.
  2. Ouvrir reboing.itch.io et itch.io/search?q=reboing.
  3. Vérifier par WHOIS reboing.com, reboing.io et reboing.games, et réserver si libre.
  4. Chercher « Reboing » et « Rebounce » dans les bases INPI, EUIPO, USPTO et OMPI (classes 9 et 41).
  5. Vérifier les pseudos sur les réseaux sociaux et sur CrazyGames et Poki.
- La recherche web utilisée ne garantit pas la correspondance exacte ni l'exhaustivité : un jeu récent ou mal indexé peut avoir échappé.
- Les sens gênants dans d'autres langues (ES, PT, DE) relèvent de mes connaissances, sans source.
- Aucun fichier écrit, aucune donnée personnelle envoyée, rien d'utile dans la mémoire.