import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BiomeId } from '../../src/core/types';
import { biomeOf } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';

/** Livraison 3 : vols pas à pas avec le plongeon (niveaux 1 à 3), dans les 4 biomes. */
interface Ref {
  biome: BiomeId;
  sling: number;
  garden: [number, number, boolean, number][];
  levels: { battements: number; ressort: number; chapeau: number; tempo: number; plongeon: number };
  angleDeciDeg: number;
  powerPermille: number;
  touches: number[];
  events: (string | number)[][];
  flapsLeft: number;
  dives: number;
}

const refs: Ref[] = JSON.parse(readFileSync(new URL('../fixtures/plongeon-python.json', import.meta.url), 'utf8'));

describe('livraison 3 : plongeon identique au simulateur Python, pas à pas', () => {
  it('chaque biome a des vols de référence avec plongeon', () => {
    for (const id of [1, 2, 3, 4]) expect(refs.some((r) => r.biome === id && r.dives > 0)).toBe(true);
  });
  refs.forEach((ref, n) => {
    it(`vol ${n} (biome ${ref.biome}, depuis ${ref.sling.toFixed(1)} m)`, () => {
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
        dive: ref.levels.plongeon,
        stride: (ref.levels as { foulee?: number }).foulee ?? 0,
        tempo: ref.levels.tempo,
      });
      const b = biomeOf(ref.biome);
      const ctx = makeContext(TUNING, b, buildGardenView(garden, lo, b.gainLength), lo, ref.sling);
      const s = createFlight(ctx, { angleDeciDeg: ref.angleDeciDeg, powerPermille: ref.powerPermille });
      const got: (string | number)[][] = [];
      const ev: SimEvent[] = [];
      const touches = new Set(ref.touches);
      while (s.phase === 'flying') {
        const tick = s.tick;
        stepFlight(s, ctx, touches.has(tick), ev);
        for (const e of ev) {
          if (e.t === 'flap' || e.t === 'dive' || e.t === 'perfectArmed' || e.t === 'tapIgnored') got.push([tick, e.t]);
          else if (e.t === 'dew' || e.t === 'dewSave') got.push([s.tick, e.t]);
          else if (e.t === 'good') got.push([tick, 'good', e.late ? 1 : 0, e.streak]);
          else if (e.t === 'bounce') got.push([s.tick, 'bounce', s.x, s.y, s.vx, s.vy, e.streak]);
          else if (e.t === 'crash' || e.t === 'door') got.push([s.tick, e.t, s.x, s.y]);
        }
        ev.length = 0;
      }
      expect(got.map((e) => `${e[0]} ${e[1]}`)).toEqual(ref.events.map((e) => `${e[0]} ${e[1]}`));
      got.forEach((e, i) => {
        for (let k = 2; k < e.length; k++)
          expect(Math.abs((e[k] as number) - (ref.events[i][k] as number))).toBeLessThan(1e-6);
      });
      expect(s.flapsLeft).toBe(ref.flapsLeft);
      expect(s.dives).toBe(ref.dives);
    });
  });
});
