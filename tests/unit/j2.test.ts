import { describe, expect, it } from 'vitest';
import { fnv1a32 } from '../../src/core/hash';
import { BIOME_1, BIOME_2, inPond } from '../../src/data/biomes';
import { doorDone, endLaunch, newRun, switchBiome } from '../../src/sim/run';
import { decodeSave, serialize } from '../../src/state/save';

describe('J2 — Marais et changement de biome', () => {
  it('mares de la disposition de référence', () => {
    expect(BIOME_2.ponds.length).toBe(19); // 3e tronçon partiel (biomes ×1,21)
    expect(inPond(BIOME_2, 30)).toBe(true);
    expect(inPond(BIOME_2, 40)).toBe(false);
    expect(inPond(BIOME_1, 30)).toBe(false);
  });

  it('la porte du Pré ouvre le Marais, une seule fois', () => {
    const r = newRun(BIOME_1);
    expect(r.unlocked).toBe(1);
    expect(switchBiome(r, 2)).toBe(false);
    const res = endLaunch(r, 240, true, 3);
    expect(res.unlockedNow).toBe(2);
    expect(res.doorGain).toBe(200);
    expect(endLaunch(r, 240, true, 3).unlockedNow).toBe(null);
  });

  it('chaque biome garde son jardin', () => {
    const r = newRun(BIOME_1);
    endLaunch(r, 60, false, 1);
    endLaunch(r, 240, true, 1);
    const pre = r.garden.mushrooms.length;
    expect(switchBiome(r, 2)).toBe(true);
    expect(r.biome.id).toBe(2);
    expect(r.best).toBe(0);
    expect(r.relaysLit).toBe(0);
    expect(r.garden.mushrooms.map((m) => m.x)).toEqual([10, 21, 40, 75, 110]);
    r.firstFusionAt = 1; // pas de fusion garantie au 3e lancer
    // crash dans une mare → nénuphar
    const res = endLaunch(r, 30, false, 0);
    const m = r.garden.mushrooms.find((k) => k.id === res.plant?.mushroomId);
    expect(m?.type).toBe('lily');
    // crash hors mare → champignon ordinaire
    const res2 = endLaunch(r, 85, false, 0);
    expect(r.garden.mushrooms.find((k) => k.id === res2.plant?.mushroomId)?.type).toBe('common');
    expect(switchBiome(r, 1)).toBe(true);
    expect(r.garden.mushrooms.length).toBe(pre);
    expect(doorDone(r, 1)).toBe(true);
    expect(doorDone(r, 2)).toBe(false);
    // M_biome = 2 dans le Marais
    switchBiome(r, 2);
    expect(endLaunch(r, 50, false, 5).baseGain).toBe(33); // ⌊(50 × 290/702 + 10) × 2 × 0,55⌋ (biome ×1,21)
  });

  it('la sauvegarde garde les deux jardins et le biome en cours', () => {
    const r = newRun(BIOME_1);
    endLaunch(r, 50, false, 1);
    endLaunch(r, 240, true, 1);
    switchBiome(r, 2);
    endLaunch(r, 30, false, 0);
    const d = decodeSave(serialize(r));
    expect(d.status).toBe('ok');
    const r2 = d.run;
    expect(r2?.biome.id).toBe(2);
    expect(r2?.unlocked).toBe(2);
    expect(r2?.garden.mushrooms).toEqual(r.garden.mushrooms);
    expect(r2?.others[1]?.garden.mushrooms).toEqual(r.others[1]?.garden.mushrooms);
    expect(r2?.others[1]?.doorReached).toBe(true);
  });

  it('une sauvegarde J1 dont la porte est passée ouvre le Marais', () => {
    const r = newRun(BIOME_1);
    r.doorReached = true;
    const body = JSON.parse(JSON.parse(serialize(r)).body);
    delete body.unlocked;
    delete body.biome;
    delete body.others;
    delete body.biomeLaunches;
    const b = JSON.stringify(body);
    const d = decodeSave(JSON.stringify({ v: 2, rev: 1, sum: fnv1a32(b), body: b }));
    expect(d.run?.unlocked).toBe(2);
    expect(d.run?.biome.id).toBe(1);
  });
});
