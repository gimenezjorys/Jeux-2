import { describe, expect, it } from 'vitest';
import { TIERS } from '../../src/data/tiers';
import { dotsForMass, dotsForTier } from '../../src/render/MushroomView';
import { PAL } from '../../src/render/palette';

// Simulation des daltonismes (Machado 2009, sévérité 1) sur RGB linéaire.
const M = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
function rgb(c: number): number[] {
  return [lin((c >> 16) & 255), lin((c >> 8) & 255), lin(c & 255)];
}
function sim(c: number, m: number[]): number[] {
  const [r, g, b] = rgb(c);
  return [0, 1, 2].map((i) => Math.min(1, Math.max(0, m[i * 3] * r + m[i * 3 + 1] * g + m[i * 3 + 2] * b)));
}
const lum = (v: number[]) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

describe('palette des paliers (DA-4, test daltonien simulé)', () => {
  it('le palier se lit sans la couleur : taille et nombre de pois strictement croissants', () => {
    for (let t = 1; t < TIERS.length; t++) {
      expect(TIERS[t].r).toBeGreaterThan(TIERS[t - 1].r);
      expect(dotsForTier(t)).toBeGreaterThan(dotsForTier(t - 1));
    }
  });

  it('1 à 4 pois (GDD 5.2) et chaque fusion ajoute un pois (GDD 10)', () => {
    expect(TIERS.map((_, t) => dotsForTier(t))).toEqual([1, 2, 3, 4]);
    expect([1, 2, 3, 4, 5].map((m) => dotsForMass(m))).toEqual([
      { total: 1, small: false },
      { total: 2, small: false },
      { total: 3, small: false },
      { total: 4, small: true },
      { total: 4, small: false },
    ]);
  });

  it('chaque chapeau (et le sauvage) se détache du trait sombre, quelle que soit la vision', () => {
    for (const m of [null, ...Object.values(M)]) {
      const o = lum(m ? sim(PAL.outline, m) : rgb(PAL.outline));
      for (const c of [...PAL.tiers, PAL.wild]) {
        const l = lum(m ? sim(c, m) : rgb(c));
        expect(contrast(l, o)).toBeGreaterThan(3);
      }
    }
  });

  it('les pois blancs restent visibles sur chaque chapeau, quelle que soit la vision', () => {
    for (const m of [null, ...Object.values(M)]) {
      const d = lum(m ? sim(PAL.dot, m) : rgb(PAL.dot));
      for (const c of PAL.tiers) {
        const l = lum(m ? sim(c, m) : rgb(c));
        expect(contrast(d, l)).toBeGreaterThan(1.15);
      }
    }
  });
});
