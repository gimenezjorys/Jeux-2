import { fnv1a32 } from '../core/hash';
import type { BiomeId, MushroomTypeId, UpgradeId } from '../core/types';
import { BIOME_1, biomeOf, LAST_BIOME } from '../data/biomes';
import { OBJECTIVE_RULES, OBJECTIVE_TYPES, type ObjectiveType } from '../data/objectives';
import { type HatId, parseCollection, type TrailId } from '../data/petals';
import { keepOutOf } from '../data/specials';
import { MAX_MASS } from '../data/tiers';
import { TUNING } from '../data/tuning';
import { maxLevel } from '../data/upgrades';
import { ACHIEVEMENTS } from '../sim/achievements';
import { SIM_VERSION } from '../sim/constants';
import { type LaunchInput, simulateFlight } from '../sim/flight';
import { avoidKeepOut, chainMerge } from '../sim/garden';
import { COMFORT_STEPS } from '../sim/loadout';
import type { Mushroom } from '../sim/mushroom';
import {
  type ActiveObjective,
  type BiomeRecords,
  drawObjective,
  emptyRecords,
  enterBiomeObjectives,
  RECORD_KEYS,
} from '../sim/objectives';
import {
  emptyMetrics,
  endLaunchFromFlight,
  flightContextOf,
  type LaunchResult,
  type Mark,
  newRun,
  objectiveEnv,
  type RunMetrics,
  type RunState,
} from '../sim/run';

/** Sauvegarde (ARCH 7, GDD 11). Un emplacement en J1 ; version dans les données. */
export const SAVE_KEY = 'boingarden:A';
export const CORRUPT_KEY = 'boingarden:corrupt';
export const FLIGHT_KEY = 'boingarden:vol';
export const SAVE_VERSION = 2;

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export type Lang = 'fr' | 'en';

export interface Options {
  /** 0 à 1 */
  music: number;
  sfx: number;
  /** null : langue du navigateur */
  lang: Lang | null;
  /** null : suit `prefers-reduced-motion` */
  reducedFx: boolean | null;
  /** Indices déjà vus ou réussis (facultatif : absent des sauvegardes plus anciennes). */
  tips?: TipsSeen;
  /** Vague 5 (facultatifs) : pétales ramassés (ids triés) et tenue équipée ; jamais la physique. */
  petals?: number[];
  hat?: HatId | null;
  trail?: TrailId | null;
  /** « Rythme & confort » (facultatifs) : tolérance du parfait (COMFORT_STEPS) et vitesse du jeu (SPEED_STEPS). */
  comfort?: number;
  speed?: number;
}

/** Vitesses du jeu proposées (M48 : 60 à 100 %) ; la simulation reste identique, seule l'horloge ralentit. */
export const SPEED_STEPS: readonly number[] = [1, 0.8, 0.6];

/** Compteurs des indices contextuels (rebond parfait, battement, toucher manqué). */
export interface TipsSeen {
  perfectSeen: number;
  perfectOk: number;
  flapSeen: number;
  flapOk: number;
  missSeen: number;
  /** suggestion « Rythme & confort » déjà montrée (M48 : une seule fois) */
  comfortHint: number;
}

export const TIP_KEYS: readonly (keyof TipsSeen)[] = [
  'perfectSeen',
  'perfectOk',
  'flapSeen',
  'flapOk',
  'missSeen',
  'comfortHint',
];

export const DEFAULT_OPTIONS: Readonly<Options> = { music: 0.7, sfx: 0.8, lang: null, reducedFx: null };

export type LoadStatus = 'ok' | 'new' | 'recovered' | 'corrupt' | 'tooNew';

/** Champignon sauvegardé : [x, masse, type, sauvage, id] (l'id garde la continuité de l'affichage). */
type SavedMushroom = [number, number, 'c' | 'l', 0 | 1, number];
type SavedObjective = [ObjectiveType, number, number];

/** Contenu v2 (sous `body`, avec somme FNV-1a). */
export interface SaveBodyV2 {
  simVersion: number;
  launches: number;
  spores: number;
  best: number;
  /** au moins un relais allumé (gardé pour les anciennes versions) */
  relayLit: boolean;
  /** livraison 1 : nombre de relais allumés ; absent = 1 si relayLit (l'ancien relais de mi-biome est le 1er) */
  relays?: number;
  firstFusionAt: number | null;
  doorReached: boolean;
  levels: Record<UpgradeId, number>;
  garden: SavedMushroom[];
  nextId: number;
  records: Record<string, BiomeRecords>;
  /** null : à tirer au chargement (sauvegarde migrée) */
  objectives: { ptr: number; excluded: ObjectiveType[]; active: Array<SavedObjective | null> } | null;
  metrics: RunMetrics;
  options: Options;
  /** Facultatifs (J2, absents des sauvegardes J1) : biome en cours, biome le plus loin ouvert, autres biomes. */
  biome?: BiomeId;
  unlocked?: BiomeId;
  biomeLaunches?: number;
  others?: Partial<Record<BiomeId, SavedSlot>>;
  finished?: Mark | null;
  planted?: number;
  /** succès : id → numéro du lancer */
  ach?: Record<string, number>;
  /** record de la Friche (livraison 4) : facultatif */
  friche?: { parcels: number; meters: number };
}

interface SavedSlot {
  garden: SavedMushroom[];
  nextId: number;
  best: number;
  relayLit: boolean;
  relays?: number;
  doorReached: boolean;
  launches: number;
}

interface Envelope {
  v: number;
  rev: number;
  sum: number;
  body: string;
}

/** Vol en cours (ARCH 7.4) : écrit au lâcher, chaque toucher ajouté. */
export interface PendingFlight {
  simVersion: number;
  launchNo: number;
  input: LaunchInput;
  /** numéros de pas (`FlightState.tick` au moment du toucher), croissants */
  touchTicks: number[];
  /** tolérance du parfait au lâcher (absente = ×1) : le rejeu doit la reprendre */
  comfort?: number;
}

/** Relais allumés d'un corps ou d'un emplacement : `relays` s'il est valide, sinon 1 si l'ancien `relayLit`. */
function relaysOf(o: Record<string, unknown>, n: number): number {
  if (isInt(o.relays, 0, n)) return o.relays;
  return o.relayLit === true ? Math.min(1, n) : 0;
}

// ---------------------------------------------------------------- écriture

function bodyOf(r: RunState, options: Options): SaveBodyV2 {
  const o = r.objectives;
  return {
    simVersion: SIM_VERSION,
    launches: r.launches,
    spores: r.spores,
    best: r.best,
    relayLit: r.relaysLit > 0,
    relays: r.relaysLit,
    firstFusionAt: r.firstFusionAt,
    doorReached: r.doorReached,
    levels: { ...r.levels },
    garden: savedGarden(r.garden.mushrooms),
    nextId: r.garden.nextId,
    records: { ...r.records },
    objectives: {
      ptr: o.ptr,
      excluded: [...o.excluded],
      active: o.active.map((a) => (a ? [a.type, a.target, a.age] : null)),
    },
    metrics: r.metrics,
    options,
    biome: r.biome.id,
    unlocked: r.unlocked,
    biomeLaunches: r.biomeLaunches,
    finished: r.finished,
    planted: r.planted,
    ach: r.achievements,
    ...(r.friche ? { friche: { ...r.friche } } : {}),
    others: Object.fromEntries(
      Object.entries(r.others).map(([k, sl]) => [
        k,
        {
          garden: savedGarden(sl.garden.mushrooms),
          nextId: sl.garden.nextId,
          best: sl.best,
          relayLit: sl.relaysLit > 0,
          relays: sl.relaysLit,
          doorReached: sl.doorReached,
          launches: sl.launches,
        },
      ]),
    ),
  };
}

function savedGarden(ms: readonly Mushroom[]): SavedMushroom[] {
  return ms.map((m) => [m.x, m.mass, m.type === 'lily' ? 'l' : 'c', m.wild ? 1 : 0, m.id]);
}

export function serialize(r: RunState, options: Options = DEFAULT_OPTIONS, rev = 1): string {
  const body = JSON.stringify(bodyOf(r, options));
  const env: Envelope = { v: SAVE_VERSION, rev, sum: fnv1a32(body), body };
  return JSON.stringify(env);
}

// ---------------------------------------------------------------- migrations

/** Format 1 (J0) → corps v2. Pure. */
export function migrateV1(o: Record<string, unknown>): Record<string, unknown> {
  const ms = Array.isArray(o.mushrooms) ? (o.mushrooms as Partial<Mushroom>[]) : [];
  return {
    simVersion: o.simVersion,
    launches: o.launches,
    spores: o.spores,
    best: o.best,
    relayLit: o.relayLit,
    firstFusionAt: o.firstFusionAt ?? null,
    doorReached: o.doorReached,
    levels: { flaps: 0, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0 },
    garden: ms.map((m) => [m?.x, m?.mass, m?.type === 'lily' ? 'l' : 'c', m?.wild ? 1 : 0, m?.id]),
    nextId: o.nextId,
    records: { 1: { ...emptyRecords(), distance: o.best } },
    objectives: null,
    metrics: emptyMetrics(),
    options: { ...DEFAULT_OPTIONS },
  };
}

// ---------------------------------------------------------------- validation

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown, lo: number, hi: number): v is number =>
  isNum(v) && Number.isInteger(v) && v >= lo && v <= hi;
const isIn = (v: unknown, lo: number, hi: number): v is number => isNum(v) && v >= lo && v <= hi;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validation champ par champ (ARCH 7.3 point 4) : un champ invalide prend sa valeur par défaut. */
export function validateBody(raw: unknown): { run: RunState; options: Options; fixed: boolean } {
  const o = isObj(raw) ? raw : {};
  let fixed = !isObj(raw);
  const isBiome = (v: unknown): v is BiomeId => isInt(v, 1, LAST_BIOME);
  const r = newRun(biomeOf(isBiome(o.biome) ? o.biome : 1));
  if (o.biome !== undefined && !isBiome(o.biome)) fixed = true;
  const L = r.biome.length;
  const take = <T>(v: unknown, ok: (v: unknown) => v is T, dflt: T): T => {
    if (ok(v)) return v;
    fixed = true;
    return dflt;
  };
  const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
  const sub = (v: unknown): Record<string, unknown> => {
    if (isObj(v)) return v;
    fixed = true;
    return {};
  };

  r.launches = take(o.launches, (v): v is number => isInt(v, 0, 1e7), 0);
  r.spores = take(o.spores, (v): v is number => isInt(v, 0, 1e9), 0);
  r.best = take(o.best, (v): v is number => isIn(v, 0, L), 0);
  r.relaysLit = relaysOf(o, r.biome.relays.length);
  if (o.relayLit !== undefined && !isBool(o.relayLit)) fixed = true;
  r.doorReached = take(o.doorReached, isBool, false);
  r.firstFusionAt = take(o.firstFusionAt, (v): v is number | null => v === null || isInt(v, 1, 1e7), null);

  // niveaux
  const lv = sub(o.levels);
  const levels = { ...r.levels };
  for (const id of Object.keys(levels) as UpgradeId[]) {
    levels[id] = take(lv[id], (v): v is number => isInt(v, 0, maxLevel(id)), 0);
  }
  r.levels = levels;

  // jardin : entrées invalides retirées, puis retrié et refusionné
  const g = parseGarden(o.garden, o.nextId, L, r.biome.id);
  if (g) {
    if (g.fixed) fixed = true;
    r.garden.mushrooms = g.garden.mushrooms;
    r.garden.nextId = g.garden.nextId;
  } else fixed = true;

  // fin du jeu et compteur de plantations (J5) : facultatifs
  if (isObj(o.finished) && isInt(o.finished.launch, 1, 1e7) && isIn(o.finished.ms, 0, 1e12))
    r.finished = { launch: o.finished.launch, ms: o.finished.ms };
  r.planted = isInt(o.planted, 0, 1e7) ? o.planted : 0;
  if (o.ach && typeof o.ach === 'object')
    for (const id of ACHIEVEMENTS) {
      const v = (o.ach as Record<string, unknown>)[id];
      if (isInt(v, 0, 1e9)) r.achievements[id] = v;
    }
  if (isObj(o.friche) && isInt(o.friche.parcels, 0, 1e4) && isInt(o.friche.meters, 0, 1000))
    r.friche = { parcels: o.friche.parcels, meters: o.friche.meters };

  // biomes (J2) : champs facultatifs
  r.unlocked = isBiome(o.unlocked) ? (Math.max(o.unlocked, r.biome.id) as BiomeId) : r.biome.id;
  // une porte déjà passée ouvre le biome suivant (sauvegardes J1 dont la porte du Pré est atteinte)
  if (r.doorReached && r.biome.id === r.unlocked && r.unlocked < LAST_BIOME) r.unlocked = (r.unlocked + 1) as BiomeId;
  r.biomeLaunches = isInt(o.biomeLaunches, 0, 1e7) ? o.biomeLaunches : r.biome.id === 1 ? r.launches : 0;
  if (isObj(o.others)) {
    for (const b of [1, 2, 3, 4] as BiomeId[]) {
      const sl = o.others[b];
      if (sl === undefined || b === r.biome.id || b > r.unlocked) continue;
      if (!isObj(sl)) {
        fixed = true;
        continue;
      }
      const bl = biomeOf(b).length;
      const sg = parseGarden(sl.garden, sl.nextId, bl, b);
      if (!sg) {
        fixed = true;
        continue;
      }
      if (sg.fixed) fixed = true;
      sg.garden.biome = b;
      r.others[b] = {
        garden: sg.garden,
        best: isIn(sl.best, 0, bl) ? sl.best : 0,
        relaysLit: relaysOf(sl, biomeOf(b).relays.length),
        doorReached: sl.doorReached === true,
        launches: isInt(sl.launches, 0, 1e7) ? sl.launches : 0,
      };
    }
  }

  // records par biome
  const recs = sub(o.records);
  for (const b of [1, 2, 3, 4] as BiomeId[]) {
    const src = recs[b];
    if (src === undefined) continue;
    const s = sub(src);
    const rec = emptyRecords();
    for (const k of RECORD_KEYS) {
      rec[k] = take(s[k], (v): v is number => isIn(v, 0, k === 'flightTicks' ? TUNING.maxTicks : 1e4), 0);
    }
    r.records[b] = rec;
  }

  // objectifs
  const ob = o.objectives;
  const st = r.objectives;
  let drawFresh = ob === null; // sauvegarde migrée : tirage neuf
  if (ob === null) {
    /* rien */
  } else if (isObj(ob) && Array.isArray(ob.active) && ob.active.length === OBJECTIVE_RULES.slots) {
    st.ptr = take(ob.ptr, (v): v is number => isInt(v, 0, 5), 0);
    st.excluded = [];
    if (Array.isArray(ob.excluded)) {
      for (const t of ob.excluded) {
        if (OBJECTIVE_TYPES.includes(t) && !st.excluded.includes(t)) st.excluded.push(t);
        else fixed = true;
      }
    } else fixed = true;
    st.active = ob.active.map((a): ActiveObjective | null => {
      if (a === null) return null;
      if (
        Array.isArray(a) &&
        OBJECTIVE_TYPES.includes(a[0]) &&
        isIn(a[1], 0, 1e4) &&
        isInt(a[2], 0, OBJECTIVE_RULES.blockedAfter - 1)
      ) {
        return { type: a[0], target: a[1], age: a[2] };
      }
      fixed = true;
      return null;
    });
    // pas deux fois le même type
    st.active = st.active.map((a, i) => {
      if (a && st.active.findIndex((b) => b?.type === a.type) !== i) {
        fixed = true;
        return null;
      }
      return a;
    });
  } else {
    fixed = true;
    drawFresh = true;
  }
  if (drawFresh) {
    st.ptr = 0;
    enterBiomeObjectives(st, objectiveEnv(r));
  } else if (!st.active.some((a) => a !== null)) {
    const env = objectiveEnv(r);
    for (let j = 0; j < st.active.length; j++) st.active[j] = drawObjective(st, env);
  }

  // mesures
  const m = sub(o.metrics);
  const isMark = (v: unknown): v is Mark | null =>
    v === null || (isObj(v) && isInt(v.launch, 0, 1e7) && isIn(v.ms, 0, 1e12));
  const met = emptyMetrics();
  met.lastMs = take(m.lastMs, (v): v is number => isIn(v, 0, 1e12), 0);
  met.firstFlightTicks = take(
    m.firstFlightTicks,
    (v): v is number | null => v === null || isInt(v, 0, TUNING.maxTicks),
    null,
  );
  for (const k of ['firstCrash', 'firstMushroom', 'firstPurchase', 'firstFusion', 'relay', 'door'] as const) {
    const v = take(m[k], isMark, null);
    met[k] = v ? { launch: v.launch, ms: v.ms } : null;
  }
  r.metrics = met;

  // options
  const op = sub(o.options);
  const options: Options = {
    music: take(op.music, (v): v is number => isIn(v, 0, 1), DEFAULT_OPTIONS.music),
    sfx: take(op.sfx, (v): v is number => isIn(v, 0, 1), DEFAULT_OPTIONS.sfx),
    lang: take(op.lang, (v): v is Lang | null => v === null || v === 'fr' || v === 'en', null),
    reducedFx: take(op.reducedFx, (v): v is boolean | null => v === null || typeof v === 'boolean', null),
  };
  // indices : champ facultatif, valeurs invalides ramenées à 0 sans marquer la sauvegarde comme réparée
  if (isObj(op.tips)) {
    const tp = op.tips;
    const tips = {} as TipsSeen;
    for (const k of TIP_KEYS) tips[k] = isInt(tp[k], 0, 1000) ? (tp[k] as number) : 0;
    options.tips = tips;
  }
  if (typeof op.comfort === 'number' && COMFORT_STEPS.includes(op.comfort) && op.comfort !== 1)
    options.comfort = op.comfort;
  if (typeof op.speed === 'number' && SPEED_STEPS.includes(op.speed) && op.speed !== 1) options.speed = op.speed;
  // pétales et tenues (vague 5) : facultatifs, migration douce (absents = rien de ramassé)
  if (op.petals !== undefined || op.hat !== undefined || op.trail !== undefined)
    Object.assign(options, parseCollection(op));
  return { run: r, options, fixed };
}

/** Jardin sauvegardé → jardin valide ; null si le tableau manque ou est trop long. */
function parseGarden(
  raw: unknown,
  rawNextId: unknown,
  L: number,
  biome: BiomeId,
): { garden: { biome: BiomeId; mushrooms: Mushroom[]; nextId: number }; fixed: boolean } | null {
  if (!Array.isArray(raw) || raw.length > 4 * TUNING.maxMushrooms) return null;
  let fixed = false;
  const ms: Mushroom[] = [];
  for (const e of raw) {
    if (
      Array.isArray(e) &&
      isIn(e[0], 0, L) &&
      isInt(e[1], 1, MAX_MASS) &&
      (e[2] === 'c' || e[2] === 'l') &&
      (e[3] === 0 || e[3] === 1)
    ) {
      const type: MushroomTypeId = e[2] === 'l' ? 'lily' : 'common';
      ms.push({ id: isInt(e[4], 1, 1e9) ? e[4] : 0, x: e[0], mass: e[1], type, wild: e[3] === 1 });
    } else fixed = true;
  }
  // ids : uniques et ≥ 1, sinon renumérotés après le plus grand
  let nextId = 1;
  if (isInt(rawNextId, 1, 1e9)) nextId = rawNextId;
  else fixed = true;
  for (const m of ms) nextId = Math.max(nextId, m.id + 1);
  const seen = new Set<number>();
  for (const m of ms) {
    if (m.id === 0 || seen.has(m.id)) {
      fixed = true;
      m.id = nextId++;
    }
    seen.add(m.id);
  }
  // vague 4 : rien ne pousse près d'un spécial ; un champignon d'une ancienne sauvegarde posé
  // dans une zone en est poussé au bord (migration silencieuse), puis refusionné ci-dessous
  const keep = keepOutOf(biome);
  for (const m of ms) m.x = avoidKeepOut(m.x, keep, TUNING.plantMin);
  ms.sort((a, b) => a.x - b.x || a.id - b.id);
  const garden = { biome, mushrooms: ms, nextId };
  const n = ms.length;
  chainMerge(garden);
  if (garden.mushrooms.length !== n) fixed = true;
  return { garden, fixed };
}

export interface Decoded {
  status: 'ok' | 'recovered' | 'corrupt' | 'tooNew';
  run: RunState | null;
  options: Options;
  rev: number;
}

/** Lecture d'un texte de sauvegarde. Ne lève jamais. */
export function decodeSave(text: string): Decoded {
  const bad: Decoded = { status: 'corrupt', run: null, options: { ...DEFAULT_OPTIONS }, rev: 0 };
  try {
    const o: unknown = JSON.parse(text);
    if (!isObj(o)) return bad;
    let body: unknown;
    let rev = 0;
    if (o.format === 1 && o.v === undefined) {
      body = migrateV1(o);
    } else if (isInt(o.v, 0, 1e6)) {
      if (o.v > SAVE_VERSION) return { ...bad, status: 'tooNew' };
      if (o.v !== SAVE_VERSION || typeof o.body !== 'string' || o.sum !== fnv1a32(o.body)) return bad;
      rev = isInt(o.rev, 0, 1e12) ? o.rev : 0;
      body = JSON.parse(o.body);
    } else return bad;
    if (!isObj(body)) return bad;
    const v = validateBody(body);
    return { status: v.fixed ? 'recovered' : 'ok', run: v.run, options: v.options, rev };
  } catch {
    return bad;
  }
}

/** Compatibilité : état seul, ou null si illisible. */
export function deserialize(text: string): RunState | null {
  return decodeSave(text).run;
}

// ---------------------------------------------------------------- vol en cours

/** Vol en cours lu et validé, ou null. */
export function parsePendingFlight(text: string | null): PendingFlight | null {
  if (!text) return null;
  try {
    const o: unknown = JSON.parse(text);
    if (!isObj(o) || !isObj(o.input) || !Array.isArray(o.touchTicks)) return null;
    const { angleDeciDeg: a, powerPermille: p } = o.input;
    if (!isInt(o.launchNo, 1, 1e7) || !isInt(a, 200, 700) || !isInt(p, 300, 1000)) return null;
    if (o.simVersion !== SIM_VERSION || o.touchTicks.length > TUNING.maxTicks) return null;
    const ticks = o.touchTicks.filter((t): t is number => isInt(t, 0, TUNING.maxTicks)).sort((x, y) => x - y);
    return {
      simVersion: o.simVersion,
      launchNo: o.launchNo,
      input: { angleDeciDeg: a, powerPermille: p },
      touchTicks: ticks,
      ...(typeof o.comfort === 'number' && COMFORT_STEPS.includes(o.comfort) ? { comfort: o.comfort } : {}),
    };
  } catch {
    return null;
  }
}

/** Au lâcher : l'essai est consommé. Renvoie l'objet à compléter à chaque toucher. */
export function startPendingFlight(st: Storage | null, r: RunState, input: LaunchInput, comfort = 1): PendingFlight {
  const p: PendingFlight = { simVersion: SIM_VERSION, launchNo: r.launches + 1, input: { ...input }, touchTicks: [] };
  if (comfort !== 1) p.comfort = comfort;
  writePending(st, p);
  return p;
}

/** Ajoute un toucher (numéro de pas) et réécrit la clé. */
export function addPendingTouch(st: Storage | null, p: PendingFlight, tick: number): void {
  p.touchTicks.push(tick);
  writePending(st, p);
}

function writePending(st: Storage | null, p: PendingFlight): boolean {
  try {
    st?.setItem(FLIGHT_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function clearPendingFlight(st: Storage | null): void {
  try {
    st?.removeItem(FLIGHT_KEY);
  } catch {
    /* rien */
  }
}

/** Rejoue un vol interrompu à l'identique et l'applique (ARCH 7.4). */
export function replayPendingFlight(r: RunState, p: PendingFlight): LaunchResult {
  const o = simulateFlight(flightContextOf(r, p.comfort ?? 1), p.input, p.touchTicks);
  return endLaunchFromFlight(r, o, r.metrics.lastMs);
}

// ---------------------------------------------------------------- chargement / écriture

export interface LoadResult {
  status: LoadStatus;
  run: RunState;
  options: Options;
  rev: number;
  /** résultat du vol interrompu rejoué au chargement */
  replayed: LaunchResult | null;
  /** faux pour une sauvegarde trop récente : jeu en mémoire sans écrire */
  writable: boolean;
}

function safeGet(st: Storage | null, k: string): string | null {
  try {
    return st?.getItem(k) ?? null;
  } catch {
    return null;
  }
}

export function loadGame(st: Storage | null): LoadResult {
  const text = safeGet(st, SAVE_KEY);
  let res: LoadResult;
  if (text === null) {
    res = {
      status: 'new',
      run: newRun(BIOME_1),
      options: { ...DEFAULT_OPTIONS },
      rev: 0,
      replayed: null,
      writable: true,
    };
  } else {
    const d = decodeSave(text);
    if (d.status === 'tooNew') {
      return { status: 'tooNew', run: newRun(BIOME_1), options: d.options, rev: 0, replayed: null, writable: false };
    }
    if (d.run === null) {
      try {
        st?.setItem(CORRUPT_KEY, text);
      } catch {
        /* rien */
      }
      res = { status: 'corrupt', run: newRun(BIOME_1), options: d.options, rev: 0, replayed: null, writable: true };
    } else {
      res = { status: d.status, run: d.run, options: d.options, rev: d.rev, replayed: null, writable: true };
    }
  }
  const pendingText = safeGet(st, FLIGHT_KEY);
  if (pendingText !== null) {
    const p = parsePendingFlight(pendingText);
    if (p && p.launchNo === res.run.launches + 1) {
      res.replayed = replayPendingFlight(res.run, p);
      res.rev++;
      writeSave(st, res.run, res.options, res.rev);
    }
    clearPendingFlight(st);
  }
  return res;
}

function writeSave(st: Storage | null, r: RunState, options: Options, rev: number): boolean {
  try {
    if (!st) return false;
    const text = serialize(r, options, rev);
    st.setItem(SAVE_KEY, text);
    return st.getItem(SAVE_KEY) === text;
  } catch {
    return false;
  }
}

/**
 * Sauvegarde complète. Options et révision reprises de la sauvegarde en place si absentes.
 * Puis supprime le vol en cours s'il est déjà appliqué (fin de lancer, ARCH 7.2).
 */
export function saveRun(st: Storage | null, r: RunState, options?: Options): boolean {
  const prev = decodeSave(safeGet(st, SAVE_KEY) ?? '');
  const ok = writeSave(st, r, options ?? prev.options, prev.rev + 1);
  if (ok) {
    const p = parsePendingFlight(safeGet(st, FLIGHT_KEY));
    if (p && p.launchNo <= r.launches) clearPendingFlight(st);
  }
  return ok;
}

/** Compatibilité J0 : état seul. */
export function loadRun(st: Storage | null): RunState {
  return loadGame(st).run;
}
