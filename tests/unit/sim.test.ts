import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import {
  createFlight,
  makeContext,
  predictPath,
  type SimEvent,
  simulateFlight,
  stepFlight,
} from '../../src/sim/flight';
import { createGarden, growWilds, plantAt, plantX } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { endLaunch, newRun } from '../../src/sim/run';

const lo0 = deriveLoadout(NO_UPGRADES);
const emptyBiome = { ...BIOME_1, bubbles: [] };

function ctxFor(garden = createGarden(1), biome = BIOME_1, lo = lo0) {
  return makeContext(TUNING, biome, buildGardenView(garden, lo), lo, 0);
}

describe('vol', () => {
  it('parabole exacte sans obstacle (1e-9)', () => {
    const ctx = ctxFor(createGarden(1), emptyBiome);
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 500 });
    const vx0 = s.vx;
    const vy0 = s.vy;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 60; i++) stepFlight(s, ctx, false, ev);
    const t = 60 / 120;
    expect(Math.abs(s.x - vx0 * t)).toBeLessThan(1e-9);
    expect(Math.abs(s.y - (1.5 + vy0 * t - 8 * t * t))).toBeLessThan(1e-9);
  });
  it('vx plafonné à 9 au lancer', () => {
    const s = createFlight(ctxFor(), { angleDeciDeg: 200, powerPermille: 1000 });
    expect(s.vx).toBe(9);
  });
  it('un seul battement entre deux rebonds', () => {
    const lo = deriveLoadout({ ...NO_UPGRADES, flaps: 3 });
    const ctx = ctxFor(createGarden(1), emptyBiome, lo);
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 600 });
    const ev: SimEvent[] = [];
    stepFlight(s, ctx, true, ev);
    stepFlight(s, ctx, true, ev);
    expect(ev.map((e) => e.t)).toEqual(['flap', 'tapIgnored']);
    expect(s.flapsLeft).toBe(2);
  });
  it('rebond parfait : armé dans la fenêtre, sortie × 1,15, battement rendu', () => {
    const g = createGarden(1);
    growWilds(g, [{ x: 10, mass: 1 }]);
    const ctx = ctxFor(g, emptyBiome);
    let input = { angleDeciDeg: 450, powerPermille: 300 };
    let free = predictPath(ctx, createFlight(ctx, input), 1, 1, new Float32Array(4000));
    while (free.hitMushroomId === null && input.powerPermille < 1000) {
      input = { angleDeciDeg: 450, powerPermille: input.powerPermille + 10 };
      free = predictPath(ctx, createFlight(ctx, input), 1, 1, new Float32Array(4000));
    }
    expect(free.hitMushroomId).not.toBeNull();
    const tc = free.landTick;
    const normal = simulateFlight(ctx, input, []);
    const perfect = simulateFlight(ctx, input, [tc - 6]);
    expect(perfect.perfects).toBe(1);
    expect(normal.perfects).toBe(0);
    expect(perfect.x).toBeGreaterThan(normal.x);
    // trop tôt (hors fenêtre de 12 pas) : battement, pas de rebond parfait
    const early = simulateFlight(ctx, input, [tc - 40]);
    expect(early.perfects).toBe(0);
  });
  it('predictPath = vol réel', () => {
    const run = newRun(BIOME_1);
    const ctx = ctxFor(run.garden);
    const input = { angleDeciDeg: 380, powerPermille: 700 };
    const p = predictPath(ctx, createFlight(ctx, input), 1000, 1, new Float32Array(2));
    const o = simulateFlight(ctx, input, []);
    expect(p.landX).toBe(o.x);
    expect(p.landTick).toBe(o.ticks);
  });
});

describe('jardin', () => {
  it('plancher de 6 m et zone du relais', () => {
    expect(plantX(2, 0, 117.5)).toBe(6);
    expect(plantX(116, 0, 117.5)).toBe(114.5);
    expect(plantX(119, 117.5, 117.5)).toBe(123.5);
  });
  it('fusion avec le plus proche à portée, adoption du sauvage', () => {
    const g = createGarden(1);
    growWilds(g, [{ x: 10, mass: 1 }]);
    const r = plantAt(g, 12.5, { slingX: 0, relayX: null, inPond: false, forceFusion: false });
    expect(r.kind).toBe('grew');
    expect(r.adoptedWild).toBe(true);
    expect(g.mushrooms[0].mass).toBe(2);
    const r2 = plantAt(g, 30, { slingX: 0, relayX: null, inPond: false, forceFusion: false });
    expect(r2.kind).toBe('planted');
  });
  it('palier 4 plein : le neuf pousse à côté', () => {
    const g = createGarden(1);
    g.mushrooms.push({ id: 1, x: 20, mass: 5, type: 'common', wild: false });
    g.nextId = 2;
    const r = plantAt(g, 21, { slingX: 0, relayX: null, inPond: false, forceFusion: false });
    expect(r.besideFull).toBe(true);
    expect(r.x).toBeCloseTo(24.5, 9);
  });
  it('garantie de fusion au lancer 3', () => {
    const g = createGarden(1);
    growWilds(g, [{ x: 10, mass: 1 }]);
    const r = plantAt(g, 40, { slingX: 0, relayX: null, inPond: false, forceFusion: true });
    expect(r.kind).toBe('grew');
    expect(r.forced).toBe(true);
  });
  it('jardin trié, écart ≥ 2,4 m, jamais de chevauchement au Chapeau large 16', () => {
    const g = createGarden(1);
    let seed = 7;
    for (let i = 0; i < 400; i++) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      plantAt(g, 6 + (seed / 2147483648) * 200, { slingX: 0, relayX: 117.5, inPond: false, forceFusion: false });
      const ms = g.mushrooms;
      for (let k = 1; k < ms.length; k++) expect(ms[k].x - ms[k - 1].x).toBeGreaterThanOrEqual(2.4 - 1e-9);
    }
    const v = buildGardenView(g, deriveLoadout({ ...NO_UPGRADES, wideCap: 16 }));
    for (let k = 1; k < v.x.length; k++) expect(v.x[k] - v.x[k - 1]).toBeGreaterThanOrEqual(v.r[k] + v.r[k - 1] - 1e-9);
    expect(g.mushrooms.length).toBeLessThanOrEqual(60);
  });
});

describe('partie', () => {
  it('début du Pré : 3 sauvages, 5 de plus après le lancer 1', () => {
    const r = newRun(BIOME_1);
    expect(r.garden.mushrooms.map((m) => m.x)).toEqual([8, 14, 20]);
    endLaunch(r, 3, false, 0);
    expect(r.garden.mushrooms.filter((m) => m.wild).length).toBeGreaterThanOrEqual(7);
  });
});

import { deserialize, loadRun, SAVE_KEY, serialize } from '../../src/state/save';

describe('sauvegarde', () => {
  it('aller-retour et refus des données corrompues', () => {
    const r = newRun(BIOME_1);
    endLaunch(r, 25, false, 2);
    const back = deserialize(serialize(r));
    expect(back?.garden.mushrooms).toEqual(r.garden.mushrooms);
    expect(back?.spores).toBe(r.spores);
    expect(deserialize('{')).toBeNull();
    expect(deserialize('{"v":2,"sum":1,"body":"{}"}')).toBeNull();
    const mem = new Map<string, string>([[SAVE_KEY, 'xx']]);
    const st = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    expect(loadRun(st).launches).toBe(0);
    expect(mem.get('boingarden:corrupt')).toBe('xx');
  });
});
