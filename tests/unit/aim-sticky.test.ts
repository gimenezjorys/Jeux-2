import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { aimAssistPick } from '../../src/sim/aimAssist';
import { makeContext } from '../../src/sim/flight';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { newRun } from '../../src/sim/run';

/** Retour joueur du 16/12 : la trajectoire aidée tremblait entre deux chapeaux quand le doigt bougeait à peine. */
describe('aide à la visée : chapeau gardé', () => {
  const lo = deriveLoadout(NO_UPGRADES);
  const c = makeContext(TUNING, BIOME_1, buildGardenView(newRun(BIOME_1).garden, lo), lo, 0);
  // va-et-vient du doigt : la puissance monte puis redescend, pour plusieurs angles
  const sweep = (sticky: boolean, angle: number) => {
    let keep: number | null = null;
    const caps: number[] = [];
    const ps: number[] = [];
    for (let p = 400; p <= 900; p += 2) ps.push(p);
    for (let p = 900; p >= 400; p -= 2) ps.push(p);
    for (const p of ps) {
      const r = aimAssistPick(c, { angleDeciDeg: angle, powerPermille: p }, sticky ? keep : null);
      keep = r.cap;
      if (r.cap !== null && caps[caps.length - 1] !== r.cap) caps.push(r.cap);
    }
    // aller-retour A → B → A rapprochés : c'est le tremblement
    let flips = 0;
    for (let i = 2; i < caps.length; i++) if (caps[i] === caps[i - 2]) flips++;
    return { changes: caps.length, flips };
  };
  it('moins de changements de chapeau, jamais plus qu’avant', () => {
    let a = 0;
    let b = 0;
    for (const angle of [350, 400, 450, 500, 550]) {
      const free = sweep(false, angle);
      const kept = sweep(true, angle);
      expect(kept.changes).toBeLessThanOrEqual(free.changes);
      a += free.changes;
      b += kept.changes;
    }
    expect(b).toBeLessThan(a);
  });
  it('sans chapeau gardé : même résultat que l’aide d’origine', () => {
    const r = aimAssistPick(c, { angleDeciDeg: 450, powerPermille: 600 });
    const k = aimAssistPick(c, { angleDeciDeg: 450, powerPermille: 600 }, r.cap);
    expect(k.input).toEqual(r.input);
  });
});
