import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import {
  comfortHintDue,
  emptyTips,
  flapCoachOn,
  missedPerfect,
  missTipOn,
  perfectCoachOn,
  RING_LEAD_TICKS,
  timingRing,
} from '../../src/render/coach';
import { createFlight, FlightState, predictPath, type SimEvent, stepFlight } from '../../src/sim/flight';
import { flightContextOf, newRun } from '../../src/sim/run';
import { DEFAULT_OPTIONS, decodeSave, serialize } from '../../src/state/save';

describe('indices : anneau de timing du rebond parfait', () => {
  it('l’anneau est doré exactement aux pas où un toucher arme le rebond parfait', () => {
    const run = newRun(BIOME_1);
    for (const tempo of [0, 3]) {
      run.levels = { ...run.levels, tempo };
      const ctx = flightContextOf(run);
      const W = ctx.loadout.perfectWindowTicks;
      let checked = 0;
      for (let p = 450; p <= 1000; p += 50) {
        const s0 = createFlight(ctx, { angleDeciDeg: 450, powerPermille: p });
        const r = predictPath(ctx, s0, 1, 1000, new Float32Array(2));
        if (r.hitMushroomId === null) continue;
        for (let T = Math.max(0, r.landTick - W - RING_LEAD_TICKS - 5); T < r.landTick; T++) {
          // vol sans toucher jusqu'au pas T, puis un toucher
          const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: p });
          const ev: SimEvent[] = [];
          while (s.tick < T) stepFlight(s, ctx, false, ev);
          const before = new FlightState();
          before.copyFrom(s);
          ev.length = 0;
          stepFlight(s, ctx, true, ev);
          const armed = ev.some((e) => e.t === 'perfectArmed');
          expect(timingRing(r.landTick, before.tick, 1, W).gold, `p=${p} T=${T}`).toBe(armed);
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(50);
    }
  });
  it('se resserre pendant l’approche, invisible trop tôt ou sans chapeau', () => {
    expect(timingRing(null, 10, 0, 12).visible).toBe(false);
    expect(timingRing(200, 100, 0, 12).visible).toBe(false);
    const far = timingRing(200, 200 - 12 - RING_LEAD_TICKS, 0, 12);
    const near = timingRing(200, 200 - 14, 0, 12);
    expect(far.visible && near.visible).toBe(true);
    expect(far.k).toBeGreaterThan(near.k);
    expect(near.gold).toBe(false);
    expect(timingRing(200, 190, 0.5, 12)).toEqual({ visible: true, gold: true, k: 0 });
  });
});

describe('indices : apparition et retrait', () => {
  it('rebond parfait : à partir du 2e lancer, retiré après 3 réussites ou 3 affichages', () => {
    const t = emptyTips();
    expect(perfectCoachOn(t, 0)).toBe(false);
    expect(perfectCoachOn(t, 1)).toBe(true);
    expect(perfectCoachOn({ ...t, perfectOk: 3 }, 5)).toBe(false);
    expect(perfectCoachOn({ ...t, perfectSeen: 3 }, 5)).toBe(true);
    expect(perfectCoachOn({ ...t, perfectSeen: 3, perfectOk: 1 }, 5)).toBe(false);
    expect(perfectCoachOn({ ...t, perfectSeen: 8 }, 5)).toBe(false);
  });
  it('battement : seulement après l’achat ; toucher manqué : une fois', () => {
    const t = emptyTips();
    expect(flapCoachOn(t, 0)).toBe(false);
    expect(flapCoachOn(t, 1)).toBe(true);
    expect(flapCoachOn({ ...t, flapOk: 3 }, 1)).toBe(false);
    expect(flapCoachOn({ ...t, flapSeen: 3 }, 1)).toBe(true);
    expect(flapCoachOn({ ...t, flapSeen: 3, flapOk: 1 }, 1)).toBe(false);
    expect(flapCoachOn({ ...t, flapSeen: 8 }, 1)).toBe(false);
    expect(missTipOn(t, 1)).toBe(true);
    expect(missTipOn({ ...t, missSeen: 1 }, 1)).toBe(true);
    expect(missTipOn({ ...t, missSeen: 3 }, 1)).toBe(false);
    expect(missedPerfect(20, null, 12)).toBe(true);
    expect(missedPerfect(200, null, 12)).toBe(false);
    expect(missedPerfect(null, 10, 12)).toBe(true);
    expect(missedPerfect(null, 100, 12)).toBe(false);
  });
  it('compteurs enregistrés avec les options ; absents des anciennes sauvegardes', () => {
    const run = newRun(BIOME_1);
    const tips = { ...emptyTips(), perfectOk: 2, flapSeen: 1 };
    expect(decodeSave(serialize(run, { ...DEFAULT_OPTIONS, tips })).options.tips).toEqual(tips);
    const d = decodeSave(serialize(run, DEFAULT_OPTIONS));
    expect(d.status).toBe('ok');
    expect(d.options.tips).toBeUndefined();
    const bad = serialize(run, { ...DEFAULT_OPTIONS, tips: { ...tips, flapOk: -4 } });
    expect(decodeSave(bad).options.tips?.flapOk).toBe(0);
  });
});

describe('suggestion « Rythme & confort » (M48)', () => {
  it('8 parfaits ratés sur les 10 derniers essais, pas avant 10 essais', () => {
    const miss = (n: number, ok: number) => [...Array(ok).fill(true), ...Array(n).fill(false)];
    expect(comfortHintDue(miss(9, 0))).toBe(false);
    expect(comfortHintDue(miss(8, 2))).toBe(true);
    expect(comfortHintDue(miss(7, 3))).toBe(false);
    // seuls les 10 derniers comptent
    expect(comfortHintDue([...Array(20).fill(false), ...Array(3).fill(true), ...Array(7).fill(false)])).toBe(false);
  });
});
