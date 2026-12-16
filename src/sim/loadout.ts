import type { UpgradeId } from '../core/types';
import { TUNING } from '../data/tuning';

export type Levels = Readonly<Record<UpgradeId, number>>;
export const NO_UPGRADES: Levels = { flaps: 0, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0 };

export interface DerivedLoadout {
  vMax: number;
  flapsMax: number;
  perfectWindowTicks: number;
  goodTicks: number;
  springBonus: number;
  wideCapK: number;
  wideCapLevel: number;
  /** vitesse de descente du plongeon (0 : pas de plongeon) */
  diveV: number;
  diveGuardTicks: number;
  /** M59 : plafonds de vitesse horizontale relevés par la Foulée */
  vxMax: number;
  vxWind: number;
  /** 16/12 : Tempo renforce chaque parfait (gain de sortie, plafond relevé par cran) */
  perfectGain: number;
  capPerStreak: number;
}

/** Tolérances du parfait proposées par « Rythme & confort » (M48) ; le plafond garde un vrai geste de rythme. */
export const COMFORT_STEPS: readonly number[] = [1, 1.5, 2];
export const COMFORT_MAX_WINDOW = 0.25;

/** `comfort` : réglage choisi par le joueur (×1 par défaut, jamais ajusté en douce). */
export function deriveLoadout(lv: Levels, comfort = 1): DerivedLoadout {
  const w = TUNING.perfectWindow + TUNING.perfectWindowPerTempo * lv.tempo;
  const pw = comfort > 1 ? Math.max(w, Math.min(COMFORT_MAX_WINDOW, w * comfort)) : w;
  return {
    vMax: TUNING.vMax,
    flapsMax: lv.flaps,
    perfectWindowTicks: Math.round(pw * 120),
    goodTicks: Math.round(TUNING.goodWindow * 120),
    springBonus: TUNING.springPerLevel * lv.spring,
    wideCapK: 1 + TUNING.wideCapPerLevel * lv.wideCap,
    wideCapLevel: lv.wideCap,
    diveV: lv.dive > 0 ? TUNING.diveV0 + TUNING.diveVPerLevel * lv.dive : 0,
    diveGuardTicks: Math.round(TUNING.diveGuard * 120),
    vxMax: TUNING.vxMax + TUNING.strideStep * lv.stride,
    vxWind: TUNING.vxWind + TUNING.strideStep * lv.stride,
    perfectGain: TUNING.perfectGain + TUNING.tempoPerfectGain * lv.tempo,
    capPerStreak: TUNING.perfectCapPerStreak + TUNING.tempoCapPerStreak * lv.tempo,
  };
}
