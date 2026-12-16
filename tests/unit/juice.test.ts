import { describe, expect, it } from 'vitest';
import { Juice } from '../../src/render/Juice';

const seed = { x: 5, y: 1, vx: 3, vy: -4, bounces: 1 };
const bounce = (perfect: boolean) =>
  ({ t: 'bounce', mushroomId: 1, offset: 0, speedOut: 10, perfect, streak: 1 }) as const;

function make(reduced = false) {
  const played: string[] = [];
  const squash: number[] = [];
  const j = new Juice({ play: (id) => played.push(id) }, { squash: (_i, _n, k) => squash.push(k), bloom: () => {} });
  j.reduced = reduced;
  return { j, played, squash };
}

describe('Juice : jus du parfait (GDD 17.1)', () => {
  it('rebond normal : ni arrêt sur image ni coup de caméra', () => {
    const { j } = make();
    j.onSim(bounce(false), seed, 0);
    expect(j.frozen).toBe(false);
    expect(j.consumeFreeze(16)).toBe(16);
    expect(j.shakeOffset(0)).toEqual({ x: 0, y: 0 });
  });

  it('parfait : arrêt ~45 ms (seul l’accumulateur est retenu), coup vers le bas amorti, chapeau plus écrasé', () => {
    const { j, played, squash } = make();
    j.onSim(bounce(false), seed, 0);
    j.onSim(bounce(true), seed, 0);
    expect(j.frozen).toBe(true);
    let held = 0;
    for (let i = 0; i < 10; i++) held += 16 - j.consumeFreeze(16);
    expect(held).toBe(45);
    expect(j.frozen).toBe(false);
    const o = j.shakeOffset(123);
    expect(o.x).toBe(0);
    expect(o.y).toBeLessThan(-4);
    expect(o.y).toBeGreaterThanOrEqual(-5);
    j.update(60, null);
    expect(Math.abs(j.shakeOffset(0).y)).toBeLessThan(Math.abs(o.y) / 2);
    j.update(60, null);
    expect(j.shakeOffset(0).y).toBeCloseTo(0, 6);
    expect(squash[1]).toBeGreaterThan(squash[0]);
    expect(played).toContain('perfect');
  });

  it('effets réduits : ni arrêt ni coup', () => {
    const { j } = make(true);
    j.onSim(bounce(true), seed, 0);
    expect(j.frozen).toBe(false);
    expect(j.shakeOffset(0)).toEqual({ x: 0, y: 0 });
  });
});
