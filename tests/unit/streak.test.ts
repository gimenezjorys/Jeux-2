import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { bounceOnCaps } from '../../src/sim/bounce';
import { createFlight, FlightState, makeContext, type SimEvent, simulateFlight } from '../../src/sim/flight';
import { createGarden, type Garden, growWilds } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';

const lo0 = deriveLoadout(NO_UPGRADES);
const emptyBiome = { ...BIOME_1, bubbles: [] };

/** Un chapeau seul en x = 10 ; la graine arrive au centre, en descente. */
function oneCap() {
  const g = createGarden(1);
  growWilds(g, [{ x: 10, mass: 2 }]);
  const ctx = makeContext(TUNING, emptyBiome, buildGardenView(g, lo0), lo0, 0);
  return ctx;
}

function hitCenter(ctx: ReturnType<typeof oneCap>, s: FlightState, perfect: boolean, vx = 5): SimEvent[] {
  const v = ctx.view;
  s.phase = 'flying';
  s.x = v.x[0];
  s.y = v.h[0] + v.r[0] + TUNING.seedR - 0.05;
  s.vx = vx;
  s.vy = -14;
  s.perfectArmed = perfect;
  const ev: SimEvent[] = [];
  bounceOnCaps(s, ctx, ev);
  return ev;
}

describe('série de rebonds parfaits', () => {
  it('la série monte de 1 par parfait, avec un gain et une poussée qui grandissent', () => {
    const ctx = oneCap();
    const s = new FlightState();
    const out: { vx: number; vy: number; streak: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const ev = hitCenter(ctx, s, true);
      const b = ev.find((e) => e.t === 'bounce');
      expect(b?.t === 'bounce' && b.perfect && b.streak).toBe(i + 1);
      out.push({ vx: s.vx, vy: s.vy, streak: s.streak });
    }
    expect(out.map((o) => o.streak)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (let i = 1; i <= TUNING.perfectStreakCap; i++) {
      expect(out[i].vy).toBeGreaterThan(out[i - 1].vy);
      expect(out[i].vx).toBeGreaterThan(out[i - 1].vx);
    }
    // au-delà du plafond de crans, plus de croissance
    const c = TUNING.perfectStreakCap;
    expect(out[c + 1].vy).toBe(out[c].vy);
    expect(out[c + 1].vx).toBe(out[c].vx);
    for (const o of out) expect(o.vx).toBeLessThanOrEqual(TUNING.vxMax);
  });

  it('un parfait au centre donne vx ≥ perfectVxMin (avant : vx plancher seulement)', () => {
    const ctx = oneCap();
    const s = new FlightState();
    hitCenter(ctx, s, true, TUNING.vxMin);
    expect(s.vx).toBeGreaterThanOrEqual(TUNING.perfectVxMin);
    const n = new FlightState();
    hitCenter(ctx, n, false, TUNING.vxMin);
    expect(n.vx).toBeLessThan(TUNING.perfectVxMin);
  });

  it('un rebond non parfait remet la série à 0', () => {
    const ctx = oneCap();
    const s = new FlightState();
    hitCenter(ctx, s, true);
    hitCenter(ctx, s, true);
    expect(s.streak).toBe(2);
    const ev = hitCenter(ctx, s, false);
    expect(s.streak).toBe(0);
    const b = ev.find((e) => e.t === 'bounce');
    expect(b?.t === 'bounce' && b.streak).toBe(0);
    hitCenter(ctx, s, true);
    expect(s.streak).toBe(1);
  });

  it('copyFrom copie la série ; un nouveau lancer la remet à 0', () => {
    const ctx = oneCap();
    const s = new FlightState();
    hitCenter(ctx, s, true);
    hitCenter(ctx, s, true);
    const c = new FlightState();
    c.copyFrom(s);
    expect(c.streak).toBe(2);
    createFlight(ctx, { angleDeciDeg: 450, powerPermille: 600 }, s);
    expect(s.streak).toBe(0);
  });

  it('déterminisme : un vol en série de parfaits rejoué deux fois donne le même état', () => {
    interface Ref {
      garden: [number, number, boolean][];
      levels: { battements: number; ressort: number; chapeau: number; tempo: number };
      angleDeciDeg: number;
      powerPermille: number;
      touches: number[];
      events: (string | number)[][];
    }
    const refs: Ref[] = JSON.parse(readFileSync(new URL('../fixtures/vols-python.json', import.meta.url), 'utf8'));
    const ref = refs.reduce((a, b) => {
      const m = (r: Ref) => Math.max(0, ...r.events.filter((e) => e[1] === 'bounce').map((e) => e[6] as number));
      return m(b) > m(a) ? b : a;
    });
    const garden: Garden = {
      biome: 1,
      nextId: ref.garden.length + 1,
      mushrooms: ref.garden.map(([x, mass, wild], i) => ({ id: i + 1, x, mass, type: 'common', wild })),
    };
    const lo = deriveLoadout({
      flaps: ref.levels.battements,
      spring: ref.levels.ressort,
      wideCap: ref.levels.chapeau,
      dive: (ref.levels as { plongeon?: number }).plongeon ?? 0,
      stride: (ref.levels as { foulee?: number }).foulee ?? 0,
      tempo: ref.levels.tempo,
    });
    const ctx = makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0);
    const input = { angleDeciDeg: ref.angleDeciDeg, powerPermille: ref.powerPermille };
    const a = simulateFlight(ctx, input, ref.touches);
    const b = simulateFlight(ctx, input, ref.touches);
    expect(a.perfects).toBeGreaterThanOrEqual(3);
    expect(b).toEqual(a);
  });
});
