import { describe, expect, it } from 'vitest';
import { fnv1a32 } from '../../src/core/hash';
import { generateDaily } from '../../src/sim/daily';

/**
 * Livraison 4 : la Friche réutilise le générateur du jour. Ce test fige le jardin du jour (60 jours de suite) :
 * toute différence casserait les partages et les records du jour (GEN_VERSION 4).
 */
function print(k: number): string {
  const d = generateDaily(k);
  return JSON.stringify([
    d.biome.id,
    d.biome.length,
    d.biome.skySeed,
    d.biome.wilds,
    { ...d.levels, stride: undefined },
  ]); // M59 : Foulée toujours 0 au lancer du jour
}

describe('lancer du jour figé', () => {
  it('60 jours : même empreinte qu’avant la Friche', () => {
    let all = '';
    for (let i = 0; i < 60; i++) all += print(20261201 + (i % 28) + Math.floor(i / 28) * 100);
    expect(fnv1a32(all)).toBe(EMPREINTE);
  });
});

const EMPREINTE = 1710510199;
