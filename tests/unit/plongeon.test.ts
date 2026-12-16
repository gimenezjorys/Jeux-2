import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, type FlightState, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, type Levels } from '../../src/sim/loadout';

/** livraison 3 : le toucher qui était ignoré (aile déjà prise ou plus d'aile) devient un plongeon */
const garden: Garden = {
  biome: 1,
  nextId: 2,
  mushrooms: [{ id: 1, x: 9, mass: 2, type: 'common', wild: false }],
};
const input = { angleDeciDeg: 450, powerPermille: 650 };

function setup(lv: Partial<Levels>) {
  const lo = deriveLoadout({ flaps: 1, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0, ...lv });
  return { lo, ctx: makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0) };
}

function run(lv: Partial<Levels>, taps: number[]): { s: FlightState; ev: SimEvent[] } {
  const { ctx } = setup(lv);
  const s = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  while (s.phase === 'flying' && s.tick < 2000) stepFlight(s, ctx, taps.includes(s.tick), ev);
  return { s, ev };
}

const kinds = (ev: SimEvent[]) =>
  ev.filter((e) => e.t === 'flap' || e.t === 'dive' || e.t === 'tapIgnored').map((e) => e.t);

describe('plongeon (livraison 3)', () => {
  it('sans niveau, le 2e toucher reste ignoré', () => {
    expect(kinds(run({ dive: 0 }, [10, 20]).ev)).toEqual(['flap', 'tapIgnored']);
  });

  it('niveau 1 : aile, puis plongeon, puis rien (une fois par saut)', () => {
    expect(kinds(run({ dive: 1 }, [10, 20, 30]).ev)).toEqual(['flap', 'dive', 'tapIgnored']);
  });

  it('sans aile, le 1er toucher plonge ; la descente vaut 10 / 12,5 / 15 m/s', () => {
    for (const [lv, v] of [
      [1, 10],
      [2, 12.5],
      [3, 15],
    ]) {
      const { ctx } = setup({ flaps: 0, dive: lv });
      const s = createFlight(ctx, input);
      const ev: SimEvent[] = [];
      while (s.tick < 10) stepFlight(s, ctx, false, ev);
      stepFlight(s, ctx, true, ev);
      expect(ev.some((e) => e.t === 'dive')).toBe(true);
      // un pas de gravité après la consigne
      expect(s.vy).toBeCloseTo(-v - TUNING.g / 120, 6);
    }
  });

  it('jamais juste avant un contact : le toucher de rythme reste un « bon » ou un parfait', () => {
    const { lo, ctx } = setup({ flaps: 0, dive: 3 });
    const s0 = createFlight(ctx, input);
    const ev: SimEvent[] = [];
    while (s0.bounces === 0) stepFlight(s0, ctx, false, ev);
    const tb = s0.tick;
    const guard = lo.perfectWindowTicks + lo.goodTicks + lo.diveGuardTicks;
    for (let early = 1; early <= guard; early++) {
      const r = run({ flaps: 0, dive: 3 }, [tb - early]);
      expect(r.ev.some((e) => e.t === 'dive')).toBe(false);
    }
    expect(run({ flaps: 0, dive: 3 }, [tb - guard - 2]).ev.some((e) => e.t === 'dive')).toBe(true);
  });

  it('un plongeon remet le droit au plongeon à zéro au contact suivant', () => {
    const { s } = run({ flaps: 0, dive: 1 }, [5]);
    expect(s.dives).toBe(1);
    expect(s.diveUsedSinceBounce).toBe(s.bounces === 0);
  });
});

describe('plongeon : toucher de rythme en retard (revue)', () => {
  it('juste après un contact, sans aile, le toucher ne plonge pas', () => {
    const { lo, ctx } = setup({ flaps: 0, dive: 3 });
    const s0 = createFlight(ctx, input);
    const ev: SimEvent[] = [];
    while (s0.bounces === 0) stepFlight(s0, ctx, false, ev);
    const tb = s0.tick;
    for (let late = 0; late <= lo.goodTicks + lo.diveGuardTicks - 1; late++) {
      const r = run({ flaps: 0, dive: 3 }, [tb + late]);
      expect(r.ev.some((e) => e.t === 'dive')).toBe(false);
    }
  });
});
