import { describe, expect, it } from 'vitest';
import { biomeOf, ceilingAt } from '../../src/data/biomes';
import {
  frichePetal,
  isUnlocked,
  newlyUnlocked,
  OUTFITS,
  PETAL_COUNT,
  PETALS,
  parseCollection,
  petalsHit,
  petalsOf,
  segmentHits,
} from '../../src/data/petals';
import { generateParcel } from '../../src/sim/friche';
import { newRun } from '../../src/sim/run';
import { DEFAULT_OPTIONS, decodeSave, serialize } from '../../src/state/save';
import { exportCode, importCode } from '../../src/state/savecode';

describe('pétales arc-en-ciel (vague 5)', () => {
  it('20 pétales : 5 par biome, dans le biome, sous la voûte, au moins 2 hauts par biome', () => {
    expect(PETAL_COUNT).toBe(25); // 20 de l'aventure + 5 de la Friche
    for (const b of [1, 2, 3, 4] as const) {
      const ps = petalsOf(b);
      expect(ps).toHaveLength(5);
      expect(ps.filter((p) => p.high).length).toBeGreaterThanOrEqual(2);
      const B = biomeOf(b);
      for (const p of ps) {
        expect(p.x).toBeGreaterThan(10);
        expect(p.x).toBeLessThan(B.length - 10);
        expect(p.y).toBeGreaterThanOrEqual(3);
        // la graine (rayon 0,35) doit pouvoir passer dessus sans toucher la voûte
        expect(p.y + 0.35).toBeLessThan(ceilingAt(B, p.x));
      }
    }
    expect(PETALS.map((p) => p.id)).toEqual([...Array(20).keys()]);
  });

  it('Friche : un pétale haut aux parcelles 2, 4, 6, 8, 10, dans la parcelle, sous la voûte', () => {
    for (const seed of [1, 42, 20261216]) {
      const got: number[] = [];
      for (let n = 1; n <= 14; n++) {
        const B = generateParcel(seed, n);
        const p = frichePetal(n, B);
        if (!p) continue;
        got.push(n);
        expect(p.id).toBe(20 + (n / 2 - 1));
        expect(p.x).toBeGreaterThan(10);
        expect(p.x).toBeLessThan(B.length - 10);
        expect(p.y).toBeGreaterThanOrEqual(6);
        expect(p.y + 0.35).toBeLessThan(ceilingAt(B, p.x));
      }
      expect(got).toEqual([2, 4, 6, 8, 10]);
    }
    // les ids de la Friche passent la lecture tolérante
    expect(parseCollection({ petals: [24, 20, 25] }).petals).toEqual([20, 24]);
  });

  it('ramassage : segment de la graine, une seule fois', () => {
    expect(segmentHits(0, 0, 10, 0, 5, 0.5, 0.85)).toBe(true);
    expect(segmentHits(0, 0, 10, 0, 5, 1.2, 0.85)).toBe(false);
    expect(segmentHits(0, 0, 10, 0, 12, 0, 0.85)).toBe(false);
    const p = PETALS[0];
    // un grand pas qui passe par-dessus le pétale le ramasse quand même
    expect(petalsHit(1, [], p.x - 3, p.y, p.x + 3, p.y)).toEqual([p.id]);
    expect(petalsHit(1, [p.id], p.x - 3, p.y, p.x + 3, p.y)).toEqual([]);
    expect(petalsHit(2, [], p.x - 3, p.y, p.x + 3, p.y)).toEqual([]);
  });

  it('tenues : 6 chapeaux, 5 traînées, ordre connu croissant, sorcier à 20, Friche à 25', () => {
    expect(OUTFITS.filter((o) => o.kind === 'hat')).toHaveLength(6);
    expect(OUTFITS.filter((o) => o.kind === 'trail')).toHaveLength(5);
    for (let i = 1; i < OUTFITS.length; i++) expect(OUTFITS[i].need).toBeGreaterThan(OUTFITS[i - 1].need);
    expect(OUTFITS[0]).toMatchObject({ kind: 'hat', id: 'leaf', need: 1 });
    expect(OUTFITS.at(-2)).toMatchObject({ kind: 'hat', id: 'wizard', need: 20 });
    expect(OUTFITS.at(-1)).toMatchObject({ kind: 'trail', id: 'wild', need: 25 });
    expect(isUnlocked('hat', 'leaf', 0)).toBe(false);
    expect(isUnlocked('hat', 'leaf', 1)).toBe(true);
    expect(isUnlocked('trail', 'sparkle', 4)).toBe(false);
    expect(isUnlocked('trail', 'sparkle', 5)).toBe(true);
    expect(isUnlocked('hat', 'wizard', 19)).toBe(false);
    expect(newlyUnlocked(0, 1)).toEqual([{ kind: 'hat', id: 'leaf' }]);
    expect(newlyUnlocked(1, 2)).toEqual([]);
    expect(newlyUnlocked(0, 20)).toHaveLength(10);
  });

  it('lecture tolérante : doublons et ids inconnus retirés, tenue verrouillée enlevée', () => {
    expect(parseCollection({})).toEqual({ petals: [], hat: null, trail: null });
    expect(parseCollection({ petals: [3, 3, 1, 99, -1, 'x', 2.5], hat: 'leaf', trail: 'sparkle' })).toEqual({
      petals: [1, 3],
      hat: 'leaf',
      trail: null,
    });
    expect(parseCollection({ petals: [0, 1, 2], hat: 'crown' }).hat).toBeNull();
  });
});

describe('sauvegarde des pétales', () => {
  it('aller-retour dans les options, et dans le code de sauvegarde', () => {
    const r = newRun(biomeOf(1));
    const opts = { ...DEFAULT_OPTIONS, petals: [0, 4, 7, 12, 19], hat: 'acorn' as const, trail: 'sparkle' as const };
    const text = serialize(r, opts);
    const d = decodeSave(text);
    expect(d.status).toBe('ok');
    expect(d.options.petals).toEqual([0, 4, 7, 12, 19]);
    expect(d.options.hat).toBe('acorn');
    expect(d.options.trail).toBe('sparkle');
    const back = importCode(exportCode(text, null));
    expect(decodeSave(back?.save ?? '').options.petals).toEqual([0, 4, 7, 12, 19]);
  });

  it('migration douce : une sauvegarde sans pétales se lit sans réparation ni champ ajouté', () => {
    const d = decodeSave(serialize(newRun(biomeOf(1))));
    expect(d.status).toBe('ok');
    expect(d.options.petals).toBeUndefined();
    expect(parseCollection(d.options as unknown as Record<string, unknown>).petals).toEqual([]);
  });
});
