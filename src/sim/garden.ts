import type { BiomeId, MushroomTypeId } from '../core/types';
import { MAX_MASS } from '../data/tiers';
import { TUNING } from '../data/tuning';
import { baseR, isFull, type Mushroom, tierIndex } from './mushroom';

export interface Garden {
  biome: BiomeId;
  mushrooms: Mushroom[];
  nextId: number;
}

export interface PlantContext {
  slingX: number;
  /** relais du biome, dans l'ordre */
  relays: ReadonlyArray<number>;
  /** mare sous l'abscisse retenue → nénuphar (Marais) */
  inPond?: (x: number) => boolean;
  /** longueur du biome : un champignon ne pousse jamais au-delà (la sauvegarde le rejetterait) */
  length?: number;
  forceFusion: boolean;
  /** zones où rien ne pousse (champignons spéciaux, vague 4) [début, fin], triées */
  keepOut?: ReadonlyArray<readonly [number, number]>;
}

export interface PlantResult {
  kind: 'planted' | 'grew';
  x: number;
  mushroomId: number;
  besideFull: boolean;
  adoptedWild: boolean;
  forced: boolean;
  tierUp: boolean;
  merges: Array<{ absorbedId: number; intoId: number }>;
  capMerge: boolean;
}

export function createGarden(biome: BiomeId): Garden {
  return { biome, mushrooms: [], nextId: 1 };
}

function sortGarden(g: Garden): void {
  g.mushrooms.sort((a, b) => a.x - b.x || a.id - b.id);
}

/** Abscisse retenue (GDD 4.2 règle 7) ; rien ne pousse juste avant un relais ni sur son pas de tir. */
export function plantX(xCrash: number, slingX: number, relays: ReadonlyArray<number>): number {
  let x = Math.max(xCrash, slingX + TUNING.plantMin);
  for (const rx of relays) {
    if (x >= rx) x = Math.max(x, rx + TUNING.plantMin);
    else {
      if (x > rx - TUNING.relayBefore) x = rx - TUNING.relayBefore;
      break;
    }
  }
  return x;
}

/**
 * Plantation décalée hors des zones des spéciaux : vers le bord du côté du crash,
 * de l'autre côté si ce bord passe sous le plancher de plantation.
 */
export function avoidKeepOut(x: number, zones: ReadonlyArray<readonly [number, number]>, floor: number): number {
  for (const [a, b] of zones) {
    if (x <= a || x >= b) continue;
    return x < (a + b) / 2 && a >= floor ? a : b;
  }
  return x;
}

/** Plante un champignon au crash (règles 7 à 10). Modifie le jardin. */
export function plantAt(g: Garden, xCrash: number, ctx: PlantContext): PlantResult {
  const floor = ctx.slingX + TUNING.plantMin;
  let x = plantX(xCrash, ctx.slingX, ctx.relays);
  if (ctx.keepOut) x = avoidKeepOut(x, ctx.keepOut, floor);
  const reach = TUNING.mergeReach;
  const ms = g.mushrooms;
  let best: Mushroom | null = null;
  let bd = Number.POSITIVE_INFINITY;
  let full: Mushroom | null = null;
  let fd = Number.POSITIVE_INFINITY;
  let forced = false;
  for (const m of ms) {
    const d = Math.abs(x - m.x);
    const inReach = d < baseR(m) + reach;
    if (ctx.forceFusion || inReach) {
      if (isFull(m) && !ctx.forceFusion) {
        if (d < fd) {
          full = m;
          fd = d;
        }
      } else if (d < bd) {
        best = m;
        bd = d;
      }
    }
  }
  if (ctx.forceFusion && best && !(bd < baseR(best) + reach)) forced = true;
  let besideFull = false;
  if (!best && full) {
    besideFull = true;
    const r = baseR(full) + reach;
    x = x >= full.x || full.x - r < floor ? full.x + r : full.x - r;
    if (ctx.length !== undefined && x > ctx.length - 0.5) x = full.x - r;
    // le décalage ne doit pas ramener dans la zone d'un spécial : on repousse du côté opposé au plein
    if (ctx.keepOut)
      for (const [a, b] of ctx.keepOut) {
        if (x <= a || x >= b) continue;
        x = full.x <= a || a < floor ? b : a;
        break;
      }
    for (const m of ms) {
      const d = Math.abs(x - m.x);
      if (!isFull(m) && d < baseR(m) + reach && d < bd) {
        best = m;
        bd = d;
      }
    }
  }
  const res: PlantResult = {
    kind: 'planted',
    x,
    mushroomId: 0,
    besideFull,
    adoptedWild: false,
    forced,
    tierUp: false,
    merges: [],
    capMerge: false,
  };
  if (!best) {
    const type: MushroomTypeId = ctx.inPond?.(x) ? 'lily' : 'common';
    const m: Mushroom = { id: g.nextId++, x, mass: 1, type, wild: false };
    ms.push(m);
    sortGarden(g);
    res.mushroomId = m.id;
  } else {
    res.kind = 'grew';
    res.mushroomId = best.id;
    res.adoptedWild = best.wild;
    best.wild = false;
    if (best.mass < MAX_MASS) {
      const t0 = tierIndex(best.mass);
      best.mass += 1;
      res.tierUp = tierIndex(best.mass) > t0;
    }
  }
  if (chainMerge(g, res)) res.tierUp = true;
  return res;
}

/** Fusion en chaîne puis plafond de 60. Retourne vrai si un palier a été gagné. */
export function chainMerge(g: Garden, res?: PlantResult): boolean {
  const ms = g.mushrooms;
  let up = false;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < ms.length - 1; i++) {
      const a = ms[i];
      const b = ms[i + 1];
      if (b.x - a.x < baseR(a) + baseR(b)) {
        const [big, sm] = a.mass >= b.mass ? [a, b] : [b, a];
        const t0 = tierIndex(big.mass);
        big.mass = Math.min(big.mass + sm.mass, MAX_MASS);
        big.wild = big.wild && sm.wild;
        if (tierIndex(big.mass) > t0) up = true;
        ms.splice(ms.indexOf(sm), 1);
        if (res) {
          res.merges.push({ absorbedId: sm.id, intoId: big.id });
          if (res.mushroomId === sm.id) res.mushroomId = big.id;
        }
        changed = true;
        break;
      }
    }
  }
  while (ms.length > TUNING.maxMushrooms) {
    let k = 0;
    for (let j = 1; j < ms.length - 1; j++) if (ms[j + 1].x - ms[j].x < ms[k + 1].x - ms[k].x) k = j;
    const a = ms[k];
    const b = ms[k + 1];
    const [big, sm] = a.mass >= b.mass ? [a, b] : [b, a];
    big.mass = Math.min(big.mass + sm.mass, MAX_MASS);
    big.wild = big.wild && sm.wild;
    ms.splice(ms.indexOf(sm), 1);
    if (res) {
      res.capMerge = true;
      res.merges.push({ absorbedId: sm.id, intoId: big.id });
      if (res.mushroomId === sm.id) res.mushroomId = big.id;
    }
  }
  return up;
}

/** Pousse de sauvages ; sautée si la place est prise. Retourne les ids poussés. */
export function growWilds(
  g: Garden,
  wilds: ReadonlyArray<{ x: number; mass: number }>,
  inPond?: (x: number) => boolean,
): number[] {
  const ids: number[] = [];
  for (const w of wilds) {
    const type: MushroomTypeId = inPond?.(w.x) ? 'lily' : 'common';
    const wr = baseR({ mass: w.mass, type });
    if (g.mushrooms.some((m) => Math.abs(w.x - m.x) < baseR(m) + wr + 0.5)) continue;
    const m: Mushroom = { id: g.nextId++, x: w.x, mass: w.mass, type, wild: true };
    g.mushrooms.push(m);
    sortGarden(g);
    ids.push(m.id);
  }
  return ids;
}
