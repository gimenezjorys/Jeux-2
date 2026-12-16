import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { biomeOf } from '../../src/data/biomes';
import { keepOutOf } from '../../src/data/specials';
import {
  betterRecord,
  FRICHE_CAP,
  FRICHE_GAP_MAX,
  FRICHE_START,
  fricheLanded,
  fricheLaunch,
  fricheRun,
  fricheScore,
  generateParcel,
  newFriche,
  parcelBiome,
  parcelLength,
  parseFriche,
} from '../../src/sim/friche';
import { endLaunch, newRun } from '../../src/sim/run';

describe('Friche : générateur de parcelles (livraison 4)', () => {
  it('même graine, même parcelle ; graines différentes, parcelles différentes', () => {
    expect(generateParcel(42, 3)).toEqual(generateParcel(42, 3));
    expect(generateParcel(42, 3).wilds).not.toEqual(generateParcel(43, 3).wilds);
  });

  it('les 4 biomes par cycle de 4, jamais deux fois de suite', () => {
    for (let seed = 0; seed < 200; seed++) {
      const ids = Array.from({ length: 24 }, (_, i) => parcelBiome(seed, i + 1));
      for (let c = 0; c < 6; c++) expect(new Set(ids.slice(4 * c, 4 * c + 4)).size).toBe(4);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    }
  });

  it('longueur : moitié de la longueur d’origine, +4 m par parcelle, au plus les 3/4', () => {
    expect(parcelLength(1, 1)).toBe(118);
    expect(parcelLength(1, 2)).toBe(122);
    expect(parcelLength(1, 100)).toBe(Math.round(0.75 * biomeOf(1).gainLength));
  });

  it('aucun trou de plus de 14 m entre deux chapeaux tirés, premier chapeau à 8–14 m', () => {
    for (let seed = 0; seed < 300; seed++)
      for (let n = 1; n <= 16; n++) {
        const b = generateParcel(seed, n);
        const xs = b.wilds.map((w) => w.x);
        expect(xs.length).toBeGreaterThanOrEqual(5);
        expect(xs[0]).toBeGreaterThanOrEqual(8);
        expect(xs[0]).toBeLessThanOrEqual(14);
        for (let i = 1; i < xs.length; i++) {
          // plus de 14 m seulement si un spécial (marguerite, polypore, pissenlit) est entre les deux : il sert d'appui
          if (xs[i] - xs[i - 1] > FRICHE_GAP_MAX + 1e-9)
            expect(keepOutOf(b.id).some(([a, c]) => a < xs[i] && c > xs[i - 1])).toBe(true);
        }
        expect(xs[xs.length - 1]).toBeLessThan(b.length - 12);
        expect(b.relays).toEqual([]);
      }
  });

  it('réserve : 12 au départ, débit au lâcher, +4 / +3 / +2 à la porte, plafond 15, fin à zéro', () => {
    const st = newFriche(7);
    expect(st.reserve).toBe(FRICHE_START);
    expect(fricheLaunch(st)).toBe(true);
    expect(st.reserve).toBe(11);
    expect(fricheLanded(st, 50, false)).toEqual({ next: false, refill: 0, over: false });
    expect(fricheLanded(st, 118, true)).toMatchObject({ next: true, refill: 4 });
    expect(st.reserve).toBe(FRICHE_CAP);
    expect(st.parcel).toBe(2);
    fricheLanded(st, 1, true);
    expect(st.reserve).toBe(FRICHE_CAP);
    while (fricheLaunch(st)) fricheLanded(st, 30, false);
    expect(st.over).toBe(true);
    expect(fricheLaunch(st)).toBe(false);
    expect(fricheScore(st)).toEqual({ parcels: 2, meters: 30 });
  });

  it('record : parcelles d’abord, puis mètres', () => {
    expect(betterRecord({ parcels: 3, meters: 0 }, { parcels: 2, meters: 99 })).toBe(true);
    expect(betterRecord({ parcels: 2, meters: 50 }, { parcels: 2, meters: 60 })).toBe(false);
    expect(betterRecord({ parcels: 0, meters: 1 }, null)).toBe(true);
  });

  it('sauvegarde tolérante', () => {
    const st = newFriche(99);
    st.garden.push([12.5, 2, 0, 1]);
    expect(parseFriche(JSON.stringify(st))).toEqual(st);
    expect(parseFriche('{')).toBeNull();
    expect(parseFriche(JSON.stringify({ ...st, reserve: 99 }))).toBeNull();
  });
});

// export pour le simulateur Python : FRICHE_EXPORT=chemin npx vitest run tests/unit/friche.test.ts
const out = process.env.FRICHE_EXPORT;
if (out)
  it('export des parcelles', () => {
    const seeds = [];
    for (let seed = 1; seed <= 400; seed++)
      seeds.push(
        Array.from({ length: 30 }, (_, i) => {
          const b = generateParcel(seed, i + 1);
          return { biome: b.id, length: b.length, wilds: b.wilds.map((w) => [w.x, w.mass]) };
        }),
      );
    writeFileSync(out, JSON.stringify(seeds));
  });

describe('jardin de parcelle', () => {
  it('une porte de parcelle (même Grotte) ne finit pas le jeu, n’ouvre rien et ne paie pas de prime', () => {
    const adv = newRun(biomeOf(4));
    adv.levels = { ...adv.levels, spring: 3 };
    adv.spores = 1234;
    for (let n = 1; n <= 8; n++) {
      const st = newFriche(99);
      st.parcel = n;
      const r = fricheRun(st, adv);
      expect(r.levels.spring).toBe(3);
      expect(r.objectives.active.every((o) => !o)).toBe(true);
      const res = endLaunch(r, r.biome.length, true, 0);
      expect(res.finishedNow).toBe(false);
      expect(res.unlockedNow).toBeNull();
      expect(res.doorGain).toBe(0);
    }
    expect(adv.finished).toBeNull();
  });
});
