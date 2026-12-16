import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';

interface Ref {
  garden: [number, number, boolean][];
  levels: { battements: number; ressort: number; chapeau: number; tempo: number };
  angleDeciDeg: number;
  powerPermille: number;
  touches: number[];
  events: (string | number)[][];
  /** lance-pierre (vague 4 : vols vers les spéciaux depuis plus loin) */
  sling?: number;
}

const refs: Ref[] = JSON.parse(readFileSync(new URL('../fixtures/vols-python.json', import.meta.url), 'utf8'));

describe('J0-7 : vols identiques au simulateur Python, pas à pas', () => {
  refs.forEach((ref, n) => {
    it(`vol ${n}`, () => {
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
      const ctx = makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, ref.sling ?? 0);
      const s = createFlight(ctx, { angleDeciDeg: ref.angleDeciDeg, powerPermille: ref.powerPermille });
      const got: (string | number)[][] = [];
      const ev: SimEvent[] = [];
      const touches = new Set(ref.touches);
      while (s.phase === 'flying') {
        const tick = s.tick;
        stepFlight(s, ctx, touches.has(tick), ev);
        for (const e of ev) {
          if (e.t === 'flap' || e.t === 'perfectArmed' || e.t === 'tapIgnored') got.push([tick, e.t]);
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
    });
  });
});
