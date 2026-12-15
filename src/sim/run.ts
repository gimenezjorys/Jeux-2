import type { BiomeId, UpgradeId } from '../core/types';
import type { BiomeConfig } from '../data/biomes';
import { TUNING } from '../data/tuning';
import { type BuyOutcome, doorBonus, launchGain, tryBuy } from './economy';
import { type FlightContext, type FlightOutcome, makeContext } from './flight';
import { createGarden, type Garden, growWilds, type PlantResult, plantAt } from './garden';
import { buildGardenView } from './gardenView';
import { deriveLoadout, type Levels, NO_UPGRADES } from './loadout';
import { tierIndex } from './mushroom';
import {
  type BiomeRecords,
  emptyRecords,
  enterBiomeObjectives,
  newObjectivesState,
  type ObjectiveChange,
  type ObjectiveEnv,
  type ObjectivesState,
  type RecordKey,
  settleObjectives,
  updateRecords,
} from './objectives';

/** Moment d'une première fois (J1-17) : numéro du lancer et temps de jeu donné par l'appelant. */
export interface Mark {
  launch: number;
  ms: number;
}

/** Mesures des testeurs (J1-17). Le temps réel n'est jamais lu ici : l'appelant le passe. */
export interface RunMetrics {
  /** dernier temps de jeu connu (ms) */
  lastMs: number;
  /** durée du premier vol, en pas de 1/120 s */
  firstFlightTicks: number | null;
  firstCrash: Mark | null;
  firstMushroom: Mark | null;
  firstPurchase: Mark | null;
  firstFusion: Mark | null;
  relay: Mark | null;
  door: Mark | null;
}

export function emptyMetrics(): RunMetrics {
  return {
    lastMs: 0,
    firstFlightTicks: null,
    firstCrash: null,
    firstMushroom: null,
    firstPurchase: null,
    firstFusion: null,
    relay: null,
    door: null,
  };
}

/** État d'une partie (biome 1 seulement en J1). */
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
  records: Record<BiomeId, BiomeRecords>;
  objectives: ObjectivesState;
  metrics: RunMetrics;
}

export function newRun(biome: BiomeConfig): RunState {
  const garden = createGarden(biome.id);
  growWilds(
    garden,
    biome.wilds.filter((w) => w.afterLaunch === 0),
  );
  const r: RunState = {
    biome,
    garden,
    launches: 0,
    spores: 0,
    best: 0,
    relayLit: false,
    firstFusionAt: null,
    doorReached: false,
    levels: { ...NO_UPGRADES },
    records: { 1: emptyRecords(), 2: emptyRecords(), 3: emptyRecords(), 4: emptyRecords() },
    objectives: newObjectivesState(),
    metrics: emptyMetrics(),
  };
  enterBiomeObjectives(r.objectives, objectiveEnv(r));
  return r;
}

export function slingX(r: RunState): number {
  return r.relayLit ? r.biome.relayX : 0;
}

export function loadoutOf(r: RunState) {
  return deriveLoadout(r.levels);
}

/** Contexte de vol de l'état courant (jardin figé, équipement, lance-pierre). */
export function flightContextOf(r: RunState): FlightContext {
  const lo = loadoutOf(r);
  return makeContext(TUNING, r.biome, buildGardenView(r.garden, lo), lo, slingX(r));
}

export function aimAssistActive(r: RunState): boolean {
  return r.launches < TUNING.aimAssistLaunches;
}

/** Ce que lisent les objectifs du biome en cours. */
export function objectiveEnv(r: RunState): ObjectiveEnv {
  let ownCount = 0;
  let bestTier = 0;
  let lilyCount = 0;
  for (const m of r.garden.mushrooms) {
    if (m.type === 'lily') lilyCount++;
    if (m.wild) continue;
    ownCount++;
    bestTier = Math.max(bestTier, tierIndex(m.mass) + 1);
  }
  return {
    biome: r.biome.id,
    length: r.biome.length,
    bubbleCount: r.biome.bubbles.length,
    windCount: 0,
    vaultCount: 0,
    records: r.records[r.biome.id],
    ownCount,
    bestTier,
    lilyCount,
  };
}

/** Achat d'un niveau (GDD 6.2) ; refusé si spores insuffisantes, niveau max ou carte pas encore proposée. */
export function buy(r: RunState, id: UpgradeId, nowMs = r.metrics.lastMs): BuyOutcome {
  const o = tryBuy(r.spores, r.levels, id);
  if (o.ok) {
    r.spores = o.spores;
    r.levels = o.levels;
    r.metrics.lastMs = nowMs;
    r.metrics.firstPurchase ??= { launch: r.launches, ms: nowMs };
  }
  return o;
}

/** Mesures du vol au-delà de la distance et des rebonds. */
export interface LaunchExtras {
  perfects?: number;
  bubbles?: number;
  wind?: number;
  vault?: number;
  ticks?: number;
  /** temps de jeu à la fin du lancer (ms), donné par l'appelant */
  nowMs?: number;
}

export interface LaunchResult {
  x: number;
  door: boolean;
  /** gain total du lancer (distance + rebonds, porte, objectifs) */
  gain: number;
  baseGain: number;
  doorGain: number;
  objectiveGain: number;
  plant: PlantResult | null;
  relayLitNow: boolean;
  record: boolean;
  recordsBeaten: RecordKey[];
  completed: Array<ObjectiveChange & { reward: number }>;
  replaced: ObjectiveChange[];
}

/** Fin d'un lancer : plantation, sauvages, relais, spores, records, objectifs (GDD 4.2 points 7 à 11, 6, 9.1). */
export function endLaunch(
  r: RunState,
  xEnd: number,
  door: boolean,
  bounces: number,
  extra: LaunchExtras = {},
): LaunchResult {
  const b = r.biome;
  const M = b.multiplier;
  const nowMs = extra.nowMs ?? r.metrics.lastMs;
  const met = r.metrics;
  const x = Math.min(xEnd, b.length);
  r.launches++;
  met.lastMs = nowMs;
  const mark = (): Mark => ({ launch: r.launches, ms: nowMs });
  if (met.firstFlightTicks === null && extra.ticks !== undefined) met.firstFlightTicks = extra.ticks;
  const record = x > r.best + 0.5;
  r.best = Math.max(r.best, x);
  let plant: PlantResult | null = null;
  if (!door) {
    met.firstCrash ??= mark();
    plant = plantAt(r.garden, x, {
      slingX: slingX(r),
      relayX: b.relayX,
      inPond: false,
      forceFusion: r.firstFusionAt === null && r.launches === TUNING.fusionGuaranteeLaunch,
    });
    if (plant.kind === 'planted') met.firstMushroom ??= mark();
    if (plant.kind === 'grew' && r.firstFusionAt === null) {
      r.firstFusionAt = r.launches;
      met.firstFusion ??= mark();
    }
  }
  growWilds(
    r.garden,
    b.wilds.filter((w) => w.afterLaunch === r.launches),
  );
  let relayLitNow = false;
  if (!r.relayLit && x >= b.relayX && !door) {
    r.relayLit = true;
    relayLitNow = true;
    met.relay ??= mark();
    growWilds(
      r.garden,
      b.relayWilds.map((w) => ({ x: b.relayX + w.dx, mass: w.mass })),
    );
  }
  const baseGain = launchGain(x, bounces, M);
  let doorGain = 0;
  if (door && !r.doorReached) {
    doorGain = doorBonus(M);
    r.doorReached = true;
    met.door ??= mark();
  }
  const measures = {
    distance: x,
    bounces,
    perfects: extra.perfects ?? 0,
    bubbles: extra.bubbles ?? 0,
    wind: extra.wind ?? 0,
    vault: extra.vault ?? 0,
    ticks: extra.ticks ?? 0,
  };
  const recordsBeaten = updateRecords(r.records[b.id], measures);
  const obj = settleObjectives(r.objectives, objectiveEnv(r), measures, M, door);
  const gain = baseGain + doorGain + obj.reward;
  r.spores += gain;
  return {
    x,
    door,
    gain,
    baseGain,
    doorGain,
    objectiveGain: obj.reward,
    plant,
    relayLitNow,
    record,
    recordsBeaten,
    completed: obj.completed,
    replaced: obj.replaced,
  };
}

/** Applique le résultat complet d'un vol simulé. */
export function endLaunchFromFlight(r: RunState, o: FlightOutcome, nowMs?: number): LaunchResult {
  return endLaunch(r, o.x, o.phase === 'door', o.bounces, {
    perfects: o.perfects,
    bubbles: o.bubbles,
    ticks: o.ticks,
    nowMs,
  });
}
