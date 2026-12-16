import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';

const garden: Garden = {
  biome: 1,
  nextId: 2,
  mushrooms: [{ id: 1, x: 9, mass: 2, type: 'common', wild: false }],
};
const lo = deriveLoadout({ flaps: 1, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0 });
const ctx = makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0);
const input = { angleDeciDeg: 450, powerPermille: 650 };

/** tick du premier rebond sans aucun toucher */
function firstBounce(): number {
  const s = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  while (s.phase === 'flying' && s.bounces === 0) stepFlight(s, ctx, false, ev);
  expect(s.bounces).toBe(1);
  return s.tick;
}

/** un seul toucher `early` pas avant le premier contact ; événements de ce toucher */
function tapBefore(early: number) {
  const tb = firstBounce();
  const s = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  while (s.tick < tb - early) stepFlight(s, ctx, false, ev);
  const flaps = s.flapsLeft;
  const out: SimEvent[] = [];
  stepFlight(s, ctx, true, out);
  return { out, spent: flaps - s.flapsLeft, streak: s.streak };
}

describe('toucher un peu trop tôt (décision 4, M43/M48)', () => {
  it('sans série, un toucher < 150 ms avant le contact ne dépense pas d’aile', () => {
    expect(lo.perfectWindowTicks + lo.goodTicks).toBeGreaterThanOrEqual(18); // ≥ 150 ms
    for (let early = lo.perfectWindowTicks + 1; early <= 18; early++) {
      const r = tapBefore(early);
      expect(r.out.map((e) => e.t)).toEqual(['good']);
      expect(r.spent).toBe(0);
      expect(r.streak).toBe(0);
    }
  });

  it('dans la fenêtre : rebond parfait armé', () => {
    expect(tapBefore(3).out.map((e) => e.t)).toEqual(['perfectArmed']);
  });

  it('bien avant le contact : c’est un battement', () => {
    const r = tapBefore(lo.perfectWindowTicks + lo.goodTicks + 20);
    expect(r.out.map((e) => e.t)).toEqual(['flap']);
    expect(r.spent).toBe(1);
  });
});
