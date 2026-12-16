import { describe, expect, it } from 'vitest';
import type { UpgradeId } from '../../src/core/types';
import { BIOME_1 } from '../../src/data/biomes';
import { OBJECTIVE_TYPES, OBJECTIVES } from '../../src/data/objectives';
import { TUNING } from '../../src/data/tuning';
import { maxLevel, UPGRADES } from '../../src/data/upgrades';
import { launchGain, nextPrice, offeredUpgrades, tryBuy } from '../../src/sim/economy';
import { createFlight, makeContext, type SimEvent, simulateFlight, stepFlight } from '../../src/sim/flight';
import { createGarden, type Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, type Levels, NO_UPGRADES } from '../../src/sim/loadout';
import {
  drawObjective,
  emptyRecords,
  type LaunchMeasures,
  newObjectivesState,
  type ObjectiveEnv,
  objectiveThreshold,
  roundHalfEven,
  settleObjectives,
  updateRecords,
} from '../../src/sim/objectives';
import { buy, endLaunch, newRun } from '../../src/sim/run';

const lv = (o: Partial<Levels>): Levels => ({ ...NO_UPGRADES, ...o });
const garden = (...ms: Array<[number, number]>): Garden => {
  const g = createGarden(1);
  for (const [x, mass] of ms) g.mushrooms.push({ id: g.nextId++, x, mass, type: 'common', wild: false });
  return g;
};
const ctxFor = (g: Garden, levels: Levels, biome = { ...BIOME_1, bubbles: [] as { x: number; y: number }[] }) => {
  const lo = deriveLoadout(levels);
  return makeContext(TUNING, biome, buildGardenView(g, lo), lo, 0);
};

describe('économie (GDD 6.1, 6.2)', () => {
  it('prix niveau par niveau et totaux', () => {
    const table: Record<UpgradeId, number[]> = {
      flaps: [75, 375, 750, 1125, 1950, 2700, 3900, 5400],
      tempo: [125, 275, 475, 650, 1075, 1450, 2025, 2775],
      spring: [110, 250, 625, 1075, 1625],
      wideCap: [190, 375, 625, 875, 1125, 1375, 1625, 1875, 2550, 2875, 3300, 3875, 4500, 5250, 6000, 6875],
      dive: [1125, 2375, 3750],
      stride: [325, 750, 1375, 2250, 3375, 4750],
    };
    const totals: Record<UpgradeId, number> = {
      flaps: 16275,
      tempo: 8850,
      spring: 3685,
      wideCap: 43290,
      dive: 7250,
      stride: 12825,
    };
    let sum = 0;
    let levels = 0;
    for (const id of Object.keys(table) as UpgradeId[]) {
      expect(UPGRADES[id].prices).toEqual(table[id]);
      expect(UPGRADES[id].prices.reduce((a, b) => a + b, 0)).toBe(totals[id]);
      sum += totals[id];
      levels += maxLevel(id);
      for (let k = 0; k < table[id].length; k++) expect(nextPrice(lv({ [id]: k }), id)).toBe(table[id][k]);
      expect(nextPrice(lv({ [id]: maxLevel(id) }), id)).toBeNull();
    }
    expect(sum).toBe(92175);
    expect(levels).toBe(46);
  });
  it('tout acheter coûte 92 175 spores ; le plongeon attend le Marais', () => {
    const r = newRun(BIOME_1);
    r.spores = 100000;
    let spent = 0;
    for (const id of ['flaps', 'tempo', 'spring', 'wideCap', 'stride', 'dive'] as UpgradeId[]) {
      if (id === 'dive') {
        expect(buy(r, 'dive')).toMatchObject({ ok: false, reason: 'locked' });
        r.unlocked = 2;
      }
      for (;;) {
        const o = buy(r, id);
        if (!o.ok) {
          expect(o.reason).toBe('maxed');
          break;
        }
        spent += o.price;
      }
    }
    expect(spent).toBe(92175);
    expect(r.spores).toBe(100000 - 92175);
    expect(r.levels).toEqual({ flaps: 8, tempo: 8, spring: 5, wideCap: 16, dive: 3, stride: 6 });
  });
  it('gain d’un lancer', () => {
    // (distance ramenée à la longueur d'origine + 2 par rebond) × multiplicateur × gainK (0,55)
    expect(launchGain(25.7, 2, { length: 235, gainLength: 235, multiplier: 1 })).toBe(16);
    expect(launchGain(25.7, 2, { length: 235, gainLength: 235, multiplier: 2 })).toBe(32);
    expect(launchGain(25.7, 2, { length: 470, gainLength: 235, multiplier: 1 })).toBe(9);
  });
  it('achat : aile d’abord, refus si spores insuffisantes ou niveau max', () => {
    expect(offeredUpgrades(NO_UPGRADES)).toEqual(['flaps']);
    expect(tryBuy(1000, NO_UPGRADES, 'tempo')).toMatchObject({ ok: false, reason: 'locked' });
    expect(tryBuy(74, NO_UPGRADES, 'flaps')).toMatchObject({ ok: false, reason: 'notEnough' });
    expect(tryBuy(75, NO_UPGRADES, 'flaps')).toMatchObject({ ok: true, spores: 0, level: 1 });
    expect(tryBuy(1e6, lv({ flaps: 1, spring: 5 }), 'spring')).toMatchObject({ ok: false, reason: 'maxed' });
    const r = newRun(BIOME_1);
    r.spores = 100;
    expect(buy(r, 'flaps', 42000).ok).toBe(true);
    expect(r.spores).toBe(25);
    expect(r.levels.flaps).toBe(1);
    expect(r.metrics.firstPurchase).toEqual({ launch: 0, ms: 42000 });
    expect(buy(r, 'flaps').ok).toBe(false);
    expect(r.spores).toBe(25);
  });
});

/** Tick du premier rebond d'un vol sans toucher. */
function firstBounceTick(ctx: ReturnType<typeof ctxFor>, input = { angleDeciDeg: 450, powerPermille: 700 }) {
  const s = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  while (s.phase === 'flying' && s.bounces === 0) stepFlight(s, ctx, false, ev);
  return s.bounces ? s.tick : -1;
}

describe('équipement (GDD 6.2)', () => {
  it('Battements : stock = niveau, plafond = niveau + 1', () => {
    for (const n of [0, 3, 8]) {
      const s = createFlight(ctxFor(garden(), lv({ flaps: n })), { angleDeciDeg: 450, powerPermille: 500 });
      expect(s.flapsLeft).toBe(n);
      expect(s.flapCap).toBe(n + 1);
    }
  });
  it('Tempo : fenêtre 0,10 s + 0,015 s par niveau ; un toucher tôt n’arme qu’avec Tempo', () => {
    expect(deriveLoadout(lv({})).perfectWindowTicks).toBe(12);
    expect(deriveLoadout(lv({ tempo: 8 })).perfectWindowTicks).toBe(26);
    expect(deriveLoadout(lv({ tempo: 8 })).perfectGain).toBeCloseTo(1.55, 12);
    expect(deriveLoadout(lv({ tempo: 8 })).capPerStreak).toBe(6);
    const g = garden([10, 1]);
    const tb = firstBounceTick(ctxFor(g, lv({})));
    expect(tb).toBeGreaterThan(30);
    const armedWith = (tempo: number) => {
      const ctx = ctxFor(g, lv({ tempo }));
      const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 700 });
      const ev: SimEvent[] = [];
      while (s.tick < tb - 20) stepFlight(s, ctx, false, ev);
      stepFlight(s, ctx, true, ev);
      return ev.some((e) => e.t === 'perfectArmed');
    };
    expect(armedWith(0)).toBe(false);
    expect(armedWith(8)).toBe(true);
  });
  it('Ressort : V_min +1 m/s par niveau', () => {
    const g = garden([10, 1], [30, 5]);
    const v0 = buildGardenView(g, deriveLoadout(lv({})));
    const v3 = buildGardenView(g, deriveLoadout(lv({ spring: 3 })));
    expect(v0.vMin[0]).toBe(13);
    expect(v3.vMin[0]).toBe(16);
    expect(v3.vMin[1]).toBe(17.5 + 3);
  });
  it('Chapeau large : +6 % par niveau, borné par les voisins', () => {
    const g = garden([10, 1], [40, 1], [42.9, 1]);
    const v = buildGardenView(g, deriveLoadout(lv({ wideCap: 16 })));
    expect(v.r[0]).toBeCloseTo(1.2 * 1.96, 12);
    expect(v.r[1]).toBeCloseTo(1.2 * (2.9 / 2.4), 12);
    expect(v.r[1] + v.r[2]).toBeLessThanOrEqual(2.9 + 1e-12);
    const v0 = buildGardenView(g, deriveLoadout(lv({})));
    expect(v0.r[0]).toBe(1.2);
  });
});

describe('règle du Pré : bulles', () => {
  // points du vol (45°, 50 %) sans obstacle
  const probe = (ticks: number[]) => {
    const ctx = ctxFor(garden(), lv({}));
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 500 });
    const ev: SimEvent[] = [];
    const pts: { x: number; y: number }[] = [];
    while (s.phase === 'flying') {
      stepFlight(s, ctx, false, ev);
      if (ticks.includes(s.tick)) pts.push({ x: s.x, y: s.y });
    }
    return pts;
  };
  const fly = (bubbles: { x: number; y: number }[], flaps: number) => {
    const ctx = ctxFor(garden(), lv({ flaps }), { ...BIOME_1, bubbles });
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 500 });
    const ev: SimEvent[] = [];
    const all: SimEvent[] = [];
    while (s.phase === 'flying') {
      stepFlight(s, ctx, false, ev);
      all.push(...ev);
      ev.length = 0;
    }
    return { s, bubbleEvents: all.filter((e) => e.t === 'bubble').length };
  };
  it('disposition de référence : 8 bulles', () => {
    expect(BIOME_1.bubbles.length).toBe(19); // 8 par tronçon d'origine, biome doublé puis ×1,21 (3 de plus)
  });
  it('une bulle = +1 battement, une seule fois par vol', () => {
    const [p] = probe([30]);
    const { s, bubbleEvents } = fly([p], 0);
    expect(bubbleEvents).toBe(1);
    expect(s.flapsLeft).toBe(1);
    expect(
      simulateFlight(
        ctxFor(garden(), lv({}), { ...BIOME_1, bubbles: [p] }),
        { angleDeciDeg: 450, powerPermille: 500 },
        [],
      ).bubbles,
    ).toBe(1);
  });
  it('stock plafonné à maximum + 1', () => {
    const [a, b] = probe([20, 80]);
    const { s, bubbleEvents } = fly([a, b], 1);
    expect(bubbleEvents).toBe(2);
    expect(s.flapsLeft).toBe(2);
  });
});

describe('porte (GDD 6.1, 4.2)', () => {
  it('+200 × M une seule fois, rien planté, aucun objectif validé', () => {
    const r = newRun(BIOME_1);
    const objs = JSON.stringify(r.objectives);
    const res = endLaunch(r, 570, true, 4, { nowMs: 5000 });
    expect(res.x).toBe(569);
    expect(res.plant).toBeNull();
    expect(res.baseGain).toBe(133); // ⌊(569 × 235/569 + 8) × 0,55⌋
    expect(res.doorGain).toBe(200); // bonus de porte non réduit
    expect(res.gain).toBe(333);
    expect(res.completed).toEqual([]);
    expect(JSON.stringify(r.objectives)).toBe(objs);
    expect(r.garden.mushrooms.every((m) => m.wild)).toBe(true);
    expect(r.metrics.door).toEqual({ launch: 1, ms: 5000 });
    expect(r.doorReached).toBe(true);
    const res2 = endLaunch(r, 569, true, 0);
    expect(res2.doorGain).toBe(0);
    expect(res2.gain).toBe(129);
  });
});

const env = (o: Partial<ObjectiveEnv> = {}, rec: Partial<ReturnType<typeof emptyRecords>> = {}): ObjectiveEnv => ({
  biome: 1,
  length: 235,
  bubbleCount: 8,
  windCount: 0,
  vaultCount: 0,
  ownCount: 0,
  bestTier: 0,
  lilyCount: 0,
  ...o,
  records: { ...emptyRecords(), ...rec },
});
const meas = (o: Partial<LaunchMeasures> = {}): LaunchMeasures => ({
  distance: 0,
  bounces: 0,
  perfects: 0,
  bubbles: 0,
  wind: 0,
  vault: 0,
  ticks: 0,
  ...o,
});

describe('objectifs (GDD 9.1)', () => {
  it('9 types en données, récompenses', () => {
    expect(OBJECTIVE_TYPES).toHaveLength(9);
    expect(OBJECTIVES.tier.reward).toBe(40);
    expect(OBJECTIVES.bubbles.reward).toBe(30);
    expect(OBJECTIVES.distance.reward).toBe(20);
  });
  it('seuils relatifs au record', () => {
    expect(objectiveThreshold('distance', env())).toBe(30);
    expect(objectiveThreshold('distance', env({}, { distance: 47 }))).toBe(60);
    expect(objectiveThreshold('distance', env({}, { distance: 232 }))).toBe(235);
    expect(objectiveThreshold('distance', env({}, { distance: 234 }))).toBeNull();
    expect(objectiveThreshold('bounces', env({}, { bounces: 2 }))).toBe(3);
    expect(objectiveThreshold('bounces', env({}, { bounces: 6 }))).toBe(4); // 4,5 → 4 (arrondi au pair, comme le simulateur)
    expect(objectiveThreshold('bounces', env({}, { bounces: 10 }))).toBe(8);
    expect(objectiveThreshold('perfects', env())).toBe(1);
    expect(objectiveThreshold('perfects', env({}, { perfects: 3 }))).toBe(2);
    expect(objectiveThreshold('garden', env({ ownCount: 4 }))).toBe(7);
    expect(objectiveThreshold('tier', env())).toBe(2);
    expect(objectiveThreshold('tier', env({ bestTier: 2 }))).toBe(3);
    expect(objectiveThreshold('tier', env({ bestTier: 3 }))).toBeNull();
    expect(objectiveThreshold('bubbles', env({}, { bubbles: 7 }))).toBe(8);
    expect(objectiveThreshold('bubbles', env({}, { bubbles: 8 }))).toBeNull();
    expect(roundHalfEven(2.5)).toBe(2);
    expect(roundHalfEven(7.5)).toBe(8);
  });
  it('tirage dans l’ordre fixe, type du biome = Bulles au Pré', () => {
    const r = newRun(BIOME_1);
    expect(r.objectives.active).toEqual([
      { type: 'distance', target: 30, age: 0 },
      { type: 'bounces', target: 3, age: 0 },
      { type: 'garden', target: 3, age: 0 },
    ]);
    const st = newObjectivesState();
    const types = [];
    for (let k = 0; k < 6; k++) {
      const a = drawObjective(st, env());
      types.push(a?.type);
      st.active = [a];
    }
    expect(types).toEqual(['distance', 'bounces', 'garden', 'perfects', 'bubbles', 'tier']);
  });
  it('rempli : récompense × M, remplacé par le suivant de l’ordre', () => {
    const st = newObjectivesState();
    const e = env();
    for (let j = 0; j < 3; j++) st.active[j] = drawObjective(st, e);
    const o = settleObjectives(st, e, meas({ bounces: 3 }), 2, false);
    expect(o.reward).toBe(22); // ⌊20 × 2 × 0,55⌋
    expect(o.completed).toEqual([{ slot: 1, type: 'bounces', target: 3, reward: 22 }]);
    expect(st.active.map((a) => a?.type)).toEqual(['distance', 'perfects', 'garden']);
    expect(st.active[0]?.age).toBe(1);
  });
  it('bloqué 10 lancers → remplacé ; le type ne revient pas avant le biome suivant (sauf Distance et Jardin)', () => {
    const st = newObjectivesState();
    const e = env();
    for (let j = 0; j < 3; j++) st.active[j] = drawObjective(st, e);
    for (let k = 0; k < 9; k++) expect(settleObjectives(st, e, meas(), 1, false).replaced).toEqual([]);
    const o = settleObjectives(st, e, meas(), 1, false);
    expect(o.replaced.map((x) => x.type)).toEqual(['distance', 'bounces', 'garden']);
    expect(st.excluded).toEqual(['bounces']);
    expect(st.active.map((a) => a?.type)).toEqual(['perfects', 'bubbles', 'tier']);
    for (let k = 0; k < 10; k++) settleObjectives(st, e, meas(), 1, false);
    expect(st.excluded).toEqual(['bounces', 'perfects', 'bubbles', 'tier']);
    expect(st.active.map((a) => a?.type)).toEqual(['distance', 'garden', undefined]);
  });
  it('le lancer de la porte ne valide pas d’objectif', () => {
    const st = newObjectivesState();
    const e = env();
    for (let j = 0; j < 3; j++) st.active[j] = drawObjective(st, e);
    const o = settleObjectives(st, e, meas({ distance: 235, bounces: 9 }), 1, true);
    expect(o.reward).toBe(0);
    expect(st.active.every((a) => a?.age === 0)).toBe(true);
  });
  it('records du biome', () => {
    const rec = emptyRecords();
    expect(updateRecords(rec, meas({ distance: 30, bounces: 2, ticks: 600 }))).toEqual([
      'distance',
      'bounces',
      'flightTicks',
    ]);
    expect(updateRecords(rec, meas({ distance: 30.3, bounces: 2, perfects: 1, bubbles: 1 }))).toEqual([
      'perfects',
      'bubbles',
    ]);
    expect(rec.distance).toBe(30.3);
  });
  it('partie : objectif rempli ajouté au gain, mesures de première fois', () => {
    const r = newRun(BIOME_1);
    const res = endLaunch(r, 31, false, 3, { perfects: 1, ticks: 500, nowMs: 4000 });
    expect(res.completed.map((c) => c.type)).toEqual(['distance', 'bounces']);
    expect(res.objectiveGain).toBe(22);
    expect(res.gain).toBe(10 + 22); // M59 : biome ×1,15, distance comptée sur L0
    expect(r.spores).toBe(32);
    expect(res.recordsBeaten).toContain('distance');
    expect(r.records[1].bounces).toBe(3);
    expect(r.metrics.firstCrash).toEqual({ launch: 1, ms: 4000 });
    expect(r.metrics.firstMushroom).toEqual({ launch: 1, ms: 4000 });
    expect(r.metrics.firstFlightTicks).toBe(500);
    endLaunch(r, 145, false, 0, { nowMs: 9000 }); // 1er relais à L/4 = 142 m
    expect(r.metrics.relay).toEqual({ launch: 2, ms: 9000 });
  });
});
