import { fnv1a32 } from '../core/hash';
import { mulberry32 } from '../core/rng';
import type { BiomeId } from '../core/types';
import { type BiomeConfig, biomeOf, inPond, LAST_BIOME, type WildSpec } from '../data/biomes';
import { keepOutOf } from '../data/specials';
import { unpackGarden } from './daily';
import { baseR } from './mushroom';
import { newObjectivesState } from './objectives';
import { newRun, type RunState } from './run';

/**
 * Livraison 4 : la Friche, mode sans fin (GDD 8.3). Pur : la graine de partie vient de la scène.
 * Une partie = une suite de parcelles générées (un biome avec sa règle, le début de sa disposition, des sauvages tirés).
 * Une réserve de graines : un lancer en coûte une, franchir la porte d'une parcelle en rend. Aucune spore.
 * Le lancer du jour n'utilise pas ce module (son jardin reste figé, GEN_VERSION 4).
 */
export const FRICHE_GEN = 1;
export const FRICHE_START = 12;
export const FRICHE_CAP = 15;

/** Graines rendues en franchissant la parcelle `n` (1 = la première) : la pente vient surtout d'ici. */
export function fricheRefill(n: number): number {
  return n <= 6 ? 4 : n <= 10 ? 3 : 2;
}

/** Longueur de la parcelle `n` : moitié de la longueur d'origine du biome, +4 m par parcelle, au plus les 3/4. */
export function parcelLength(id: BiomeId, n: number): number {
  const L0 = biomeOf(id).gainLength;
  return Math.min(Math.round(0.75 * L0), Math.round(0.5 * L0) + 4 * (n - 1));
}

/** Biome de la parcelle `n` : les 4 biomes mélangés par cycle de 4, jamais deux fois le même de suite. */
export function parcelBiome(seed: number, n: number): BiomeId {
  const root = mulberry32(fnv1a32(`boingarden|friche|${FRICHE_GEN}|${seed}|sac`));
  let prev = 0;
  let bag: BiomeId[] = [];
  const c = Math.floor((n - 1) / 4);
  for (let k = 0; k <= c; k++) {
    const r = root.fork(`cycle${k}`);
    bag = [1, 2, 3, 4];
    for (let i = 3; i > 0; i--) {
      const j = r.int(0, i);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag[0] === prev) [bag[0], bag[1]] = [bag[1], bag[0]];
    prev = bag[3];
  }
  return bag[(n - 1) % 4];
}

/** Part des sauvages de masse 1 (les plus petits) : 33 % à la 1re parcelle, 70 % à partir de la 11e. */
export function smallShare(n: number): number {
  return Math.min(0.7, 0.33 + 0.037 * (n - 1));
}

/** Écart maximal entre deux chapeaux tirés (m) : aucun trou infranchissable sans planter. */
export const FRICHE_GAP_MAX = 14;

/** Parcelle `n` de la partie `seed` : même biome, même règle, même début de disposition que la campagne. */
export function generateParcel(seed: number, n: number): BiomeConfig {
  const id = parcelBiome(seed, n);
  const full = biomeOf(id);
  const L = parcelLength(id, n);
  const base: BiomeConfig = {
    ...full,
    length: L,
    gainLength: L,
    bubbles: full.bubbles.filter((u) => u.x < L),
    ponds: full.ponds.filter(([a]) => a < L),
    wind: full.wind.filter(([a]) => a < L),
    vault: full.vault && { ...full.vault, passages: full.vault.passages.filter(([a]) => a < L) },
  };
  const rw = mulberry32(fnv1a32(`boingarden|friche|${FRICHE_GEN}|${seed}|${n}|sauvages`));
  const count = Math.round(rw.int(8, 12) * (L / Math.round(0.5 * full.gainLength)));
  const p1 = smallShare(n);
  const wilds: WildSpec[] = [];
  let x = rw.int(80, 140) / 10;
  const end = L - 12;
  const keep = keepOutOf(id);
  while (wilds.length < count && x < end) {
    const mass = rw.next() < p1 ? 1 : rw.int(2, 3);
    for (const [a, b] of keep) if (x > a - 1.2 && x < b + 1.2) x = b + 1.2;
    if (x >= end) break;
    wilds.push({ x, mass, afterLaunch: 0 });
    const r = baseR({ mass, type: inPond(base, x) ? 'lily' : 'common' });
    x += Math.max(r + 2.1, rw.int(50, FRICHE_GAP_MAX * 10) / 10);
  }
  return {
    ...base,
    wilds,
    relays: [],
    relayWilds: [],
    updrafts: [],
    crystals: [],
    skySeed: fnv1a32(`boingarden|sky|friche|${FRICHE_GEN}|${seed}|${n}`),
  };
}

/** Partie en cours (clé `boingarden:friche`). */
export interface FricheState {
  seed: number;
  /** parcelle en cours (1 = la première) */
  parcel: number;
  reserve: number;
  /** jardin de la parcelle en cours : [x, masse, nénuphar, sauvage] */
  garden: Array<[number, number, 0 | 1, 0 | 1]>;
  /** plus loin atteint dans la parcelle en cours (m) */
  best: number;
  over: boolean;
}

/** Record : parcelles franchies, puis mètres dans la dernière (un seul chiffre à lire : 🚪 × n + m). */
export interface FricheRecord {
  parcels: number;
  meters: number;
}

export function newFriche(seed: number): FricheState {
  return { seed: seed >>> 0, parcel: 1, reserve: FRICHE_START, garden: [], best: 0, over: false };
}

/** La graine est débitée au lâcher (recharger ne la rend pas), comme l'essai du jour. */
export function fricheLaunch(st: FricheState): boolean {
  if (st.over || st.reserve <= 0) return false;
  st.reserve--;
  return true;
}

export interface FricheLanding {
  /** porte franchie : la parcelle suivante commence */
  next: boolean;
  refill: number;
  over: boolean;
}

/** Fin d'un lancer de Friche. */
export function fricheLanded(st: FricheState, x: number, door: boolean): FricheLanding {
  if (door) {
    const refill = fricheRefill(st.parcel);
    st.parcel++;
    st.reserve = Math.min(FRICHE_CAP, st.reserve + refill);
    st.garden = [];
    st.best = 0;
    return { next: true, refill, over: false };
  }
  st.best = Math.max(st.best, x);
  st.over = st.reserve <= 0;
  return { next: false, refill: 0, over: st.over };
}

export function fricheScore(st: FricheState): FricheRecord {
  return { parcels: st.parcel - 1, meters: Math.floor(st.best) };
}

export function betterRecord(a: FricheRecord, b: FricheRecord | null): boolean {
  return !b || a.parcels > b.parcels || (a.parcels === b.parcels && a.meters > b.meters);
}

const num = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Lecture tolérante de `boingarden:friche` : null si absente ou douteuse (la partie est alors perdue, jamais le jeu). */
export function parseFriche(text: string | null): FricheState | null {
  if (!text) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object') return null;
  if (!num(o.seed, 0, 2 ** 32 - 1) || !num(o.parcel, 1, 1e4) || !num(o.reserve, 0, FRICHE_CAP)) return null;
  const st = newFriche(Math.floor(o.seed));
  st.parcel = Math.floor(o.parcel);
  st.reserve = Math.floor(o.reserve);
  st.best = num(o.best, 0, 1000) ? o.best : 0;
  st.over = o.over === true || st.reserve === 0;
  if (Array.isArray(o.garden))
    for (const e of o.garden.slice(0, 100))
      if (Array.isArray(e) && num(e[0], 0, 1000) && num(e[1], 1, 64))
        st.garden.push([e[0], Math.floor(e[1]), e[2] === 1 ? 1 : 0, e[3] === 1 ? 1 : 0]);
  return st;
}

/** Jardin de la parcelle en cours : équipement de l'aventure, ni aide ni fusion forcée, ni objectifs. */
export function fricheRun(st: FricheState, adv: RunState): RunState {
  const r = newRun(generateParcel(st.seed, st.parcel));
  r.levels = { ...adv.levels };
  r.launches = 1000;
  r.firstFusionAt = 0;
  // ni biome à ouvrir, ni fin de jeu, ni prime de porte : la porte mène à la parcelle suivante
  r.unlocked = LAST_BIOME;
  r.finished = { launch: 1, ms: 0 };
  r.doorReached = true;
  r.objectives = newObjectivesState();
  r.spores = adv.spores;
  r.best = st.best;
  if (st.garden.length) r.garden = unpackGarden(r.biome.id, st.garden);
  return r;
}
