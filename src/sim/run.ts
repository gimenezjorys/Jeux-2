import type { BiomeId, UpgradeId } from '../core/types';
import { type BiomeConfig, biomeOf, inPond, LAST_BIOME, passagesCrossed } from '../data/biomes';
import { keepOutOf } from '../data/specials';
import { TUNING } from '../data/tuning';
import type { AchievementState } from './achievements';
import { type BuyOutcome, doorBonus, launchGain, scaledGain, tryBuy } from './economy';
import { type FlightContext, type FlightOutcome, makeContext } from './flight';
import { avoidKeepOut, createGarden, type Garden, growWilds, type PlantResult, plantAt } from './garden';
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
import { biomeSkySeed, buildSky, EMPTY_SKY, skyGain } from './sky';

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

/** Ce qui reste propre à un biome quand on le quitte (GDD 7 : un jardin sauvegardé par biome). */
export interface BiomeSlot {
  garden: Garden;
  best: number;
  /** relais allumés (dans l'ordre) ; 0 = aucun */
  relaysLit: number;
  doorReached: boolean;
  launches: number;
}

/** État d'une partie. Les champs `biome`… `doorReached` décrivent le biome en cours ; les autres sont dans `others`. */
export interface RunState {
  biome: BiomeConfig;
  garden: Garden;
  /** lancers faits dans le biome en cours (sauvages « après le lancer n ») */
  biomeLaunches: number;
  /** biome le plus loin ouvert */
  unlocked: BiomeId;
  others: Partial<Record<BiomeId, BiomeSlot>>;
  /** fin du jeu (porte de la Grotte) : lancer et temps de jeu de la première fois (GDD 8.1) */
  finished: Mark | null;
  /** champignons plantés depuis le début (succès, bilan) */
  planted: number;
  launches: number;
  spores: number;
  best: number;
  /** relais allumés dans le biome en cours (dans l'ordre) */
  relaysLit: number;
  firstFusionAt: number | null;
  doorReached: boolean;
  levels: Levels;
  records: Record<BiomeId, BiomeRecords>;
  objectives: ObjectivesState;
  metrics: RunMetrics;
  /** succès obtenus (GDD 9.2) */
  achievements: AchievementState;
  /** record de la Friche (parcelles franchies, puis mètres) ; absent tant qu'aucune partie n'est finie */
  friche?: { parcels: number; meters: number };
  /** acte 2 Hiver (src/sim/winter.ts) : présent seulement dans la partie du Pré d'hiver */
  winter?: { need: number[]; thawSince: number; patins?: boolean };
}

function freshGarden(biome: BiomeConfig): Garden {
  const garden = createGarden(biome.id);
  growWilds(
    garden,
    biome.wilds.filter((w) => w.afterLaunch === 0),
    (x) => inPond(biome, x),
  );
  return garden;
}

export function newRun(biome: BiomeConfig): RunState {
  const garden = freshGarden(biome);
  const r: RunState = {
    biome,
    garden,
    biomeLaunches: 0,
    unlocked: biome.id,
    others: {},
    finished: null,
    planted: 0,
    launches: 0,
    spores: 0,
    best: 0,
    relaysLit: 0,
    firstFusionAt: null,
    doorReached: false,
    levels: { ...NO_UPGRADES },
    records: { 1: emptyRecords(), 2: emptyRecords(), 3: emptyRecords(), 4: emptyRecords() },
    objectives: newObjectivesState(),
    metrics: emptyMetrics(),
    achievements: {},
  };
  enterBiomeObjectives(r.objectives, objectiveEnv(r));
  return r;
}

/** Change de biome : le biome quitté garde son jardin, l'autre reprend le sien (ou part neuf). */
export function switchBiome(r: RunState, id: BiomeId): boolean {
  if (id === r.biome.id || id > r.unlocked) return false;
  r.others[r.biome.id] = {
    garden: r.garden,
    best: r.best,
    relaysLit: r.relaysLit,
    doorReached: r.doorReached,
    launches: r.biomeLaunches,
  };
  const b = biomeOf(id);
  const slot = r.others[id];
  delete r.others[id];
  r.biome = b;
  r.garden = slot?.garden ?? freshGarden(b);
  r.best = slot?.best ?? 0;
  r.relaysLit = slot?.relaysLit ?? 0;
  r.doorReached = slot?.doorReached ?? false;
  r.biomeLaunches = slot?.launches ?? 0;
  enterBiomeObjectives(r.objectives, objectiveEnv(r));
  return true;
}

/** Bilan de fin (GDD 8.1) : lancers, temps, plantés, plus gros champignon, meilleure série de rebonds. */
export interface EndStats {
  launches: number;
  ms: number;
  planted: number;
  biggest: number;
  bounces: number;
  perfects: number;
}

export function endStats(r: RunState): EndStats {
  let biggest = 0;
  const gardens = [r.garden, ...Object.values(r.others).map((s) => s.garden)];
  for (const g of gardens) for (const m of g.mushrooms) if (!m.wild) biggest = Math.max(biggest, m.mass);
  let bounces = 0;
  let perfects = 0;
  for (const k of [1, 2, 3, 4] as BiomeId[]) {
    bounces = Math.max(bounces, r.records[k].bounces);
    perfects = Math.max(perfects, r.records[k].perfects);
  }
  return {
    launches: r.finished?.launch ?? r.launches,
    ms: r.finished?.ms ?? r.metrics.lastMs,
    planted: r.planted,
    biggest,
    bounces,
    perfects,
  };
}

/** Porte d'un biome atteinte au moins une fois. */
export function doorDone(r: RunState, id: BiomeId): boolean {
  return id === r.biome.id ? r.doorReached : !!r.others[id]?.doorReached;
}

/** Premier relais d'un biome allumé au moins une fois. */
export function relayDone(r: RunState, id: BiomeId): boolean {
  return (id === r.biome.id ? r.relaysLit : (r.others[id]?.relaysLit ?? 0)) > 0;
}

/** Le lancer du jour s'ouvre dès le relais du Pré (avant la première porte, pour donner une raison de revenir tôt). */
export function dailyOpen(r: RunState): boolean {
  return r.unlocked >= 2 || doorDone(r, 1) || relayDone(r, 1);
}

/** Lance-pierre en service : le dernier relais allumé, sinon le départ. */
export function slingX(r: RunState): number {
  return r.relaysLit > 0 ? (r.biome.relays[r.relaysLit - 1] ?? 0) : 0;
}

/** Relais suivant à allumer (m), ou null s'ils le sont tous. */
export function nextRelay(r: RunState): number | null {
  return r.biome.relays[r.relaysLit] ?? null;
}

export function loadoutOf(r: RunState, comfort = 1) {
  return deriveLoadout(r.levels, comfort);
}

/** Contexte de vol de l'état courant (jardin figé, équipement, lance-pierre) ; `comfort` : réglage du joueur. */
export function flightContextOf(r: RunState, comfort = 1): FlightContext {
  const lo = loadoutOf(r, comfort);
  const view = buildGardenView(r.garden, lo, r.biome.gainLength);
  const from = slingX(r);
  // acte 2 Hiver : pas de spores à gagner, donc pas de bouffées dans le ciel (elles promettraient des « +n » fictifs)
  const sky = r.winter
    ? EMPTY_SKY
    : buildSky(TUNING, r.biome, view, r.biome.skySeed ?? biomeSkySeed(r.biome.id), from);
  // acte 2 Hiver : porte fermée tant qu'un relais est éteint
  const shut = !!r.winter && r.relaysLit < r.biome.relays.length;
  const iceRest = r.winter?.patins ? TUNING.iceRestPatins : TUNING.iceRest;
  return makeContext(TUNING, r.biome, view, lo, from, sky, shut, iceRest);
}

export function aimAssistActive(r: RunState): boolean {
  return r.launches < TUNING.aimAssistLaunches;
}

/** Ce que lisent les objectifs du biome en cours. */
export function objectiveEnv(r: RunState): ObjectiveEnv {
  const from = slingX(r);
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
    // seulement ce qu'un lancer peut encore atteindre depuis le lance-pierre en service (relais allumé : la suite)
    bubbleCount: r.biome.bubbles.filter((bb) => bb.x > from).length,
    windCount: r.biome.wind.filter((z) => z[2] > 0 && z[1] > from).length,
    vaultCount: r.biome.vault?.passages.filter((p) => p[0] >= from).length ?? 0,
    records: r.records[r.biome.id],
    ownCount,
    bestTier,
    lilyCount,
  };
}

/** Achat d'un niveau (GDD 6.2) ; refusé si spores insuffisantes, niveau max ou carte pas encore proposée. */
export function buy(r: RunState, id: UpgradeId, nowMs = r.metrics.lastMs): BuyOutcome {
  const o = tryBuy(r.spores, r.levels, id, r.unlocked);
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
  /** bouffées des arcs et spores dorées ramassées (GDD 17.1 point 3) */
  puffs?: number;
  golden?: number;
  /** temps de jeu à la fin du lancer (ms), donné par l'appelant */
  nowMs?: number;
  /** acte 2 Hiver : champignons dégelés par un parfait pendant le vol (ids) */
  thawed?: ReadonlyArray<number>;
}

export interface LaunchResult {
  x: number;
  door: boolean;
  /** gain total du lancer (distance + rebonds, porte, objectifs) */
  gain: number;
  baseGain: number;
  /** spores du ciel : bouffées et spores dorées */
  skyGain: number;
  doorGain: number;
  objectiveGain: number;
  plant: PlantResult | null;
  relayLitNow: boolean;
  /** biome ouvert par ce lancer (première porte) */
  unlockedNow: BiomeId | null;
  /** première sortie de la Grotte : la fin est jouée */
  finishedNow: boolean;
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
  r.biomeLaunches++;
  met.lastMs = nowMs;
  const mark = (): Mark => ({ launch: r.launches, ms: nowMs });
  if (met.firstFlightTicks === null && extra.ticks !== undefined) met.firstFlightTicks = extra.ticks;
  const record = x > r.best + 0.5;
  r.best = Math.max(r.best, x);
  // acte 2 Hiver : les dégels du vol sont définitifs ; ceux devant le lance-pierre comptent pour le relais suivant
  if (extra.thawed?.length) {
    const from = slingX(r);
    for (const m of r.garden.mushrooms)
      if (m.frozen && extra.thawed.includes(m.id)) {
        delete m.frozen;
        if (r.winter && m.x >= from) r.winter.thawSince++;
      }
  }
  let plant: PlantResult | null = null;
  if (!door) {
    met.firstCrash ??= mark();
    plant = plantAt(r.garden, x, {
      slingX: slingX(r),
      relays: b.relays,
      inPond: (px) => inPond(b, px),
      length: b.length,
      forceFusion: r.firstFusionAt === null && r.launches === TUNING.fusionGuaranteeLaunch,
      keepOut: keepOutOf(b.id),
    });
    if (plant.kind === 'planted') {
      met.firstMushroom ??= mark();
      r.planted++;
    }
    if (plant.kind === 'grew' && r.firstFusionAt === null) {
      r.firstFusionAt = r.launches;
      met.firstFusion ??= mark();
    }
  }
  growWilds(
    r.garden,
    b.wilds.filter((w) => w.afterLaunch === r.biomeLaunches),
    (px) => inPond(b, px),
  );
  let relayLitNow = false;
  // relais allumés dans l'ordre ; un long vol peut en passer plusieurs. Sauvage de relais près d'un spécial : décalé au bord
  // de la zone (16/12 : il était supprimé, 2 sauvages au lieu de 3 après le 1er relais du Pré).
  const keep = keepOutOf(b.id);
  while (r.relaysLit < b.relays.length && x >= b.relays[r.relaysLit] && !door) {
    // acte 2 Hiver : le relais attend ses dégels ; pas de sauvages
    if (r.winter) {
      if (r.winter.thawSince < (r.winter.need[r.relaysLit] ?? 0)) break;
      r.winter.thawSince = 0;
      r.relaysLit++;
      relayLitNow = true;
      continue;
    }
    const rx = b.relays[r.relaysLit];
    r.relaysLit++;
    relayLitNow = true;
    met.relay ??= mark();
    growWilds(
      r.garden,
      b.relayWilds.map((w) => ({ x: avoidKeepOut(rx + w.dx, keep, rx), mass: w.mass })),
      (px) => inPond(b, px),
    );
  }
  const baseGain = launchGain(x, bounces, b);
  const skyG = scaledGain(skyGain(TUNING, extra.puffs ?? 0, extra.golden ?? 0, M));
  let doorGain = 0;
  if (door && !r.doorReached) {
    doorGain = doorBonus(M);
    r.doorReached = true;
    met.door ??= mark();
  }
  let finishedNow = false;
  if (door && b.id === LAST_BIOME && !r.finished) {
    r.finished = mark();
    finishedNow = true;
  }
  let unlockedNow: BiomeId | null = null;
  if (door && b.id === r.unlocked && b.id < LAST_BIOME) {
    r.unlocked = (b.id + 1) as BiomeId;
    unlockedNow = r.unlocked;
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
  const gain = baseGain + skyG + doorGain + obj.reward;
  r.spores += gain;
  return {
    x,
    door,
    gain,
    baseGain,
    skyGain: skyG,
    doorGain,
    objectiveGain: obj.reward,
    plant,
    relayLitNow,
    unlockedNow,
    finishedNow,
    record,
    recordsBeaten,
    completed: obj.completed,
    replaced: obj.replaced,
  };
}

/** Applique le résultat complet d'un vol simulé. */
export function endLaunchFromFlight(r: RunState, o: FlightOutcome, nowMs?: number): LaunchResult {
  const from = slingX(r);
  return endLaunch(r, o.x, o.phase === 'door', o.bounces, {
    perfects: o.perfects,
    bubbles: o.bubbles,
    wind: o.wind,
    vault: passagesCrossed(r.biome, from, Math.min(o.x, r.biome.length)),
    ticks: o.ticks,
    puffs: o.puffs,
    golden: o.golden,
    nowMs,
    thawed: o.thawed,
  });
}
