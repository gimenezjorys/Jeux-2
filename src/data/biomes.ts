import type { BiomeId } from '../core/types';

export interface WildSpec {
  readonly x: number;
  readonly mass: number;
  /** 0 = présent d'entrée ; n = pousse après le lancer n */
  readonly afterLaunch: number;
}

export interface BiomeConfig {
  readonly id: BiomeId;
  readonly length: number;
  readonly relayX: number;
  readonly multiplier: number;
  readonly bubbles: ReadonlyArray<{ readonly x: number; readonly y: number }>;
  readonly wilds: ReadonlyArray<WildSpec>;
  /** sauvages qui poussent quand le relais s'allume, x compté depuis le relais */
  readonly relayWilds: ReadonlyArray<{ readonly dx: number; readonly mass: number }>;
  /** Marais : mares [début, fin] en m ; un crash dans l'eau plante un nénuphar (GDD 7). */
  readonly ponds: ReadonlyArray<readonly [number, number]>;
  /** Crêtes : zones de vent [début, fin, +1 arrière / −1 face], actives au-dessus de `windY` (GDD 7). */
  readonly wind: ReadonlyArray<readonly [number, number, 1 | -1]>;
  /** Grotte : voûte (hauteur, passages bas [début, fin], hauteur basse, rampe) ou null. */
  readonly vault: {
    readonly h: number;
    readonly low: number;
    readonly ramp: number;
    readonly passages: ReadonlyArray<readonly [number, number]>;
  } | null;
  /** graine du ciel (arcs de spores, spores dorées) ; absente : celle du biome, la même pour tous */
  readonly skySeed?: number;
}

/** Biome 1, le Pré (GDD 7). */
export const BIOME_1: BiomeConfig = {
  id: 1,
  length: 235,
  relayX: 117.5,
  multiplier: 1,
  bubbles: [
    { x: 33.5, y: 5.5 },
    { x: 60, y: 6 },
    { x: 86, y: 5 },
    { x: 112, y: 6.5 },
    { x: 140, y: 5.5 },
    { x: 165, y: 6 },
    { x: 190, y: 5 },
    { x: 215, y: 6.5 },
  ],
  wilds: [
    { x: 8, mass: 2, afterLaunch: 0 },
    { x: 14, mass: 2, afterLaunch: 0 },
    { x: 20, mass: 2, afterLaunch: 0 },
    { x: 36, mass: 1, afterLaunch: 1 },
    { x: 50, mass: 2, afterLaunch: 1 },
    { x: 66, mass: 1, afterLaunch: 1 },
    { x: 84, mass: 2, afterLaunch: 1 },
    { x: 104, mass: 1, afterLaunch: 1 },
  ],
  relayWilds: [
    { dx: 9, mass: 2 },
    { dx: 19, mass: 2 },
    { dx: 30, mass: 1 },
  ],
  ponds: [],
  wind: [],
  vault: null,
};

/** Biome 2, le Marais (GDD 7) : mares, nénuphars larges mais mous. */
export const BIOME_2: BiomeConfig = {
  id: 2,
  length: 290,
  relayX: 145,
  multiplier: 2,
  bubbles: [],
  wilds: [
    { x: 10, mass: 2, afterLaunch: 0 },
    { x: 21, mass: 2, afterLaunch: 0 },
    { x: 40, mass: 2, afterLaunch: 0 },
    { x: 75, mass: 2, afterLaunch: 0 },
    { x: 110, mass: 2, afterLaunch: 0 },
  ],
  relayWilds: [
    { dx: 9, mass: 2 },
    { dx: 19, mass: 2 },
    { dx: 30, mass: 1 },
  ],
  ponds: [
    [27, 35],
    [47, 65],
    [90, 105],
    [122.5, 141],
    [165.5, 185],
    [217.5, 231],
    [247, 255],
    [265.5, 278.5],
  ],
  wind: [],
  vault: null,
};

const LATE_WILDS: WildSpec[] = [
  { x: 10, mass: 2, afterLaunch: 0 },
  { x: 22, mass: 2, afterLaunch: 0 },
  { x: 50, mass: 2, afterLaunch: 0 },
  { x: 80, mass: 2, afterLaunch: 0 },
  { x: 110, mass: 2, afterLaunch: 0 },
];
const RELAY_WILDS = [
  { dx: 9, mass: 2 },
  { dx: 19, mass: 2 },
  { dx: 30, mass: 1 },
];

/** Biome 3, les Crêtes (GDD 7) : vent en altitude, 4 zones arrière, 2 de face. */
export const BIOME_3: BiomeConfig = {
  id: 3,
  length: 300,
  relayX: 150,
  multiplier: 3,
  bubbles: [],
  wilds: LATE_WILDS,
  relayWilds: RELAY_WILDS,
  ponds: [],
  wind: [
    [30, 52, 1],
    [75, 93, -1],
    [112, 134, 1],
    [160, 182, 1],
    [205, 223, -1],
    [245, 267, 1],
  ],
  vault: null,
};

/** Biome 4, la Grotte (GDD 7) : voûte à 11 m, 3 passages bas à 8 m, rampes de 4 m. */
export const BIOME_4: BiomeConfig = {
  id: 4,
  length: 245,
  relayX: 122.5,
  multiplier: 4,
  bubbles: [],
  wilds: LATE_WILDS,
  relayWilds: RELAY_WILDS,
  ponds: [],
  wind: [],
  vault: {
    h: 11,
    low: 8,
    ramp: 4,
    passages: [
      [45, 70],
      [120, 142],
      [190, 212],
    ],
  },
};

/** Hauteur de la voûte en x (m), ou +∞ hors Grotte. */
export function ceilingAt(b: BiomeConfig, x: number): number {
  const v = b.vault;
  if (!v) return Number.POSITIVE_INFINITY;
  for (const [a, e] of v.passages) {
    if (x < a - v.ramp || x > e + v.ramp) continue;
    if (x < a) return v.h - ((v.h - v.low) * (x - (a - v.ramp))) / v.ramp;
    if (x <= e) return v.low;
    return v.low + ((v.h - v.low) * (x - e)) / v.ramp;
  }
  return v.h;
}

/** Passages bas entièrement franchis entre `from` et `to` (objectif Voûte). */
export function passagesCrossed(b: BiomeConfig, from: number, to: number): number {
  return b.vault ? b.vault.passages.filter(([a, e]) => a >= from && e <= to).length : 0;
}

export const BIOMES: Readonly<Partial<Record<BiomeId, BiomeConfig>>> = {
  1: BIOME_1,
  2: BIOME_2,
  3: BIOME_3,
  4: BIOME_4,
};

/** Dernier biome jouable dans ce build. */
export const LAST_BIOME: BiomeId = 4;

export function biomeOf(id: BiomeId): BiomeConfig {
  return BIOMES[id] ?? BIOME_1;
}

/** Vrai si x tombe dans une mare du biome. */
export function inPond(b: BiomeConfig, x: number): boolean {
  for (const [a, e] of b.ponds) if (x >= a && x < e) return true;
  return false;
}
