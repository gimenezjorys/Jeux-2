import type { MushroomTypeId } from '../core/types';
import { MAX_MASS, TIERS } from '../data/tiers';
import { TUNING } from '../data/tuning';

export interface Mushroom {
  id: number;
  x: number;
  mass: number;
  type: MushroomTypeId;
  wild: boolean;
  /** acte 2 Hiver : chapeau gelé (glisse ; un parfait le dégèle) */
  frozen?: boolean;
}

export function tierIndex(mass: number): number {
  let t = 0;
  for (let i = 0; i < TIERS.length; i++) if (mass >= TIERS[i].minMass) t = i;
  return t;
}

/** Rayon de base (palier × nénuphar), sans Chapeau large. */
export function baseR(m: { mass: number; type: MushroomTypeId }): number {
  return TIERS[tierIndex(m.mass)].r * (m.type === 'lily' ? TUNING.lilyR : 1);
}

export function isFull(m: Mushroom): boolean {
  return m.mass >= MAX_MASS;
}
