import { describe, expect, it } from 'vitest';
import { biomeOf } from '../../src/data/biomes';
import {
  DAILY_LAUNCHES,
  dailyDaysPlayed,
  dailyRecords,
  dailyShareLines,
  dailyStreak,
  dailyStreakInfo,
  dateKeyOf,
  emptyDaily,
  generateDaily,
  msToNextDay,
  parseDaily,
  prevDateKey,
  rollDay,
} from '../../src/sim/daily';
import { createGarden, growWilds } from '../../src/sim/garden';
import { dailyOpen, newRun } from '../../src/sim/run';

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

  it('série : un jour manqué pardonné au plus tous les 7 jours joués, jamais deux de suite', () => {
    const st = emptyDaily();
    const play = (k: number) => {
      rollDay(st, k);
      st.used = 1;
      st.best = 10;
    };
    // 1..10 déc joués, 11 manqué, 12..14 joués
    for (let k = 20261201; k <= 20261210; k++) play(k);
    for (let k = 20261212; k <= 20261214; k++) play(k);
    expect(dailyStreakInfo(st)).toEqual({ n: 13, saved: 1 });
    // 15 manqué, 16 joué : le 15 est pardonné, mais pas le 11 (3 jours joués seulement entre les deux)
    play(20261216);
    expect(dailyStreakInfo(st)).toEqual({ n: 4, saved: 1 });
    // aujourd'hui pas encore joué, hier manqué : la série reste visible (pardon possible)
    rollDay(st, 20261218);
    expect(dailyStreakInfo(st)).toEqual({ n: 1, saved: 1 });
    // deux jours manqués : rien à sauver
    rollDay(st, 20261219);
    expect(dailyStreak(st)).toBe(0);
  });

  it('partage : barre de 10 cases et série, porte en bout', () => {
    const st = emptyDaily();
    rollDay(st, 20261215);
    st.used = 2;
    st.best = 75;
    expect(dailyShareLines(st, 250)).toBe('🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜\n🔥 1');
    st.best = 250;
    expect(dailyShareLines(st, 250).startsWith('🟩'.repeat(9) + '🚪')).toBe(true);
  });

  it('le lancer du jour s’ouvre dès le relais du Pré', () => {
    const r = newRun(biomeOf(1));
    expect(dailyOpen(r)).toBe(false);
    r.relayLit = true;
    expect(dailyOpen(r)).toBe(true);
  });
});

describe('jours joués (compteur qui ne redescend jamais)', () => {
  it('compte chaque jour joué, même au-delà de l’historique borné, et ignore les jours sans essai', () => {
    const st = emptyDaily();
    let key = 20260101;
    for (let i = 0; i < 45; i++) {
      rollDay(st, key);
      if (i % 3 !== 2) st.used = 1; // un jour sur trois sans essai
      key = nextKey(key);
    }
    rollDay(st, key);
    expect(dailyDaysPlayed(st)).toBe(30);
    st.used = 2;
    expect(dailyDaysPlayed(st)).toBe(31);
    expect(dailyRecords(st).played).toBe(31);
  });
  it('relit le compteur, et le reconstruit depuis l’historique pour une ancienne sauvegarde', () => {
    const st = emptyDaily();
    rollDay(st, 20260101);
    st.used = 1;
    rollDay(st, 20260102);
    st.used = 1;
    rollDay(st, 20260103);
    expect(parseDaily(JSON.stringify(st)).archived).toBe(2);
    const old = JSON.parse(JSON.stringify(st));
    delete old.archived;
    expect(parseDaily(JSON.stringify(old)).archived).toBe(2);
  });
});

function nextKey(k: number): number {
  const d = new Date(Date.UTC(Math.floor(k / 10000), (Math.floor(k / 100) % 100) - 1, k % 100) + 86_400_000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
