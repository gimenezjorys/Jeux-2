import { describe, expect, it } from 'vitest';
import {
  DAILY_LAUNCHES,
  dailyStreak,
  dateKeyOf,
  emptyDaily,
  generateDaily,
  msToNextDay,
  prevDateKey,
  rollDay,
} from '../../src/sim/daily';
import { createGarden, growWilds } from '../../src/sim/garden';

describe('J6 — lancer du jour', () => {
  it('clés de date UTC et jour précédent', () => {
    expect(dateKeyOf(Date.UTC(2026, 11, 15, 23, 59))).toBe(20261215);
    expect(dateKeyOf(Date.UTC(2026, 11, 16, 0, 0))).toBe(20261216);
    expect(prevDateKey(20260301)).toBe(20260228);
    expect(prevDateKey(20240301)).toBe(20240229);
    expect(prevDateKey(20270101)).toBe(20261231);
    expect(msToNextDay(Date.UTC(2026, 11, 15, 23, 0))).toBe(3_600_000);
  });

  it('même date → même jardin ; 2 000 dates : 12 à 20 sauvages espacés, premier à portée', () => {
    expect(generateDaily(20261215)).toEqual(generateDaily(20261215));
    const seen = new Set<number>();
    let ms = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 2000; i++, ms += 86_400_000) {
      const d = generateDaily(dateKeyOf(ms));
      seen.add(d.biome.id);
      const w = d.biome.wilds;
      expect(w.length).toBeGreaterThanOrEqual(12);
      expect(w.length).toBeLessThanOrEqual(20);
      expect(w[0].x).toBeGreaterThanOrEqual(8);
      expect(w[0].x).toBeLessThanOrEqual(14);
      expect(w[w.length - 1].x).toBeLessThan(d.biome.length - 20);
      // tous poussent (aucun n'est sauté faute de place)
      const g = createGarden(d.biome.id);
      expect(growWilds(g, w).length).toBe(w.length);
      expect(d.levels.flaps).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(d.biome.relayX)).toBe(false);
    }
    expect(seen.size).toBe(4);
  });

  it('changement de jour : historique et série', () => {
    const st = emptyDaily();
    rollDay(st, 20261213);
    st.used = DAILY_LAUNCHES;
    st.best = 40;
    rollDay(st, 20261214);
    st.used = 2;
    st.best = 55;
    expect(dailyStreak(st)).toBe(2);
    rollDay(st, 20261215);
    expect(st.used).toBe(0);
    expect(st.history.map((h) => h.dateKey)).toEqual([20261213, 20261214]);
    // aujourd'hui pas encore joué : la série d'hier tient toujours
    expect(dailyStreak(st)).toBe(2);
    st.used = 1;
    expect(dailyStreak(st)).toBe(3);
    rollDay(st, 20261218);
    expect(dailyStreak(st)).toBe(0);
  });
});
