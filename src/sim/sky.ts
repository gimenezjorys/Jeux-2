import { fnv1a32 } from '../core/hash';
import { type BiomeConfig, ceilingAt } from '../data/biomes';
import type { Tuning } from '../data/tuning';
import type { GardenView } from './gardenView';

/**
 * Ciel habité (GDD 17.1 point 3) : arcs de bouffées dorées et spores dorées.
 * Placement pur et déterministe (graine du biome, positions des chapeaux) ; ne change jamais la physique.
 * Le même calcul est fait dans tools/sim_equilibrage.py (`build_sky`) ; tests/fixtures/ciel-python.json le vérifie.
 */
export interface Sky {
  n: number;
  /** triés par x croissant */
  x: Float64Array;
  y: Float64Array;
  /** (rayon de ramassage + rayon de la graine)² */
  r2: Float64Array;
  /** 0 = bouffée d'un arc, 1 = spore dorée */
  kind: Uint8Array;
  /** numéro de l'arc (−1 pour une spore dorée) */
  arc: Int16Array;
  /** rang de la bouffée dans son arc (0 = première) */
  step: Uint8Array;
  /** plus grand rayon de ramassage (avec la graine) */
  maxR: number;
  /** 16/12 : nombre de bouffées de chaque arc */
  arcN: Uint8Array;
  /** 16/12 : arc qui part de chaque chapeau de la vue (−1 sinon) ; un parfait sur ce chapeau aimante l'arc */
  capArc: Int16Array;
}

export const EMPTY_SKY: Sky = {
  n: 0,
  x: new Float64Array(0),
  y: new Float64Array(0),
  r2: new Float64Array(0),
  kind: new Uint8Array(0),
  arc: new Int16Array(0),
  step: new Uint8Array(0),
  maxR: 0,
  arcN: new Uint8Array(0),
  capArc: new Int16Array(0),
};

/** Graine du ciel d'un biome de l'aventure : la même pour tous les joueurs. */
export function biomeSkySeed(biomeId: number): number {
  return fnv1a32(`boingarden|sky|${biomeId}`);
}

/** Mélange 32 bits (graine, entier) → entier non signé. Recopié tel quel en Python (`h32`). */
export function h32(seed: number, a: number): number {
  let h = (seed ^ Math.imul(a | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

interface Item {
  x: number;
  y: number;
  kind: 0 | 1;
  arc: number;
  step: number;
}

/**
 * Arcs : d'un chapeau devant le lance-pierre vers le premier des 3 suivants qu'il peut atteindre, une trajectoire de rebond plausible
 * (vitesse de sortie = V_min du chapeau, × 1,2 ou × 1,4 si besoin ; Grotte : × 0,7 à 1 ; vx entre 5 et 9 m/s)
 * porte 6 à 10 bouffées.
 * Un arc sur deux environ (tirage par la graine et la position du chapeau de départ).
 * Au plus un arc tous les 18 m.
 * Aimant (16/12) : un rebond parfait sur le chapeau de départ d'un arc l'aimante ; ses bouffées viennent à la graine dès qu'elle
 * passe à leur aplomb. Un arc pris en entier rapporte skyArcBonus bouffées de plus.
 * Spores dorées : une tous les ~55 m, haut (Pré, Marais : 9,5 à 10,9 m ; Crêtes : 8,5 à 9,9 m, dans le vent),
 * ou juste sous la voûte (Grotte).
 */
export function buildSky(T: Tuning, biome: BiomeConfig, view: GardenView, seed: number, slingX: number): Sky {
  const items: Item[] = [];
  const g = T.g;
  const L = biome.length;
  const n = view.x.length;
  let arc = 0;
  const arcN: number[] = [];
  const capArc = new Int16Array(n).fill(-1);
  let lastArc = Number.NEGATIVE_INFINITY;
  for (let i = 0; i + 1 < n; i++) {
    const xi = view.x[i];
    if (xi < slingX + T.skyArcFrom || xi < lastArc + T.skyArcGap) continue;
    const hs = h32(seed, Math.floor(xi * 10));
    if (hs % 1000 >= T.skyArcPermille) continue;
    const xA = xi + 0.5 * view.r[i];
    const yA = view.h[i] + view.r[i] + T.seedR;
    let vx = 0;
    let vy = 0;
    let tB = 0;
    // cible : le premier des 3 chapeaux suivants qu'un rebond peut atteindre
    for (let j = i + 1; j < n && j <= i + 3 && tB === 0; j++) {
      const xB = view.x[j];
      const yB = view.h[j] + view.r[j] + T.seedR;
      const dx = xB - xA;
      if (dx < T.skyArcMinDx) continue;
      if (xB > L - 2) break;
      for (let k = 0; k < 3; k++) {
        // Grotte : trajectoires plus tendues, sous la voûte
        const v = view.vMin[i] * (biome.vault ? 0.7 + 0.15 * k : 1 + 0.2 * k);
        const disc = v * v - 2 * g * (yB - yA);
        if (disc < 0) continue;
        const t = (v + Math.sqrt(disc)) / g;
        const u = dx / t;
        if (u > T.vxMax) continue;
        if (u < T.vxMin) break;
        vx = u;
        vy = v;
        tB = t;
        break;
      }
    }
    if (tB === 0) continue;
    const np = T.skyArcMin + ((hs >>> 10) % (T.skyArcMax - T.skyArcMin + 1));
    const pts: Item[] = [];
    let ok = true;
    for (let k = 0; k < np; k++) {
      const t = (tB * (k + 1)) / (np + 1);
      const px = xA + vx * t;
      const py = yA + vy * t - 0.5 * g * t * t;
      if (py + T.skyPuffR > ceilingAt(biome, px) - 0.2) {
        ok = false;
        break;
      }
      pts.push({ x: px, y: py, kind: 0, arc, step: k });
    }
    if (!ok) continue;
    for (const p of pts) items.push(p);
    arcN.push(np);
    capArc[i] = arc;
    arc++;
    lastArc = xi;
  }
  // spores dorées : places fixes du biome, toujours dans un endroit risqué
  for (let k = 0; ; k++) {
    const hg = h32(seed, 100000 + k);
    const x = T.skyGoldFirst + T.skyGoldEvery * k + (hg % (T.skyGoldJitter * 10)) / 10;
    if (x > L - 15) break;
    const frac = ((hg >>> 12) % 15) / 10;
    let y: number;
    if (biome.vault) y = ceilingAt(biome, x) - 1;
    else if (biome.wind.length) y = 8.5 + frac;
    else y = 9.5 + frac;
    items.push({ x, y, kind: 1, arc: -1, step: 0 });
  }
  const order = items.map((_, j) => j);
  order.sort((a, b) => items[a].x - items[b].x || a - b);
  const m = items.length;
  const sky: Sky = {
    n: m,
    x: new Float64Array(m),
    y: new Float64Array(m),
    r2: new Float64Array(m),
    kind: new Uint8Array(m),
    arc: new Int16Array(m),
    step: new Uint8Array(m),
    maxR: 0,
    arcN: Uint8Array.from(arcN),
    capArc,
  };
  for (let j = 0; j < m; j++) {
    const it = items[order[j]];
    const R = (it.kind ? T.skyGoldR : T.skyPuffR) + T.seedR;
    sky.x[j] = it.x;
    sky.y[j] = it.y;
    sky.r2[j] = R * R;
    sky.kind[j] = it.kind;
    sky.arc[j] = it.arc;
    sky.step[j] = it.step;
    if (R > sky.maxR) sky.maxR = R;
  }
  return sky;
}

/** Gain du ciel pour un lancer (GDD 6.1) : 1 × M par bouffée, 25 × M par spore dorée. */
export function skyGain(T: Tuning, puffs: number, golden: number, multiplier: number): number {
  return (puffs * T.skyPuffValue + golden * T.skyGoldValue) * multiplier;
}
