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
};

export const BIOMES: Readonly<Partial<Record<BiomeId, BiomeConfig>>> = { 1: BIOME_1, 2: BIOME_2 };

/** Dernier biome jouable dans ce build. */
export const LAST_BIOME: BiomeId = 2;

export function biomeOf(id: BiomeId): BiomeConfig {
  return BIOMES[id] ?? BIOME_1;
}

/** Vrai si x tombe dans une mare du biome. */
export function inPond(b: BiomeConfig, x: number): boolean {
  for (const [a, e] of b.ponds) if (x >= a && x < e) return true;
  return false;
}
