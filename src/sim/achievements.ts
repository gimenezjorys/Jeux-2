import type { BiomeId } from '../core/types';
import { maxLevel, UPGRADE_ORDER } from '../data/upgrades';
import { DT_MS } from './constants';
import type { Garden } from './garden';
import { tierIndex } from './mushroom';
import type { RunState } from './run';

/** Les 20 succès permanents (GDD 9.2), dans l'ordre de l'écran Records. */
export const ACHIEVEMENTS = [
  'firstMush',
  'firstFusion',
  'firstPerfect',
  'tier4',
  'door1',
  'door2',
  'door3',
  'door4',
  'finish',
  'finishLaunches',
  'finishTime',
  'bounces15',
  'perfects10',
  'flight25',
  'planted80',
  'tier3x3',
  'noFlapDoor',
  'allUpgrades',
  'dailyStreak7',
  'dailyDoor',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

export const FINISH_LAUNCHES = 110;
export const FINISH_MS = 35 * 60_000;
export const FLIGHT_MS = 25_000;
export const PLANTED = 80;

/** Succès obtenus : numéro du lancer d'aventure où chacun est tombé. */
export type AchievementState = Partial<Record<AchievementId, number>>;

/** Ce que le lancer qui vient de finir apporte (mesuré par l'appelant). */
export interface AchievementLaunch {
  bounces: number;
  perfects: number;
  ticks: number;
  /** battements utilisés pendant le vol */
  flaps: number;
  door: boolean;
  daily: boolean;
  dailyStreak: number;
  /** jardin du lancer (aventure ou jour) */
  garden: Garden;
}

/** Les succès nouveaux, ajoutés à `r.achievements`. Pure. */
export function checkAchievements(r: RunState, l: AchievementLaunch): AchievementId[] {
  const got = r.achievements;
  const out: AchievementId[] = [];
  const give = (id: AchievementId, ok: boolean) => {
    if (ok && got[id] === undefined) {
      got[id] = r.launches;
      out.push(id);
    }
  };
  const mine = l.garden.mushrooms.filter((m) => !m.wild);
  give('firstMush', r.planted > 0);
  give('firstFusion', r.firstFusionAt !== null && r.firstFusionAt > 0);
  give('firstPerfect', l.perfects > 0);
  give(
    'tier4',
    mine.some((m) => tierIndex(m.mass) >= 3),
  );
  for (const id of [1, 2, 3, 4] as BiomeId[]) give(`door${id}` as AchievementId, doorOf(r, id));
  const f = r.finished;
  give('finish', !!f);
  give('finishLaunches', !!f && f.launch < FINISH_LAUNCHES);
  give('finishTime', !!f && f.ms < FINISH_MS);
  give('bounces15', l.bounces >= 15);
  give('perfects10', l.perfects >= 10);
  give('flight25', l.ticks * DT_MS >= FLIGHT_MS);
  give('planted80', r.planted >= PLANTED);
  give('tier3x3', !l.daily && mine.filter((m) => tierIndex(m.mass) >= 2).length >= 3);
  give('noFlapDoor', l.door && l.flaps === 0);
  give(
    'allUpgrades',
    UPGRADE_ORDER.every((id) => r.levels[id] >= maxLevel(id)),
  );
  give('dailyStreak7', l.dailyStreak >= 7);
  give('dailyDoor', l.daily && l.door);
  return out;
}

function doorOf(r: RunState, id: BiomeId): boolean {
  return id === r.biome.id ? r.doorReached : !!r.others[id]?.doorReached;
}
