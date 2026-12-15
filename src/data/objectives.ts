import type { BiomeId } from '../core/types';

/** Les 9 types d'objectifs (GDD 9.1). La liste est complète ; le simulateur utilise la même. */
export type ObjectiveType =
  'distance' | 'bounces' | 'garden' | 'perfects' | 'tier' | 'bubbles' | 'lilies' | 'wind' | 'vault';

export interface ObjectiveDef {
  readonly type: ObjectiveType;
  /** récompense = reward × M_biome */
  readonly reward: number;
  /** null = tous les biomes */
  readonly biome: BiomeId | null;
  /** toujours possible : peut revenir après un remplacement pour blocage */
  readonly alwaysPossible: boolean;
}

export const OBJECTIVES: Readonly<Record<ObjectiveType, ObjectiveDef>> = {
  distance: { type: 'distance', reward: 20, biome: null, alwaysPossible: true },
  bounces: { type: 'bounces', reward: 20, biome: null, alwaysPossible: false },
  garden: { type: 'garden', reward: 20, biome: null, alwaysPossible: true },
  perfects: { type: 'perfects', reward: 20, biome: null, alwaysPossible: false },
  tier: { type: 'tier', reward: 40, biome: null, alwaysPossible: false },
  bubbles: { type: 'bubbles', reward: 30, biome: 1, alwaysPossible: false },
  lilies: { type: 'lilies', reward: 30, biome: 2, alwaysPossible: false },
  wind: { type: 'wind', reward: 30, biome: 3, alwaysPossible: false },
  vault: { type: 'vault', reward: 30, biome: 4, alwaysPossible: false },
};

export const OBJECTIVE_TYPES = Object.keys(OBJECTIVES) as ObjectiveType[];

/** Ordre fixe de tirage ; 'biome' = le type propre au biome en cours. */
export const OBJECTIVE_DRAW_ORDER: ReadonlyArray<ObjectiveType | 'biome'> = [
  'distance',
  'bounces',
  'garden',
  'perfects',
  'biome',
  'tier',
];

export const BIOME_OBJECTIVE: Readonly<Record<BiomeId, ObjectiveType>> = {
  1: 'bubbles',
  2: 'lilies',
  3: 'wind',
  4: 'vault',
};

export const OBJECTIVE_RULES = {
  slots: 3,
  /** bloqué ce nombre de lancers → remplacé */
  blockedAfter: 10,
  /** palier le plus haut demandé */
  tierMax: 3,
  tierMin: 2,
  distanceFloor: 20,
  distanceAhead: 10,
  distanceStep: 5,
  /** part du record demandée pour Rebonds et Rebonds parfaits */
  recordShare: 0.75,
  bouncesMin: 3,
  perfectsMin: 1,
  gardenAhead: 3,
} as const;
