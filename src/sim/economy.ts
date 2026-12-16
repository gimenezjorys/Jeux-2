import type { UpgradeId } from '../core/types';
import { TUNING } from '../data/tuning';
import { maxLevel, UPGRADE_ORDER, UPGRADES } from '../data/upgrades';
import type { Levels } from './loadout';

/** Ce dont dépend le gain d'un lancer : longueur, longueur d'origine, multiplicateur (BiomeConfig suffit). */
export interface GainBiome {
  readonly length: number;
  readonly gainLength: number;
  readonly multiplier: number;
}

/**
 * Gain d'un lancer sans porte ni objectif (GDD 6.1). Livraison 1 : la distance est ramenée à la longueur d'origine
 * (le bout du biome rapporte ce qu'il rapportait), le tout × gainK. Même calcul que tools/sim_equilibrage.py.
 */
export function launchGain(distance: number, bounces: number, b: GainBiome): number {
  return Math.floor(((distance * b.gainLength) / b.length + 2 * bounces) * b.multiplier * TUNING.gainK);
}

/** Part × gainK d'un gain déjà multiplié par le biome (ciel, objectifs). */
export function scaledGain(raw: number): number {
  return Math.floor(raw * TUNING.gainK);
}

/** Bonus de la première porte d'un biome (GDD 6.1). */
export function doorBonus(multiplier: number): number {
  return TUNING.doorBonus * multiplier;
}

/** Prix du niveau suivant, ou null au niveau maximal. */
export function nextPrice(levels: Levels, id: UpgradeId): number | null {
  const lv = levels[id];
  return lv < maxLevel(id) ? UPGRADES[id].prices[lv] : null;
}

/** Le plongeon s'ouvre à la porte du Pré (livraison 3, M56 : une capacité nouvelle à la porte). */
export const DIVE_FROM_BIOME = 2;

/** Cartes proposées : tant que Battements n'est pas acheté, c'est la seule (GDD 6.2) ; le plongeon attend le Marais. */
export function offeredUpgrades(levels: Levels, unlocked: number = DIVE_FROM_BIOME): UpgradeId[] {
  if (levels.flaps === 0) return ['flaps'];
  return UPGRADE_ORDER.filter((id) => levels[id] < maxLevel(id) && (id !== 'dive' || unlocked >= DIVE_FROM_BIOME));
}

export type BuyRefusal = 'maxed' | 'notEnough' | 'locked';

export type BuyOutcome =
  | { ok: true; id: UpgradeId; price: number; level: number; spores: number; levels: Levels }
  | { ok: false; id: UpgradeId; reason: BuyRefusal };

/** Achat pur : ne modifie rien, renvoie les nouvelles spores et les nouveaux niveaux. */
export function tryBuy(spores: number, levels: Levels, id: UpgradeId, unlocked: number = DIVE_FROM_BIOME): BuyOutcome {
  const price = nextPrice(levels, id);
  if (price === null) return { ok: false, id, reason: 'maxed' };
  if (!offeredUpgrades(levels, unlocked).includes(id)) return { ok: false, id, reason: 'locked' };
  if (spores < price) return { ok: false, id, reason: 'notEnough' };
  const level = levels[id] + 1;
  return { ok: true, id, price, level, spores: spores - price, levels: { ...levels, [id]: level } };
}
