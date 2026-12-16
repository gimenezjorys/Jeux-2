import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BiomeId } from '../../src/core/types';
import { BIOME_1, biomeOf } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { generateDaily } from '../../src/sim/daily';
import {
  createFlight,
  FlightState,
  makeContext,
  type SimEvent,
  simulateFlight,
  stepFlight,
} from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { endLaunch, flightContextOf, newRun } from '../../src/sim/run';
import { biomeSkySeed, buildSky, EMPTY_SKY, skyGain } from '../../src/sim/sky';

interface CielRef {
  biome: BiomeId;
  x0: number;
  garden: [number, number, boolean, number][];
  levels: { battements: number; ressort: number; chapeau: number; tempo: number };
  sky: number[][];
  flights: [number, number, number, number, number, number][];
}

const refs: CielRef[] = JSON.parse(readFileSync(new URL('../fixtures/ciel-python.json', import.meta.url), 'utf8'));

function setup(ref: CielRef) {
  const garden: Garden = {
    biome: ref.biome,
    nextId: ref.garden.length + 1,
    mushrooms: ref.garden.map(([x, mass, wild, lily], i) => ({
      id: i + 1,
      x,
      mass,
      type: lily ? 'lily' : 'common',
      wild,
    })),
  };
  const lo = deriveLoadout({
    flaps: ref.levels.battements,
    spring: ref.levels.ressort,
    wideCap: ref.levels.chapeau,
    dive: (ref.levels as { plongeon?: number }).plongeon ?? 0,
    stride: (ref.levels as { foulee?: number }).foulee ?? 0,
    tempo: ref.levels.tempo,
  });
  const biome = biomeOf(ref.biome);
  const view = buildGardenView(garden, lo);
  const sky = buildSky(TUNING, biome, view, biomeSkySeed(ref.biome), ref.x0);
  return { lo, biome, view, sky };
}

describe('ciel habité : même placement et mêmes ramassages que le simulateur Python', () => {
  refs.forEach((ref, n) => {
    it(`ciel ${n} (biome ${ref.biome})`, () => {
      const { lo, biome, view, sky } = setup(ref);
      expect(sky.n).toBe(ref.sky[0].length);
      for (let i = 0; i < sky.n; i++) {
        expect(Math.abs(sky.x[i] - ref.sky[0][i])).toBeLessThan(1e-9);
        expect(Math.abs(sky.y[i] - ref.sky[1][i])).toBeLessThan(1e-9);
        expect(sky.kind[i]).toBe(ref.sky[3][i]);
        expect(sky.arc[i]).toBe(ref.sky[4][i]);
        expect(sky.step[i]).toBe(ref.sky[5][i]);
      }
      const ctx = makeContext(TUNING, biome, view, lo, ref.x0, sky);
      for (const [deci, permille, puffs, golden, xEnd, ticks] of ref.flights) {
        const o = simulateFlight(ctx, { angleDeciDeg: deci, powerPermille: permille }, []);
        expect([o.puffs, o.golden]).toEqual([puffs, golden]);
        // même vol, pas à pas, dans les 4 biomes (vent, mares, voûte)
        expect(o.ticks).toBe(ticks);
        expect(Math.abs(o.x - xEnd)).toBeLessThan(1e-6);
      }
    });
  });
});

describe('ciel habité : règles', () => {
  it('placement déterministe : même jardin, même graine → même ciel ; autre graine → autre ciel', () => {
    const r = newRun(BIOME_1);
    const a = flightContextOf(r).sky;
    const b = flightContextOf(r).sky;
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(Array.from(a.y)).toEqual(Array.from(b.y));
    const lo = deriveLoadout(NO_UPGRADES);
    const c = buildSky(TUNING, BIOME_1, buildGardenView(r.garden, lo), biomeSkySeed(1) ^ 0x55555555, 0);
    expect(Array.from(c.x)).not.toEqual(Array.from(a.x));
  });

  it('arcs de 6 à 10 bouffées ; spores dorées hautes, au plus 2 par 100 m', () => {
    // quelle que soit la graine : deux écarts moins la variation maximale
    expect(2 * TUNING.skyGoldEvery - TUNING.skyGoldJitter).toBeGreaterThanOrEqual(100);
    for (const id of [1, 2, 3, 4] as BiomeId[]) {
      const b = biomeOf(id);
      const r = newRun(b);
      // jardin régulier : un chapeau tous les 9 m
      r.garden.mushrooms = Array.from({ length: Math.floor((b.length - 20) / 9) }, (_, i) => ({
        id: i + 1,
        x: 8 + 9 * i,
        mass: 1 + (i % 3),
        type: 'common' as const,
        wild: false,
      }));
      const sky = flightContextOf(r).sky;
      const perArc = new Map<number, number>();
      let gold = 0;
      for (let i = 0; i < sky.n; i++) {
        if (sky.kind[i]) {
          gold++;
          if (id === 4) expect(sky.y[i]).toBeGreaterThanOrEqual(6.9);
          else if (id === 3) expect(sky.y[i]).toBeGreaterThan(TUNING.windY + 1.5);
          else expect(sky.y[i]).toBeGreaterThanOrEqual(9);
        } else perArc.set(sky.arc[i], (perArc.get(sky.arc[i]) ?? 0) + 1);
      }
      expect(perArc.size).toBeGreaterThanOrEqual(2);
      for (const c of perArc.values()) {
        expect(c).toBeGreaterThanOrEqual(6);
        expect(c).toBeLessThanOrEqual(10);
      }
      expect(gold).toBeGreaterThan(0);
      expect(gold).toBeLessThanOrEqual((2 * b.length) / 100);
      // au plus 2 dans toute fenêtre de 100 m
      const gx = Array.from({ length: sky.n }, (_, i) => i)
        .filter((i) => sky.kind[i])
        .map((i) => sky.x[i]);
      for (let i = 0; i + 2 < gx.length; i++) expect(gx[i + 2] - gx[i]).toBeGreaterThanOrEqual(100);
    }
  });

  it('le Jour a son propre ciel, le même pour tous ce jour-là', () => {
    const d1 = generateDaily(20261216);
    const d2 = generateDaily(20261216);
    expect(d1.biome.skySeed).toBe(d2.biome.skySeed);
    expect(d1.biome.skySeed).not.toBe(generateDaily(20261217).biome.skySeed);
  });

  it('une bouffée traversée rapporte une fois par lancer, sans changer le vol', () => {
    const r = newRun(BIOME_1);
    const c0 = flightContextOf(r);
    const ctx = makeContext(TUNING, c0.biome, c0.view, c0.loadout, c0.slingX, EMPTY_SKY);
    // place une bouffée exactement sur la trajectoire d'un tir, puis la traverse
    const input = { angleDeciDeg: 450, powerPermille: 700 };
    const s = createFlight(ctx, input);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 40; i++) stepFlight(s, ctx, false, ev);
    const sky = {
      ...EMPTY_SKY,
      n: 2,
      x: new Float64Array([s.x, s.x + 0.01]),
      y: new Float64Array([s.y, s.y]),
      r2: new Float64Array([0.85 * 0.85, 0.85 * 0.85]),
      kind: new Uint8Array([0, 0]),
      arc: new Int16Array([0, 0]),
      step: new Uint8Array([0, 1]),
      maxR: 0.85,
    };
    const withSky = makeContext(TUNING, ctx.biome, ctx.view, ctx.loadout, ctx.slingX, sky);
    const a = simulateFlight(withSky, input, []);
    const b = simulateFlight(ctx, input, []);
    expect(a.puffs).toBe(2);
    expect(b.puffs).toBe(0);
    expect(a.stateHash).toBe(b.stateHash);
    // ramassage unique : chaque élément ne donne qu'un événement
    const f = createFlight(withSky, input, new FlightState());
    const got: SimEvent[] = [];
    while (f.phase === 'flying') stepFlight(f, withSky, false, got);
    expect(got.filter((e) => e.t === 'spore').length).toBe(2);
  });

  it("arc allumé (16/12) : un parfait sur son départ agrandit le ramassage, l'arc complet rapporte un bonus", () => {
    const r = newRun(BIOME_1);
    const c0 = flightContextOf(r);
    let input = { angleDeciDeg: 450, powerPermille: 800 };
    // vol de référence, parfait armé en permanence : où a lieu le premier rebond, où finit le vol
    const run = (sky: typeof EMPTY_SKY, armed: boolean) => {
      const ctx = makeContext(TUNING, c0.biome, c0.view, c0.loadout, c0.slingX, sky);
      const s = createFlight(ctx, input);
      const ev: SimEvent[] = [];
      let bounceX = -1;
      const path: [number, number][] = [];
      while (s.phase === 'flying') {
        if (armed && !s.perfectArmed) s.perfectArmed = true;
        stepFlight(s, ctx, false, ev);
        if (bounceX < 0 && s.bounces > 0) bounceX = s.x;
        path.push([s.x, s.y]);
      }
      return { s, ev, bounceX, path };
    };
    let ref = run(EMPTY_SKY, true);
    // un tir qui rebondit au moins une fois et vole encore 6 m après
    for (let p = 500; p <= 1000 && !(ref.bounceX > 0 && ref.s.x - ref.bounceX > 6); p += 50) {
      input = { angleDeciDeg: 350, powerPermille: p };
      ref = run(EMPTY_SKY, true);
    }
    expect(ref.bounceX).toBeGreaterThan(0);
    expect(ref.s.x - ref.bounceX).toBeGreaterThan(6);
    // 3 bouffées 1,2 m au-dessus de la trajectoire, entre le premier rebond et la chute : hors du rayon normal
    // (0,85 m), dans le rayon d'un arc allumé (0,85 + 0,8 m) ; tous les chapeaux lancent l'arc 0
    const xs = [1, 2, 3].map((k) => ref.bounceX + ((ref.s.x - ref.bounceX) * k) / 4);
    const yAt = (x: number) => {
      const after = ref.path.filter(([px]) => px > ref.bounceX);
      return after.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
    };
    const sky = {
      ...EMPTY_SKY,
      n: 3,
      x: new Float64Array(xs),
      y: new Float64Array(xs.map((x) => yAt(x) + 1.2)),
      r2: new Float64Array([0.85 * 0.85, 0.85 * 0.85, 0.85 * 0.85]),
      kind: new Uint8Array([0, 0, 0]),
      arc: new Int16Array([0, 0, 0]),
      step: new Uint8Array([0, 1, 2]),
      maxR: 0.85,
      arcN: new Uint8Array([3]),
      capArc: new Int16Array(c0.view.x.length).fill(0),
    };
    const a = run(sky, true);
    expect(a.ev.filter((e) => e.t === 'arcLock').length).toBe(1);
    expect(a.ev.filter((e) => e.t === 'spore' && e.magnet).length).toBe(3);
    expect(a.ev.filter((e) => e.t === 'arcDone').length).toBe(1);
    expect(a.s.puffs).toBe(3 + TUNING.skyArcBonus);
    expect(a.s.x).toBe(ref.s.x); // l'arc allumé ne touche jamais à la physique
    // sans parfait : rayon normal, rien n'est pris
    const b = run(sky, false);
    expect(b.s.puffs).toBe(0);
    expect(b.ev.some((e) => e.t === 'arcLock')).toBe(false);
    // retour joueur du 16/12 : plus de ramassage d'office, une bouffée loin de la trajectoire reste en l'air
    const far = run({ ...sky, y: new Float64Array([40, 40, 40]) }, true);
    expect(far.ev.filter((e) => e.t === 'arcLock').length).toBe(1);
    expect(far.s.puffs).toBe(0);
  });

  it('gain du ciel compté dans le gain du lancer (1 × M par bouffée, 25 × M par dorée)', () => {
    expect(skyGain(TUNING, 3, 1, 2)).toBe((3 + 25) * 2);
    const r = newRun(BIOME_1);
    const res = endLaunch(r, 30, false, 2, { puffs: 4, golden: 1 });
    expect(res.skyGain).toBe(15); // ⌊29 × gainK⌋
    expect(res.gain).toBe(res.baseGain + 15 + res.doorGain + res.objectiveGain);
  });
});
