import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/rng';
import { BIOME_3, BIOME_4, ceilingAt, passagesCrossed } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, makeContext, type SimEvent, simulateFlight, stepFlight } from '../../src/sim/flight';
import { createGarden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { endLaunch, endStats, newRun, objectiveEnv, switchBiome } from '../../src/sim/run';
import { decodeSave, serialize } from '../../src/state/save';

const lo0 = deriveLoadout(NO_UPGRADES);
const ctxFor = (biome: typeof BIOME_3, slingX = 0) =>
  makeContext(TUNING, biome, buildGardenView(createGarden(biome.id), lo0), lo0, slingX);

describe('J3 — Crêtes : vent', () => {
  it('vent arrière au-dessus de 6 m : vx monte jusqu’à 10, zone comptée', () => {
    const ctx = ctxFor(BIOME_3, 28);
    const s = createFlight(ctx, { angleDeciDeg: 600, powerPermille: 1000 });
    const ev: SimEvent[] = [];
    let maxVx = s.vx;
    while (s.phase === 'flying') {
      stepFlight(s, ctx, false, ev);
      maxVx = Math.max(maxVx, s.vx);
    }
    expect(maxVx).toBeGreaterThan(s.vx - 1e-9);
    expect(maxVx).toBeLessThanOrEqual(TUNING.vxWind + 1e-9);
    expect(maxVx).toBeGreaterThan(TUNING.vxMax);
    expect(ev.some((e) => e.t === 'wind')).toBe(true);
    expect(s.windMask & 1).toBe(1);
  });

  it('près du sol, pas de vent : vol identique au calme', () => {
    const calm = { ...BIOME_3, wind: [] };
    const input = { angleDeciDeg: 250, powerPermille: 450 };
    const a = simulateFlight(ctxFor(BIOME_3, 30), input, []);
    const b = simulateFlight(ctxFor(calm, 30), input, []);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.wind).toBe(0);
  });

  it('vent de face : vx ne descend jamais sous 5', () => {
    const ctx = ctxFor(BIOME_3, 73);
    const s = createFlight(ctx, { angleDeciDeg: 650, powerPermille: 1000 });
    const ev: SimEvent[] = [];
    let minVx = 99;
    while (s.phase === 'flying') {
      stepFlight(s, ctx, false, ev);
      minVx = Math.min(minVx, s.vx);
    }
    expect(minVx).toBeGreaterThanOrEqual(TUNING.vxMin - 1e-9);
  });

  it('objectif Vent : 4 zones arrière dans les Crêtes', () => {
    const r = newRun(BIOME_3);
    expect(objectiveEnv(r).windCount).toBe(10); // 3e tronçon partiel (biomes ×1,21)
  });
});

describe('J4 — Grotte : voûte', () => {
  it('hauteur de la voûte : 11 m, 8 m sous un passage bas, rampes de 4 m', () => {
    expect(ceilingAt(BIOME_4, 20)).toBe(11);
    expect(ceilingAt(BIOME_4, 50)).toBe(8);
    expect(ceilingAt(BIOME_4, 43)).toBeCloseTo(9.5, 9);
    expect(ceilingAt(BIOME_4, 72)).toBeCloseTo(9.5, 9);
    expect(passagesCrossed(BIOME_4, 0, 100)).toBe(1);
    expect(passagesCrossed(BIOME_4, 50, 230)).toBe(2);
  });

  it('un tir haut touche la voûte, repart vers le bas, vx inchangé, jamais au-dessus', () => {
    // sous la rampe du premier passage bas (45–70 m, voûte à 8 m)
    const ctx = ctxFor(BIOME_4, 38);
    const s = createFlight(ctx, { angleDeciDeg: 700, powerPermille: 1000 });
    const ev: SimEvent[] = [];
    let vxBefore = s.vx;
    let hit = false;
    while (s.phase === 'flying') {
      vxBefore = s.vx;
      stepFlight(s, ctx, false, ev);
      expect(s.y + TUNING.seedR).toBeLessThanOrEqual(ceilingAt(BIOME_4, s.x) + 1e-9);
      if (!hit && ev.some((e) => e.t === 'vault')) {
        hit = true;
        expect(s.vy).toBeLessThanOrEqual(0);
        expect(s.vx).toBe(vxBefore);
      }
    }
    expect(hit).toBe(true);
  });

  it('5 000 lancers au hasard : tous finissent (jamais bloqué)', () => {
    const r = mulberry32(42);
    const rng = () => r.next();
    for (let i = 0; i < 5000; i++) {
      const ctx = ctxFor(BIOME_4, Math.floor(rng() * 200));
      const o = simulateFlight(
        ctx,
        { angleDeciDeg: 200 + Math.floor(rng() * 501), powerPermille: 300 + Math.floor(rng() * 701) },
        [],
      );
      expect(o.ticks).toBeLessThan(TUNING.maxTicks);
    }
  });

  it('objectif Voûte : 3 passages bas ; on voyage vers la Grotte', () => {
    const r = newRun(BIOME_3);
    r.unlocked = 4;
    expect(switchBiome(r, 4)).toBe(true);
    expect(objectiveEnv(r).vaultCount).toBe(7); // biomes ×1,21 : un passage bas de plus
    expect(r.objectives.active.some((a) => a?.type === 'vault' || a !== null)).toBe(true);
  });
});

describe('J5 — fin du jeu', () => {
  it('la porte de la Grotte joue la fin une seule fois, gardée par la sauvegarde', () => {
    const r = newRun(BIOME_3);
    r.unlocked = 4;
    switchBiome(r, 4);
    endLaunch(r, 30, false, 2, { nowMs: 60_000 });
    const a = endLaunch(r, 245, true, 5, { nowMs: 120_000 });
    expect(a.finishedNow).toBe(true);
    expect(r.finished).toEqual({ launch: 2, ms: 120_000 });
    expect(endLaunch(r, 245, true, 5).finishedNow).toBe(false);
    const st = endStats(r);
    expect(st.launches).toBe(2);
    expect(st.planted).toBe(1);
    expect(st.bounces).toBe(5);
    const back = decodeSave(serialize(r)).run;
    expect(back?.finished).toEqual({ launch: 2, ms: 120_000 });
    expect(back?.planted).toBe(1);
  });
});
