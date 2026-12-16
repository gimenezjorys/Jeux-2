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
  /* 16/12 (Tempo/Chapeau) : tous les prix ×1,25 arrondis ; Tempo moitié moins cher avant cela */
  flaps: { id: 'flaps', prices: [75, 375, 750, 1125, 1950, 2700, 3900, 5400] },
  tempo: { id: 'tempo', prices: [125, 275, 475, 650, 1075, 1450, 2025, 2775] },
  spring: { id: 'spring', prices: [110, 250, 625, 1075, 1625] },
  /** livraison 3 : ouvert dès le Marais ; prix = délai cible (1,5 / 2 / 2,5 min) × revenu par minute du robot moyen (M56) */
  dive: { id: 'dive', prices: [1125, 2375, 3750] },
  /** M59 (16/12) : Foulée, plafond de vitesse horizontale +strideStep par niveau (9 → 18 m/s) */
  stride: { id: 'stride', prices: [325, 750, 1375, 2250, 3375, 4750] },
  wideCap: {
    id: 'wideCap',
    prices: [190, 375, 625, 875, 1125, 1375, 1625, 1875, 2550, 2875, 3300, 3875, 4500, 5250, 6000, 6875],
  },
};

export function maxLevel(id: UpgradeId): number {
  return UPGRADES[id].prices.length;
}
