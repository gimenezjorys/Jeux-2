import { fnv1a32 } from '../core/hash';
import { mulberry32 } from '../core/rng';
import type { BiomeId } from '../core/types';
import { type BiomeConfig, biomeOf, inPond, type WildSpec } from '../data/biomes';
import { keepOutOf } from '../data/specials';
import type { Garden } from './garden';
import type { Levels } from './loadout';
import { baseR, type Mushroom } from './mushroom';

/**
 * Augmente quand le générateur ou SIM_VERSION change ; écrit dans le texte de partage (ARCH 8).
 * Exceptions voulues : SIM_VERSION 5 et 6 (livraisons 1 et 2 de l'allongement) ne changent rien au jardin du jour
 * (longueur L0, aucune variante de seconde moitié), donc GEN_VERSION reste à 4. SIM_VERSION 7 (dessus de la souche
 * du polypore solide) change un rebond, pas le jardin : GEN_VERSION reste à 4 (empreinte figée, daily-fige.test.ts).
 */
export const GEN_VERSION = 4;
export const DAILY_LAUNCHES = 5;
export const DAILY_HISTORY = 30;

export interface DailyDef {
  dateKey: number;
  biome: BiomeConfig;
  levels: Levels;
}

/** Jours depuis 1970-01-01 → (année, mois, jour), calendrier grégorien (algorithme de H. Hinnant). */
function civil(days: number): [number, number, number] {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
}

function daysOf(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

const keyOfDays = (days: number): number => {
  const [y, m, d] = civil(days);
  return y * 10000 + m * 100 + d;
};

/** Clé du jour UTC : AAAAMMJJ. `ms` vient de l'appelant (la simulation ne lit jamais l'horloge). */
export function dateKeyOf(ms: number): number {
  return keyOfDays(Math.floor(ms / 86_400_000));
}

/** Clé du jour précédent (série de jours consécutifs). */
export function prevDateKey(key: number): number {
  return keyOfDays(daysOf(Math.floor(key / 10000), Math.floor(key / 100) % 100, key % 100) - 1);
}

/** Millisecondes jusqu'à minuit UTC. */
export function msToNextDay(ms: number): number {
  return 86_400_000 - (((ms % 86_400_000) + 86_400_000) % 86_400_000);
}

/**
 * Jardin du jour (GDD 8.2, ARCH 8) : pur, même date → même jardin sur tout appareil.
 * Un biome au hasard avec sa règle et sa disposition de référence, 12 à 20 sauvages, équipement imposé, pas de relais.
 */
export function generateDaily(dateKey: number): DailyDef {
  const root = mulberry32(fnv1a32(`boingarden|daily|${GEN_VERSION}|${dateKey}`));
  const id = root.fork('biome').int(1, 4) as BiomeId;
  // livraison 1 : le lancer du jour garde la longueur d'origine du biome (même jardin qu'avant les biomes ×2)
  const full = biomeOf(id);
  const L0 = full.gainLength;
  const base: BiomeConfig = {
    ...full,
    length: L0,
    bubbles: full.bubbles.filter((u) => u.x < L0),
    ponds: full.ponds.filter(([a]) => a < L0),
    wind: full.wind.filter(([a]) => a < L0),
    vault: full.vault && { ...full.vault, passages: full.vault.passages.filter(([a]) => a < L0) },
  };
  const rw = root.fork('wilds');
  const n = rw.int(12, 20);
  const wilds: WildSpec[] = [];
  // premier chapeau atteignable : entre 8 et 14 m du lance-pierre
  let x = rw.int(80, 140) / 10;
  const end = base.length - 20;
  // champignons spéciaux (places fixes, vague 4) : un sauvage ne pousse pas dans leur zone, il est repoussé après
  const keep = keepOutOf(id);
  while (wilds.length < n && x < end) {
    const mass = rw.int(1, 3);
    for (const [a, b] of keep) if (x > a - 1.2 && x < b + 1.2) x = b + 1.2;
    if (x >= end) break;
    wilds.push({ x, mass, afterLaunch: 0 });
    const r = baseR({ mass, type: inPond(base, x) ? 'lily' : 'common' });
    // écart suivant : au moins les deux rayons + 0,5 m (pousse des sauvages), au plus ~16 m
    x += Math.max(r + 1.6 + 0.5, rw.int(50, 160) / 10);
  }
  const rl = root.fork('loadout');
  const levels: Levels = {
    flaps: rl.int(1, 4),
    tempo: rl.int(0, 4),
    spring: rl.int(0, 3),
    wideCap: rl.int(0, 6),
    stride: 0, // M59 : pas de Foulée au lancer du jour (aucun tirage en plus)
    dive: 0, // livraison 3 : pas de plongeon au lancer du jour (aucun tirage en plus : jardins du jour inchangés)
  };
  const biome: BiomeConfig = {
    ...base,
    wilds,
    relays: [],
    relayWilds: [],
    updrafts: [],
    crystals: [], // variantes de seconde moitié (livraison 2) : hors du jardin du jour
    // ciel du jour : graine du jour, la même pour tous (GDD 17.1 point 3)
    skySeed: fnv1a32(`boingarden|sky|daily|${GEN_VERSION}|${dateKey}`),
  };
  return { dateKey, biome, levels };
}

export interface DailyEntry {
  dateKey: number;
  best: number;
}

/** Lancer du jour sauvegardé (clé `boingarden:jour`). */
export interface DailyState {
  dateKey: number;
  /** essais consommés aujourd'hui (au lâcher) */
  used: number;
  best: number;
  /** jardin du jour : [x, masse, nénuphar, sauvage] */
  garden: Array<[number, number, 0 | 1, 0 | 1]>;
  rewarded: boolean;
  history: DailyEntry[];
  /** jours joués avant aujourd'hui, depuis toujours : ne redescend jamais (l'historique, lui, est borné) */
  archived: number;
}

export function emptyDaily(): DailyState {
  return { dateKey: 0, used: 0, best: 0, garden: [], rewarded: false, history: [], archived: 0 };
}

/** Passe au jour `key` si besoin : l'ancien jour part dans l'historique (30 jours). */
export function rollDay(st: DailyState, key: number): void {
  if (st.dateKey === key) return;
  if (st.dateKey !== 0 && st.used > 0) {
    st.history = st.history.filter((h) => h.dateKey !== st.dateKey);
    st.history.push({ dateKey: st.dateKey, best: st.best });
    st.history.sort((a, b) => a.dateKey - b.dateKey);
    while (st.history.length > DAILY_HISTORY) st.history.shift();
    st.archived++;
  }
  st.dateKey = key;
  st.used = 0;
  st.best = 0;
  st.garden = [];
  st.rewarded = false;
}

/** Jours joués entre deux jours sauvés (un jour manqué pardonné au plus tous les 7 jours joués). */
export const GRACE_EVERY = 7;

/**
 * Série en cours : jours consécutifs joués jusqu'à aujourd'hui (aujourd'hui compte s'il est joué).
 * Un jour manqué isolé est sauvé (non compté) si au moins GRACE_EVERY jours joués le séparent du jour sauvé
 * plus récent ; le plus récent est toujours sauvable. Calculé depuis l'historique seul : rien à stocker.
 */
export function dailyStreakInfo(st: DailyState): { n: number; saved: number } {
  const played = new Set(st.history.map((h) => h.dateKey));
  if (st.used > 0) played.add(st.dateKey);
  let k = st.used > 0 ? st.dateKey : prevDateKey(st.dateKey);
  let n = 0;
  let saved = 0;
  let since = GRACE_EVERY; // jours joués depuis le dernier jour sauvé (vers le passé)
  for (;;) {
    if (played.has(k)) {
      n++;
      since++;
      k = prevDateKey(k);
      continue;
    }
    const before = prevDateKey(k);
    if (!played.has(before) || since < GRACE_EVERY) break;
    saved++;
    since = 0;
    k = before;
  }
  return { n, saved };
}

export function dailyStreak(st: DailyState): number {
  return dailyStreakInfo(st).n;
}

/** Texte à partager : clé du jour, barre de 10 cases (distance sur la longueur du jardin), série. */
export function dailyShareLines(st: DailyState, length: number): string {
  const cells = Math.max(0, Math.min(10, Math.floor((st.best / length) * 10)));
  const door = st.best >= length;
  const bar = '🟩'.repeat(door ? 9 : cells) + (door ? '🚪' : '⬜'.repeat(10 - cells));
  const n = dailyStreak(st);
  return `${bar}${n > 0 ? `\n🔥 ${n}` : ''}`;
}

/** Récompense du 5e lancer : 50 × M du biome le plus avancé de l'aventure (GDD 8.2). */
export function dailyReward(unlocked: BiomeId): number {
  return 50 * biomeOf(unlocked).multiplier;
}

/** Jardin du jour enregistré → jardin de simulation (ids renumérotés). */
export function unpackGarden(biome: BiomeId, packed: DailyState['garden']): Garden {
  const mushrooms: Mushroom[] = packed.map(([x, mass, lily, wild], i) => ({
    id: i + 1,
    x,
    mass,
    type: lily ? 'lily' : 'common',
    wild: wild === 1,
  }));
  return { biome, mushrooms, nextId: mushrooms.length + 1 };
}

export function packGarden(g: Garden): DailyState['garden'] {
  return g.mushrooms.map((m) => [m.x, m.mass, m.type === 'lily' ? 1 : 0, m.wild ? 1 : 0]);
}

const num = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Lecture tolérante de `boingarden:jour` : toute valeur douteuse est remplacée, jamais d'exception. */
export function parseDaily(text: string | null): DailyState {
  const st = emptyDaily();
  if (!text) return st;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return st;
  }
  if (!o || typeof o !== 'object') return st;
  if (num(o.dateKey, 19700101, 99991231)) st.dateKey = Math.floor(o.dateKey);
  // au-delà de 5 (ancienne version) : borné, jamais remis à zéro
  if (num(o.used, 0, 1e6)) st.used = Math.min(DAILY_LAUNCHES, Math.floor(o.used));
  if (num(o.best, 0, 1000)) st.best = o.best;
  st.rewarded = o.rewarded === true;
  if (Array.isArray(o.garden))
    for (const e of o.garden.slice(0, 80))
      if (Array.isArray(e) && num(e[0], 0, 1000) && num(e[1], 1, 64))
        st.garden.push([e[0], Math.floor(e[1]), e[2] === 1 ? 1 : 0, e[3] === 1 ? 1 : 0]);
  if (Array.isArray(o.history))
    for (const h of o.history.slice(-DAILY_HISTORY) as Array<Record<string, unknown>>)
      if (h && num(h.dateKey, 19700101, 99991231) && num(h.best, 0, 1000))
        st.history.push({ dateKey: Math.floor(h.dateKey), best: h.best });
  // ancienne sauvegarde sans compteur : on part de l'historique gardé
  st.archived = num(o.archived, 0, 1e6) ? Math.max(Math.floor(o.archived), st.history.length) : st.history.length;
  return st;
}

/** Jours joués au total (aujourd'hui compris s'il y a eu un essai) : le compteur honnête, qui ne se perd jamais. */
export function dailyDaysPlayed(st: DailyState): number {
  return st.archived + (st.used > 0 ? 1 : 0);
}

/** Texte de partage (GDD 8.2) : date, version du générateur, meilleure distance. */
export function dailyShareKey(st: DailyState): string {
  return `#${st.dateKey} · g${GEN_VERSION} — ${Math.round(st.best)} m`;
}

/** Plus longue série de jours consécutifs joués (historique + aujourd'hui) et meilleure distance du jour. */
export function dailyRecords(st: DailyState): { streak: number; best: number; played: number } {
  const days = st.history.map((h) => h.dateKey);
  let best = Math.max(0, ...st.history.map((h) => h.best));
  if (st.used > 0) {
    days.push(st.dateKey);
    best = Math.max(best, st.best);
  }
  const set = new Set(days);
  let streak = 0;
  for (const k of set) {
    if (set.has(prevDateKey(k))) continue;
    let n = 0;
    let c = k;
    // avance jour par jour : la clé suivante est celle dont la précédente est c
    while (set.has(c)) {
      n++;
      const next = [...set].find((x) => prevDateKey(x) === c);
      if (next === undefined) break;
      c = next;
    }
    streak = Math.max(streak, n);
  }
  return { streak: Math.max(streak, dailyStreak(st)), best, played: dailyDaysPlayed(st) };
}
