import { BIOME_1 } from '../data/biomes';
import { SIM_VERSION } from '../sim/constants';
import type { Mushroom } from '../sim/mushroom';
import { newRun, type RunState } from '../sim/run';

/** Sauvegarde simple J0 : un emplacement (ARCH 7.1). */
export const SAVE_KEY = 'boingarden:A';
export const CORRUPT_KEY = 'boingarden:corrupt';
const FORMAT = 1;

interface SaveV1 {
  format: 1;
  simVersion: number;
  mushrooms: Mushroom[];
  nextId: number;
  launches: number;
  spores: number;
  best: number;
  relayLit: boolean;
  firstFusionAt: number | null;
  doorReached: boolean;
}

export function serialize(r: RunState): string {
  const s: SaveV1 = {
    format: FORMAT,
    simVersion: SIM_VERSION,
    mushrooms: r.garden.mushrooms,
    nextId: r.garden.nextId,
    launches: r.launches,
    spores: r.spores,
    best: r.best,
    relayLit: r.relayLit,
    firstFusionAt: r.firstFusionAt,
    doorReached: r.doorReached,
  };
  return JSON.stringify(s);
}

const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Validation de base ; null si illisible. */
export function deserialize(text: string): RunState | null {
  let o: SaveV1;
  try {
    o = JSON.parse(text);
  } catch {
    return null;
  }
  if (!o || o.format !== FORMAT || !Array.isArray(o.mushrooms) || o.mushrooms.length > 60) return null;
  if (!num(o.launches, 0, 1e7) || !num(o.spores, 0, 1e9) || !num(o.best, 0, 1e4) || !num(o.nextId, 1, 1e9)) return null;
  let prev = -1;
  for (const m of o.mushrooms) {
    if (!m || !num(m.x, 0, 1e4) || !num(m.mass, 1, 5) || !Number.isInteger(m.mass) || !num(m.id, 1, 1e9)) return null;
    if (m.type !== 'common' && m.type !== 'lily') return null;
    if (m.x < prev) return null;
    prev = m.x;
  }
  const r = newRun(BIOME_1);
  r.garden.mushrooms = o.mushrooms.map((m) => ({ id: m.id, x: m.x, mass: m.mass, type: m.type, wild: !!m.wild }));
  r.garden.nextId = o.nextId;
  r.launches = o.launches;
  r.spores = o.spores;
  r.best = o.best;
  r.relayLit = !!o.relayLit;
  r.firstFusionAt = o.firstFusionAt ?? null;
  r.doorReached = !!o.doorReached;
  return r;
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function loadRun(st: Storage | null): RunState {
  try {
    const t = st?.getItem(SAVE_KEY);
    if (t) {
      const r = deserialize(t);
      if (r) return r;
      st?.setItem(CORRUPT_KEY, t);
    }
  } catch {
    /* stockage indisponible : partie neuve */
  }
  return newRun(BIOME_1);
}

export function saveRun(st: Storage | null, r: RunState): boolean {
  try {
    st?.setItem(SAVE_KEY, serialize(r));
    return true;
  } catch {
    return false;
  }
}
