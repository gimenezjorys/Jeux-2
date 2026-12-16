import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { ACHIEVEMENTS, checkAchievements } from '../../src/sim/achievements';
import { dailyRecords, emptyDaily } from '../../src/sim/daily';
import { newRun } from '../../src/sim/run';
import { deserialize, serialize } from '../../src/state/save';

const launch = { bounces: 0, perfects: 0, ticks: 0, flaps: 1, door: false, daily: false, dailyStreak: 0 };

describe('succès (GDD 9.2)', () => {
  it('20 succès, chacun donné une seule fois, gardés par la sauvegarde', () => {
    expect(ACHIEVEMENTS.length).toBe(20);
    const r = newRun(BIOME_1);
    expect(checkAchievements(r, { ...launch, garden: r.garden })).toEqual([]);
    r.planted = 1;
    r.launches = 3;
    const got = checkAchievements(r, { ...launch, bounces: 15, perfects: 2, ticks: 3000, garden: r.garden });
    expect(got).toEqual(['firstMush', 'firstPerfect', 'bounces15', 'flight25']);
    expect(checkAchievements(r, { ...launch, bounces: 20, garden: r.garden })).toEqual([]);
    r.doorReached = true;
    expect(checkAchievements(r, { ...launch, door: true, flaps: 0, garden: r.garden })).toEqual([
      'door1',
      'noFlapDoor',
    ]);
    const back = deserialize(serialize(r));
    expect(back?.achievements.firstMush).toBe(3);
    expect(Object.keys(back?.achievements ?? {}).length).toBe(6);
  });

  it('fin rapide : lancers et temps', () => {
    const r = newRun(BIOME_1);
    r.finished = { launch: 100, ms: 30 * 60_000 };
    const got = checkAchievements(r, { ...launch, garden: r.garden });
    expect(got).toEqual(expect.arrayContaining(['finish', 'finishLaunches', 'finishTime']));
  });

  it('records du jour : plus longue série de jours consécutifs', () => {
    const st = emptyDaily();
    st.history = [
      { dateKey: 20261228, best: 40 },
      { dateKey: 20261229, best: 60 },
      { dateKey: 20261231, best: 50 },
    ];
    st.dateKey = 20270101;
    st.used = 2;
    st.best = 70;
    // le 30 manqué est pardonné (série en cours avec jour de grâce) : 28, 29, 31, 1er
    expect(dailyRecords(st)).toEqual({ streak: 4, best: 70, played: 1 });
  });
});
