# ARCHITECTURE — Boingarden

Titre de travail précédent : Ça Repousse.

Version 1.2 — 15/12/2026. Document technique associé à `GDD.md` v1.2, qui fait foi en cas d'écart. À valider avant la maquette jouable (phase 5).

**Journal des changements, version 1.1 → 1.2**

| Sujet | Ce qui change | Où |
|---|---|---|
| Titre | Boingarden ; clés `boingarden:` ; zip `boingarden-<version>-itch.zip` ; crochet de test `window.__BG__` | 1.2, 7.1, 9.2 |
| Règles du vol | Ordre exact du pas repris du GDD 4.2 (toucher, vent, intégration, bornes, bulles, plafond, chapeaux, porte, sol) ; intégration exacte ; g = 16 ; `vx` plafonné à 9 m/s (10 sous vent arrière), plancher 5 après un rebond ; inclinaison 30° ; chapeau au centre le plus proche ; un seul battement entre deux rebonds | 3.2, 4.3 |
| Rebond parfait | Même toucher que le battement ; regard en avant de `W` secondes dans la simulation ; sortie × 1,15, +1 battement | 4.3 |
| Jardin | Plancher de plantation à 6 m du lance-pierre en service ; zone sans pousse autour du relais ; palier 4 plein qui plante à côté ; garantie de première fusion ; sauvages pâles ; Chapeau large borné par les voisins | 4.2 |
| Biomes | Dispositions **écrites en données** (plus de générateur) ; relais à mi-biome ; règles et nombres v1.2 | 4.5 |
| Caméra | Cadre la graine **et** le point de chute prévu ; dézoom jusqu'à 36 m ; tailles minimales en portrait | 6.5 |
| Réserves | Tailles calculées sur le pire cas (densité simulée, dézoom maximal) | 6.3 |
| Sauvegarde | Essai consommé au lâcher : clé `boingarden:vol` écrite au lâcher et à chaque toucher, vol rejoué au rechargement | 3.4, 7 |
| Lancer du jour | 5 lancers avec plantation, débloqué à la première porte, récompense en spores | 8 |
| Retiré | Jardins imposés et codes, Aperçu, Coque et ricochets, Récolte, palier 5 et gerbe, générateur de disposition, file de 30 objectifs, musique d'après-fin | partout |
| Annexe | Règles problématiques de la v1.1 : toutes résolues ou sans objet | Annexe |

**Conventions**
- **VDT** = valeur de départ à tester. Tout nombre de ce document est une VDT, sauf ceux marqués **[MESURÉ]** (commande exécutée dans le conteneur du projet), **[SIM]** (repris du GDD v1.2 ou mesuré avec `tools/sim_equilibrage.py` le 15/12/2026) ou **vérifié par simulation (15/12/2026)** (règle du GDD réglée par simulation).
- **[LU]** = lu le 14/12/2026 dans une documentation officielle (non essayé).
- **AVP** = à vérifier au premier prototype.
- « GDD x.y » renvoie aux sections de `GDD.md`. Les règles de jeu sont écrites dans le GDD ; ce document dit **où** et **comment** elles sont codées, et fixe ce que le GDD laisse ouvert (liste close dans `PLAN_PRODUCTION.md`, section 2).
- Source des points d'API Phaser 4 : le paquet npm `phaser@4.3.0` lui-même (`skills/`, `changelog/v4/`, `types/phaser.d.ts`). Aucune API Phaser 3 n'est supposée exister.

---

## 1. Pile technique, versions exactes, scripts

### 1.1 Versions (`npm view <paquet> version`, 14/12/2026) [MESURÉ]

| Paquet | Version | Rôle | Remarque |
|---|---|---|---|
| Node.js | 22.23.5 | Outils | Retrait des types natif actif (`process.features.typescript = "strip"`) |
| npm | 10.9.9 | Gestionnaire | `package-lock.json` commité, versions exactes (pas de `^`) |
| `phaser` | 4.3.0 | Rendu, entrées, son, scènes | Seule dépendance d'exécution. Dépend de `eventemitter3` |
| `vite` | 8.4.3 | Serveur de dev et build | Exige Node `^20.19 || >=22.12` |
| `typescript` | 7.0.2 | Vérification des types | `tsc --noEmit` passe sur un fichier d'essai utilisant Phaser 4.3.0 [MESURÉ] |
| `vitest` | 5.1.2 | Tests unitaires | Compatible `vite ^8`, Node `^22.12` |
| `@playwright/test` | 1.66.0 | Test de fumée navigateur | Chromium présent dans le conteneur (WebGL2 en headless) |
| `@biomejs/biome` | 2.6.11 | Lint + formatage | Remplace ESLint + Prettier |
| `@types/node` | 22.20.8 | Types pour `tools/` | Dernière de la branche 22 |

Tous sous licence libre (MIT ou Apache-2.0), gratuits.

**Pourquoi pas ESLint.** `typescript-eslint@8.76.0` déclare `typescript >=4.8.4 <6.1.0` : incompatible avec TypeScript 7.0.2 [MESURÉ]. Repli si Biome pose problème : TypeScript 6.0.x + ESLint 10.17.0 + typescript-eslint.

**Aucune autre dépendance d'exécution** : pas de moteur physique, pas de bibliothèque d'état, de validation ni d'i18n. Tout ajout est justifié dans `PROJECT_STATE.md`.

Python 3 (bibliothèque standard) sert seulement à `tools/sim_equilibrage.py`, contre-vérification gardée jusqu'à la fin du dernier jalon de biome (J4, section 9.3).

### 1.2 Scripts npm

| Script | Commande | Effet |
|---|---|---|
| `dev` | `vite` | Serveur local avec rechargement |
| `typecheck` | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.sim.json` | Types de tout le projet, puis de la simulation seule (sans DOM) |
| `lint` | `biome check .` | Lint + format (vérification) |
| `format` | `biome check --write .` | Corrige |
| `test` | `vitest run` | Tests unitaires |
| `build` | `vite build` | Sortie dans `dist/`, chemins relatifs |
| `preview` | `vite preview --port 4173` | Sert `dist/` |
| `e2e` | `playwright test` | Fumée sur le build |
| `balance` | `node tools/sim/balance.ts` | Robots TypeScript, tableaux d'équilibrage (9.3) |
| `size` | `node tools/check-size.mjs` | Échoue si un budget de poids est dépassé (10.3) |
| `pack` | `node tools/pack.mjs` | Crée `release/boingarden-<version>-itch.zip` |
| `check` | `typecheck && lint && test && build && size && e2e` | Avant chaque commit important |

---

## 2. Arborescence

```
/
├─ index.html                  page unique, <title>Boingarden</title>, <div id="game">, aucun texte visible ;
│                              <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
│                              obligatoire (sans elle, largeur mobile de 980 px [MESURÉ])
├─ package.json  package-lock.json  vite.config.ts (base: './')  vitest.config.ts  playwright.config.ts
├─ biome.json                  interdit l'import de 'phaser' sous src/sim, src/core, src/data
├─ tsconfig.json               tout le projet (lib ES2022 + DOM)
├─ tsconfig.sim.json           src/sim + src/core + src/data, lib ES2022 SANS DOM, types: []
├─ public/assets/              atlas/ (core, ui, biome1..4), audio/sfx, audio/music, fonts/ (police OFL + licence)
├─ assets-src/                 sources des images avant mise en atlas (non livrées)
├─ src/
│  ├─ main.ts                  crée l'adaptateur, charge la sauvegarde (et rejoue un vol interrompu, 7.4), crée Phaser.Game
│  ├─ core/                    PUR : rng.ts (mulberry32), hash.ts (FNV-1a), detmath.ts, types.ts
│  ├─ sim/                     PUR (section 3)
│  │  ├─ constants.ts          DT, SIM_VERSION
│  │  ├─ flight.ts             createFlight, stepFlight, simulateFlight, predictPath, lookahead du rebond parfait
│  │  ├─ bounce.ts             rebond sur chapeau, plafond
│  │  ├─ gardenView.ts         tableaux de collision d'un vol (rayons avec Chapeau large borné)
│  │  ├─ garden.ts             plantation, fusion, palier 4 plein, plafond de 60, pousse des sauvages
│  │  ├─ mushroom.ts           palier, rayon, hauteur, V_min dérivés
│  │  ├─ biomeRules.ts         bulles, mares, vent, plafond (une fonction par règle)
│  │  ├─ aimAssist.ts          aide à la visée (GDD 2)
│  │  ├─ loadout.ts            niveaux d'amélioration → paramètres de vol
│  │  ├─ economy.ts            gain d'un lancer, prix, achat
│  │  ├─ objectives.ts         tirage, seuils, remplacement (GDD 9.1), succès, records
│  │  ├─ daily.ts              jardin du jour
│  │  └─ replay.ts             format de rejeu, empreinte
│  ├─ data/                    DONNÉES, aucun code
│  │  ├─ biomes.ts             les 4 BiomeConfig, dispositions de référence comprises (GDD 7)
│  │  ├─ mushroomTypes.ts      commun, nénuphar
│  │  ├─ tiers.ts              4 paliers
│  │  ├─ upgrades.ts           5 améliorations, prix niveau par niveau (GDD 6.2)
│  │  ├─ objectives.ts         9 types d'objectifs, 20 succès
│  │  └─ tuning.ts             toutes les valeurs physiques (GDD 4.1)
│  ├─ state/                   gameState.ts (actions), save.ts, pendingFlight.ts, migrations.ts
│  ├─ platform/                PlatformAdapter.ts, WebAdapter.ts, CrazyGamesAdapter.ts (squelette), MemoryAdapter.ts
│  ├─ i18n/                    i18n.ts, fr.ts, en.ts
│  ├─ audio/                   AudioManager.ts, sounds.ts
│  ├─ input/                   InputController.ts, aimMath.ts (PUR), tapAim.ts (option « visée par touchers »)
│  ├─ render/                  viewport.ts (PUR), camera.ts (PUR : cadrage), WorldView.ts, MushroomView.ts, SeedView.ts,
│  │                           SlingView.ts, TrajectoryView.ts, LandingMarker.ts, MiniTrackView.ts, Pools.ts, Juice.ts, quality.ts
│  ├─ scenes/                  BootScene.ts, PreloadScene.ts, GameScene.ts, UiScene.ts
│  │  └─ ui/                   HudLayout, ShopPanel, MapPanel, RecordsPanel, PausePanel, ResultBanner, EndPanel, FocusNav
│  └─ debug/                   crochet de test (?test=1), panneau de réglage (dev seulement)
├─ tests/  unit/ · fixtures/ (vols de référence Python, rejeux, sauvegardes) · e2e/
└─ tools/
   ├─ sim_equilibrage.py       EXISTANT : simulateur Python du GDD v1.2 ; contre-vérification jusqu'à la fin de J4
   ├─ sim_equilibrage_v0.py    EXISTANT, obsolète (règles v1) : à retirer au premier commit de code
   ├─ export_vols.py           à écrire (J0-7) : vols de référence pas à pas depuis sim_equilibrage.py
   ├─ sim/                     balance.ts, bots.ts, out/ (ignoré par git)
   ├─ pack-atlas.mjs  check-size.mjs  pack.mjs
```

Règle de dépendance (vérifiée par le lint et par un test) :

```
data ──► core ◄── sim ◄── state ◄── scenes / render / input / audio
                                     ▲
platform, i18n ──────────────────────┘
```
`core`, `sim` et `data` n'importent jamais `phaser`, `window`, `document`, `localStorage`, `Date`, `performance` ni `Math.random`.

---

## 3. Principe central : simulation pure et déterministe, séparée du rendu

### 3.1 Règles

| Règle | Détail |
|---|---|
| Aucune dépendance | `src/sim`, `src/core`, `src/data` compilent avec `tsconfig.sim.json` (pas de DOM). Ils tournent tels quels dans vitest, Node (`tools/sim`) et le navigateur |
| Pas fixe | `DT = 1/120 s` (GDD 4). Le temps est un entier : `tick`. Aucune durée réelle n'entre dans la simulation |
| Entrées discrètes | Angle en dixièmes de degré (entier 200–700), puissance en millièmes (entier 300–1000), touchers = numéros de tick. Mêmes entiers, même vol |
| Hasard à graine | `mulberry32` uniquement. Le vol ne tire aucun nombre au hasard ; seul le jardin du jour en tire |
| Trigonométrie maison | `detmath.sinDeg(d)` / `cosDeg(d)` sur un réel de −90 à 90° (lancer : 20–70° ; inclinaison : ±30°), polynôme évalué avec `+` et `×`. `+ − × ÷ sqrt` sont exacts au bit près entre navigateurs (IEEE 754) ; `Math.sin/cos/pow` ne le sont pas garantis. Interdits dans `sim` |
| Aucune allocation par pas | `stepFlight` modifie un `FlightState` existant ; événements dans un tampon réutilisé ; le regard en avant du rebond parfait utilise un état de travail préalloué (`ctx.scratch`) |
| Versionnée | `SIM_VERSION` (entier) augmente à tout changement de règle ou de valeur physique. Inscrite dans les rejeux, la sauvegarde, la clé de vol en cours et le texte de partage |

### 3.2 Ordre exact du pas (GDD 4.2, point 3)

Ordre figé ; le changer impose `SIM_VERSION + 1` :

1. **Toucher** en attente (au plus un par pas) : règle de 4.3.
2. **Vent** (biome 3) : `ax` = ±2 m/s² si `y > 6` et `x` dans une zone, d'après la position **au début du pas** ; arrière annulé si `vx ≥ 10`, face annulé si `vx ≤ 5` ; une zone arrière où la graine passe au-dessus de 6 m est marquée « prise ».
3. **Intégration exacte** : `x += vx·dt + ax·dt²/2 ; y += vy·dt − g·dt²/2 ; vx += ax·dt ; vy −= g·dt` (g = 16).
4. **Bornes** (biome 3) : `vx` ramené entre 5 et 10.
5. **Bulles** (biome 1) : centre à moins de 1,5 + 0,35 m d'une bulle non prise pendant ce lancer → prise ; stock +1 si stock < maximum + 1.
6. **Plafond** (biome 4) : si `y + r_g > plafond(x)` : `y = plafond(x) − r_g`, `vy = −0,3·|vy|`, `vx` inchangé.
7. **Chapeaux** (4.3).
8. **Porte** : `x ≥ longueur du biome` → phase `door`.
9. **Sol** : `y ≤ r_g` → phase `crashed`.

Les pointillés de visée et le point de chute ne sont **jamais** calculés par une formule à part : `predictPath` appelle `stepFlight` sur une copie. Prévision et vol réel ne peuvent pas diverger, vent, bulles et plafond compris. (Résolu : l'écart Euler / parabole de la v1.1 n'existe plus, le GDD 4.2 écrit l'intégration exacte.)

### 3.3 Boucle temps réel (dans `GameScene.update`)

```ts
acc += Math.min(deltaMs, 100) * timeScale;      // 100 ms max : pas de spirale après un onglet gelé
while (acc >= DT_MS) {
  prev.copyFrom(flight);                         // pour l'interpolation
  const touch = input.consumeTouchFor(flight.tick);   // au plus un toucher par tick
  if (touch) pending.addTouch(flight.tick);           // écrit aussi la clé boingarden:vol (7.2)
  stepFlight(flight, ctx, touch, events);
  acc -= DT_MS;
}
view.render(prev, flight, acc / DT_MS);          // interpolation linéaire
juice.play(events); events.length = 0;
```

- **Datation du toucher.** Le toucher est rangé dans le pas qui correspond à l'horodatage de l'événement de pointeur (`event.timeStamp`), parmi les pas de la prochaine mise à jour, jamais dans un pas déjà calculé. Cela retire jusqu'à une image de latence, utile pour la fenêtre de 0,10 s (GDD 15, question 4). **AVP** sur téléphone. Un deuxième toucher dans le même pas est reporté au pas suivant.
- `timeScale` : 1 ; 0,8 avec « vol ralenti » ; 0 pendant l'arrêt sur image de 40 ms ; ~0,3 pendant le ralenti de porte. Ces effets agissent **seulement** sur l'accumulateur : la suite de ticks est identique. La fenêtre du rebond parfait étant comptée en ticks, elle s'allonge d'autant en temps réel (GDD 12).
- À 30 images/s : 4 pas par image ; à 60 : 2 ; à 120 : 1. Résultat identique.
- Garde-fou : crash forcé après `MAX_TICKS = 120 × 120` (120 s). [SIM] vol le plus long : 31 s ; le simulateur Python utilise 240 s, jamais atteint.

### 3.4 Rejeu et essai consommé au lâcher

Un lancer est entièrement décrit par `{ simVersion, contexte (biome, jardin avant le lancer, équipement, lance-pierre en service), LaunchInput (après l'aide à la visée), touchTicks }`. Usages : vol interrompu par un rechargement (GDD 11, 7.4), vols de référence, robot d'équilibrage, rapport de bug, panorama de fin.

---

## 4. Modules, responsabilités, interfaces publiques

Champs en `readonly` partout où l'objet est une donnée de configuration.

### 4.1 `core`

```ts
export type BiomeId = 1 | 2 | 3 | 4;
export type MushroomTypeId = 'common' | 'lily';
export type UpgradeId = 'flaps' | 'tempo' | 'spring' | 'wideCap' | 'power';   // GDD 6.2
export type Lang = 'fr' | 'en';

export interface Rng { next(): number; int(minIncl: number, maxIncl: number): number; fork(label: string): Rng; }
export function mulberry32(seed: number): Rng;
export function fnv1a32(text: string): number;          // entier non signé 32 bits
export function sinDeg(deg: number): number;             // déterministe, −90 ≤ deg ≤ 90
export function cosDeg(deg: number): number;
```
`fork(label)` = `mulberry32(seed ^ fnv1a32(label))` : ajouter un tirage dans un sous-flux ne décale pas les autres.

### 4.2 `sim` — jardin et champignons (GDD 4.2 points 7 à 10, 5)

```ts
export interface Mushroom {
  id: number;             // croissant, unique dans le jardin
  x: number;              // mètres depuis le début du biome
  mass: number;           // entier 1..5
  type: MushroomTypeId;
  wild: boolean;          // sauvage : pâle, sans pois (GDD 5.1)
}
export interface Garden { biome: BiomeId; mushrooms: Mushroom[]; nextId: number; }   // TOUJOURS trié par x

export interface MushroomShape { tier: 1 | 2 | 3 | 4; baseR: number; h: number; vMin: number; }
export function shapeOf(m: Mushroom, loadout: Loadout): MushroomShape;   // GDD 5.2 × type × Ressort

export interface PlantContext {
  slingX: number;                 // lance-pierre en service (0 ou relais)
  relayX: number | null;          // relais du biome, allumé ou non
  inPond: boolean;                // abscisse retenue dans une mare (biome 2)
  forceFusion: boolean;           // garantie de première fusion (GDD 2) : lancer 3 sans fusion jusque-là
}
export interface PlantResult {
  kind: 'planted' | 'grew' | 'none';            // 'none' = porte
  x: number;                                    // abscisse retenue (plancher, relais, à côté d'un plein)
  mushroomId: number | null;
  besideFull: boolean;                          // planté à côté d'un palier 4 plein (règle 9)
  adoptedWild: boolean;                         // un sauvage est devenu un champignon du joueur
  forced: boolean;                              // la garantie de fusion a joué hors de portée normale
  tierUp: boolean;
  merges: ReadonlyArray<{ absorbedId: number; intoId: number }>;   // pour l'animation
  capMerge: boolean;                            // plafond de 60 atteint
}
export function plantAt(garden: Garden, xCrash: number, ctx: PlantContext): PlantResult;   // modifie garden
export function growWilds(garden: Garden, wilds: ReadonlyArray<{ x: number; mass: number }>): number[];  // ids poussés
```

Règles codées (GDD 4.2, toutes **vérifié par simulation (15/12/2026)**) :
- **Abscisse retenue** : `max(xCrash, slingX + 6)` (`X_PLANT_MIN = 6 m`). Autour du relais, rien ne pousse de `relayX − 3` à `relayX + 6` : un crash dans `[relayX − 3, relayX)` plante en `relayX − 3`, un crash dans `[relayX, relayX + 6)` en `relayX + 6`.
- **Fusion** : parmi les champignons non pleins avec `|x − x_i| < baseR_i + 2,0`, le plus proche gagne +1 de masse et ne bouge pas ; un sauvage touché devient au joueur. Sinon champignon neuf de masse 1. `baseR` = rayon du palier × 1,4 pour un nénuphar, **sans** Chapeau large : un achat ne fait jamais fusionner le jardin.
- **Palier 4 plein** (masse 5) : si seuls des pleins sont à portée, le neuf pousse à `baseR + 2,0` du centre du plein le plus proche, du côté du crash (de l'autre côté si cela passe sous le plancher) ; la règle de fusion s'applique à sa nouvelle place.
- **Garantie de fusion** : `forceFusion` → fusion avec le champignon le plus proche quelle que soit la distance.
- **Fusion en chaîne** : tant que `x_b − x_a < baseR_a + baseR_b`, masse = somme plafonnée à 5 ; position et type du plus massif (égalité : celui de gauche) ; reste sauvage seulement si les deux l'étaient.
- **Plafond de 60** : au-delà, les deux voisins les plus proches fusionnent.
- **Pousse des sauvages** (biome 1 après le lancer 1, relais) : sautée si `|x − x_i| < baseR_i + baseR_sauvage + 0,5` pour un champignon existant.
- Conséquence utile pour le rendu : deux centres sont toujours à **2,4 m au moins** (deux paliers 1), d'où les bornes de 6.3.

### 4.3 `sim` — vol (GDD 4.1, 4.2)

```ts
export interface LaunchInput { angleDeciDeg: number; powerPermille: number; }   // 200..700 ; 300..1000
export interface Loadout { levels: Readonly<Record<UpgradeId, number>>; }       // aventure : niveaux du joueur ; jour : imposé

export interface DerivedLoadout {          // loadout.ts, calculé une fois par lancer
  vMax: number;                            // 18 m/s fixe (Puissance retirée, GDD 6.2 v1.2b)
  flapsMax: number;                        // niveau de Battements (0..8) ; stock plafonné à flapsMax + 1
  perfectWindowTicks: number;              // round((0,10 + 0,02 × Tempo) × 120) : 12..31
  springBonus: number;                     // +1 m/s par niveau de Ressort
  wideCapK: number;                        // 1 + 0,03 × niveau de Chapeau large
}

export interface GardenView {              // gardenView.ts : tableaux triés par x, construits une fois par lancer
  ids: Int32Array; x: Float64Array; h: Float64Array; r: Float64Array; vMin: Float64Array;
  maxR: number;
}
// r_i = baseR_i × k_i, k_i = min(wideCapK, d_ij / (baseR_i + baseR_j)) pour ses deux voisins j (GDD 5.4)

export interface FlightContext {
  readonly tuning: Tuning;                 // data/tuning.ts
  readonly biome: BiomeConfig;             // règle et disposition comprises
  readonly view: GardenView;               // jardin figé pendant le vol
  readonly loadout: DerivedLoadout;
  readonly slingX: number;
  readonly scratch: FlightState;           // état de travail du regard en avant
  readonly scratchEvents: SimEvent[];
}

export type FlightPhase = 'flying' | 'crashed' | 'door';

export interface FlightState {
  tick: number;
  x: number; y: number; vx: number; vy: number;
  flapsLeft: number; flapCap: number;      // flapCap = flapsMax + 1
  flapUsedSinceBounce: boolean;
  perfectArmed: boolean;
  bounces: number; perfects: number; flapsUsed: number;
  bubblesMask: number; tailZonesMask: number; ceilingContacts: number;
  phase: FlightPhase;
  copyFrom(other: FlightState): void;
}

export type SimEvent =
  | { t: 'flap' } | { t: 'perfectArmed' } | { t: 'tapIgnored' }
  | { t: 'bounce'; mushroomId: number; offset: number; speedOut: number; perfect: boolean }
  | { t: 'bubble'; index: number }
  | { t: 'windEnter' | 'windExit'; zone: number }
  | { t: 'ceiling'; x: number }
  | { t: 'crash'; x: number }
  | { t: 'door' };

export type SimStep = (s: FlightState, ctx: FlightContext, touch: boolean, out: SimEvent[]) => void;
export function createFlight(ctx: FlightContext, input: LaunchInput): FlightState;
export const stepFlight: SimStep;

export interface FlightOutcome {
  phase: 'crashed' | 'door';
  x: number; ticks: number;
  bounces: number; perfects: number; flapsUsed: number;
  bubbles: number; tailZones: number; ceilingContacts: number;
  stateHash: number;                       // FNV-1a de l'état final arrondi : tests de rejeu
}
export function simulateFlight(ctx: FlightContext, input: LaunchInput, touchTicks: readonly number[]): FlightOutcome;

/** Prévision : avance une copie sans toucher, écrit (x, y) tous les `everyTicks`. */
export function predictPath(
  ctx: FlightContext, from: FlightState, stopAfterContacts: number, everyTicks: number, out: Float32Array,
): { points: number; hitMushroomId: number | null; landX: number; landTick: number };
```

Règles codées :
- **Départ** : `(slingX ; 1,5)`, `v0 = vMax × puissance`, `vx = min(v0·cosθ, 9)`, `vy = v0·sinθ`, stock = `flapsMax`. Au-delà d'une certaine puissance, tirer plus fort envoie plus haut, pas plus loin.
- **Toucher** (étape 1 du pas) : si `perfectArmed`, ignoré. Sinon **regard en avant** : copie dans `ctx.scratch`, jusqu'à `perfectWindowTicks` pas sans toucher ; si un rebond sur chapeau y a lieu → `perfectArmed`. Sinon **battement** si `flapsLeft > 0` et `!flapUsedSinceBounce` : `vy = max(vy, 0) + 6,5`, `vx` inchangé. Sinon `tapIgnored`. Coût : 31 pas au plus par toucher.
- **Chapeaux** : contact si `vy < 0`, `y ≥ h` et `(x − x_c)² + (y − h)² < (r + r_g)²` ; candidats par dichotomie sur `x ± (maxR + r_g)` ; **si deux chapeaux sont touchés au même pas, le centre le plus proche gagne**. Sortie : `s = clamp((x − x_c)/r, −1, 1)`, `φ = 30°·s` ; `v_n' = max(0,85·|v_n|, V_min)`, × 1,15 et stock +1 (plafonné) si rebond parfait, puis `min(v_n', 30)` ; `v_t' = 0,97·v_t` ; `vx = min(9, max(5, …))`. Replacement le long du rayon géométrique (centre du chapeau → graine) à la distance `r + r_g`. `flapUsedSinceBounce = false`.
- `V_min` = palier (13 / 14,5 / 16 / 17,5) + `springBonus` (−3 pour un nénuphar).
- Rien d'autre ne remet le battement à disposition : ni le plafond, ni une bulle.

### 4.4 `sim` — économie (GDD 6)

```ts
export interface UpgradeDef { readonly id: UpgradeId; readonly maxLevel: number; readonly costs: readonly number[]; }
export interface LaunchGain { base: number; door: number; objectives: number; total: number; }

export interface Economy {
  gainFor(outcome: FlightOutcome, biome: BiomeConfig, firstDoor: boolean): Omit<LaunchGain, 'objectives' | 'total'>;
  costOf(id: UpgradeId, currentLevel: number): number | null;       // null = niveau max
  canBuy(state: GameState, id: UpgradeId): boolean;
  buy(state: GameState, id: UpgradeId): boolean;                    // (Puissance retirée en v1.2b : aucun effet de bord)
  cheapestAffordable(state: GameState): UpgradeId | null;           // pastille de la boutique
}
```
- `base = floor((x + 2 × rebonds) × M_biome)`, `x` compté depuis le début du biome ; `door = 200 × M_biome` la première fois seulement (`BiomeProgress.doorPaid`).
- Prix : **tableaux** recopiés du GDD 6.2 (4 améliorations, 37 niveaux, 55 750 spores au total, v1.2b), testés ligne par ligne.

### 4.5 Biomes : configuration en données (GDD 7)

```ts
export type BiomeRule =
  | { kind: 'bubbles'; radius: number }                                // 1,5 m
  | { kind: 'ponds'; lilyRadiusK: number; lilyVMinDelta: number }      // 1,4 ; −3
  | { kind: 'wind'; accel: number; minY: number; vxMin: number; vxMax: number }   // 2 ; 6 ; 5 ; 10
  | { kind: 'ceiling'; height: number; lowHeight: number; rampM: number; restitution: number };  // 11 ; 8 ; 4 ; 0,3

export interface BiomeLayout {             // écrite en dur, identique pour tous (GDD 7, « Disposition de référence »)
  readonly bubbles: ReadonlyArray<{ x: number; y: number }>;
  readonly ponds: ReadonlyArray<{ x0: number; x1: number }>;
  readonly winds: ReadonlyArray<{ x0: number; x1: number; dir: 1 | -1 }>;
  readonly lowPassages: ReadonlyArray<{ x0: number; x1: number }>;
}

export interface BiomeConfig {
  readonly id: BiomeId;
  readonly nameKey: string;
  readonly lengthM: number;                                   // 235 / 290 / 300 / 245
  readonly relayM: number;                                    // longueur / 2
  readonly sporeMult: number;                                 // 1 / 2 / 3 / 4
  readonly wilds: ReadonlyArray<{ x: number; mass: number; afterLaunch: number }>;   // 0 = présent au départ
  readonly relayWilds: ReadonlyArray<{ dx: number; mass: number }>;                   // +9/2, +19/2, +30/1
  readonly rule: BiomeRule;                                   // UNE seule règle
  readonly layout: BiomeLayout;
  readonly atlasKey: string; readonly musicKey: string; readonly ambienceKey: string;
  readonly palette: { sky: number; ground: number; accent: number };   // DIRECTION_ARTISTIQUE.md §5
}
export function ceilingAt(rule: Extract<BiomeRule, { kind: 'ceiling' }>, layout: BiomeLayout, x: number): number;
```
- Plafond : fonction continue (11 m, 8 m dans les passages, rampes de 4 m avant et après) : aucune paroi verticale, aucun blocage.
- Le générateur de disposition de la v1.1 est retiré : une disposition se modifie en éditant `data/biomes.ts`, puis en relançant `npm run balance` (et le simulateur Python jusqu'à J4, avec la même donnée).
- Ajouter une règle = un cas dans `BiomeRule` + une fonction dans `biomeRules.ts`.

### 4.6 État du jeu

```ts
export type RunMode = { kind: 'adventure'; biome: BiomeId } | { kind: 'daily'; dateKey: number };

export interface BiomeRecords { distance: number; bounces: number; perfects: number; bubbles: number; tailZones: number; lowPassages: number; }
export interface BiomeProgress {
  garden: Garden;
  launches: number;          // lancers faits dans ce biome (pousse des sauvages après le lancer 1)
  relayOn: boolean;          // une fois allumé, les lancers partent du relais
  doorPaid: boolean;         // bonus de porte versé (une fois par biome)
  records: BiomeRecords;
}

export type ObjectiveType = 'distance' | 'bounces' | 'garden' | 'perfects' | 'tier' | 'bubbles' | 'lilies' | 'wind' | 'vault';
export interface ActiveObjective { type: ObjectiveType; threshold: number; age: number; }   // age = lancers sans succès

export interface Options {
  lang: Lang | 'auto'; musicVol: number; sfxVol: number; muted: boolean;
  reducedEffects: boolean | 'auto'; reducedParticles: boolean; slowFlight: boolean; tapAim: boolean;
}

export interface DailyDay { dateKey: number; garden: Garden; loadout: Loadout; biome: BiomeId;
                            triesUsed: number; best: number; rewarded: boolean; slowFlight: boolean; }

export interface GameState {
  spores: number;
  levels: Record<UpgradeId, number>;
  biomes: Record<BiomeId, BiomeProgress>;
  unlockedBiome: BiomeId; currentBiome: BiomeId;
  finished: boolean;                                   // fin jouée (une seule fois, GDD 8.1)
  totalLaunches: number;                               // aide à la visée (3 premiers), garantie de fusion (lancer 3)
  firstFusionDone: boolean; aimAssistNext: boolean;    // aimAssistNext : posé aux 3 premiers lancers seulement (v1.2b)
  objectives: { active: (ActiveObjective | null)[]; ptr: number; excluded: ObjectiveType[] };
  achievements: string[];
  records: { bestBounces: number; bestPerfects: number; longestFlightTicks: number;
             finishLaunches: number | null; finishPlayMs: number | null };
  stats: { playMs: number; planted: number; biggestMass: number };
  daily: { today: DailyDay | null; history: { dateKey: number; best: number; slowFlight: boolean }[]; streak: number };
  options: Options;
}
```
- `stats.playMs` : temps réel hors pause et onglet caché, au plus 100 ms par image ; sert au succès « fin en moins de 35 minutes » ; n'entre jamais dans la simulation.
- Les scènes ne modifient **jamais** l'état : elles appellent des actions (`releaseLaunch(input)`, `finishLaunch(outcome)`, `buyUpgrade(id)`, `enterBiome(id)`, `enterDaily()`, `setOption(...)`) qui renvoient ce qui a changé et demandent une sauvegarde.
- `finishLaunch` enchaîne, dans cet ordre (celui du simulateur) : plantation (sauf porte) → pousse des sauvages dus → allumage du relais → gain → records du biome → objectifs (sauf porte) → succès → sauvegarde.

### 4.7 `sim/objectives.ts` (GDD 9.1, liste complète)

- `data/objectives.ts` contient **les 9 types** du GDD 9.1 (icône, seuil, biome, récompense : 20 × M, 40 × M pour Palier, 30 × M pour les 4 types de biome), rien d'autre.
- Tirage dans l'ordre fixe Distance, Rebonds, Jardin, Rebonds parfaits, type du biome, Palier, à partir de `ptr`, en sautant un type affiché, exclu ou sans objet (seuil au-delà de son maximum). Seuils calculés au tirage d'après `BiomeRecords` et le jardin (formules du GDD 9.1).
- Après chaque lancer (sauf porte) : rempli → récompense et nouveau tirage ; sinon `age + 1` ; `age = 10` → remplacé ; son type est exclu jusqu'au biome suivant, sauf Distance et Jardin.
- « Prendre N zones de vent arrière » compte les zones marquées à l'étape 2 du pas ; « passer N passages bas » compte les passages entièrement compris entre le lance-pierre et le crash (règles du simulateur).
- Changement de biome : `active` vidé, `excluded` vidé, trois tirages.
- Mêmes fonctions dans le jeu et dans `tools/sim` ; le simulateur Python a la même liste (`OBJ_TYPES`).

### 4.8 Sauvegarde

```ts
export const SAVE_VERSION = 1;
export interface SaveData { v: number; simVersion: number; rev: number; savedAt: number; state: SavedState; }
// SavedState : GameState compact, jardins en [x, masse, type, sauvage][] (GDD 11)
export interface SaveEnvelope { sum: number; body: string; }     // sum = fnv1a32(body)

export interface PendingFlight {          // clé boingarden:vol (7.2)
  v: number; simVersion: number;
  mode: RunMode; launchNo: number;        // aventure : totalLaunches + 1 ; jour : triesUsed + 1
  input: LaunchInput;                     // après l'aide à la visée
  touchTicks: number[];
}

export type LoadResult =
  | { status: 'ok' | 'empty' | 'corrupt' | 'tooNew'; state: GameState; resumed: FlightOutcome | null }
  | { status: 'recovered'; state: GameState; lostSlot: 'A' | 'B'; resumed: FlightOutcome | null };

export interface SaveService {
  load(): LoadResult;                     // rejoue un vol interrompu avant de rendre la main (7.4)
  requestSave(reason: 'launch' | 'purchase' | 'option' | 'hidden'): void;
  writePending(p: PendingFlight): void;   // synchrone : au lâcher puis à chaque toucher
  clearPending(): void;
  wipe(): void;
}
```

### 4.9 Adaptateur de plateforme

```ts
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): boolean;     // false si refus (quota, navigation privée)
  remove(key: string): void;
  readonly persistent: boolean;                  // false = repli en mémoire
}
export interface PlatformAdapter {
  readonly id: 'web' | 'itch' | 'crazygames' | 'memory';
  init(): Promise<void>;
  readonly storage: KeyValueStore;
  loadingStart(): void; loadingStop(): void;
  gameplayStart(): void; gameplayStop(): void;
  happyMoment(): void;                           // porte, record, fin
  localeHint(): Lang | null;
  share(text: string): Promise<'copied' | 'shown'>;
  nowMs(): number;                               // seule source de l'heure
  onMuteRequest(cb: (muted: boolean) => void): void;
  onPauseRequest(cb: (paused: boolean) => void): void;
}
```
Choix au build : `import.meta.env.VITE_PLATFORM` (`itch` par défaut). SDK CrazyGames v3 **[LU]** : `loadingStart/Stop`, `gameplayStart/Stop`, `happytime()`, `reportGameCompletedPercentage(n)` (portes : 25, 50, 75, 100), `game.settings` + `addSettingsChangeListener`. Publicités et classement : hors version 1 (GDD 14), aucune méthode prévue. Rien n'appelle le SDK hors de `CrazyGamesAdapter.ts`.

### 4.10 i18n

```ts
export type StringKey = keyof typeof import('./fr').fr;          // fr.ts est la référence
export interface I18n {
  readonly lang: Lang; setLang(lang: Lang): void;
  t(key: StringKey, vars?: Record<string, string | number>): string;
  formatInt(n: number): string;                                   // 12 000 (fr) / 12,000 (en)
  onChange(cb: () => void): () => void;
}
export function detectLang(option: Lang | 'auto', platformHint: Lang | null, navigatorLangs: readonly string[]): Lang;
```
`en.ts` est typé `Record<StringKey, string>` : une clé manquante casse la compilation. Aucune chaîne visible hors de `fr.ts` / `en.ts`. Le nom « Boingarden » est identique dans les deux langues ; les slogans « Ça repousse ! » et « Every fail grows your path. » sont des chaînes.

### 4.11 Audio

```ts
export type SfxId = 'stretch' | 'release' | 'flightLoop' | 'aimClick' | 'flap' | 'bubble' | 'boing' | 'boingFront'
  | 'perfect' | 'streakChord' | 'crash' | 'splash' | 'ceiling' | /* … 35 au total, GDD 13.2, ambiances comprises */ string;
export type MusicId = 'biome1' | 'biome2' | 'biome3' | 'biome4' | 'daily' | 'ending' | 'door';   // 7, GDD 13.3

export interface AudioManager {
  attach(scene: Phaser.Scene): void;
  playSfx(id: SfxId, opts?: { rate?: number; volume?: number; pan?: number }): void;
  playBounceNote(streak: number): void;           // gamme pentatonique : 1 échantillon, `rate` variable
  startLoop(id: SfxId): void; setLoop(id: SfxId, opts: { rate?: number; volume?: number }): void; stopLoop(id: SfxId): void;
  playMusic(id: MusicId, fadeMs?: number): void;  // charge à la demande
  setVolumes(music: number, sfx: number): void; setMuted(muted: boolean): void;
  readonly unlocked: boolean;
}
```
- Phaser 4 déverrouille le son au premier geste (`this.sound.locked`, `Phaser.Sound.Events.UNLOCKED`) : ne pas appeler `unlock()`. Les sons demandés avant sont **jetés**.
- 2 sons identiques au plus par fenêtre de 50 ms, 12 voix d'effets en tout. `.ogg` + `.mp3`. `rate` variable : Web Audio seulement (**AVP** Safari iOS).

### 4.12 Entrées

```ts
export type Intent =
  | { t: 'aimStart' } | { t: 'aimMove'; input: LaunchInput | null } | { t: 'aimRelease'; input: LaunchInput }
  | { t: 'aimCancel' }
  | { t: 'tap'; timeStampMs: number }                 // toucher en vol : la simulation décide battement ou rebond parfait
  | { t: 'confirm' }
  | { t: 'ui'; action: 'shop' | 'map' | 'daily' | 'pause' | 'back' | 'next' | 'prev' | 'activate' };

export interface InputController {
  attach(scene: Phaser.Scene): void;
  setPhase(phase: 'aim' | 'flight' | 'result' | 'menu'): void;
  onIntent(cb: (i: Intent) => void): () => void;
  consumeTouchFor(tick: number): boolean;             // 3.3
  cancelAll(): void;
}
export function aimFromDrag(dxPx: number, dyPx: number, shortSidePx: number, tuning: Tuning): LaunchInput | null;
```
- Souris et tactile : événements de pointeur de Phaser. Un seul pointeur actif (`input.activePointers: 1`). Clic droit = annuler (`disableContextMenu: true`).
- **Clavier** (GDD 3) : ←/→ ou A/D puissance, ↑/↓ ou W/S angle, **Entrée lance**, **Espace = toucher en vol**, Échap annule ou met en pause, B boutique, P pause. Une touche Espace encore enfoncée au retour au lance-pierre ne lance jamais (Espace n'est jamais une touche de lancer). `addKey` capture les touches (pas de défilement de page).
- Priorité d'un appui : (1) bouton d'interface sous le pointeur ; (2) sinon selon la phase. En vol, seul le bouton pause reste actif (GDD 11).
- **Aide à la visée** (`sim/aimAssist.ts`, GDD 2) : aux 3 premiers lancers de la partie, la puissance est cherchée parmi 13 valeurs à ±15 % (pas de 2,5 %) ; on garde celle dont le premier contact prévu (`predictPath`) est un chapeau, le plus près de son centre (puis le plus petit décalage). Le `LaunchInput` enregistré est la valeur corrigée.
- **Visée par touchers** (`tapAim.ts`, GDD 12) : boutons − / + pour l'angle et la puissance, bouton Lancer ; aucun rythme, aucune oscillation, aucun chronomètre.
- Navigation des menus au clavier : `FocusNav.ts` (Phaser n'a pas de gestion du focus).

---

## 5. Scènes et enchaînement

| Scène | Rôle | Durée de vie |
|---|---|---|
| `BootScene` | Options et langue (déjà chargées), atlas `core`, textures dessinées par code | < 1 s |
| `PreloadScene` | Atlas du biome en cours, `ui`, effets sonores ; graine qui dort et jauge, sans texte ; `platform.loadingStart/Stop` | Jusqu'à la fin du chargement |
| `GameScene` | Monde : décor, jardin, lance-pierre(s), graine, caméra, pointillés, marqueur de chute, particules ; fait tourner la simulation | Permanente ; relancée au changement de biome ou de mode |
| `UiScene` | HUD, bandeau de résultat, panneaux, main fantôme. Caméra à part, non zoomée | Permanente, en parallèle |

```
main.ts ─► (vol interrompu ? rejoué et appliqué, 7.4) ─► BootScene ─► PreloadScene ─► GameScene (+ UiScene)
   ┌─ VISÉE ◄─────────────────────────────────────┐
   │    │ lâcher (essai enregistré, 7.2)           │ toucher
   │    ▼                                         │
   │  VOL ──crash──► PLANTATION ──► RÉSULTAT (bandeau)
   │    └─porte──► TRANSITION ──► GameScene sur le biome suivant
   │                    └─ biome 4, première fois ─► FIN (panorama + bilan) ─► CARTE
   │                    └─ biome 4, ensuite ─► bandeau de résultat seulement (GDD 8.1)
   └─ boutons ─► BOUTIQUE / CARTE / RECORDS / PAUSE (panneaux de UiScene, en VISÉE)
                     CARTE ─► autre biome | lancer du jour (cadenas jusqu'à la première porte)
```

- Premier lancement : aucun écran-titre (GDD 2). `PreloadScene` enchaîne sur `GameScene` en VISÉE, 3 sauvages visibles (biome 1).
- Phases de `GameScene` : machine à états explicite (`'aim' | 'flight' | 'planting' | 'result' | 'transition' | 'ending'`).
- Bus d'événements typé entre `GameScene` et `UiScene` (`game.events` + table de types) : `launch:started`, `launch:step`, `launch:ended`, `state:changed`, `ui:intent`.
- Pause automatique : onglet caché, perte de focus de l'iframe, demande de la plateforme. En vol, la pause gèle l'accumulateur.
- Relance de scène : `this.scene.restart({ mode })` ; écouteurs globaux retirés sur `Phaser.Scenes.Events.SHUTDOWN`.

---

## 6. Rendu et budget de performance sur mobile

Appareil de référence : téléphone Android de milieu de gamme d'il y a 4 ans, Chrome, 60 images/s (VDT). Plancher : 30 images/s, même résultat de jeu.

### 6.1 Budgets (VDT)

| Poste | Budget |
|---|---|
| Temps par image | ≤ 12 ms de script + rendu |
| Appels de dessin | ≤ 12 en vol, ≤ 20 avec un panneau ouvert |
| Textures liées en même temps | ≤ 4 (core, biome, ui, police) |
| Taille maximale d'un atlas | 2048 × 2048 px |
| Objets affichés | ≤ 400 |
| Particules vivantes | ≤ 150 ; ≤ 40 en « particules réduites » |
| Champignons à l'écran | [SIM] 6 dans 20 m, 9 dans 36 m (dézoom maximal) ; borne dure 16 dans 36 m (6.3) |
| Allocations pendant un vol | 0 objet par image dans la simulation ; aucune création ni destruction d'objet affiché |
| Mémoire GPU des textures | ≤ 64 Mo |
| Tampon de rendu | grand côté ≤ 1920 px |

### 6.2 Atlas et lots

- Un atlas par famille (`core` : graine, champignons, particules, lance-pierre ; `biomeN` : décors et éléments de règle ; `ui` : icônes et chiffres), ordre d'affichage par couches sans alterner les atlas.
- Modes de fusion NORMAL et ADD seulement. La lueur de la Grotte (`DIRECTION_ARTISTIQUE.md` : style B, lumière réservée à la Grotte) est faite d'images de halo en ADD, pas de filtres.
- **Interdits en jeu** : filtres (`enableFilters()`), éclairage (`setLighting`), masques (`setMask`), `setTintFill` (remplacé par `setTint(c).setTintMode(Phaser.TintModes.FILL)`), objets `Text` mis à jour à chaque image.
- Chiffres : images de l'atlas `ui` assemblées par `NumberLabel`, ou `BitmapText` si l'outil de police est validé (**AVP**).
- Formes par code (chapeaux, pois, pied, collerette, graine, interface) : `Graphics` puis `generateTexture()` au démarrage. Rendu SDF des `Graphics` depuis la 4.3 : aspect **AVP**, repli `render: { sdfShapes: false }`.
- Parallaxe : `TileSprite`, 3 plans + sol = 4 objets.
- Fabrication des atlas : `tools/pack-atlas.mjs` avec `free-tex-packer-core` 0.5.0 (MIT) (**AVP**). Sans outil validé, images séparées et formes par code.

### 6.3 Réserves d'objets (`render/Pools.ts`)

Tailles calculées sur le pire cas. Deux sources : la borne géométrique (deux centres sont à 2,4 m au moins, 4.2, donc au plus `⌊L / 2,4⌋ + 1` champignons dans une fenêtre de L mètres) et la densité simulée. **[SIM]** jardins à la porte, 100 parties par robot, 15/12/2026 : au plus 6 champignons dans 20 m, 8 dans 32 m, 9 dans 36 m, 13 dans 56 m, 22 dans 120 m (robot débutant ; 12 et 21 pour le moyen) ; 46 champignons au plus dans un biome.

| Réserve | Taille | Calcul |
|---|---|---|
| Vues de champignon (pied + chapeau + collerette + 4 pois) | **24** | Fenêtre de rendu = dézoom maximal (36 m) + 10 m de chaque côté = 56 m ; borne dure ⌊56/2,4⌋ + 1 = 24 ; [SIM] 13 au pire. Ne déborde jamais. Recherche par dichotomie dans la liste triée |
| Points de mini-piste | **51** | Fenêtre glissante de 120 m en paysage (60 m en portrait) : ⌊120/2,4⌋ + 1 = 51 ; [SIM] 22 au pire. + drapeau, relais, porte, 2 rappels de bord |
| Pointillés de visée | **40** | Premier vol le plus long : 18 m/s à 70°, environ 2,1 s ; un point tous les 10 pas (0,083 s) → 26 points (réserve de 40 gardée) |
| Lance-pierres | 2 | Départ + relais |
| Bulles, mares, zones de vent, passages bas | 8, 8, 6, 3 | Nombre d'éléments des dispositions (GDD 7) |
| Icônes du stock de battements | 9 | Maximum + 1 (Battements niveau 8) |
| Émetteurs de particules | 8 (1 par type, GDD 13.1) | Créés une fois, déclenchés par `explode(n, x, y)` |
| Spores volant vers le compteur | 20 | Un gain de 5 000 spores = 20 images |
| Nombres flottants | 6 | |

Panorama de fin : la caméra parcourt les 4 jardins ; les 24 vues sont recyclées au fil du défilement.

### 6.4 Échelle de rendu et qualité

Phaser 4 **n'a pas** de réglage `resolution`. Stratégie :

- `Phaser.Scale.NONE`, taille de jeu = taille CSS × `échelle`, `échelle = min(devicePixelRatio, 2)` réduite pour respecter 1920 px ; canvas ramené à la taille CSS par `zoom = 1 / échelle`. Recalcul sur `resize` et `ORIENTATION_CHANGE` : `this.scale.setZoom(1 / échelle)` puis `this.scale.resize(l, h)`.
  - **[MESURÉ]** Chromium headless, Phaser 4.3.0, 390×844 à densité 3 : canvas 780×1688 affiché en 390×844 CSS ; rotation correcte ; `RESIZE` émis ; un toucher en (50 ; 50) CSS arrive en (100 ; 100).
  - Le parent `#game` a une taille CSS explicite. **AVP** : Safari iOS, plein écran d'itch.io.
- Repli : `Phaser.Scale.RESIZE`.
- Qualité dynamique (`quality.ts`) : temps d'image moyen sur 2 s ; au-dessus de 20 ms : échelle −0,25 jusqu'à 1, particules réduites, parallaxe à 1 plan, 30 images/s (`this.game.loop.setFPSLimit(30)`). Jamais de remontée pendant un vol.
- Configuration : `type: Phaser.AUTO`, `render: { powerPreference: 'high-performance', antialias: true, roundPixels: false }`, `fps: { smoothStep: true }`, `disableContextMenu: true`.

### 6.5 Portrait, paysage, caméra (GDD 4, 11, 12)

```ts
// render/viewport.ts — PUR, testé
export interface Viewport {
  widthPx: number; heightPx: number; cssPerPx: number; portrait: boolean;
  pxPerMeterRest: number;    // zoom de repos (règle ci-dessous)
  pxPerMeterMin: number;     // dézoom maximal : largeur visible = min(36 m, 2,4 m × largeur CSS / 40) (GDD 4)
  seedMinPx: number;         // 24 px CSS en pixels de rendu
  groundScreenY: number;     // paysage : 82 % de la hauteur ; portrait : 70 %
  safe: { top: number; right: number; bottom: number; left: number };   // encoches + 8 % de marge
  uiScale: number;           // cibles ≥ 48 px CSS, chiffres ≥ 24 px à l'échelle de référence
}
export function computeViewport(cssW: number, cssH: number, renderScale: number, insets: Insets): Viewport;
```

**Règle de taille minimale** (D12, GDD 4 ; testée à 6 tailles d'écran) :
- Paysage : `pxPerMeterRest = min(largeur / 32, hauteur / 14)` (32 m visibles, au moins 14 m de haut).
- Portrait : 20 m visibles si le chapeau de palier 1 (2,4 m) y fait au moins 40 px CSS, sinon 18 m (`largeur / 20`, ou `largeur / 18`). La règle tient dès 300 px CSS de large ; à 360 px CSS et 19 m, le chapeau fait 45 px CSS.
- Graine : dessinée `max(1,2 m × pxPerMeter, 24 px CSS)` de large, à tout zoom ; toujours plus grande que son cercle de collision (0,7 m de diamètre). La règle de jeu ne change pas.
- Points de mini-piste : 6 / 8 / 10 / 12 px CSS selon le palier, quel que soit le zoom. Contrôle : à 60 m dans 360 px CSS, deux centres à 2,4 m sont à 14 px CSS : les points ne se recouvrent pas.
- Au dézoom maximal, un chapeau de palier 1 ne descend jamais sous 40 px CSS (D12) : 36 m en paysage, environ 21,6 m en portrait à 360 px CSS.

**Caméra** (`render/camera.ts`, PUR, testé) :
- Elle cadre **la graine et le point de chute prévu**, avec 5 % de marge de chaque côté (GDD 4), entre `pxPerMeterRest` et `pxPerMeterMin`, en douceur. Position et zoom sont calculés à partir de l'état interpolé, pas par le suivi automatique de Phaser.
- Le point de chute est `predictPath(ctx, état courant, 1 contact, …).landX` : premier contact à venir (chapeau ou sol), sans toucher. Comme la simulation est déterministe (vent, bulles et plafond compris), il reste exact jusqu'au prochain événement qui change la trajectoire : il est recalculé au lâcher, après chaque rebond, chaque battement et chaque contact de plafond seulement. Coût : 450 pas au plus (vol de 3,75 s à 30 m/s de sortie).
- Hauteur : si graine et point de chute ne tiennent pas dans le cadre à 36 m de large, la graine reste dans le cadre et le marqueur passe en flèche au bord de l'écran, avec sa distance. [SIM] sauts de plus de 36 m : 0,4 % au biome 3 (robot moyen), 0 à 0,1 % ailleurs ; dépassements en hauteur non simulés.
- Le **marqueur de chute** au sol est affiché dès le premier lancer (gratuit, GDD 5.5).

**Divers** :
- Monde en mètres, y vers le haut ; `WorldView` est le seul convertisseur en pixels.
- `UiScene.layout(viewport)` place chaque élément par ancre (table du GDD 11), à la création et à chaque `Phaser.Scale.Events.RESIZE` (sans appeler `cameras.resize()` dans ce gestionnaire). `viewport.portrait = hauteur > largeur`.
- Rotation en plein vol : la simulation continue ; une visée en cours est annulée (`input.cancelAll()`).
- Zones sûres : `env(safe-area-inset-*)` lues sur un élément DOM témoin.
- CSS : `html, body { margin: 0; height: 100%; overflow: hidden; touch-action: none; overscroll-behavior: none; user-select: none; }`.

---

## 7. Format de sauvegarde et protection contre la corruption

### 7.1 Clés

| Clé `localStorage` | Contenu |
|---|---|
| `boingarden:A`, `boingarden:B` | Deux emplacements écrits en alternance (J0–J1 : `boingarden:A` seul ; alternance à partir de J2, `PLAN_PRODUCTION.md`) |
| `boingarden:vol` | Vol en cours (`PendingFlight`), présent seulement entre le lâcher et l'écriture de fin de lancer |
| `boingarden:corrupt` | Dernière sauvegarde illisible, gardée telle quelle (une seule) |

Clé fixe, version **dans** les données (`v`). Préfixe obligatoire : sur itch.io, tous les jeux HTML partagent un domaine, donc peut-être le même `localStorage` (**AVP**).

### 7.2 Écriture

1. `SaveData` avec `rev + 1`, JSON (`body`), `sum = fnv1a32(body)`.
2. Écrire dans l'emplacement qui **n'a pas** la révision la plus récente ; l'autre reste intact.
3. Relire et comparer ; en cas d'échec, garder l'état en mémoire, icône discrète « non sauvegardé », réessayer à la prochaine occasion.

Moments d'écriture :
- **Au lâcher** (aventure et lancer du jour, D9) : `boingarden:vol` = `{ launchNo, input, touchTicks: [] }`, avant le premier pas. **À chaque toucher** : la même clé, réécrite avec le tick ajouté (quelques centaines d'octets, écriture synchrone ; coût **AVP**).
- **Fin de lancer** : sauvegarde complète (lancer appliqué, `totalLaunches` ou `triesUsed` augmenté), **puis** suppression de `boingarden:vol`.
- Achat, changement d'option (regroupés sur 300 ms), `visibilitychange → hidden` et `pagehide` (hors vol : en vol, la clé `vol` suffit).

### 7.3 Lecture

1. Lire A et B : JSON valide ? somme correcte ? `v` connu ?
2. Garder l'emplacement valide de plus grande `rev`. Un seul invalide → `recovered`. Les deux → copie brute dans `boingarden:corrupt`, partie neuve, `corrupt` (icône, pas de fenêtre).
3. `v < SAVE_VERSION` → migrations en chaîne. `v > SAVE_VERSION` → `tooNew` : jeu en mémoire **sans écrire**.
4. Validation champ par champ (`state/save.ts`) : niveaux entre 0 et le maximum, spores entier ≥ 0, `x` fini et dans le biome, masse entière 1..5, type connu, 60 champignons au plus ; jardin retrié et refusionné si besoin. Un champ invalide prend sa valeur par défaut.
5. `simVersion` différent : jardins gardés tels quels (ce sont des positions).

### 7.4 Vol interrompu (essai consommé au lâcher, GDD 11)

Au chargement, après l'étape 7.3 :
- `boingarden:vol` absente → rien.
- `launchNo` déjà appliqué (la sauvegarde de fin de lancer a été écrite, pas la suppression) → clé supprimée.
- Sinon : le contexte est reconstruit à partir de l'état chargé (jardin, équipement et lance-pierre d'avant le lancer, puisque la sauvegarde complète n'est écrite qu'en fin de lancer), puis `simulateFlight(ctx, input, touchTicks)` rejoue le vol jusqu'au dernier toucher enregistré et le termine sans autre toucher. Le résultat est appliqué comme un lancer normal (plantation, gains, objectifs, essai du jour décompté), sauvegardé, puis la clé est supprimée. Le joueur retrouve le bandeau de résultat.
- `simVersion` de la clé différente de la version courante (mise à jour du jeu entre-temps) : le vol est rejoué avec les règles courantes. L'essai reste consommé.
- Un vol interrompu du lancer du jour d'une date passée est appliqué à sa date (historique), sans toucher au jour courant.

### 7.5 Cas particuliers

| Cas | Comportement |
|---|---|
| Navigation privée, stockage bloqué | `storage.persistent = false` : repli en mémoire + icône. Le jeu reste jouable |
| Deux onglets ouverts | Événement `storage` : `rev` plus grande arrivée d'ailleurs → l'onglet passe en pause et recharge l'état |
| Effacement par l'utilisateur | `wipe()` après double confirmation : supprime A, B, `vol` et `corrupt` |
| Poids | Moins de 20 Ko (4 × 60 quadruplets, jardin du jour, historique de 30 jours) |
| Export par code | Hors version 1 (GDD 14 ; question ouverte 12) : non écrit |

### 7.6 Migrations

`migrations[n]` transforme un objet de version `n` en `n + 1`, pure, testée sur un fichier réel `tests/fixtures/save-v<n>.json` gardé pour toujours. Toute modification de `SavedState` ou de `PendingFlight` = version + 1 + migration + fichier de test.

---

## 8. Lancer du jour (GDD 8.2)

| Élément | Définition |
|---|---|
| Déblocage | `unlockedBiome ≥ 2` (première porte). Icône visible dès le début, avec cadenas |
| Date | UTC, `dateKey = année × 10000 + mois × 100 + jour`, d'après `platform.nowMs()`, figée à l'entrée dans le mode |
| Graine du jour | `fnv1a32("boingarden|daily|" + GEN_VERSION + "|" + dateKey)` |
| Générateur | `mulberry32(graine)`, sous-flux `fork('biome')`, `fork('wilds')`, `fork('loadout')` |
| Contenu généré | Biome (1 à 4) ; 12 à 20 sauvages (position, masse 1 à 3), écart de pousse des sauvages respecté (4.2), premier chapeau atteignable avec l'équipement du jour ; équipement imposé |
| Repris des données | Règle et **disposition de référence** du biome tiré (4.5), longueur et porte. Pas de relais (5 lancers) |
| Essais | 5 lancers **avec plantation** dans le jardin du jour (`DailyDay.garden`), même code de plantation que l'aventure. Essai décompté au lâcher (7.4) |
| Score | Meilleure distance des 5 lancers |
| Récompense | Une fois par jour, à la fin du 5e lancer : 50 × `M_biome` du biome le plus avancé de l'aventure, ajouté aux spores |
| Fin du jour | `DailyDay` remplacé à la première entrée d'un nouveau `dateKey` ; le meilleur score part dans l'historique (30 jours), la série compte les `dateKey` consécutifs |
| `GEN_VERSION` | Entier, augmente quand le générateur **ou** `SIM_VERSION` change ; apparaît dans le texte de partage (« #20261215 · g1 ») |

- Jardins imposés (coupés, `IDEES_PLUS_TARD.md`) : schéma de la v1.1 gardé pour mémoire, non codé : graine `fnv1a32("boingarden|seed|" + GEN_VERSION + "|" + code)`, code de 6 caractères dans `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (ni I, O, 0, 1).
- `generateDaily(dateKey): { biome, garden, loadout }` est pur : même date, même jardin sur tout appareil.
- Changer l'horloge de l'appareil permet de jouer en avance : accepté (aucun classement en version 1). Si l'heure recule, l'historique n'est pas modifié.
- « Vol ralenti » actif : marqué dans l'entrée et dans le texte de partage (GDD 12).
- Partage : `platform.share(texte)` ; repli « texte affiché à copier » si le presse-papiers est refusé en iframe (**AVP** itch.io).

---

## 9. Stratégie de test

### 9.1 Tests unitaires (vitest, Node)

| Module | Ce qui est vérifié |
|---|---|
| `detmath`, `rng`, `hash` | Valeurs figées ; `sinDeg`/`cosDeg` à moins de 1e-9 de `Math.sin`/`Math.cos` sur −90..90° ; suite mulberry32 figée |
| `flight` | Vol sans contact = parabole analytique à 1e-9 près ; `vx` plafonné à 9 au départ ; battement (stock, formule, un seul entre deux rebonds, rien sans stock) ; ordre du pas ; `MAX_TICKS` ; `predictPath` = vol réel point pour point |
| Rebond parfait | Toucher à `W` pas d'un contact → armé ; à `W + 1` → battement ; deuxième toucher ignoré une fois armé ; sortie × 1,15, plafond 30, stock +1 plafonné à max + 1 ; `W` de 12 à 31 pas selon Tempo |
| `bounce` | Cas du GDD 4.2 : `s` = −1, 0, +1 (inclinaison 30°) ; `V_min`, `V_plaf`, bornes 5–9 de `vx` ; pas de rebond en montée ni sous le centre ; deux chapeaux au même pas → centre le plus proche |
| `biomeRules` | Bulle : +1 battement, une fois par vol, plafond max + 1 ; mare → nénuphar ; vent seulement au-dessus de 6 m, d'après la position de début de pas, bornes 5–10 ; plafond continu, `vy = −0,3·|vy|`, jamais de blocage |
| `garden` | Plancher de 6 m (départ et relais), zone sans pousse autour du relais ; fusion à `baseR + 2,0` ; sauvage adopté ; palier 4 plein → planté à côté ; garantie de fusion ; chaîne ; plafond de 60 ; liste triée, écart ≥ 2,4 m |
| `gardenView` | Chapeau large borné : **0 chevauchement au niveau 16** sur 1 000 jardins aléatoires et sur les jardins de fin de partie exportés par `tools/sim` |
| `economy` | Prix = GDD 6.2 ligne par ligne, totaux (55 750) ; gain ; bonus de porte une fois par biome ; achat refusé si spores insuffisantes ou niveau max |
| `objectives` | 9 types, seuils du GDD 9.1, ordre de tirage, exclusions, remplacement après 10 lancers, rien sur le lancer de porte, changement de biome |
| `aimAssist` | Premier contact sur un chapeau quand c'est possible à ±15 % ; actif aux lancers 1–3 seulement |
| `daily` | Même `dateKey` → même jardin (empreintes figées pour 5 dates) ; 10 000 dates : écarts respectés, premier chapeau atteignable |
| `save`, `pendingFlight` | Aller-retour ; migrations ; 500 chaînes abîmées → jamais d'exception ; alternance A/B ; `tooNew` n'écrit rien ; vol interrompu rejoué = vol complet avec les mêmes touchers ; `launchNo` déjà appliqué → ignoré |
| `aimMath`, `viewport`, `camera` | Bornes et quantification ; 6 tailles d'écran (dont 320×568 et 2560×1080) : chapeau de palier 1 ≥ 40 px CSS et graine ≥ 24 px CSS au repos, cibles ≥ 48 px, rien dans les marges ; graine et point de chute dans le cadre ou flèche |
| `i18n` | Mêmes clés FR/EN, aucune chaîne vide, mêmes variables |
| Architecture | Aucun fichier de `src/sim`, `src/core`, `src/data` ne contient `phaser`, `window`, `document`, `localStorage`, `Date`, `performance`, `Math.random`, `Math.sin`, `Math.cos`, `Math.pow` |

**Vols de référence Python** (J0-7) : `tools/export_vols.py` importe `tools/sim_equilibrage.py`, joue une trentaine de vols à entrées fixes (angle, puissance, ticks de toucher, jardin, biome) **un pas à la fois** (`advance(P, S, V, B, S[4] + 1)` répété : aucun saut de plusieurs pas), en appliquant la règle du toucher du GDD 4.2 point 4 (regard en avant de `W`), et écrit `tests/fixtures/vols-python.json`. Le test exige la même suite d'événements aux mêmes ticks et des positions à 1e-6 m près (le Python utilise `math.sin`, le jeu `detmath`). Un écart non expliqué bloque J0.

**Rejeux de référence figés** (après la validation n°3) : `tests/fixtures/replays.json`, une trentaine de lancers par biome (contexte + entrées + `stateHash`). Un changement d'empreinte est un bogue, ou un changement de règle voulu (`SIM_VERSION + 1` et régénération dans le même commit).

**Invariants** (boucle à graine fixe, 5 000 lancers) : tout vol se termine ; `5 ≤ vx ≤ 9` après chaque rebond (≤ 10 sous vent) ; `x` ne recule jamais ; au plus un champignon par lancer ; jardin trié, écart ≥ 2,4 m, ≤ 60 ; gain ≥ 0 et entier.

Couverture visée : 90 % des lignes sur `sim`, `core`, `state` (VDT). Aucun objectif sur les scènes.

### 9.2 Test de fumée (Playwright, sur le build)

Deux profils : bureau 1280×720 à la souris, téléphone 390×844 tactile. Crochet `?test=1` : `window.__BG__ = { phase(), state(), viewport(), setSeed() }`, absent sans le paramètre.

| # | Scénario | Attendu |
|---|---|---|
| 1 | Chargement | Un `<canvas>`, aucune erreur console (hors `GL Driver Message` du rendu logiciel headless [MESURÉ]), aucune requête en échec, phase `aim` en moins de 5 s, 3 champignons dans le jardin |
| 2 | Tirer-lâcher (souris, puis tactile) | `flight`, puis `result` ; un champignon ou une masse de plus ; spores > 0 ; après le lancer 1, les 5 sauvages suivants ont poussé (sauf place prise) |
| 3 | Rechargement après un lancer | Jardin et spores retrouvés |
| 4 | 1280×720 → 720×1280 en plein vol | Aucune erreur ; le vol se termine ; `viewport().portrait` vrai |
| 5 | Sauvegarde abîmée injectée | Démarrage, statut `recovered` ou `corrupt` |
| 6 | Clavier seul | Lancer complet avec flèches + Entrée, toucher avec Espace ; Espace maintenu au retour ne lance pas |
| 7 | Dix lancers enchaînés | Aucune erreur ; nombre d'objets affichés stable |
| 8 | Rechargement en plein vol après 2 touchers | Le lancer est appliqué au rechargement (même `stateHash` qu'un vol complet avec ces 2 touchers), `totalLaunches` + 1 ; impossible de rejouer l'essai |

Une capture par scénario. La performance réelle se mesure sur un vrai téléphone.

### 9.3 Équilibrage (`tools/sim`) et contre-vérification Python

- `npm run balance` → `node tools/sim/balance.ts` (retrait des types de Node 22 ; imports en `.ts`, `allowImportingTsExtensions` et `erasableSyntaxOnly` ; **AVP**, repli `tsx` 4.23.16, MIT). Il importe **le même** `src/sim` et `src/data` que le jeu.
- Robots (`bots.ts`) : portage des 5 robots permanents du simulateur Python (moyen, bon, dernier moment, tir fixe, sans plantation) et des robots annexes (débutant, moyen glouton, moyen sans achat), mêmes paramètres (`BOTS`).
- Sorties dans `tools/sim/out/` : le tableau « cibles / mesures » du GDD 16.2, plus le pire cas de densité (6.3).
- **Contre-vérification** : à la fin de J1, J2, J3 et J4, `balance` doit retrouver le simulateur Python sur le biome livré à 10 % près (lancers et minutes par biome, robots moyen et bon, mêmes graines de départ ; les tirages diffèrent, d'où une tolérance). Après J4, le script Python est archivé (`tools/archive/`) et n'est plus tenu à jour ; `src/sim` devient la seule source.
- Alertes : fin du robot moyen hors 45–60 min ou du bon hors 30–45 min (D3) ; un critère du GDD 16.2 qui passe de « atteint » à « non atteint ».

---

## 10. Build et déploiement

### 10.1 Build

- `base: './'` [MESURÉ : `dist/index.html` référence `./assets/index-<hash>.js`]. Chemins d'assets relatifs, aucune URL absolue, aucun appel réseau externe.
- Pas de service worker, pas de `.map` dans le zip.
- Variables : `VITE_PLATFORM` (`itch` | `crazygames` | `web`), `VITE_VERSION`. Crochet de test et panneau de réglage hors du build de production (sauf `?test=1` en lecture).
- Musiques hors du chargement initial : chargées après le premier lancer.

### 10.2 itch.io

1. `npm run check` puis `npm run pack` : `release/boingarden-<version>-itch.zip`, contenu de `dist/` avec `index.html` à la racine, fait avec `/usr/bin/zip` [MESURÉ].
2. Page « Boingarden » (adresse `…itch.io/boingarden` si libre) : type HTML, jouable dans le navigateur, cadre 1280×720, plein écran, « adapté au mobile », orientation libre. Nom écrit à l'identique partout (balise `title`, page, vignette) ; variante « Boing Garden » citée dans la description (`DIRECTION_ARTISTIQUE.md` §6).
3. Limites **[LU]** : 1 000 fichiers, chemins de 240 caractères, 500 Mo extraits, 200 Mo par fichier, noms sensibles à la casse, chemins relatifs obligatoires. `check-size.mjs` vérifie aussi le nombre de fichiers et la casse. Sur ordinateur, « Click to play » : le premier geste a lieu dans la page parente, le son reste verrouillé jusqu'au premier appui dans le jeu (**AVP**). itch.io compresse lui-même : pas de fichiers pré-compressés.
4. Contrôles sur la page réelle : sauvegarde après rechargement (Chrome, Firefox, Safari iOS), **rechargement en plein vol**, son, plein écran, rotation, partage.
5. Dépôt manuel en version 1.

### 10.3 Budget de poids

| Poste | Budget (VDT) | État |
|---|---|---|
| JavaScript minifié | ≤ 2,0 Mo ; ≤ 520 Ko gzip | Phaser 4.3.0 seul : 1 550 Ko, 413 Ko gzip [MESURÉ] |
| Atlas `core` + `ui` + biome 1 | ≤ 2,5 Mo | |
| Effets et ambiances (35 × 2 formats, GDD 13.2) | ≤ 1,5 Mo | |
| **Chargement avant le premier lancer** | **≤ 5 Mo**, ≤ 5 s en 4G | |
| Atlas des biomes 2 à 4 | ≤ 1,5 Mo chacun, chargés à la porte précédente | |
| Musiques (7 × 2 formats, GDD 13.3) | ≤ 6 Mo, à la demande | |
| **Total du zip** | **≤ 15 Mo** (GDD 13.3) | |

### 10.4 CrazyGames (plus tard)

Build séparé (`VITE_PLATFORM=crazygames`), même code : remplir `CrazyGamesAdapter.ts`, brancher `gameplayStart/Stop` et `happyMoment`, stockage par leur module de données s'il est exigé (la clé `vol` comprise). Aucun changement dans `sim`, `state`, `scenes`.

---

## 11. Risques techniques et parades

| # | Risque | Gravité | Parade |
|---|---|---|---|
| 1 | Habitudes Phaser 3 (`setTintFill`, `setMask`, `preFX`, `Geom.Point`, `Math.PI2`, `resolution`, `textures.generate`…) | Élevée | Lire `node_modules/phaser/skills/<sujet>/SKILL.md` ; `typecheck` strict ; interdits en section 12 ; fumée à chaque étape |
| 2 | Montage haute densité validé en headless seulement | Moyenne | 2 téléphones dès J0 (dont un iPhone) ; repli `Scale.RESIZE` |
| 3 | Performance sur téléphone modeste | Élevée | Budgets 6.1, réserves 6.3, qualité dynamique ; mesure sur vrai téléphone à chaque jalon |
| 4 | Vols différents d'un navigateur à l'autre (rejeu d'un vol interrompu après mise à jour du navigateur, scores du jour comparés) | Moyenne | Entrées entières, `detmath`, rejeux figés ; vérification croisée Chromium / Firefox / WebKit après la validation n°3 (`PLAN_PRODUCTION.md`, J2-0) |
| 5 | `localStorage` effacé ou cloisonné dans l'iframe d'un portail | Élevée | Repli mémoire + icône, double emplacement ; essai réel sur itch à J1 (question ouverte 12) |
| 6 | Son : verrou avant le premier geste, `rate` absent en HTML5 Audio, Ogg sur Safari | Moyenne | Déverrouillage laissé à Phaser, double format, essai sur iPhone |
| 7 | Fenêtre du rebond parfait (0,10 s = 12 pas, 6 images à 60 Hz) trop courte au doigt avec la latence tactile | Élevée | Toucher daté par son horodatage (3.3) ; mesure sur téléphone à J0 ; levier de réglage dans `tuning.ts` (GDD 15, question 4) |
| 8 | Battement involontaire en visant la pause | Moyenne | Priorité de l'interface, zone de 48 px + marge, test tactile (question 14) |
| 9 | Écriture synchrone de `boingarden:vol` à chaque toucher : à-coup sur téléphone lent | Faible | Clé séparée et petite ; mesure à J1 ; repli : écriture regroupée sur 100 ms (un toucher des 100 dernières ms peut alors manquer au rejeu) |
| 10 | Atlas : outil non validé | Faible | Formes par code + images séparées jusqu'à la production |
| 11 | TypeScript 7 récent | Faible | Biome ; repli TypeScript 6.0.x |
| 12 | Dérive du déterminisme par un changement anodin | Moyenne | Ordre du pas figé (3.2), vols de référence Python puis rejeux figés, `SIM_VERSION` |
| 13 | Sauvegarde cassée par une évolution du format | Élevée | Version + migrations testées sur fichiers réels, validation champ par champ, `tooNew` sans écriture |
| 14 | Fuites à la relance de scène | Moyenne | Retrait sur `SHUTDOWN` ; fumée 7 |
| 15 | Copie dans le presse-papiers refusée en iframe | Faible | Repli « texte à copier » |
| 16 | Rendu Canvas de secours obsolète | Faible | Aucun effet indispensable ne dépend de WebGL |
| 17 | Poids de Phaser sur réseau lent | Faible | Jauge CSS dès la page HTML ; 5 Mo avant le premier lancer |
| 18 | Le portage TypeScript s'écarte du simulateur Python | Moyenne | Vols de référence pas à pas (J0-7), puis contre-vérification des robots à chaque jalon de biome (9.3) |

---

## 12. Règles de code

**Structure**
1. `src/core`, `src/sim`, `src/data` : aucun import de `phaser`, aucun accès à `window`, `document`, `localStorage`, `Date`, `performance`, `Math.random`, `Math.sin`, `Math.cos`, `Math.tan`, `Math.pow`, `Math.exp`, `Math.log`. Vérifié par `tsconfig.sim.json`, Biome et un test.
2. Les scènes et les vues **lisent** l'état et **affichent**. Toute règle de jeu est dans `sim` ; toute modification d'état passe par une action de `state/gameState.ts`.
3. Aucun nombre de réglage dans le code : tout est dans `src/data/*.ts`, avec la section du GDD et la mention VDT ou « vérifié par simulation » en commentaire.
4. Aucune chaîne visible hors de `src/i18n`. Aucune chaîne dans la première minute (GDD 2).
5. Aucun accès au stockage, à l'heure, au presse-papiers ou à un SDK hors de `src/platform`.

**TypeScript**
6. `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `erasableSyntaxOnly`. Pas de `any` ; `unknown` + validation aux frontières (sauvegarde, clé de vol).
7. Pas d'`enum` ni de `namespace` : unions de chaînes et objets `as const`.
8. Imports nommés ; `import * as Phaser from 'phaser'` partout.
9. Un fichier = un rôle ; 300 lignes et 50 lignes par fonction au plus (signal d'alerte).

**Simulation**
10. Unités : mètres, secondes, degrés en dixièmes entiers pour les entrées ; suffixe d'unité dans les noms ambigus (`lengthM`, `windowTicks`, `dragPx`).
11. Aucune allocation dans `stepFlight`.
12. Tout changement de comportement de `sim` : `SIM_VERSION + 1`, régénération des rejeux figés et, jusqu'à J4, même changement dans `tools/sim_equilibrage.py` et dans le GDD.

**Phaser 4**
13. Avant une partie de Phaser utilisée pour la première fois : lire son fichier `skills/`. `types/phaser.d.ts` fait foi.
14. Interdits : `setTintFill`, `setMask`, `preFX` / `postFX`, `setPipeline`, `Phaser.Geom.Point`, `Phaser.Math.PI2`, `Phaser.Structs.Set`, `textures.generate`, `physics`, filtres et éclairage en jeu, `Text` mis à jour à chaque image, création ou destruction d'objets affichés pendant un vol.
15. `Phaser.Math.TAU` vaut 2π en Phaser 4.
16. Tout écouteur sur `this.scale`, `this.game.events`, `window` ou `document` est retiré sur `SHUTDOWN`.
17. Les durées d'effets visuels utilisent le temps de la scène ; elles n'entrent jamais dans la simulation.

**Qualité et dépôt**
18. `npm run check` vert avant tout commit qui touche `src/`.
19. Toute correction de bogue de simulation ou de sauvegarde arrive avec un test qui échouait avant.
20. Commentaires en français, identifiants en anglais.
21. Tout asset de `public/assets` a sa ligne dans `ASSETS_LICENCES.md` (source, licence, date) dans le même commit.
22. Toute dépendance npm : licence vérifiée, version exacte, raison dans `PROJECT_STATE.md`.

---

## Annexe — Règles problématiques relevées en v1.1 : état au 15/12/2026

Toutes sont résolues par le GDD v1.2 ou sans objet. Gardées pour l'historique des décisions.

| # | Sujet (v1.1) | État |
|---|---|---|
| A | Pointillés exacts, vol par Euler | **Résolu** : intégration exacte dans le GDD 4.2 ; aperçu par la simulation elle-même (3.2) |
| B | Fusion sur un rayon qui grossit avec Chapeau large | **Résolu** : rayon de base (GDD 4.2 point 8) |
| C | Nénuphar plat, collision en cercle | **Résolu en partie** : plus de palier 5 ; Chapeau large borné (+3 % × 16). Le plus grand nénuphar (palier 4 : 3,5 m de rayon, jusqu'à 5,2 m élargi au plus) reste un dôme en collision : dessin d'une calotte bombée, à juger sur la maquette de J2 |
| D | Marche verticale dans le plafond | **Résolu** : rampes de 4 m (GDD 7) |
| E | Porte en vol ou au sol | **Résolu** : `x ≥ longueur`, en vol ou au sol (GDD 7) |
| F | Direction du replacement après rebond | **Résolu** : le long du rayon géométrique (4.3) |
| G | Prix par formule arrondie | **Résolu** : tableau niveau par niveau (GDD 6.2) |
| H | Objectif de biome affiché hors de son biome | **Résolu** : objectifs de biome tirés seulement dans leur biome (GDD 9.1) |
| I | Clé versionnée | **Résolu** : clé fixe, version dans les données (7.1) |
| J | Records par graine sans limite | **Sans objet** : jardins imposés coupés (D10) |
| K | Lancer du jour sans serveur | **Accepté** : marqueur `g<version>`, pas de classement (8) |
| L | Presse-papiers en iframe | **Résolu** : repli « texte à copier » |
| M | Mesures [SIM] à 1/60 s | **Résolu** : simulateur v1.2 à 1/120 s, intégration exacte |
| N | Navigation clavier | **Accepté** : `FocusNav.ts`, environ 1 jour (VDT) |
| O | Aperçu niveau 3 en continu | **Sans objet** : coupé (D10) |
| P | Plantation au pied du lance-pierre | **Résolu** : plancher de 6 m (GDD 4.2 point 7) |
| Q | Chapeaux élargis qui se chevauchent | **Résolu** : Chapeau large borné par les voisins ; 0 chevauchement [SIM] ; centre le plus proche en cas de double contact |
| R | Graine qui traverse un chapeau en montant | **Accepté** : graine dessinée derrière le chapeau dans ce cas, à juger sur la maquette |
| S | Essai annulé en fermant l'onglet | **Résolu** : essai consommé au lâcher, vol rejoué (7.4), aussi en aventure |
| T | Script de simulation absent ou différent | **Résolu** : `tools/sim_equilibrage.py` reproduit le GDD v1.2 (GDD 16) |
