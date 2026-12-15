import type { UpgradeId } from '../core/types';

/** Améliorations permanentes (GDD 6.2, v1.2b). Prix niveau par niveau : le tableau du GDD fait foi. */
export interface UpgradeDef {
  readonly id: UpgradeId;
  /** prix du niveau 1, 2, … ; la longueur donne le niveau maximal */
  readonly prices: readonly number[];
}

/** Ordre d'affichage de la boutique. */
export const UPGRADE_ORDER: readonly UpgradeId[] = ['flaps', 'wideCap', 'tempo', 'spring'];

export const UPGRADES: Readonly<Record<UpgradeId, UpgradeDef>> = {
  flaps: { id: 'flaps', prices: [60, 300, 600, 900, 1300, 1800, 2600, 3600] },
  tempo: { id: 'tempo', prices: [200, 450, 750, 1050, 1400, 1900, 2700, 3700] },
  spring: { id: 'spring', prices: [90, 200, 400, 700, 1100] },
  wideCap: {
    id: 'wideCap',
    prices: [150, 300, 500, 700, 900, 1100, 1300, 1500, 1700, 1900, 2200, 2600, 3000, 3500, 4000, 4600],
  },
};

export function maxLevel(id: UpgradeId): number {
  return UPGRADES[id].prices.length;
}
