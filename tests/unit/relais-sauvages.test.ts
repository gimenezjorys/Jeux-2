import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { keepOutOf } from '../../src/data/specials';
import { endLaunch, newRun } from '../../src/sim/run';

describe('sauvages du relais (16/12)', () => {
  it('les 3 sauvages du 1er relais du Pré poussent, celui qui tombait sur le polypore est décalé hors de sa zone', () => {
    const r = newRun(BIOME_1);
    endLaunch(r, 142.4, false, 0);
    expect(r.relaysLit).toBe(1);
    const rx = BIOME_1.relays[0];
    const wild = r.garden.mushrooms.filter((m) => m.wild && m.x > rx);
    // 151 m touche le champignon planté à 148 m (pas de chevauchement) ; 161 m, sur la place du polypore (156-164 m),
    // pousse au bord de la zone au lieu de disparaître ; 172 m pousse normalement
    expect(wild.length).toBe(2);
    expect(wild.some((m) => m.x > 163 && m.x < 165)).toBe(true);
    for (const m of wild) for (const [a, b] of keepOutOf(BIOME_1.id)) expect(m.x > a && m.x < b).toBe(false);
  });
});
