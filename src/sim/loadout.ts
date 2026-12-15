import type { UpgradeId } from '../core/types';
import { TUNING } from '../data/tuning';

export type Levels = Readonly<Record<UpgradeId, number>>;
export const NO_UPGRADES: Levels = { flaps: 0, tempo: 0, spring: 0, wideCap: 0 };

export interface DerivedLoadout {
  vMax: number;
  flapsMax: number;
  perfectWindowTicks: number;
  goodTicks: number;
  springBonus: number;
  wideCapK: number;
  wideCapLevel: number;
}

export function deriveLoadout(lv: Levels): DerivedLoadout {
  return {
    vMax: TUNING.vMax,
    flapsMax: lv.flaps,
    perfectWindowTicks: Math.round((TUNING.perfectWindow + TUNING.perfectWindowPerTempo * lv.tempo) * 120),
    goodTicks: Math.round(TUNING.goodWindow * 120),
    springBonus: TUNING.springPerLevel * lv.spring,
    wideCapK: 1 + TUNING.wideCapPerLevel * lv.wideCap,
    wideCapLevel: lv.wideCap,
  };
}
