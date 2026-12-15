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
};
