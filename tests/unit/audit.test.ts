import { describe, expect, it } from 'vitest';
import { BIOME_1, BIOME_3, BIOME_4 } from '../../src/data/biomes';
import { DAILY_LAUNCHES, parseDaily } from '../../src/sim/daily';
import { createGarden, plantAt } from '../../src/sim/garden';
import { newRun, objectiveEnv } from '../../src/sim/run';

/** Corrections de l'audit du 15/12/2026. */
describe('audit J2-J7', () => {
  it('objectifs : après le relais, seuls vent, passages et bulles devant le lance-pierre comptent', () => {
    const r3 = newRun(BIOME_3);
    expect(objectiveEnv(r3).windCount).toBe(10);
    r3.relaysLit = 1; // 1er relais : 2 zones devant + 4 du second tronçon + 2 du 3e (biomes ×1,21)
    expect(objectiveEnv(r3).windCount).toBe(8);
    r3.relaysLit = 3;
    expect(objectiveEnv(r3).windCount).toBe(3); // biomes ×1,21 : une zone de plus après le 3e relais
    const r4 = newRun(BIOME_4);
    r4.relaysLit = 3;
    expect(objectiveEnv(r4).vaultCount).toBe(1);
    const r1 = newRun(BIOME_1);
    const all = objectiveEnv(r1).bubbleCount;
    r1.relaysLit = 1;
    expect(objectiveEnv(r1).bubbleCount).toBeLessThan(all);
  });

  it('plantation à côté d’un champignon plein : jamais au-delà du biome', () => {
    const g = createGarden(1);
    g.mushrooms.push({ id: 1, x: 233, mass: 64, type: 'common', wild: false });
    g.nextId = 2;
    const res = plantAt(g, 234, { slingX: 117.5, relays: [117.5], length: 235, forceFusion: false });
    expect(res.x).toBeLessThanOrEqual(235);
    for (const m of g.mushrooms) expect(m.x).toBeLessThanOrEqual(235);
  });

  it('jour : un compteur d’essais trop grand est borné, jamais remis à zéro', () => {
    const st = parseDaily(JSON.stringify({ dateKey: 20261215, used: 6, best: 50, garden: [], history: [] }));
    expect(st.used).toBe(DAILY_LAUNCHES);
  });
});
