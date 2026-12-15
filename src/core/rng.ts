import { fnv1a32 } from './hash';

export interface Rng {
  next(): number;
  int(minIncl: number, maxIncl: number): number;
  fork(label: string): Rng;
}

/** mulberry32 : générateur 32 bits à graine, identique dans tous les moteurs. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const rng: Rng = {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(minIncl, maxIncl) {
      return minIncl + Math.floor(rng.next() * (maxIncl - minIncl + 1));
    },
    fork(label) {
      return mulberry32((seed ^ fnv1a32(label)) >>> 0);
    },
  };
  return rng;
}
