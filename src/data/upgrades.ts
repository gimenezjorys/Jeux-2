import type { UpgradeId } from '../core/types';

/** Améliorations permanentes (GDD 6.2, v1.2b). Prix niveau par niveau : le tableau du GDD fait foi. */
export interface UpgradeDef {
  readonly id: UpgradeId;
  /** prix du niveau 1, 2, … ; la longueur donne le niveau maximal */
  readonly prices: readonly number[];
}

/** Ordre d'affichage de la boutique. */
export const UPGRADE_ORDER: readonly UpgradeId[] = ['flaps', 'stride', 'wideCap', 'tempo', 'spring', 'dive'];

export const UPGRADES: Readonly<Record<UpgradeId, UpgradeDef>> = {
  flaps: { id: 'flaps', prices: [60, 300, 600, 900, 1550, 2150, 3100, 4300] },
  tempo: { id: 'tempo', prices: [200, 450, 750, 1050, 1700, 2300, 3250, 4450] },
  spring: { id: 'spring', prices: [90, 200, 500, 850, 1300] },
  /** livraison 3 : ouvert dès le Marais ; prix = délai cible (1,5 / 2 / 2,5 min) × revenu par minute du robot moyen (M56) */
  dive: { id: 'dive', prices: [900, 1900, 3000] },
  /** M59 (16/12) : Foulée, plafond de vitesse horizontale +strideStep par niveau (9 → 18 m/s) */
  stride: { id: 'stride', prices: [250, 600, 1100, 1800, 2700, 3800] },
  wideCap: {
    id: 'wideCap',
    prices: [150, 300, 500, 700, 900, 1100, 1300, 1500, 2050, 2300, 2650, 3100, 3600, 4200, 4800, 5500],
  },
};

export function maxLevel(id: UpgradeId): number {
  return UPGRADES[id].prices.length;
}
