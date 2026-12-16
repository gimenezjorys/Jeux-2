import { BIOME_1, LAST_BIOME } from '../data/biomes';
import type { Garden } from './garden';
import type { Mushroom } from './mushroom';
import { newObjectivesState } from './objectives';
import { newRun, type RunState } from './run';

/**
 * Acte 2 « Hiver » (ETUDE_HIVER.md, M62 R1), prototype sur le Pré. Ouvert après la Clairière.
 * Le jardin du Pré de l'acte 1 est copié et gelé : sur la glace on glisse, un parfait dégèle pour de bon.
 * Un relais ne se rallume qu'après N dégels devant le lance-pierre ; la porte reste fermée tant qu'un relais est éteint.
 * La porte franchie : le Printemps (tout le jardin dégèle). Le jardin de l'acte 1 n'est jamais modifié.
 */
export const WINTER_GEN = 1;

/** Champignon gardé : x, masse, nénuphar, sauvage, gelé. */
export type PackedWinter = [number, number, 0 | 1, 0 | 1, 0 | 1];

export interface WinterState {
  gen: number;
  garden: PackedWinter[];
  best: number;
  relaysLit: number;
  /** dégels devant le lance-pierre depuis le dernier relais rallumé */
  thawSince: number;
  /** dégels demandés pour chaque relais (dans l'ordre) */
  need: number[];
  launches: number;
  /** porte franchie au moins une fois : le Printemps */
  spring: boolean;
}

/** Garde-fou des relais : N = min(8, ⌈0,6 × gelés du tronçon⌉), 0 si moins de 3 gelés (ETUDE_HIVER.md). */
export function winterNeed(garden: Garden, relays: ReadonlyArray<number>): number[] {
  return relays.map((rx, k) => {
    const a = k > 0 ? relays[k - 1] : 0;
    const n = garden.mushrooms.filter((m) => m.frozen && m.x >= a && m.x < rx).length;
    return n < 3 ? 0 : Math.min(8, Math.ceil(0.6 * n));
  });
}

export function packWinter(g: Garden): PackedWinter[] {
  return g.mushrooms.map((m) => [m.x, m.mass, m.type === 'lily' ? 1 : 0, m.wild ? 1 : 0, m.frozen ? 1 : 0]);
}

export function unpackWinter(packed: ReadonlyArray<PackedWinter>): Garden {
  const mushrooms: Mushroom[] = packed.map(([x, mass, lily, wild, frozen], i) => ({
    id: i + 1,
    x,
    mass,
    type: lily ? 'lily' : 'common',
    wild: wild === 1,
    ...(frozen ? { frozen: true } : {}),
  }));
  return { biome: 1, mushrooms, nextId: mushrooms.length + 1 };
}

/** Jardin du Pré de l'aventure (en cours ou mis de côté). */
export function preGarden(adv: RunState): Garden | null {
  if (adv.biome.id === 1) return adv.garden;
  return adv.others[1]?.garden ?? null;
}

/** Hiver neuf : copie gelée du jardin du Pré de l'aventure. */
export function newWinter(adv: RunState): WinterState {
  const src = preGarden(adv);
  const g: Garden = { biome: 1, mushrooms: [], nextId: 1 };
  for (const m of src?.mushrooms ?? []) g.mushrooms.push({ ...m, id: g.nextId++, frozen: true });
  return {
    gen: WINTER_GEN,
    garden: packWinter(g),
    best: 0,
    relaysLit: 0,
    thawSince: 0,
    need: winterNeed(g, BIOME_1.relays),
    launches: 0,
    spring: false,
  };
}

/** Partie du Pré d'hiver : équipement et spores de l'aventure, ni aide ni fusion forcée, ni objectifs, ni sauvages. */
export function winterRun(st: WinterState, adv: RunState): RunState {
  const r = newRun(BIOME_1);
  r.levels = { ...adv.levels };
  r.launches = 1000;
  r.biomeLaunches = 1000;
  r.firstFusionAt = 0;
  r.unlocked = LAST_BIOME;
  r.finished = { launch: 1, ms: 0 };
  r.objectives = newObjectivesState();
  r.spores = adv.spores;
  r.best = st.best;
  r.relaysLit = st.relaysLit;
  r.doorReached = st.spring;
  r.garden = unpackWinter(st.garden);
  r.winter = { need: st.need.slice(), thawSince: st.thawSince };
  return r;
}

/** Après un lancer : l'état d'hiver suit la partie ; au Printemps, tout le jardin dégèle. */
export function winterLanded(st: WinterState, r: RunState, door: boolean): void {
  // filet : la porte ne compte qu'une fois tous les relais allumés (la sim la ferme déjà avant)
  if (door && !st.spring && r.relaysLit >= st.need.length) {
    st.spring = true;
    for (const m of r.garden.mushrooms) delete m.frozen;
  }
  st.garden = packWinter(r.garden);
  st.best = r.best;
  st.relaysLit = r.relaysLit;
  st.thawSince = r.winter?.thawSince ?? 0;
  st.launches++;
}

const num = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Lecture tolérante de `boingarden:hiver` : null si absente ou douteuse (l'hiver repart alors du jardin du Pré). */
export function parseWinter(text: string | null): WinterState | null {
  if (!text) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object' || o.gen !== WINTER_GEN || !Array.isArray(o.garden) || !Array.isArray(o.need))
    return null;
  const garden: PackedWinter[] = [];
  for (const e of o.garden.slice(0, 200))
    if (Array.isArray(e) && num(e[0], 0, BIOME_1.length) && num(e[1], 1, 64))
      garden.push([e[0], Math.floor(e[1]), e[2] === 1 ? 1 : 0, e[3] === 1 ? 1 : 0, e[4] === 1 ? 1 : 0]);
  garden.sort((a, b) => a[0] - b[0]);
  const need = o.need.slice(0, BIOME_1.relays.length).map((v) => (num(v, 0, 8) ? Math.floor(v) : 0));
  while (need.length < BIOME_1.relays.length) need.push(0);
  return {
    gen: WINTER_GEN,
    garden,
    best: num(o.best, 0, BIOME_1.length) ? o.best : 0,
    relaysLit: num(o.relaysLit, 0, BIOME_1.relays.length) ? Math.floor(o.relaysLit) : 0,
    thawSince: num(o.thawSince, 0, 1000) ? Math.floor(o.thawSince) : 0,
    need,
    launches: num(o.launches, 0, 1e7) ? Math.floor(o.launches) : 0,
    spring: o.spring === true,
  };
}
