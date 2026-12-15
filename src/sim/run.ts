import type { BiomeConfig } from '../data/biomes';
import { TUNING } from '../data/tuning';
import { createGarden, type Garden, growWilds, type PlantResult, plantAt } from './garden';
import { deriveLoadout, type Levels, NO_UPGRADES } from './loadout';

/** État d'une partie du prototype (biome 1 seulement en J0). */
export interface RunState {
  biome: BiomeConfig;
  garden: Garden;
  launches: number;
  spores: number;
  best: number;
  relayLit: boolean;
  firstFusionAt: number | null;
  doorReached: boolean;
  levels: Levels;
}

export function newRun(biome: BiomeConfig): RunState {
  const garden = createGarden(biome.id);
  growWilds(
    garden,
    biome.wilds.filter((w) => w.afterLaunch === 0),
  );
  return {
    biome,
    garden,
    launches: 0,
    spores: 0,
    best: 0,
    relayLit: false,
    firstFusionAt: null,
    doorReached: false,
    levels: { ...NO_UPGRADES },
  };
}

export function slingX(r: RunState): number {
  return r.relayLit ? r.biome.relayX : 0;
}

export function loadoutOf(r: RunState) {
  return deriveLoadout(r.levels);
}

export function aimAssistActive(r: RunState): boolean {
  return r.launches < TUNING.aimAssistLaunches;
}

export interface LaunchResult {
  x: number;
  door: boolean;
  gain: number;
  plant: PlantResult | null;
  relayLitNow: boolean;
  record: boolean;
}

/** Fin d'un lancer : plantation, sauvages, relais, spores (GDD 4.2 points 7 à 11, 6). */
export function endLaunch(r: RunState, xEnd: number, door: boolean, bounces: number): LaunchResult {
  const b = r.biome;
  const x = Math.min(xEnd, b.length);
  r.launches++;
  const record = x > r.best + 0.5;
  r.best = Math.max(r.best, x);
  let plant: PlantResult | null = null;
  if (!door) {
    plant = plantAt(r.garden, x, {
      slingX: slingX(r),
      relayX: b.relayX,
      inPond: false,
      forceFusion: r.firstFusionAt === null && r.launches === TUNING.fusionGuaranteeLaunch,
    });
    if (plant.kind === 'grew' && r.firstFusionAt === null) r.firstFusionAt = r.launches;
  }
  growWilds(
    r.garden,
    b.wilds.filter((w) => w.afterLaunch === r.launches),
  );
  let relayLitNow = false;
  if (!r.relayLit && x >= b.relayX && !door) {
    r.relayLit = true;
    relayLitNow = true;
    growWilds(
      r.garden,
      b.relayWilds.map((w) => ({ x: b.relayX + w.dx, mass: w.mass })),
    );
  }
  let gain = Math.floor((x + 2 * bounces) * b.multiplier);
  if (door && !r.doorReached) {
    gain += TUNING.doorBonus * b.multiplier;
    r.doorReached = true;
  }
  r.spores += gain;
  return { x, door, gain, plant, relayLitNow, record };
}
