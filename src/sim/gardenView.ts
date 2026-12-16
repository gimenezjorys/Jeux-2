import { TIERS } from '../data/tiers';
import { TUNING } from '../data/tuning';
import type { Garden } from './garden';
import type { DerivedLoadout } from './loadout';
import { baseR, tierIndex } from './mushroom';

/** Tableaux de collision d'un vol, triés par x (jardin figé pendant le vol). */
export interface GardenView {
  ids: Int32Array;
  x: Float64Array;
  h: Float64Array;
  r: Float64Array;
  vMin: Float64Array;
  /** vMin d'un rebond parfait (livraison 2 : nénuphar en fleur dans la seconde moitié du Marais) */
  vMinPerfect: Float64Array;
  /** acte 2 Hiver : 1 si le chapeau est gelé */
  frozen: Uint8Array;
  maxR: number;
}

/** `bloomFrom` : abscisse à partir de laquelle un nénuphar fleurit sur un parfait (la longueur d'origine du biome). */
export function buildGardenView(garden: Garden, lo: DerivedLoadout, bloomFrom = Number.POSITIVE_INFINITY): GardenView {
  const ms = garden.mushrooms;
  const n = ms.length;
  const v: GardenView = {
    ids: new Int32Array(n),
    x: new Float64Array(n),
    h: new Float64Array(n),
    r: new Float64Array(n),
    vMin: new Float64Array(n),
    vMinPerfect: new Float64Array(n),
    frozen: new Uint8Array(n),
    maxR: 0,
  };
  const br = ms.map(baseR);
  const ks = ms.map(() => lo.wideCapK);
  // GDD 5.4 : facteur borné par les voisins, jamais de chevauchement
  for (let i = 0; i < n - 1; i++) {
    const f = (ms[i + 1].x - ms[i].x) / (br[i] + br[i + 1]);
    if (f < ks[i]) ks[i] = f;
    if (f < ks[i + 1]) ks[i + 1] = f;
  }
  for (let i = 0; i < n; i++) {
    const m = ms[i];
    const t = TIERS[tierIndex(m.mass)];
    v.ids[i] = m.id;
    v.x[i] = m.x;
    v.h[i] = t.h;
    v.r[i] = br[i] * ks[i];
    v.vMin[i] = t.vMin + lo.springBonus + (m.type === 'lily' ? TUNING.lilyVmin : 0);
    v.vMinPerfect[i] = v.vMin[i] + (m.type === 'lily' && m.x >= bloomFrom ? TUNING.lilyBloomV : 0);
    v.frozen[i] = m.frozen ? 1 : 0;
    if (v.r[i] > v.maxR) v.maxR = v.r[i];
  }
  return v;
}

/** Premier indice i tel que x[i] >= value. */
export function lowerBound(a: Float64Array, value: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
