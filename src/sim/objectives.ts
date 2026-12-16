import type { BiomeId } from '../core/types';
import {
  BIOME_OBJECTIVE,
  OBJECTIVE_DRAW_ORDER,
  OBJECTIVES,
  type ObjectiveType,
  OBJECTIVE_RULES as R,
} from '../data/objectives';
import { TUNING } from '../data/tuning';

/** Records d'un biome (seuils des objectifs, écran Records). */
export interface BiomeRecords {
  distance: number;
  bounces: number;
  perfects: number;
  bubbles: number;
  wind: number;
  vault: number;
  /** plus long vol, en pas de 1/120 s */
  flightTicks: number;
}
export type RecordKey = keyof BiomeRecords;
export const RECORD_KEYS: readonly RecordKey[] = [
  'distance',
  'bounces',
  'perfects',
  'bubbles',
  'wind',
  'vault',
  'flightTicks',
];

export function emptyRecords(): BiomeRecords {
  return { distance: 0, bounces: 0, perfects: 0, bubbles: 0, wind: 0, vault: 0, flightTicks: 0 };
}

export interface ActiveObjective {
  type: ObjectiveType;
  target: number;
  /** lancers sans succès depuis le tirage */
  age: number;
}

export interface ObjectivesState {
  active: Array<ActiveObjective | null>;
  /** position dans l'ordre fixe de tirage (continue d'un biome à l'autre) */
  ptr: number;
  /** types remplacés pour blocage, exclus jusqu'au biome suivant */
  excluded: ObjectiveType[];
}

/** Ce que les seuils et les conditions lisent de l'état du biome. */
export interface ObjectiveEnv {
  biome: BiomeId;
  length: number;
  bubbleCount: number;
  windCount: number;
  vaultCount: number;
  records: BiomeRecords;
  /** champignons à soi (non sauvages) */
  ownCount: number;
  /** palier (1 à 4) du meilleur champignon à soi ; 0 si aucun */
  bestTier: number;
  lilyCount: number;
}

/** Mesures d'un lancer. */
export interface LaunchMeasures {
  distance: number;
  bounces: number;
  perfects: number;
  bubbles: number;
  wind: number;
  vault: number;
  ticks: number;
}

/** Arrondi au pair le plus proche, comme `round` de Python (référence d'équilibrage). */
export function roundHalfEven(v: number): number {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** Seuil d'un nouvel objectif, ou null s'il est sans objet (GDD 9.1 ; obj_seuil du simulateur). */
export function objectiveThreshold(type: ObjectiveType, env: ObjectiveEnv): number | null {
  const rec = env.records;
  switch (type) {
    case 'distance':
      if (rec.distance >= env.length - 1) return null;
      return Math.min(
        env.length,
        R.distanceStep * Math.ceil((Math.max(rec.distance, R.distanceFloor) + R.distanceAhead) / R.distanceStep),
      );
    case 'bounces':
      return Math.max(R.bouncesMin, roundHalfEven(R.recordShare * rec.bounces));
    case 'perfects':
      return Math.max(R.perfectsMin, roundHalfEven(R.recordShare * rec.perfects));
    case 'garden':
      return env.ownCount + R.gardenAhead;
    case 'tier':
      return env.bestTier < R.tierMax ? Math.max(R.tierMin, env.bestTier + 1) : null;
    case 'lilies':
      return env.lilyCount + 1;
    case 'bubbles':
      return rec.bubbles < env.bubbleCount ? rec.bubbles + 1 : null;
    case 'wind':
      return rec.wind < env.windCount ? rec.wind + 1 : null;
    case 'vault':
      return rec.vault < env.vaultCount ? rec.vault + 1 : null;
  }
}

/** Valeur atteinte après un lancer, comparée au seuil. */
export function objectiveValue(type: ObjectiveType, m: LaunchMeasures, env: ObjectiveEnv): number {
  switch (type) {
    case 'distance':
      return m.distance;
    case 'bounces':
      return m.bounces;
    case 'perfects':
      return m.perfects;
    case 'garden':
      return env.ownCount;
    case 'tier':
      return env.bestTier;
    case 'lilies':
      return env.lilyCount;
    case 'bubbles':
      return m.bubbles;
    case 'wind':
      return m.wind;
    case 'vault':
      return m.vault;
  }
}

/** Tire le prochain objectif applicable dans l'ordre fixe ; avance le pointeur (obj_tire). */
export function drawObjective(st: ObjectivesState, env: ObjectiveEnv): ActiveObjective | null {
  const n = OBJECTIVE_DRAW_ORDER.length;
  for (let k = 0; k < n; k++) {
    const slot = OBJECTIVE_DRAW_ORDER[(st.ptr + k) % n];
    const type = slot === 'biome' ? BIOME_OBJECTIVE[env.biome] : slot;
    if (st.excluded.includes(type) || st.active.some((a) => a?.type === type)) continue;
    const target = objectiveThreshold(type, env);
    if (target !== null) {
      st.ptr = (st.ptr + k + 1) % n;
      return { type, target, age: 0 };
    }
  }
  return null;
}

export function newObjectivesState(): ObjectivesState {
  return { active: [null, null, null], ptr: 0, excluded: [] };
}

/** Entrée dans un biome : objectifs retirés, exclusions levées, trois nouveaux tirés. */
export function enterBiomeObjectives(st: ObjectivesState, env: ObjectiveEnv): void {
  st.active = Array.from({ length: R.slots }, () => null);
  st.excluded = [];
  for (let j = 0; j < R.slots; j++) st.active[j] = drawObjective(st, env);
}

/** Met à jour les records ; renvoie ceux qui sont battus. Distance : +0,5 m au moins. */
export function updateRecords(rec: BiomeRecords, m: LaunchMeasures): RecordKey[] {
  const cur: BiomeRecords = {
    distance: m.distance,
    bounces: m.bounces,
    perfects: m.perfects,
    bubbles: m.bubbles,
    wind: m.wind,
    vault: m.vault,
    flightTicks: m.ticks,
  };
  const beaten: RecordKey[] = [];
  for (const k of RECORD_KEYS) {
    const margin = k === 'distance' ? 0.5 : 0;
    if (cur[k] > rec[k] + margin) beaten.push(k);
    if (cur[k] > rec[k]) rec[k] = cur[k];
  }
  return beaten;
}

export interface ObjectiveChange {
  slot: number;
  type: ObjectiveType;
  target: number;
}

export interface ObjectivesOutcome {
  reward: number;
  completed: Array<ObjectiveChange & { reward: number }>;
  replaced: ObjectiveChange[];
}

/**
 * Bilan des objectifs après un lancer (records déjà mis à jour dans env.records).
 * Le lancer qui atteint la porte ne valide rien et ne vieillit rien.
 */
export function settleObjectives(
  st: ObjectivesState,
  env: ObjectiveEnv,
  m: LaunchMeasures,
  multiplier: number,
  door: boolean,
): ObjectivesOutcome {
  const out: ObjectivesOutcome = { reward: 0, completed: [], replaced: [] };
  if (door) return out;
  for (let j = 0; j < st.active.length; j++) {
    const a = st.active[j];
    if (a === null) {
      st.active[j] = drawObjective(st, env);
      continue;
    }
    if (objectiveValue(a.type, m, env) >= a.target) {
      const reward = Math.floor(OBJECTIVES[a.type].reward * multiplier * TUNING.gainK); // livraison 1 : × gainK
      out.reward += reward;
      out.completed.push({ slot: j, type: a.type, target: a.target, reward });
      st.active[j] = null;
      st.active[j] = drawObjective(st, env);
    } else {
      a.age++;
      if (a.age >= R.blockedAfter) {
        out.replaced.push({ slot: j, type: a.type, target: a.target });
        if (!OBJECTIVES[a.type].alwaysPossible && !st.excluded.includes(a.type)) st.excluded.push(a.type);
        st.active[j] = null;
        st.active[j] = drawObjective(st, env);
      }
    }
  }
  return out;
}
