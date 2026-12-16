import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { bounceOnCaps } from '../../src/sim/bounce';
import { applyTouch, createFlight, type FlightState, makeContext, type SimEvent } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';

const garden: Garden = {
  biome: 1,
  nextId: 2,
  mushrooms: [{ id: 1, x: 20, mass: 2, type: 'common', wild: false }],
};
const lo = deriveLoadout({ flaps: 0, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0 });
const ctx = makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0);

/** Un contact sur le chapeau : parfait (P), « bon » armé (G) ou raté (X). */
function contacts(s: FlightState, seq: string): SimEvent[] {
  const ev: SimEvent[] = [];
  for (const c of seq) {
    s.x = 20;
    s.y = ctx.view.h[0] + ctx.view.r[0] + TUNING.seedR - 0.05;
    s.vx = 6;
    s.vy = -8;
    s.perfectArmed = c === 'P';
    s.goodArmed = c === 'G';
    bounceOnCaps(s, ctx, ev);
  }
  return ev;
}

const streaks = (ev: SimEvent[]) => ev.flatMap((e) => (e.t === 'bounce' ? [e.streak] : []));

describe('goutte de rosée (GDD 17.1 point 3)', () => {
  it('gagnée au 4e parfait de suite, une seule à la fois', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    const ev = contacts(s, 'PPPPPPPP');
    expect(ev.filter((e) => e.t === 'dew').length).toBe(1); // au 4e ; au 8e elle est encore là
    expect(s.dew).toBe(1);
  });

  it('un raté après 4 parfaits : la goutte se consomme et la série est gardée, sans monter', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    const ev = contacts(s, 'PPPPXPP');
    expect(streaks(ev)).toEqual([1, 2, 3, 4, 4, 5, 6]);
    const saves = ev.filter((e) => e.t === 'dewSave');
    expect(saves).toEqual([{ t: 'dewSave', streak: 4 }]);
    expect(s.dew).toBe(0);
  });

  it('regagnée après 4 nouveaux parfaits (au 8e)', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    const ev = contacts(s, 'PPPPXPPPPX');
    expect(streaks(ev)).toEqual([1, 2, 3, 4, 4, 5, 6, 7, 8, 8]);
    expect(ev.filter((e) => e.t === 'dew').length).toBe(2);
    expect(ev.filter((e) => e.t === 'dewSave').length).toBe(2);
  });

  it('deux ratés de suite : le 2e casse la série', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    expect(streaks(contacts(s, 'PPPPXXP'))).toEqual([1, 2, 3, 4, 4, 0, 1]);
  });

  it('le palier « bon » passe avant la goutte : elle reste pour plus tard', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    expect(streaks(contacts(s, 'PPPPGX'))).toEqual([1, 2, 3, 4, 4, 4]);
    expect(s.dew).toBe(0);
  });

  it('pas de goutte avant 4 parfaits : un raté casse la série', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    const ev = contacts(s, 'PPPXP');
    expect(streaks(ev)).toEqual([1, 2, 3, 0, 1]);
    expect(ev.some((e) => e.t === 'dew' || e.t === 'dewSave')).toBe(false);
  });

  it('perdue à la fin du lancer', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    contacts(s, 'PPPP');
    expect(s.dew).toBe(1);
    createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 }, s);
    expect(s.dew).toBe(0);
  });
});

describe('goutte de rosée et toucher en retard (revue vague 3)', () => {
  it('juste après un contact sauvé par la goutte : « bon », la goutte est rendue, aucune aile dépensée', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    const ev = contacts(s, 'PPPPX'); // la goutte sauve la série au 5e contact
    expect(ev.some((e) => e.t === 'dewSave')).toBe(true);
    expect(s.dew).toBe(0);
    const flaps = s.flapsLeft;
    s.tick += 3;
    const out: SimEvent[] = [];
    applyTouch(s, ctx, out);
    expect(out).toEqual([{ t: 'good', late: true, streak: 4 }]);
    expect(s.dew).toBe(1);
    expect(s.flapsLeft).toBe(flaps);
    // un 2e toucher : c'est un battement
    const out2: SimEvent[] = [];
    applyTouch(s, ctx, out2);
    expect(out2.map((e) => e.t)).toEqual(['flap']);
  });

  it('bien après le contact : battement, la goutte reste dépensée', () => {
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 650 });
    contacts(s, 'PPPPX');
    s.tick += lo.goodTicks + 1;
    const out: SimEvent[] = [];
    applyTouch(s, ctx, out);
    expect(out.map((e) => e.t)).toEqual(['flap']);
    expect(s.dew).toBe(0);
  });
});
