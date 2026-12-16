import type { BiomeId } from '../core/types';
import { biomeOf, LAST_BIOME } from '../data/biomes';
import type { Garden } from './garden';
import type { Mushroom } from './mushroom';
import { newObjectivesState } from './objectives';
import { newRun, type RunState } from './run';

/**
 * Acte 2 « Hiver » (ETUDE_HIVER.md, M62 R1). Ouvert après la Clairière : les 4 biomes de l'acte 1 rejoués sous la neige,
 * à la suite (Pré, Marais, Crêtes, Grotte). Le jardin de l'aventure de chaque biome est copié et gelé : sur la glace on
 * glisse, un parfait dégèle pour de bon. Un relais ne se rallume qu'après N dégels devant le lance-pierre ; la porte
 * reste fermée tant qu'un relais est éteint. La porte franchie : le Printemps (tout le jardin dégèle), puis le biome
 * d'hiver suivant. Après le 1er Printemps : les Patins (on rebondit moins mal sur la glace). L'aventure n'est jamais modifiée.
 */
export const WINTER_GEN = 2;

/** Champignon gardé : x, masse, nénuphar, sauvage, gelé. */
export type PackedWinter = [number, number, 0 | 1, 0 | 1, 0 | 1];

export interface WinterState {
  gen: number;
  /** biome d'hiver en cours */
  biome: BiomeId;
  /** Printemps obtenus (biomes d'hiver finis, dans l'ordre) : 4 = acte 2 terminé */
  springs: number;
  garden: PackedWinter[];
  best: number;
  relaysLit: number;
  /** dégels devant le lance-pierre depuis le dernier relais rallumé */
  thawSince: number;
  /** dégels demandés pour chaque relais (dans l'ordre) */
  need: number[];
  launches: number;
  /** porte du biome en cours franchie : son Printemps */
  spring: boolean;
  /** x du tout premier champignon planté dans ce biome (souvenir montré au Printemps, M62) ; -1 : aucun */
  souvenir: number;
}

/** Patins (M62) : gagnés au 1er Printemps. */
export function hasPatins(st: WinterState): boolean {
  return st.springs >= 1;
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

export function unpackWinter(packed: ReadonlyArray<PackedWinter>, biome: BiomeId = 1): Garden {
  const mushrooms: Mushroom[] = packed.map(([x, mass, lily, wild, frozen], i) => ({
    id: i + 1,
    x,
    mass,
    type: lily ? 'lily' : 'common',
    wild: wild === 1,
    ...(frozen ? { frozen: true } : {}),
  }));
  return { biome, mushrooms, nextId: mushrooms.length + 1 };
}

/** Jardin d'un biome de l'aventure (en cours ou mis de côté). */
export function advGarden(adv: RunState, id: BiomeId): Garden | null {
  if (adv.biome.id === id) return adv.garden;
  return adv.others[id]?.garden ?? null;
}

/** Jardin du Pré de l'aventure. */
export function preGarden(adv: RunState): Garden | null {
  return advGarden(adv, 1);
}

/** Biome d'hiver neuf : copie gelée du jardin de ce biome dans l'aventure. */
export function newWinter(adv: RunState, biome: BiomeId = 1, springs = 0): WinterState {
  const src = advGarden(adv, biome);
  const g: Garden = { biome, mushrooms: [], nextId: 1 };
  // souvenir : le plus ancien champignon planté (plus petit id, sauvages exclus)
  let first: Mushroom | null = null;
  for (const m of src?.mushrooms ?? []) if (!m.wild && (!first || m.id < first.id)) first = m;
  for (const m of src?.mushrooms ?? []) g.mushrooms.push({ ...m, id: g.nextId++, frozen: true });
  return {
    gen: WINTER_GEN,
    biome,
    springs,
    garden: packWinter(g),
    best: 0,
    relaysLit: 0,
    thawSince: 0,
    need: winterNeed(g, biomeOf(biome).relays),
    launches: 0,
    spring: false,
    souvenir: first ? first.x : -1,
  };
}

/** Biome d'hiver suivant (après un Printemps) ; null après la Grotte. */
export function nextWinter(st: WinterState, adv: RunState): WinterState | null {
  if (!st.spring || st.biome >= LAST_BIOME) return null;
  return newWinter(adv, (st.biome + 1) as BiomeId, st.springs);
}

/** Partie d'hiver : équipement et spores de l'aventure, ni aide ni fusion forcée, ni objectifs, ni sauvages. */
export function winterRun(st: WinterState, adv: RunState): RunState {
  const r = newRun(biomeOf(st.biome));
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
  r.garden = unpackWinter(st.garden, st.biome);
  r.winter = { need: st.need.slice(), thawSince: st.thawSince, patins: hasPatins(st) };
  return r;
}

/** Après un lancer : l'état d'hiver suit la partie ; au Printemps, tout le jardin dégèle. */
export function winterLanded(st: WinterState, r: RunState, door: boolean): void {
  // filet : la porte ne compte qu'une fois tous les relais allumés (la sim la ferme déjà avant)
  if (door && !st.spring && r.relaysLit >= st.need.length) {
    st.spring = true;
    st.springs = Math.max(st.springs, st.biome);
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

/** Lecture tolérante de `boingarden:hiver` (gen 1 = Pré seul, repris tel quel) : null si absente ou douteuse. */
export function parseWinter(text: string | null): WinterState | null {
  if (!text) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object' || (o.gen !== WINTER_GEN && o.gen !== 1)) return null;
  if (!Array.isArray(o.garden) || !Array.isArray(o.need)) return null;
  const biome = (o.gen === 1 ? 1 : num(o.biome, 1, LAST_BIOME) ? Math.floor(o.biome) : 1) as BiomeId;
  const B = biomeOf(biome);
  const garden: PackedWinter[] = [];
  for (const e of o.garden.slice(0, 200))
    if (Array.isArray(e) && num(e[0], 0, B.length) && num(e[1], 1, 64))
      garden.push([e[0], Math.floor(e[1]), e[2] === 1 ? 1 : 0, e[3] === 1 ? 1 : 0, e[4] === 1 ? 1 : 0]);
  garden.sort((a, b) => a[0] - b[0]);
  const need = o.need.slice(0, B.relays.length).map((v) => (num(v, 0, 8) ? Math.floor(v) : 0));
  while (need.length < B.relays.length) need.push(0);
  const spring = o.spring === true;
  const springsRaw = num(o.springs, 0, LAST_BIOME) ? Math.floor(o.springs) : 0;
  // cohérence : les biomes d'avant sont finis ; celui-ci l'est si son Printemps est là
  const springs = Math.min(LAST_BIOME, Math.max(springsRaw, biome - 1, spring ? biome : 0));
  return {
    gen: WINTER_GEN,
    biome,
    springs,
    garden,
    best: num(o.best, 0, B.length) ? o.best : 0,
    relaysLit: num(o.relaysLit, 0, B.relays.length) ? Math.floor(o.relaysLit) : 0,
    thawSince: num(o.thawSince, 0, 1000) ? Math.floor(o.thawSince) : 0,
    need,
    launches: num(o.launches, 0, 1e7) ? Math.floor(o.launches) : 0,
    spring,
    souvenir: num(o.souvenir, 0, B.length) ? o.souvenir : -1,
  };
}
