# ARCHITECTURE — Ça Repousse (EN : Bounce Garden)

Version 1.1 — 14/12/2026. Document technique associé à `GDD.md` v1. À valider avant la maquette jouable (phase 5).
v1.1 : points d'API Phaser recontrôlés dans le paquet 4.3.0, montage haute densité essayé en Chromium headless (6.4), limites itch.io et noms du SDK CrazyGames lus dans les documentations officielles, 5 règles problématiques ajoutées (annexe P à T).

**Conventions**
- **VDT** = valeur de départ à tester. Tout nombre de ce document est une VDT, sauf ceux marqués **[MESURÉ]** (commande exécutée le 14/12/2026 dans le conteneur du projet).
- **[LU]** = lu le 14/12/2026 dans une documentation officielle (non essayé).
- **AVP** = à vérifier au premier prototype (point d'API ou de comportement non confirmé par un essai réel).
- Les numéros « GDD x.y » renvoient aux sections de `GDD.md`.
- Source des points d'API Phaser 4 : le paquet npm `phaser@4.3.0` lui-même (fichiers `skills/` et `changelog/v4/` livrés dans le paquet, types `types/phaser.d.ts`). Aucune API Phaser 3 n'est supposée exister.

---

## 1. Pile technique, versions exactes, scripts

### 1.1 Versions (`npm view <paquet> version`, 14/12/2026) [MESURÉ]

| Paquet | Version | Rôle | Remarque |
|---|---|---|---|
| Node.js | 22.23.5 | Outils | Retrait des types natif actif (`process.features.typescript = "strip"`) |
| npm | 10.9.9 | Gestionnaire | Fichier `package-lock.json` commité, versions exactes (pas de `^`) |
| `phaser` | 4.3.0 | Rendu, entrées, son, scènes | Seule dépendance d'exécution. Dépend de `eventemitter3` |
| `vite` | 8.4.3 | Serveur de dev et build | Exige Node `^20.19 || >=22.12` |
| `typescript` | 7.0.2 | Vérification des types | `tsc --noEmit` passe sur un fichier d'essai utilisant Phaser 4.3.0 [MESURÉ] |
| `vitest` | 5.1.2 | Tests unitaires | Compatible `vite ^8`, Node `^22.12` |
| `@playwright/test` | 1.66.0 | Test de fumée navigateur | Chromium déjà présent dans le conteneur (WebGL2 en headless, voir `PROJECT_STATE.md`) |
| `@biomejs/biome` | 2.6.11 | Lint + formatage | Remplace ESLint + Prettier (voir ci-dessous) |
| `@types/node` | 22.20.8 | Types pour `tools/` | Dernière de la branche 22 (`npm view @types/node@22 version`) ; la plus récente (26.6.12) viserait Node 26 |

Tous sous licence libre (MIT ou Apache-2.0), gratuits.

**Pourquoi pas ESLint.** ESLint 10.17.0 et Prettier 3.10.3 existent, mais `typescript-eslint@8.76.0` déclare `typescript >=4.8.4 <6.1.0` : incompatible avec TypeScript 7.0.2 [MESURÉ]. Biome analyse TypeScript sans dépendre du compilateur. Repli si Biome pose problème : redescendre à TypeScript 6.0.x avec ESLint 10.17.0 + typescript-eslint.

**Aucune autre dépendance d'exécution** : pas de moteur physique, pas de bibliothèque d'état, pas de bibliothèque de validation, pas de bibliothèque i18n. Tout ajout doit être justifié dans `PROJECT_STATE.md`.

### 1.2 Scripts npm

| Script | Commande | Effet |
|---|---|---|
| `dev` | `vite` | Serveur local avec rechargement |
| `typecheck` | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.sim.json` | Types de tout le projet, puis de la simulation seule (sans DOM) |
| `lint` | `biome check .` | Lint + format (vérification) |
| `format` | `biome check --write .` | Corrige |
| `test` | `vitest run` | Tests unitaires (simulation, économie, sauvegarde, i18n) |
| `test:watch` | `vitest` | Idem en continu |
| `build` | `vite build` | Sortie dans `dist/`, chemins relatifs |
| `preview` | `vite preview --port 4173` | Sert `dist/` |
| `e2e` | `playwright test` | Fumée sur le build (lance `preview` tout seul) |
| `balance` | `node tools/sim/balance.ts` | Robot joueur, tableaux d'équilibrage (section 9.3) |
| `size` | `node tools/check-size.mjs` | Échoue si un budget de poids est dépassé (section 10.3) |
| `pack` | `node tools/pack.mjs` | Crée `release/ca-repousse-<version>-itch.zip` |
| `check` | `typecheck && lint && test && build && size && e2e` | À lancer avant chaque commit important |

---

## 2. Arborescence

```
/
├─ index.html                  page unique, <div id="game">, aucun texte ; <meta name="viewport" content="width=device-width,
│                              initial-scale=1, viewport-fit=cover"> obligatoire (sans elle, largeur mobile de 980 px [MESURÉ])
├─ package.json  package-lock.json
├─ vite.config.ts              base: './'
├─ vitest.config.ts
├─ playwright.config.ts
├─ biome.json                  interdit l'import de 'phaser' sous src/sim et src/core
├─ tsconfig.json               tout le projet (lib ES2022 + DOM)
├─ tsconfig.sim.json           src/sim + src/core seulement, lib ES2022 SANS DOM, types: []
├─ public/
│  └─ assets/
│     ├─ atlas/                core.png/.json, biome1..4.png/.json, ui.png/.json
│     ├─ audio/sfx/            .ogg + .mp3
│     ├─ audio/music/          .ogg + .mp3 (chargés à la demande)
│     └─ fonts/                police OFL + fichier de licence
├─ assets-src/                 sources des images avant mise en atlas (non livrées)
├─ src/
│  ├─ main.ts                  point d'entrée : crée l'adaptateur, charge la sauvegarde, crée Phaser.Game
│  ├─ core/                    PUR, sans Phaser ni DOM
│  │  ├─ rng.ts                mulberry32, sous-flux
│  │  ├─ hash.ts               FNV-1a 32 bits
│  │  ├─ detmath.ts            sin/cos déterministes, clamp, arrondis
│  │  └─ types.ts              types partagés (BiomeId, MushroomTypeId…)
│  ├─ sim/                     PUR, sans Phaser ni DOM (section 3)
│  │  ├─ constants.ts          DT, SIM_VERSION
│  │  ├─ flight.ts             createFlight, stepFlight, simulateFlight, predictPath
│  │  ├─ bounce.ts             rebond sur chapeau, sol, plafond
│  │  ├─ garden.ts             plantation, fusion, plafond de 60
│  │  ├─ mushroom.ts           palier, rayon, hauteur, V_min dérivés
│  │  ├─ biomeRules.ts         bulles, mares, vent, plafond (une fonction par règle)
│  │  ├─ layout.ts             génération de la disposition d'un biome à partir d'une graine
│  │  ├─ loadout.ts            niveaux d'amélioration → paramètres de vol
│  │  ├─ economy.ts            gain d'un lancer, coûts, achat
│  │  ├─ objectives.ts         file d'objectifs, succès, records
│  │  ├─ daily.ts              lancer du jour, jardins imposés (génération)
│  │  └─ replay.ts             format de rejeu, vérification
│  ├─ data/                    DONNÉES, aucun code
│  │  ├─ biomes.ts             les 4 BiomeConfig
│  │  ├─ mushroomTypes.ts      commun, nénuphar
│  │  ├─ tiers.ts              5 paliers
│  │  ├─ upgrades.ts           7 améliorations, coûts en tableaux explicites
│  │  ├─ objectives.ts         file de 30 objectifs, 20 succès
│  │  ├─ seededGardens.ts      les 12 codes fournis
│  │  └─ tuning.ts             toutes les VDT physiques (g, V_max, etc.)
│  ├─ state/
│  │  ├─ gameState.ts          GameState en mémoire, actions (acheter, finir un lancer…)
│  │  ├─ save.ts               sérialisation, validation, écriture A/B
│  │  └─ migrations.ts         v1→v2→…
│  ├─ platform/
│  │  ├─ PlatformAdapter.ts    interface
│  │  ├─ WebAdapter.ts         itch.io et web simple
│  │  ├─ CrazyGamesAdapter.ts  squelette (hors périmètre v1, GDD 14)
│  │  └─ MemoryAdapter.ts      tests
│  ├─ i18n/
│  │  ├─ i18n.ts               t(), setLang(), détection
│  │  ├─ fr.ts  en.ts
│  ├─ audio/
│  │  ├─ AudioManager.ts
│  │  └─ sounds.ts             table id → fichier, volume, bus
│  ├─ input/
│  │  ├─ InputController.ts    souris + tactile + clavier → intentions
│  │  ├─ aimMath.ts            PUR : tirage → angle/puissance quantifiés
│  │  └─ twoTapAim.ts          option « visée en deux touchers »
│  ├─ render/                  tout ce qui touche Phaser hors scènes
│  │  ├─ viewport.ts           PUR : taille écran → échelle, mètres visibles, zones sûres
│  │  ├─ WorldView.ts          caméra, parallaxe, conversion mètres → pixels
│  │  ├─ MushroomView.ts  SeedView.ts  SlingView.ts  TrajectoryView.ts  MiniTrackView.ts
│  │  ├─ Pools.ts              réserves d'objets
│  │  ├─ Juice.ts              table événement de simulation → effet visuel + son
│  │  └─ quality.ts            échelle de rendu dynamique, niveaux de qualité
│  ├─ scenes/
│  │  ├─ BootScene.ts  PreloadScene.ts  GameScene.ts  UiScene.ts
│  │  └─ ui/                   HudLayout.ts, ShopPanel.ts, MapPanel.ts, RecordsPanel.ts,
│  │                           PausePanel.ts, ResultBanner.ts, EndPanel.ts, FocusNav.ts
│  └─ debug/                   crochet de test (?test=1), panneau de réglage (dev seulement)
├─ tests/
│  ├─ unit/                    *.test.ts (vitest)
│  ├─ fixtures/                rejeux de référence, sauvegardes v1, v2…
│  └─ e2e/                     smoke.spec.ts (Playwright)
└─ tools/
   ├─ sim_equilibrage_v0.py    EXISTANT : simulateur Python v0 (105 lignes), référence provisoire, retiré quand tools/sim donne les mêmes ordres de grandeur
   ├─ sim/                     balance.ts, bots.ts, out/ (ignoré par git)
   ├─ pack-atlas.mjs           assets-src → public/assets/atlas (AVP, section 6.2)
   ├─ check-size.mjs
   └─ pack.mjs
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
| Aucune dépendance | `src/sim` et `src/core` compilent avec `tsconfig.sim.json` (pas de DOM). Ils tournent tels quels dans vitest, dans Node (`tools/sim`) et dans le navigateur |
| Pas fixe | `DT = 1/120 s` (GDD 4). Le temps est un entier : `tick`. Aucune durée réelle n'entre dans la simulation |
| Entrées discrètes | Angle en dixièmes de degré (entier), puissance en millièmes (entier), battements = numéros de tick. Deux appareils qui envoient les mêmes entiers obtiennent le même vol |
| Hasard à graine | `mulberry32` uniquement, jamais `Math.random`. Le vol lui-même ne tire aucun nombre au hasard ; seul la génération (disposition, jardins du jour) en tire |
| Trigonométrie maison | `detmath.sinDeg/cosDeg` : polynôme évalué avec `+` et `×` seulement. Les opérations `+ − × ÷ sqrt` sont exactes au bit près entre navigateurs (IEEE 754) ; `Math.sin`, `Math.cos`, `Math.pow` ne le sont pas garanties. Interdits dans `sim` |
| Aucune allocation par pas | `stepFlight` modifie un `FlightState` existant et écrit ses événements dans un tampon réutilisé |
| Versionnée | `SIM_VERSION` (entier) augmente à tout changement de règle ou de VDT physique. Elle est inscrite dans les rejeux, la sauvegarde et le texte de partage |

### 3.2 Intégration du vol : écart avec le GDD à trancher

Le GDD 4.2 écrit `vy −= g·dt ; y += vy·dt` (Euler semi-implicite) et, pour les pointillés, la parabole exacte. Les deux ne coïncident pas : l'écart vaut `g·t·dt/2`, soit environ 0,12 m après 1,5 s de vol (calcul : 20 × 1,5 / 240). Un chapeau peut donc briller à tort.

**Décision d'architecture** :
1. Le pas de vol est exact pour une accélération constante : `x += vx·dt + ax·dt²/2 ; y += vy·dt − g·dt²/2 ; vx += ax·dt ; vy −= g·dt` (`ax` = 0 hors zone de vent).
2. Les pointillés ne sont **jamais** calculés par une formule à part : `predictPath` appelle la même fonction `stepFlight` sur une copie de l'état. Aperçu et vol réel ne peuvent pas diverger, y compris avec vent, bulles et plafond.
3. Les résultats **[SIM]** du GDD ont été obtenus à 1/60 s avec un autre script : ils sont à refaire avec `tools/sim` avant tout réglage.

### 3.3 Boucle temps réel (dans `GameScene.update`)

```ts
acc += Math.min(deltaMs, 100) * timeScale;      // 100 ms max : pas de spirale après un onglet gelé
while (acc >= DT_MS) {
  prev.copyFrom(flight);                         // pour l'interpolation
  const flap = input.consumeFlap();              // au plus un battement par tick
  if (flap) replay.flapTicks.push(flight.tick);
  stepFlight(flight, ctx, flap, events);
  acc -= DT_MS;
}
view.render(prev, flight, acc / DT_MS);          // interpolation linéaire
juice.play(events); events.length = 0;
```

- `timeScale` : 1 en temps normal ; 0,8 avec l'option « vol ralenti » ; 0 pendant l'arrêt sur image de 40 ms ; ~0,3 pendant le ralenti de porte. Ces effets (GDD 10) agissent **seulement** sur l'accumulateur : la suite de ticks est identique avec ou sans effets.
- À 30 images/s : 4 pas par image. À 60 : 2. À 120 : 1. Résultat identique.
- Garde-fou : un vol est arrêté de force (crash sur place) après `MAX_TICKS = 120 × 120` (120 s, VDT).
- Coût : un pas = quelques dizaines d'opérations + recherche du chapeau par dichotomie dans la liste triée par `x`. Négligeable devant le rendu.

### 3.4 Rejeu

Un lancer est entièrement décrit par `{ simVersion, contexte (biome, jardin avant, équipement), LaunchInput, flapTicks }`. Usages : tests de non-régression (rejeux de référence), robot d'équilibrage, vérification d'un rapport de bug, panorama de fin, reprise d'un lancer interrompu (option, section 7.4).

---

## 4. Modules, responsabilités, interfaces publiques

Les interfaces ci-dessous sont la référence. Champs en `readonly` partout où l'objet est une donnée de configuration.

### 4.1 `core`

```ts
export type BiomeId = 1 | 2 | 3 | 4;
export type MushroomTypeId = 'common' | 'lily';
export type UpgradeId = 'power' | 'flaps' | 'spring' | 'wideCap' | 'shell' | 'harvest' | 'preview';
export type Lang = 'fr' | 'en';

export interface Rng { next(): number; int(minIncl: number, maxIncl: number): number; fork(label: string): Rng; }
export function mulberry32(seed: number): Rng;
export function fnv1a32(text: string): number;          // entier non signé 32 bits
export function sinDeg(deciDeg: number): number;         // déterministe
export function cosDeg(deciDeg: number): number;
```
`fork(label)` crée un sous-flux indépendant (`mulberry32(seed ^ fnv1a32(label))`) : ajouter un tirage dans un sous-flux ne décale pas les autres.

### 4.2 `sim` — jardin et champignons

```ts
export interface Mushroom {
  id: number;             // croissant, unique dans le jardin : départage « le plus ancien »
  x: number;              // mètres, abscisse du pied
  mass: number;           // entier ≥ 1
  type: MushroomTypeId;
}

export interface Garden {
  biome: BiomeId;
  mushrooms: Mushroom[];  // TOUJOURS trié par x croissant
  nextId: number;
}

export interface MushroomShape { tier: 1|2|3|4|5; r: number; h: number; vMin: number; }
export function shapeOf(m: Mushroom, loadout: Loadout): MushroomShape;   // GDD 5.2 × type × améliorations

export interface PlantResult {
  kind: 'planted' | 'grew' | 'burst' | 'none';   // 'burst' = gerbe (palier 5 plein) ; 'none' = porte
  mushroomId: number | null;
  merges: ReadonlyArray<{ absorbedId: number; intoId: number }>;   // pour l'animation d'aspiration
  forcedMerge: boolean;                                            // plafond de 60 atteint
}
export function plantAt(garden: Garden, x: number, type: MushroomTypeId): PlantResult;  // modifie garden
```

**Décision d'architecture (à valider, voir « règles problématiques » en fin de document)** : les tests de fusion (GDD 4.2 points 8 et 9) utilisent le **rayon de base** du palier et du type, **sans** l'amélioration Chapeau large. Sinon un achat en boutique déclencherait des fusions en masse dans les quatre jardins.

### 4.3 `sim` — vol

```ts
export interface LaunchInput {
  angleDeciDeg: number;    // 200..700 (20,0° à 70,0°)
  powerPermille: number;   // 300..1000
}

export interface Loadout {                 // paramètres de vol, PAS l'état du joueur
  levels: Readonly<Record<UpgradeId, number>>;
}                                          // aventure : niveaux du joueur ; lancer du jour : imposé

export interface FlightContext {
  readonly tuning: Tuning;                 // data/tuning.ts
  readonly biome: BiomeConfig;
  readonly layout: BiomeLayout;            // bulles, mares, zones de vent, profil du plafond
  readonly garden: Readonly<Garden>;       // non modifié pendant le vol
  readonly loadout: Loadout;
}

export type FlightPhase = 'flying' | 'crashed' | 'door';

export interface FlightState {
  tick: number;
  x: number; y: number; vx: number; vy: number;
  flapsLeft: number; flapCooldownTicks: number;
  ricochetsLeft: number;
  bounces: number; bouncesWithoutFlap: number; frontHalfStreak: number;
  bubblesTaken: number[];                  // indices des bulles déjà prises pendant ce vol
  touchedCeiling: boolean;
  phase: FlightPhase;
  copyFrom(other: FlightState): void;
}

export type SimEvent =
  | { t: 'flap' }
  | { t: 'bounce'; mushroomId: number; offset: number; speedOut: number }   // offset = s ∈ [-1, 1]
  | { t: 'ricochet'; x: number }
  | { t: 'bubble'; index: number }
  | { t: 'windEnter' | 'windExit'; zone: number }
  | { t: 'ceiling'; x: number }
  | { t: 'crash'; x: number; inPond: boolean }
  | { t: 'door' };

/** Un pas de simulation. Modifie `s`, ajoute les événements du pas dans `out`. */
export type SimStep = (s: FlightState, ctx: FlightContext, flap: boolean, out: SimEvent[]) => void;

export function createFlight(ctx: FlightContext, input: LaunchInput): FlightState;
export const stepFlight: SimStep;

export interface FlightOutcome {
  phase: 'crashed' | 'door';
  x: number; ticks: number; bounces: number;
  maxBounceStreakNoFlap: number; bubbles: number; touchedCeiling: boolean; inPond: boolean;
  stateHash: number;                        // FNV-1a de l'état final arrondi : sert aux tests de rejeu
}
export function simulateFlight(ctx: FlightContext, input: LaunchInput, flapTicks: readonly number[]): FlightOutcome;

/** Aperçu : avance une copie de l'état, écrit (x, y) tous les `everyTicks` dans `out`. Renvoie le nombre de points. */
export function predictPath(
  ctx: FlightContext, from: FlightState, stopAfterContacts: number, everyTicks: number, out: Float32Array,
): { points: number; hitMushroomId: number | null; landX: number | null };
```

Ordre fixe dans un pas (à ne jamais changer sans augmenter `SIM_VERSION`) : battement → intégration → vent → bulles → plafond → chapeaux → sol → porte.

Précisions que le GDD laisse ouvertes et que le code fixe (VDT) :
- **Porte** : atteinte dès que `x ≥ longueur du biome`, en vol ou au sol.
- **Replacement après rebond** : la graine est repoussée le long du rayon géométrique (centre du chapeau → graine) jusqu'à la distance `r + r_g`.
- **Plusieurs chapeaux touchés au même pas** (possible car les fusions ignorent Chapeau large, voir 4.2) : un seul rebond par pas, sur le chapeau de plus grande pénétration ; égalité → plus petit `id`.
- **Zone du lance-pierre** : abscisse de plantation = `max(x_crash, X_PLANT_MIN)` avec `X_PLANT_MIN = 6 m` (VDT), pour qu'aucun chapeau ne recouvre le point de départ (annexe P). Effet de bord à connaître : dans le Pré, le premier champignon de départ (9 m, masse 2) absorbe tout crash à partir de 5,9 m, donc les tirs trop courts le font grossir au lieu de planter ; un chapeau de palier 5 élargi au maximum (4,5 m) planté à 6 m s'arrête à 1,5 m devant le point de départ. **À valider.**
- **Plafond de la Grotte** : fonction continue `plafond(x)` (14 m, passages à 11 m, rampes de 4 m entre les deux). Contact si `y + r_g > plafond(x)` : `y` est ramené dessous, `vy = −0,3 × |vy|`, `vx × 0,9`. Aucune paroi verticale, donc aucun blocage possible.

### 4.4 `sim` — économie

```ts
export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly maxLevel: number;
  readonly costs: readonly number[];       // prix du niveau 1, 2, … — tableau explicite du GDD 6.2
}

export interface LaunchGain { base: number; door: number; bursts: number; objectives: number; total: number; }

export interface Economy {
  gainFor(outcome: FlightOutcome, plant: PlantResult, biome: BiomeConfig, harvestLevel: number): LaunchGain;
  costOf(id: UpgradeId, currentLevel: number): number | null;      // null = niveau max
  canBuy(state: GameState, id: UpgradeId): boolean;
  buy(state: GameState, id: UpgradeId): boolean;                    // modifie state, false si refus
  cheapestAffordable(state: GameState): UpgradeId | null;           // pastille de la boutique
}
```
Les prix sont des **tableaux**, pas une formule : les arrondis du tableau du GDD ne suivent pas une règle unique (1 850 garde 3 chiffres, 1 800 en garde 2).

### 4.5 Biomes : configuration en données

```ts
export type BiomeRule =
  | { kind: 'bubbles'; everyM: number; minY: number; maxY: number; radius: number }
  | { kind: 'ponds';   coverage: number; minW: number; maxW: number }
  | { kind: 'wind';    minLen: number; maxLen: number; accel: number; minVx: number }
  | { kind: 'ceiling'; height: number; lowHeight: number; lowMinLen: number; lowMaxLen: number;
      restitution: number; drag: number };

export interface BiomeConfig {
  readonly id: BiomeId;
  readonly nameKey: string;                 // clé i18n
  readonly lengthM: number;
  readonly sporeMult: number;               // M_biome
  readonly starters: ReadonlyArray<{ x: number; mass: number }>;
  readonly rule: BiomeRule;                 // UNE seule règle
  readonly layoutSeed: number;              // graine fixe, identique pour tous
  readonly atlasKey: string;
  readonly musicKey: string; readonly ambienceKey: string;
  readonly palette: { sky: number; ground: number; accent: number };
}

export interface BiomeLayout {              // produit par sim/layout.ts, jamais sauvegardé
  bubbles: ReadonlyArray<{ x: number; y: number; r: number }>;
  ponds:   ReadonlyArray<{ x0: number; x1: number }>;
  winds:   ReadonlyArray<{ x0: number; x1: number; accel: number }>;
  ceiling: ReadonlyArray<{ x: number; y: number }>;   // points d'une ligne brisée ; vide = pas de plafond
}
export function generateLayout(cfg: BiomeConfig): BiomeLayout;
```
Ajouter un biome = un objet dans `data/biomes.ts` + un atlas. Ajouter une règle = un cas dans `BiomeRule` + une fonction dans `biomeRules.ts`.

### 4.6 État du jeu

```ts
export type RunMode =
  | { kind: 'adventure'; biome: BiomeId }
  | { kind: 'daily'; dateKey: number }                 // AAAAMMJJ (UTC)
  | { kind: 'seeded'; code: string };

export interface Options {
  lang: Lang | 'auto';
  musicVol: number; sfxVol: number; muted: boolean;    // 0..1
  reducedEffects: boolean | 'auto';                    // 'auto' suit prefers-reduced-motion
  reducedParticles: boolean;
  slowFlight: boolean;
  twoTapAim: boolean;
}

export interface Records {
  bestDistance: Record<BiomeId, number>;
  bestBounceStreak: number; longestFlightTicks: number;
  finishLaunches: number | null; finishPlayMs: number | null;
  seededBest: Record<string, number>;                  // 50 codes au plus, le plus ancien sort (VDT)
}

export interface DailyEntry { dateKey: number; best: number; triesUsed: number; slowFlight: boolean; }

export interface GameState {
  spores: number;
  levels: Record<UpgradeId, number>;
  gardens: Record<BiomeId, Garden>;
  unlockedBiome: BiomeId;                              // plus loin atteint
  currentBiome: BiomeId;
  finished: boolean;
  objectives: { active: number[]; nextIndex: number; progress: Record<number, number> };
  achievements: string[];
  records: Records;
  stats: { launches: number; playMs: number; planted: number; biggestMass: number };
  daily: { history: DailyEntry[]; streak: number };    // 30 jours au plus
  seededRun: { code: string; launchesLeft: number; garden: Garden } | null;   // partie imposée en cours
  options: Options;
  flags: { tutorialStep: number; firstLaunchDone: boolean };
}
```
`stats.playMs` : temps réel cumulé hors pause et onglet caché, au plus 100 ms par image ; il sert au succès « fin en moins de 60 minutes » et n'entre jamais dans la simulation.

`GameState` vit dans `state/gameState.ts`. Les scènes ne le modifient **jamais** directement : elles appellent des actions (`finishLaunch(outcome)`, `buyUpgrade(id)`, `enterBiome(id)`, `setOption(...)`) qui modifient l'état, renvoient ce qui a changé et demandent une sauvegarde.

### 4.7 Sauvegarde

```ts
export const SAVE_VERSION = 1;

export interface SaveData {
  v: number;                    // version du schéma
  simVersion: number;
  rev: number;                  // compteur d'écritures, croissant
  savedAt: number;              // horodatage (information seulement)
  state: SavedState;            // GameState sous forme compacte (jardins en [x, masse, type][])
}

export interface SaveEnvelope { sum: number; body: string; }     // sum = fnv1a32(body), body = JSON de SaveData

export type Migration = (old: unknown) => unknown;               // vN → vN+1, pure
export const migrations: Readonly<Record<number, Migration>>;    // clé = version de départ

export type LoadResult =
  | { status: 'ok'; state: GameState; migratedFrom: number | null }
  | { status: 'empty'; state: GameState }
  | { status: 'recovered'; state: GameState; lostSlot: 'A' | 'B' }
  | { status: 'corrupt'; state: GameState }                       // les deux emplacements perdus
  | { status: 'tooNew'; state: GameState };                       // sauvegarde d'une version plus récente

export interface SaveService {
  load(): LoadResult;
  requestSave(reason: 'launch' | 'purchase' | 'option' | 'hidden'): void;   // regroupe, écrit tout de suite si 'hidden'
  exportCode(): string;         // base64 de l'enveloppe (non exposé dans l'interface en v1, voir 7.5)
  importCode(code: string): LoadResult;
  wipe(): void;
}
```

### 4.8 Adaptateur de plateforme

```ts
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): boolean;     // false si refus (quota, navigation privée)
  remove(key: string): void;
  readonly persistent: boolean;                  // false = repli en mémoire
}

export type AdResult = 'done' | 'skipped' | 'unavailable';

export interface PlatformAdapter {
  readonly id: 'web' | 'itch' | 'crazygames' | 'memory';
  init(): Promise<void>;                         // avant la création de Phaser.Game
  readonly storage: KeyValueStore;
  loadingStart(): void; loadingStop(): void;
  gameplayStart(): void; gameplayStop(): void;   // début de vol / retour au menu ou pause
  happyMoment(): void;                           // porte atteinte, record, fin
  requestAd(kind: 'midgame' | 'rewarded'): Promise<AdResult>;   // 'unavailable' sur itch
  localeHint(): Lang | null;
  share(text: string): Promise<'copied' | 'shown'>;             // 'shown' = texte affiché à copier à la main
  nowMs(): number;                               // seule source de l'heure (remplaçable en test)
  onMuteRequest(cb: (muted: boolean) => void): void;
  onPauseRequest(cb: (paused: boolean) => void): void;
}
```
Choix de l'adaptateur au build : `import.meta.env.VITE_PLATFORM` (`itch` par défaut). Le script du SDK CrazyGames n'est chargé que dans le build `crazygames`. Correspondance avec le SDK CrazyGames v3 **[LU]** (docs.crazygames.com/sdk/game) : `window.CrazyGames.SDK.game.loadingStart()` / `loadingStop()`, `gameplayStart()` / `gameplayStop()`, `happytime()`, `reportGameCompletedPercentage(n)` (à brancher sur les portes : 25, 50, 75, 100), `game.settings` + `addSettingsChangeListener` (source probable de `onMuteRequest`). Modules de données et de publicité : **AVP**, à lire au moment de l'intégration. Rien dans le jeu n'appelle le SDK hors de `CrazyGamesAdapter.ts`.

### 4.9 i18n

```ts
export type StringKey = keyof typeof import('./fr').fr;          // fr.ts est la référence
export interface I18n {
  readonly lang: Lang;
  setLang(lang: Lang): void;                                      // effet immédiat, émet 'change'
  t(key: StringKey, vars?: Record<string, string | number>): string;
  formatInt(n: number): string;                                   // 12 000 (fr) / 12,000 (en)
  onChange(cb: () => void): () => void;
}
export function detectLang(option: Lang | 'auto', platformHint: Lang | null, navigatorLangs: readonly string[]): Lang;
```
`en.ts` est typé `Record<StringKey, string>` : une clé manquante casse la compilation. Aucune chaîne visible n'est écrite ailleurs que dans `fr.ts` / `en.ts`.

### 4.10 Audio

```ts
export type SfxId = 'stretch' | 'release' | 'flap' | 'boing' | 'boingFront' | 'crash' | 'grow' | 'merge' | /* … 31 au total, GDD 13.2 */ string;
export type MusicId = 'biome1' | 'biome2' | 'biome3' | 'biome4' | 'after' | 'ending' | 'door';

export interface AudioManager {
  attach(scene: Phaser.Scene): void;                              // seule partie qui connaît Phaser
  playSfx(id: SfxId, opts?: { rate?: number; volume?: number; pan?: number }): void;
  playBounceNote(streak: number): void;                           // gamme pentatonique : 1 échantillon, `rate` variable
  startLoop(id: SfxId): void; setLoop(id: SfxId, opts: { rate?: number; volume?: number }): void; stopLoop(id: SfxId): void;
  playMusic(id: MusicId, fadeMs?: number): void;                  // charge à la demande si absent
  setVolumes(music: number, sfx: number): void;
  setMuted(muted: boolean): void;
  readonly unlocked: boolean;
}
```
- Phaser 4 déverrouille le son tout seul au premier geste (`this.sound.locked`, événement `Phaser.Sound.Events.UNLOCKED`) : ne pas appeler `unlock()`. Les sons demandés avant sont **jetés** par `AudioManager` (sinon ils partent tous d'un coup au déverrouillage).
- `pauseOnBlur` reste à `true` (valeur par défaut).
- Limite de voix : 2 sons identiques au plus dans la même fenêtre de 50 ms, 12 voix d'effets en tout (VDT).
- Formats : `.ogg` + `.mp3` pour chaque fichier (`this.load.audio(key, ['x.ogg', 'x.mp3'])`).
- `rate` variable (grincement, notes) : Web Audio seulement. Repli HTML5 Audio : hauteur fixe. **AVP** sur Safari iOS.

### 4.11 Entrées

```ts
export type Intent =
  | { t: 'aimStart' }
  | { t: 'aimMove'; input: LaunchInput | null }       // null = dans la zone morte
  | { t: 'aimRelease'; input: LaunchInput }
  | { t: 'aimCancel' }
  | { t: 'flap' }
  | { t: 'confirm' }                                  // relancer, valider
  | { t: 'ui'; action: 'shop' | 'map' | 'pause' | 'back' | 'next' | 'prev' | 'activate' };

export interface InputController {
  attach(scene: Phaser.Scene): void;
  setPhase(phase: 'aim' | 'flight' | 'result' | 'menu'): void;
  onIntent(cb: (i: Intent) => void): () => void;
  consumeFlap(): boolean;                              // lu une fois par tick de simulation
  cancelAll(): void;                                   // perte de focus, changement d'orientation
}

/** PUR, testé : tirage en pixels → entrée quantifiée. */
export function aimFromDrag(dxPx: number, dyPx: number, shortSidePx: number, tuning: Tuning): LaunchInput | null;
```
- Souris et tactile passent tous deux par les événements de pointeur de Phaser (`this.input.on(Phaser.Input.Events.POINTER_DOWN, …)`). Un seul pointeur tactile actif (valeur par défaut de Phaser 4 : `input.activePointers: 1`) : un second doigt est ignoré.
- Clic droit = annuler : `disableContextMenu: true` dans la configuration.
- Clavier : `addKey` capture la touche (Espace et flèches ne font pas défiler la page).
- Ordre de priorité d'un appui : (1) bouton d'interface sous le pointeur → `ui` ; (2) sinon, selon la phase : visée / battement / relance. En vol, seul le bouton pause reste actif (GDD 11).
- Aide du tout premier lancer (aimant ±15 %) : appliquée dans `aimMath.ts`, donc **avant** la simulation, qui n'en sait rien.
- Navigation clavier dans les menus : Phaser n'a pas de gestion du focus. `FocusNav.ts` tient une liste ordonnée de boutons par panneau (Tab / flèches / Entrée / Échap).

---

## 5. Scènes et enchaînement

Quatre scènes Phaser seulement. Les panneaux (boutique, carte, records, pause, fin) sont des conteneurs de `UiScene`, pas des scènes.

| Scène | Rôle | Durée de vie |
|---|---|---|
| `BootScene` | Lit les options et la langue (déjà chargées par `main.ts`), charge le strict minimum (atlas `core`), crée les textures dessinées par code | < 1 s, puis s'arrête |
| `PreloadScene` | Charge l'atlas du biome en cours, l'atlas `ui`, les effets sonores. Affiche la graine qui dort et une jauge (aucun texte). Appelle `platform.loadingStart/Stop` | Jusqu'à la fin du chargement |
| `GameScene` | Le monde : décor, jardin, lance-pierre, graine, caméra, aperçu, particules. Fait tourner la simulation | Permanente ; relancée au changement de biome ou de mode |
| `UiScene` | HUD, bandeau de résultat, panneaux, main fantôme. Caméra à part, non zoomée | Permanente, lancée en parallèle (`this.scene.launch('ui')`) |

```
main.ts ─► BootScene ─► PreloadScene ─► GameScene (+ UiScene en parallèle)
                                            │
        ┌───────────────────────────────────┘
        ▼
   ┌─ VISÉE ◄──────────────────────────────┐
   │    │ lâcher                           │ toucher (ou 1,5 s VDT)
   │    ▼                                  │
   │  VOL ──crash──► PLANTATION ──► RÉSULTAT (bandeau)
   │    │
   │    └─porte──► TRANSITION ──► relance de GameScene sur le biome suivant
   │                    └─ biome 4 ─► FIN (panorama + bilan) ─► CARTE
   │
   └─ boutons ─► BOUTIQUE / CARTE / RECORDS / PAUSE (panneaux de UiScene ; la simulation n'avance pas : on est en VISÉE)
                     CARTE ─► autre biome | lancer du jour | jardin imposé  (relance GameScene avec un RunMode)
```

- Premier lancement : aucun écran-titre (GDD 2). `PreloadScene` enchaîne directement sur `GameScene` en phase VISÉE.
- Les phases de `GameScene` sont une machine à états explicite (`phase: 'aim' | 'flight' | 'planting' | 'result' | 'transition' | 'ending'`), une méthode `enter…/update…/exit…` par phase.
- `GameScene` ne connaît pas `UiScene`, et inversement. Elles communiquent par un bus d'événements typé (`game.events` de Phaser, avec une table de types) : `launch:started`, `launch:step` (distance, rebonds), `launch:ended` (gain, plantation), `state:changed`, `ui:intent`.
- Pause automatique : onglet caché (`visibilitychange`), perte de focus de l'iframe, demande de la plateforme. Pendant un vol, la pause gèle l'accumulateur ; elle n'interrompt pas le lancer.
- Changement de mode (`RunMode`) : `this.scene.restart({ mode })`. Tous les écouteurs posés sur des objets globaux (`this.scale`, `this.game.events`) sont retirés sur `Phaser.Scenes.Events.SHUTDOWN`, sinon ils s'empilent à chaque relance.

---

## 6. Rendu et budget de performance sur mobile

Appareil de référence : téléphone Android de milieu de gamme d'il y a 4 ans, Chrome, 60 images/s (VDT). Plancher accepté : 30 images/s, même résultat de jeu.

### 6.1 Budgets (VDT)

| Poste | Budget |
|---|---|
| Temps par image | ≤ 12 ms de script + rendu sur l'appareil de référence |
| Appels de dessin | ≤ 12 en vol, ≤ 20 avec un panneau ouvert |
| Textures liées en même temps | ≤ 4 (core, biome, ui, police) |
| Taille maximale d'un atlas | 2048 × 2048 px |
| Objets affichés | ≤ 400 |
| Particules vivantes | ≤ 150 ; ≤ 40 en « particules réduites » |
| Champignons par biome | 60 (GDD 5.4) ; ≤ ~14 à l'écran |
| Allocations pendant un vol | 0 objet par image dans la simulation ; pas de création ni destruction d'objet affiché |
| Mémoire GPU des textures | ≤ 64 Mo |
| Taille du tampon de rendu | grand côté ≤ 1920 px |

### 6.2 Atlas et lots

- Le rendu WebGL de Phaser 4 regroupe les objets qui partagent texture et mode de fusion. Donc : **un atlas par famille** (`core` : graine, champignons, particules, lance-pierre ; `biomeN` : décors et éléments de règle ; `ui` : icônes et chiffres), et un ordre d'affichage par couches qui ne fait pas alterner les atlas.
- Seuls les modes de fusion NORMAL et ADD sont utilisés.
- **Interdits en jeu** (chacun casse les lots ou n'existe plus en Phaser 4) : filtres (`enableFilters()`), éclairage (`setLighting`), masques (`setMask` n'est plus pris en charge en WebGL), `setTintFill` (supprimé : `setTint(c).setTintMode(Phaser.TintModes.FILL)`), objets `Text` mis à jour à chaque image.
- **Chiffres** : images de l'atlas `ui` (0 à 9, « m », séparateur) assemblées par un petit composant `NumberLabel`, ou `BitmapText` si l'outil de génération de police est validé (**AVP**). Les objets `Text` (une texture par objet) sont réservés aux rares mots des panneaux, créés à l'ouverture.
- **Formes dessinées par code** (chapeaux, pois, pied) : dessinées une fois au démarrage avec `Graphics` puis `generateTexture()` (`textures.generate()` est supprimé en Phaser 4). Depuis la 4.3, `Graphics` est rendu par champs de distance signés : bords plus lisses, jointures pointues ; aspect **AVP**, repli `render: { sdfShapes: false }`.
- **Décors en parallaxe** : `TileSprite` (accepte les images d'atlas en Phaser 4, ne peut pas être rogné). 3 plans + le sol = 4 objets.
- **Pointillés de visée** : 40 images au plus, tirées d'une réserve. Pas de `Graphics` redessiné à chaque image.
- **Mini-piste** : 60 points + drapeau + porte, mis à jour seulement quand le jardin change.
- Fabrication des atlas : `tools/pack-atlas.mjs` avec `free-tex-packer-core` 0.5.0 (MIT) → format JSON chargé par `this.load.atlas` (**AVP** ; Phaser 4 ajoute aussi un format compact `this.load.atlasPCT`). Tant que l'outil n'est pas validé, la maquette utilise des images séparées et des formes dessinées par code.
- Textures dynamiques : en Phaser 4 les dessins sont mis en file et n'apparaissent qu'après `render()`. Usage limité à la vignette du panorama de fin.

### 6.3 Réserves d'objets (`render/Pools.ts`)

| Réserve | Taille (VDT) | Remarque |
|---|---|---|
| Vues de champignon (pied + chapeau + bord + 5 pois) | 20 | Seuls les champignons dans la fenêtre de la caméra ± 10 m ont une vue. Recherche par dichotomie dans la liste triée |
| Points de trajectoire | 40 | |
| Émetteurs de particules | 1 par type (8) | Créés une fois (`this.add.particles(0, 0, 'core', { frame, emitting: false, … })`), déclenchés par `explode(n, x, y)` |
| Spores volant vers le compteur | 20 | Un gain de 5 000 spores est représenté par 20 images, pas 5 000 |
| Nombres flottants | 6 | |

### 6.4 Échelle de rendu et qualité

Phaser 4 **n'a pas** de réglage `resolution`. Stratégie retenue :

- Mode `Phaser.Scale.NONE`, taille de jeu fixée à la main : `largeur = largeurCSS × échelle`, `hauteur = hauteurCSS × échelle`, avec `échelle = min(devicePixelRatio, 2)` puis réduction pour respecter le plafond de 1920 px ; le canvas est ramené à la taille CSS par `zoom = 1 / échelle`. Recalcul sur `resize` de la fenêtre et sur `ORIENTATION_CHANGE` : `this.scale.setZoom(1 / échelle)` puis `this.scale.resize(largeur, hauteur)`.
  - **[MESURÉ]** Chromium headless, Phaser 4.3.0, écran simulé 390×844 à densité 3 : canvas de 780×1688 px affiché en 390×844 px CSS ; après rotation, 1688×780 affiché en 844×390 ; l'événement `RESIZE` est émis ; un toucher en (50 ; 50) CSS arrive en (100 ; 100) dans le jeu (conversion faite par Phaser).
  - Le parent `#game` doit avoir une taille CSS explicite (`NONE` ne dimensionne pas le parent).
  - Reste **AVP** : vrais téléphones (Safari iOS, barre d'adresse qui se replie), plein écran d'itch.io.
- Repli si le montage pose problème : `Phaser.Scale.RESIZE` (taille de jeu = pixels CSS ; plus flou sur écran dense, mais sans réglage).
- **Qualité dynamique** (`render/quality.ts`) : moyenne du temps d'image sur 2 s. Au-dessus de 20 ms : (1) échelle −0,25 jusqu'à 1 ; (2) particules réduites ; (3) parallaxe à 1 plan ; (4) limite à 30 images/s (`this.game.loop.setFPSLimit(30)`, Phaser ≥ 4.2). Jamais de remontée automatique pendant un vol.
- Configuration : `type: Phaser.AUTO` (depuis la 4.3, repli Canvas si WebGL échoue ; le rendu Canvas est déclaré obsolète par Phaser, donc non testé au-delà de « ça démarre »), `render: { powerPreference: 'high-performance', antialias: true, roundPixels: false }`, `fps: { smoothStep: true }`, `disableContextMenu: true`.

### 6.5 Portrait et paysage

Une seule mise en page calculée, pas deux jeux.

```ts
// render/viewport.ts — PUR, testé
export interface Viewport {
  widthPx: number; heightPx: number;
  portrait: boolean;
  pxPerMeter: number;        // paysage : largeur / 32 ; portrait : largeur / 30 (GDD 4), borné pour garder ≥ 14 m de haut
  seedScreenX: number;       // 30 % de la largeur
  groundScreenY: number;     // paysage : 82 % de la hauteur ; portrait : 70 % (caméra plus haute)
  safe: { top: number; right: number; bottom: number; left: number };   // encoches + 8 % de marge
  uiScale: number;           // garantit cibles ≥ 48 px CSS et chiffres ≥ 24 px à l'échelle de référence
}
export function computeViewport(cssW: number, cssH: number, renderScale: number, insets: Insets): Viewport;
```

- Monde en **mètres**, axe y vers le haut. `WorldView` est le seul endroit qui convertit en pixels (`zoom` de caméra = `pxPerMeter × zoomDeSuivi`).
- Suivi : la caméra dézoome quand la graine monte (zoom minimal 0,45, VDT) ; position et zoom sont calculés à partir de l'état interpolé, pas par le suivi automatique de Phaser.
- `UiScene.layout(viewport)` place chaque élément par ancre (table du GDD 11). Appelé à la création et à chaque événement `Phaser.Scale.Events.RESIZE` (arguments : `gameSize, baseSize, displaySize, previousWidth, previousHeight`). Ne pas appeler `cameras.resize()` dans ce gestionnaire.
- Orientation : tester avec `this.scale.orientation.startsWith('portrait')` (les drapeaux `isPortrait` / `isLandscape` sont faux quand l'appareil est tête en bas). En pratique `viewport.portrait = hauteur > largeur` suffit et marche aussi dans une iframe.
- Rotation en plein vol : la simulation continue (elle ne dépend pas de l'écran) ; une visée en cours est annulée (`input.cancelAll()`).
- Zones sûres : `env(safe-area-inset-*)` lues sur un élément DOM témoin ; valent en général 0 dans l'iframe d'un portail.
- CSS de la page : `html, body { margin: 0; height: 100%; overflow: hidden; touch-action: none; overscroll-behavior: none; user-select: none; }`.

---

## 7. Format de sauvegarde et protection contre la corruption

### 7.1 Clés

| Clé `localStorage` | Contenu |
|---|---|
| `carepousse:A`, `carepousse:B` | Deux emplacements, écrits en alternance |
| `carepousse:corrupt` | Dernière sauvegarde illisible, gardée telle quelle (une seule) |

Le GDD 11 parle d'une « clé versionnée ». Ici la clé est **fixe** et la version est **dans** les données (`v`) : c'est ce qui permet la migration. Le préfixe `carepousse:` est obligatoire : sur itch.io, tous les jeux HTML sont servis depuis un même domaine et peuvent donc partager le même `localStorage` (**AVP** sur une page itch de test).

### 7.2 Écriture

1. Construire `SaveData` avec `rev = rev précédent + 1`, sérialiser en JSON (`body`), calculer `sum = fnv1a32(body)`.
2. Écrire l'enveloppe dans l'emplacement qui **n'a pas** la révision la plus récente. L'autre emplacement reste intact : une écriture interrompue ne peut abîmer que le plus ancien.
3. Relire la clé écrite et comparer ; en cas d'échec (quota, stockage refusé), garder l'état en mémoire, afficher une icône discrète « non sauvegardé », réessayer à la prochaine occasion.

Moments d'écriture : fin de lancer, achat, changement d'option (regroupés sur 300 ms), et immédiatement sur `visibilitychange → hidden` et `pagehide`. Jamais pendant un vol.

### 7.3 Lecture

1. Lire A et B. Pour chacun : JSON valide ? somme correcte ? `v` connu ?
2. Garder l'emplacement valide de plus grande `rev`. Un seul invalide → statut `recovered`. Les deux invalides → copier le contenu brut dans `carepousse:corrupt`, démarrer une partie neuve, statut `corrupt` (icône d'information, pas de fenêtre bloquante).
3. `v < SAVE_VERSION` → appliquer les migrations en chaîne. `v > SAVE_VERSION` (ancien build en cache) → statut `tooNew` : jouer en mémoire **sans écrire**, pour ne pas écraser une sauvegarde plus récente.
4. **Validation champ par champ**, écrite à la main (`state/save.ts`) : types, bornes (niveaux entre 0 et le maximum, spores entier ≥ 0, `x` fini et dans le biome, masse entière ≥ 1, type connu), 60 champignons au plus, jardin retrié et refusionné si besoin. Un champ invalide prend sa valeur par défaut ; le reste est conservé.
5. `simVersion` différent : le jardin est gardé tel quel (ce sont des positions, pas des vols). Seuls les rejeux enregistrés deviennent invalides.

### 7.4 Cas particuliers

| Cas | Comportement |
|---|---|
| Navigation privée, stockage bloqué dans l'iframe | `storage.persistent = false` : repli en mémoire + icône « non sauvegardé ». Le jeu reste jouable |
| Deux onglets ouverts | Événement `storage` : si une `rev` plus grande arrive d'ailleurs, l'onglet passe en pause et recharge l'état |
| Fermeture en plein vol | Le lancer est perdu (ni spores ni champignon). Option si des testeurs en abusent pour éviter un mauvais crash : enregistrer le `LaunchInput` au lâcher et résoudre le vol (sans battement de plus) au rechargement — possible grâce au déterminisme |
| Effacement par l'utilisateur | `wipe()` après double confirmation (GDD 11) : supprime A, B et `corrupt` |
| Poids | Estimation : moins de 20 Ko (4 × 60 triplets + historique de 30 jours + 50 records de graines) |

### 7.5 Migrations

- `migrations[n]` transforme un objet de version `n` en version `n+1`. Pure, sans effet de bord, testée sur un fichier réel `tests/fixtures/save-v<n>.json` gardé pour toujours.
- Toute modification de `SavedState` = `SAVE_VERSION + 1` + une migration + un fichier de test. Jamais de changement de sens d'un champ existant sans migration.
- `exportCode()` / `importCode()` existent dans le service dès la v1 (coût : une vingtaine de lignes) mais ne sont pas affichés tant que la question ouverte 9 du GDD n'est pas tranchée.

---

## 8. Schéma de la graine du jour

| Élément | Définition |
|---|---|
| Date | UTC. `dateKey = année × 10000 + mois × 100 + jour` à partir de `platform.nowMs()` |
| Graine du jour | `fnv1a32("CR|daily|" + GEN_VERSION + "|" + dateKey)` |
| Graine d'un jardin imposé | `fnv1a32("CR|seed|" + GEN_VERSION + "|" + code)` |
| Code | 6 caractères dans un alphabet de 32 signes sans ambiguïté (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789` : pas de I, O, 0, 1). Saisie mise en majuscules, espaces retirés. Environ 1 milliard de jardins |
| Générateur | `mulberry32(graine)`, puis un sous-flux par usage : `fork('biome')`, `fork('layout')`, `fork('mushrooms')`, `fork('loadout')` |
| Contenu généré | Biome (1 à 4) et sa règle ; disposition (bulles, mares, vent, plafond) ; 12 à 20 champignons (position, masse, type), sans chevauchement, premier chapeau atteignable ; équipement imposé |
| `GEN_VERSION` | Entier. Augmente quand le générateur **ou** `SIM_VERSION` change. Apparaît dans le texte de partage (ex. « #20261214 · g1 »), pour que deux joueurs sachent s'ils comparent le même jardin |

Règles :
- Le générateur (`sim/daily.ts`) est pur : `generateDaily(dateKey): DailyGarden`, `generateSeeded(code): DailyGarden`. Mêmes entrées, même jardin sur tout appareil (section 3.1).
- Les 12 jardins fournis sont 12 codes écrits dans `data/seededGardens.ts`, choisis à la main après essai.
- Essais du jour : `DailyEntry.triesUsed`, 3 au plus (VDT, question ouverte 6 du GDD). L'essai est décompté et sauvegardé **au lâcher**, pas à la fin du vol : sinon recharger la page en plein vol offrirait des essais sans limite (annexe S). Série : nombre de `dateKey` consécutifs.
- La date du jour est figée à l'entrée dans le mode : un vol commencé à 23 h 59 UTC compte pour le jour où il a commencé.
- Sans serveur, changer l'horloge de l'appareil permet de rejouer ou de jouer en avance. Accepté en v1 (aucun classement). Si l'heure recule, l'historique n'est pas modifié et la série n'est pas rallongée.
- Option « vol ralenti » active pendant un essai : `slowFlight: true` dans l'entrée et marque dans le texte de partage (GDD 12).
- Un joueur resté sur un ancien build en cache peut voir un autre jardin que les autres : c'est la raison du marqueur `g<version>`.
- Partage : `platform.share(texte)`. `navigator.clipboard.writeText` peut être refusé dans une iframe d'un autre domaine ; repli : zone de texte sélectionnée à copier à la main (résultat `'shown'`). **AVP** sur itch.io.

---

## 9. Stratégie de test

### 9.1 Tests unitaires (vitest, environnement Node, sans navigateur)

| Module | Ce qui est vérifié |
|---|---|
| `detmath`, `rng`, `hash` | Valeurs de référence figées ; `sinDeg`/`cosDeg` à moins de 1e-7 de `Math.sin`/`Math.cos` sur 0–90° ; suite mulberry32 figée |
| `flight` | Vol sans contact = parabole analytique à 1e-9 près ; battement (stock, délai, formule) ; garde-fou `MAX_TICKS` ; `predictPath` = vol réel point pour point |
| `bounce` | Tableau de cas du GDD 4.2 : `s` = −1, 0, +1 ; `V_min`, `V_plaf`, `VX_min` ; pas de rebond en montée ni sous le centre ; ricochet (seuil 4 m/s, compteur) |
| `biomeRules` | Bulle rend 1 battement, une fois par vol ; mare → nénuphar ; vent : accélération et plancher de 2 m/s ; plafond : rebond amorti, jamais de blocage |
| `garden` | Plantation, fusion à moins de `r + 1,5 m`, chaîne, égalité → le plus ancien, type du plus massif, gerbe au palier 5, plafond de 60, liste toujours triée et sans chevauchement |
| `economy` | Tableau des coûts = GDD 6.2 ligne par ligne et totaux ; formule de gain ; achat refusé si spores insuffisantes ou niveau maximal |
| `objectives` | File, remplacement, succès, records |
| `daily` | Même `dateKey` → même jardin (empreinte figée pour 5 dates) ; jardins valides pour 10 000 graines (pas de chevauchement, premier chapeau atteignable) ; code normalisé |
| `save` | Aller-retour ; migrations sur fichiers réels ; 500 chaînes abîmées (tronquées, octets changés, JSON valide mais faux) → jamais d'exception, toujours un `GameState` valide ; alternance A/B ; `tooNew` n'écrit rien |
| `aimMath`, `viewport` | Zone morte, tirage maximal, bornes d'angle et de puissance, quantification ; mise en page à 6 tailles d'écran (dont 320×568 et 2560×1080) : cibles ≥ 48 px, rien dans les marges |
| `i18n` | Mêmes clés en FR et EN, aucune chaîne vide, mêmes variables `{x}` des deux côtés |
| Architecture | Aucun fichier de `src/sim`, `src/core`, `src/data` ne contient `phaser`, `window`, `document`, `localStorage`, `Date`, `performance`, `Math.random`, `Math.sin`, `Math.cos`, `Math.pow` |

**Rejeux de référence** : `tests/fixtures/replays.json`, une trentaine de lancers (contexte + entrées + `stateHash` attendu) couvrant les 4 biomes. Un test les rejoue. Un changement d'empreinte est soit un bogue, soit un changement de règle voulu (alors `SIM_VERSION + 1` et régénération des empreintes dans le même commit).

**Invariants sur lancers aléatoires** (boucle à graine fixe, 5 000 lancers ; `fast-check` 4.11.0 seulement si besoin) : tout vol se termine ; `vx ≥ VX_min` après chaque rebond ; `x` ne recule jamais ; un lancer crée au plus un champignon ; jardin trié, sans chevauchement, ≤ 60 ; gain ≥ 0 et entier.

Objectif de couverture : 90 % des lignes sur `sim`, `core`, `state` (VDT). Aucun objectif sur les scènes.

### 9.2 Test de fumée (Playwright, Chromium headless, sur le build)

`playwright.config.ts` lance `npm run preview` (donc teste `dist/`, chemins relatifs compris). Deux profils : bureau 1280×720 à la souris, téléphone 390×844 tactile.

Crochet de test : avec `?test=1`, le jeu expose `window.__CR__ = { phase(), state(), viewport(), setSeed() }` (lecture seule sauf `setSeed`). Absent sans le paramètre.

| # | Scénario | Attendu |
|---|---|---|
| 1 | Chargement | Un `<canvas>`, aucune erreur ni avertissement en console (hors messages `GL Driver Message` du rendu logiciel headless, à filtrer [MESURÉ]), aucune requête en échec, phase `aim` en moins de 5 s |
| 2 | Tirer-lâcher (souris, puis tactile) | Phase `flight`, puis `result` ; le jardin a un champignon ou une masse de plus ; spores > 0 |
| 3 | Rechargement de la page | Le jardin et les spores sont retrouvés |
| 4 | Changement de taille 1280×720 → 720×1280 en plein vol | Aucune erreur ; le vol se termine ; `viewport().portrait` est vrai |
| 5 | Sauvegarde abîmée injectée avant chargement | Le jeu démarre, statut `recovered` ou `corrupt` |
| 6 | Clavier seul | Un lancer complet avec flèches + Espace |
| 7 | Dix lancers enchaînés | Aucune erreur ; nombre d'objets affichés stable (pas de fuite) |

Une capture d'écran par scénario est gardée (contrôle visuel à la main ; pas de comparaison de pixels en v1). Le test ne mesure pas la performance réelle d'un téléphone : celle-ci se mesure sur un vrai appareil (section 11).

### 9.3 Script d'équilibrage (`tools/sim`)

- `npm run balance` → `node tools/sim/balance.ts` : Node 22 exécute le TypeScript en retirant les types. Conditions : imports écrits avec l'extension `.ts`, aucune syntaxe non effaçable (`enum`, `namespace`, propriétés de constructeur) — options `allowImportingTsExtensions` et `erasableSyntaxOnly` dans les `tsconfig`. **AVP** ; repli : `tsx` 4.23.16 (MIT).
- Il importe **le même** `src/sim` et `src/data` que le jeu : aucune règle recopiée.
- Existant : `tools/sim_equilibrage_v0.py` (Python, pas de 1/60 s, Euler, fusions calculées avec Chapeau large, replacement vertical après rebond, porte franchie en vol). Ses paramètres par défaut **ne sont pas** ceux du GDD (longueurs 300/420/540/660 m, multiplicateurs 1/2/4/7, autres coûts) : les chiffres [SIM] du GDD ne sont donc pas reproductibles tels quels (annexe M et T). Il sert de point de comparaison grossier, puis sort du dépôt.
- Robots (`bots.ts`) : celui du GDD (vise le chapeau atteignable le plus lointain, bruit sur angle et puissance, battement quand la chute prévue rate un chapeau) à 3 niveaux d'adresse ; un robot « maladroit » (visée au hasard) ; un robot « sans battement ». Stratégies d'achat : la moins chère, ou une priorité fixe.
- Paramètres en ligne de commande : `--seeds 20 --skill 0.2,0.5,0.8 --set g=20 --set tiers.1.r=1.2 --offFlight 9`.
- Sorties dans `tools/sim/out/` (CSV + résumé Markdown) : lancers par biome, minutes par biome et au total, spores gagnées et dépensées, niveaux à chaque porte, nombre de champignons à chaque porte, durée moyenne et maximale d'un vol, part des lancers de moins de 6 s, avancée du record par lancer.
- Alertes automatiques (VDT) : partie totale hors de 60–90 min ; biome 1 de moins de 10 min ; plus de 60 champignons ; un robot bloqué plus de 30 lancers sans progrès.
- Première tâche de la phase 5 : refaire les mesures **[SIM]** du GDD à 1/120 s, puis ajouter les 4 règles de biome (question ouverte 5).

---

## 10. Build et déploiement

### 10.1 Build

- `vite.config.ts` : `base: './'`. Vérifié sur un projet d'essai : `dist/index.html` référence `./assets/index-<hash>.js` [MESURÉ].
- Tous les chemins d'assets sont relatifs à `index.html` : `this.load.setPath('assets/')`, jamais de `/` en tête, aucune URL absolue, aucun appel réseau externe (pas de police ni de script chargés depuis un autre site).
- Pas de service worker, pas de fichier `.map` dans le zip.
- Variables de build : `VITE_PLATFORM` (`itch` | `crazygames` | `web`), `VITE_VERSION` (depuis `package.json`). Le crochet de test et le panneau de réglage sont retirés du build de production (`import.meta.env.DEV` ou paramètre `?test=1` pour le seul crochet en lecture).
- Les musiques ne sont pas dans le chargement initial : chargées par `AudioManager.playMusic` après le premier lancer.

### 10.2 itch.io

1. `npm run check` puis `npm run pack` : zip du **contenu** de `dist/` (`index.html` à la racine du zip), fait avec `/usr/bin/zip` (présent dans le conteneur) [MESURÉ].
2. Page itch : type « HTML », « jouable dans le navigateur », cadre 1280×720 (VDT), bouton plein écran activé, option « adapté au mobile » cochée, orientation libre.
3. Limites d'itch.io pour un zip HTML **[LU]** (itch.io/docs/creators/html5) : 1 000 fichiers au plus, chemin de 240 caractères au plus, 500 Mo extraits, 200 Mo par fichier, noms sensibles à la casse et en UTF-8, chemins relatifs obligatoires (un chemin absolu ou un dossier renvoie une erreur 403). Le projet en est loin (moins de 200 fichiers, moins de 15 Mo). `tools/check-size.mjs` vérifie aussi le nombre de fichiers et la casse des noms référencés.
   - Sur mobile, itch.io lance toujours le jeu en plein écran après un clic ; sur ordinateur, « Click to play » est actif par défaut : le premier geste du joueur a donc lieu **avant** le jeu, mais dans la page parente, donc le son reste verrouillé jusqu'au premier appui dans le jeu (**AVP**).
   - itch.io compresse lui-même en gzip les `.html`, `.js`, `.css`, `.svg`, `.json` : ne pas livrer de fichiers pré-compressés.
4. Contrôles après dépôt, sur la page réelle : sauvegarde retrouvée après rechargement (Chrome, Firefox, Safari iOS), son après le premier geste, plein écran, rotation du téléphone, copie du texte de partage.
5. Dépôt manuel en v1 (l'outil `butler` d'itch est une option ultérieure).

### 10.3 Budget de poids

| Poste | Budget (VDT) | État |
|---|---|---|
| JavaScript (Phaser + jeu), minifié | ≤ 2,0 Mo ; ≤ 520 Ko compressé gzip | Phaser 4.3.0 seul dans un build Vite 8.4.3 : 1 550 Ko, 413 Ko gzip [MESURÉ]. Reste ~100 Ko gzip pour le jeu |
| Atlas `core` + `ui` + biome 1 | ≤ 2,5 Mo | |
| Effets sonores (31 × 2 formats) | ≤ 1,5 Mo | |
| **Chargement avant le premier lancer** | **≤ 5 Mo**, ≤ 5 s en 4G | |
| Atlas des biomes 2 à 4 | ≤ 1,5 Mo chacun, chargés à la porte précédente | |
| Musiques (7 × 2 formats) | ≤ 6 Mo, à la demande | |
| **Total du zip** | **≤ 15 Mo** (GDD 13 ; limite initiale CrazyGames : 50 Mo, `OUTILS.md`) | |

`tools/check-size.mjs` lit `dist/` et échoue si une ligne est dépassée. Réduire Phaser par un build sur mesure n'est pas prévu en v1 (gain incertain, entretien coûteux).

### 10.4 CrazyGames (plus tard)

Build séparé (`VITE_PLATFORM=crazygames npm run build`), même code. Travail attendu : remplir `CrazyGamesAdapter.ts`, brancher `gameplayStart/Stop` et `happyMoment`, stockage par leur module de données s'il est exigé, vérifier leurs règles (pas de lien externe, pas d'écran de marque). Aucun changement dans `sim`, `state`, `scenes`.

---

## 11. Risques techniques et parades

| # | Risque | Gravité | Parade |
|---|---|---|---|
| 1 | Habitudes Phaser 3 dans le code (exemples en ligne, mémoire des assistants) : `setTintFill`, `setMask`, `preFX`, `Geom.Point`, `Math.PI2`, `children.iterate`, `resolution`, `textures.generate` n'existent plus ou ont changé | Élevée | Lire `node_modules/phaser/skills/<sujet>/SKILL.md` avant chaque sujet nouveau ; `typecheck` strict ; liste d'interdits en section 12 ; fumée Playwright à chaque étape |
| 2 | Montage « haute densité » sans réglage `resolution` (section 6.4) : validé en Chromium headless seulement | Moyenne | Essai dès le premier prototype sur 2 téléphones (dont un iPhone) ; repli `Scale.RESIZE` |
| 3 | Performance sur téléphone modeste | Élevée | Budgets 6.1, qualité dynamique, réserves d'objets ; mesure sur un vrai téléphone à chaque jalon (débogage à distance Chrome), pas seulement en headless |
| 4 | Vols différents d'un navigateur à l'autre (jardins imposés comparés entre joueurs) | Moyenne | Entrées entières, trigonométrie maison, pas de `Math.sin/pow` dans `sim`, rejeux de référence. Vérification croisée Chromium / Firefox / WebKit des empreintes de rejeu avec Playwright avant d'ouvrir les modes d'après-fin |
| 5 | `localStorage` effacé ou cloisonné dans l'iframe d'un portail (Safari surtout) | Élevée | Repli mémoire + icône, double emplacement, export par code prêt dans le service ; essai réel sur itch avant toute annonce (question ouverte 9 du GDD) |
| 6 | Son : blocage avant le premier geste, `rate` variable absent en HTML5 Audio, Ogg sur Safari | Moyenne | Déverrouillage laissé à Phaser, sons d'avant-geste jetés, double format, essai sur iPhone réel |
| 7 | Battement involontaire en visant un bouton ; bouton pause difficile à toucher en vol | Moyenne | Priorité de l'interface dans `InputController`, zone de 48 px + marge, test tactile (question ouverte 8) |
| 8 | Atlas : outil de fabrication non validé | Faible | Maquette sans atlas (formes par code + images séparées) ; l'atlas arrive en production |
| 9 | TypeScript 7 récent : outils tiers en retard (constaté pour typescript-eslint) | Faible | Biome ; Vite ne dépend pas de `tsc` pour compiler ; repli TypeScript 6.0.x |
| 10 | Dérive du déterminisme par un changement anodin (ordre des étapes, arrondi) | Moyenne | Ordre du pas figé (4.3), rejeux de référence, `SIM_VERSION` |
| 11 | Sauvegarde cassée par une évolution du format | Élevée | Version + migrations testées sur fichiers réels, validation champ par champ, `tooNew` sans écriture |
| 12 | Fuites à la relance de scène (écouteurs sur `this.scale` et `game.events`) | Moyenne | Retrait systématique sur `SHUTDOWN` ; scénario 7 de la fumée |
| 13 | Aperçu niveau 3 (« un battement maintenant atteindrait ce chapeau ») : une simulation d'essai par image | Faible | Calcul toutes les 6 images (VDT), arrêt au premier contact, ≤ 400 pas ; mesuré dans le budget de 12 ms |
| 14 | Copie dans le presse-papiers refusée en iframe | Faible | Repli « texte affiché à copier » |
| 15 | Rendu Canvas de secours (Phaser le déclare obsolète) | Faible | Aucun effet indispensable ne dépend de WebGL ; simple vérification que le jeu démarre |
| 16 | Poids de Phaser (413 Ko gzip) sur réseau lent | Faible | Jauge de chargement animée dès la page HTML (CSS pur), budget de 5 Mo avant le premier lancer |

---

## 12. Règles de code

**Structure**
1. `src/core`, `src/sim`, `src/data` : aucun import de `phaser`, aucun accès à `window`, `document`, `localStorage`, `Date`, `performance`, `Math.random`, `Math.sin`, `Math.cos`, `Math.tan`, `Math.pow`, `Math.exp`, `Math.log`. Vérifié par `tsconfig.sim.json`, Biome et un test.
2. Les scènes et les vues **lisent** l'état et **affichent**. Toute règle de jeu est dans `sim` ; toute modification d'état passe par une action de `state/gameState.ts`.
3. Aucun nombre de réglage dans le code : tout est dans `src/data/*.ts`, avec en commentaire la section du GDD et la mention VDT ou [SIM].
4. Aucune chaîne visible hors de `src/i18n`. Aucune chaîne dans la première minute de jeu (GDD 2).
5. Aucun accès direct au stockage, à l'heure, au presse-papiers ou à un SDK hors de `src/platform`.

**TypeScript**
6. `strict: true`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `erasableSyntaxOnly`. Pas de `any` ; `unknown` + validation aux frontières (sauvegarde, code importé).
7. Pas d'`enum` ni de `namespace` : unions de chaînes et objets `as const`.
8. Imports nommés. `import * as Phaser from 'phaser'` (l'import par défaut marche aussi depuis la 4.1) ; un seul style dans tout le projet.
9. Un fichier = un rôle ; 300 lignes au plus par fichier, 50 par fonction (VDT, signal d'alerte et non règle absolue).

**Simulation**
10. Unités : mètres, secondes, degrés en dixièmes entiers pour les entrées. Suffixe d'unité dans les noms ambigus (`lengthM`, `cooldownTicks`, `dragPx`).
11. Aucune allocation dans `stepFlight` (pas de littéral objet ni de tableau, pas de fermeture).
12. Tout changement de comportement de `sim` : `SIM_VERSION + 1` et régénération des rejeux de référence dans le même commit, avec la raison dans le message.

**Phaser 4**
13. Avant d'utiliser une partie de Phaser pour la première fois : lire son fichier `skills/` dans le paquet. En cas de doute sur une signature : `types/phaser.d.ts` fait foi.
14. Interdits : `setTintFill`, `setMask`, `preFX` / `postFX`, `setPipeline`, `Phaser.Geom.Point`, `Phaser.Math.PI2`, `Phaser.Structs.Set`, `textures.generate`, `physics` (Arcade et Matter), filtres et éclairage en jeu, `Text` mis à jour à chaque image, création ou destruction d'objets affichés pendant un vol.
15. `Phaser.Math.TAU` vaut 2π en Phaser 4 (c'était π/2 en Phaser 3).
16. Tout écouteur posé sur `this.scale`, `this.game.events`, `window` ou `document` est retiré sur `SHUTDOWN`.
17. Les durées d'effets visuels utilisent le temps de la scène ; elles n'entrent jamais dans la simulation.

**Qualité et dépôt**
18. `npm run check` vert avant tout commit qui touche `src/`.
19. Toute correction de bogue de simulation ou de sauvegarde arrive avec un test qui échouait avant.
20. Commentaires en français, identifiants en anglais. Un commentaire explique le pourquoi, pas le quoi.
21. Tout asset ajouté dans `public/assets` a sa ligne dans `ASSETS_LICENCES.md` (source, licence, date) dans le même commit.
22. Toute nouvelle dépendance npm : licence vérifiée, version exacte, raison notée dans `PROJECT_STATE.md`.

---

## Annexe — Règles du GDD techniquement problématiques

| # | Règle du GDD | Problème | Proposition |
|---|---|---|---|
| A | 4.2 points 1 et 3 : pointillés par formule exacte, vol par Euler | Écart d'environ 0,12 m après 1,5 s : le chapeau qui brille peut être manqué | Intégration exacte + aperçu calculé par la simulation elle-même (section 3.2). Sans effet sur le jeu voulu |
| B | 5.2 + 4.2 points 8-9 : le rayon sert aux fusions **et** grossit avec Chapeau large (+10 % par niveau) | Un achat ferait fusionner d'un coup des champignons dans les 4 jardins ; le jardin change sans que le joueur ait lancé | Fusions calculées sur le rayon de base. **À valider** |
| C | 5.1 : nénuphar « chapeau vert plat » de rayon ×1,4 | La collision est un cercle : un nénuphar de palier 5 avec Chapeau large au maximum est un dôme de 6,3 m de rayon, dont le sommet est à 8,9 m. L'image plate ne correspondrait pas à la collision | Soit dessiner un dôme, soit abaisser le centre du nénuphar (calotte basse). À décider avant les assets |
| D | 7, Grotte : plafond à 14 m avec passages à 11 m | Une marche verticale dans le plafond crée une paroi : collision latérale non définie, blocage possible | Plafond en ligne brisée continue avec rampes (section 4.3) |
| E | 7 : condition de passage « atteindre la porte » | Non défini : en vol au-dessus, ou seulement au sol ? | `x ≥ longueur`, en vol ou au sol (section 4.3). À valider |
| F | 4.2 point 5 : « replacée à la surface du cercle » | Direction non précisée, alors que la normale de rebond est fictive (±20°) | Replacement le long du rayon géométrique |
| G | 6.2 : coût = base × raison^niveau « arrondi » | Le tableau n'applique pas une règle d'arrondi unique | Le tableau fait foi ; coûts stockés en tableaux |
| H | 9 : file fixe de 30 objectifs dont des objectifs propres à un biome | Un objectif « traverser 3 bulles » affiché dans le Marais est impossible et occupe une des 3 places | Chaque objectif porte son biome ; la file saute ceux qui ne s'appliquent pas |
| I | 11 : « clé versionnée » | Une clé qui change de nom à chaque version complique la migration | Clé fixe, version dans les données (section 7.1) |
| J | 8.2 : record local par graine saisie | Nombre de graines non borné → sauvegarde qui grossit sans fin | 50 codes au plus (VDT) |
| K | 8.2 : lancer du jour « identique pour tous », 3 essais | Sans serveur : dépend de l'horloge de l'appareil et de la version du build en cache | Accepté en v1 ; marqueur de version dans le texte partagé (section 8) |
| L | 8.1 : partage par copie dans le presse-papiers | Peut être refusé dans l'iframe d'un portail | Repli « texte à copier » |
| M | Encadré [SIM] : pas de 1/60 s ; GDD 4 : pas de 1/120 s | Les mesures [SIM] ne valent pas pour le jeu tel que spécifié | Refaire les mesures avec `tools/sim` avant tout réglage |
| N | 12 : « tous les menus jouables au clavier » | Phaser n'a pas de gestion du focus : à écrire (`FocusNav.ts`) | Coût à prévoir : environ 1 jour (VDT) |
| O | 6.2, Aperçu niveau 3 | Une simulation d'essai en continu pendant le vol | Faisable, calcul espacé (risque 13) |
| P | 4.2 point 7 + 4.3 : plantation « à l'abscisse exacte du crash », y compris à puissance minimale | Calcul (VDT du GDD, niveau 0) : un tir à 30 % retombe entre 1,2 m (70°) et 2,3 m (20°). Un champignon de palier 1 planté là (r = 1,2 m, centre à 1,0 m) englobe déjà le point de départ (0 ; 1,5 m) ; il grossit à chaque tir raté court et recouvre le lance-pierre | Abscisse de plantation minimale de 6 m (VDT), section 4.3. **À valider** (autre voie : avancer le lance-pierre hors d'atteinte) |
| Q | Conséquence de B | Si les fusions ignorent Chapeau large, deux chapeaux voisins élargis peuvent se chevaucher à l'écran et en collision | Un seul rebond par pas, plus grande pénétration (section 4.3). Si l'image gêne : fusions sur le rayon élargi **mais** uniquement à la plantation, jamais à l'achat |
| R | 4.2 point 5 : pas de collision quand la graine monte ou est sous le centre du chapeau | Voulu, mais la graine traverse visiblement les gros chapeaux (jusqu'à 3 m de rayon) en montant après un rebond voisin ou un battement | Accepté ; l'affichage passe la graine **derrière** le chapeau dans ce cas (ordre des couches), à juger sur la maquette |
| S | 8.2 : « 3 essais par jour » | Sans règle, fermer l'onglet en plein vol annule l'essai | Essai décompté au lâcher (section 8) |
| T | Encadré [SIM] : « le script n'est pas dans le dépôt » | Faux depuis le dernier commit : `tools/sim_equilibrage_v0.py` y est, mais avec d'autres paramètres par défaut que ceux du GDD (longueurs, multiplicateurs, coûts) | Corriger l'encadré du GDD ; ne citer aucun chiffre [SIM] comme acquis avant `tools/sim` |
