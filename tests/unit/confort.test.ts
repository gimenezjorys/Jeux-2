import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { COMFORT_MAX_WINDOW, deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { flightContextOf, newRun } from '../../src/sim/run';
import {
  DEFAULT_OPTIONS,
  decodeSave,
  FLIGHT_KEY,
  parsePendingFlight,
  type Storage,
  serialize,
  startPendingFlight,
} from '../../src/state/save';

const mem = (): Storage & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
};

describe('« Rythme & confort » (M48, décision 5)', () => {
  it('×1 par défaut : fenêtre identique à avant (référence Python inchangée)', () => {
    expect(deriveLoadout(NO_UPGRADES)).toEqual(deriveLoadout(NO_UPGRADES, 1));
    expect(deriveLoadout(NO_UPGRADES).perfectWindowTicks).toBe(Math.round(TUNING.perfectWindow * 120));
    expect(flightContextOf(newRun(BIOME_1)).loadout).toEqual(flightContextOf(newRun(BIOME_1), 1).loadout);
  });
  it('×1,5 et ×2 élargissent la fenêtre, plafonnée à 0,25 s, jamais réduite', () => {
    const base = deriveLoadout(NO_UPGRADES).perfectWindowTicks;
    expect(deriveLoadout(NO_UPGRADES, 1.5).perfectWindowTicks).toBe(Math.round(TUNING.perfectWindow * 1.5 * 120));
    expect(deriveLoadout(NO_UPGRADES, 2).perfectWindowTicks).toBeGreaterThan(base);
    const maxTempo = { ...NO_UPGRADES, tempo: 8 };
    const w8 = deriveLoadout(maxTempo).perfectWindowTicks;
    const w8x2 = deriveLoadout(maxTempo, 2).perfectWindowTicks;
    expect(w8x2).toBeGreaterThanOrEqual(w8);
    expect(w8x2).toBeLessThanOrEqual(Math.max(w8, Math.round(COMFORT_MAX_WINDOW * 120)));
  });
  it('réglages relus de la sauvegarde ; valeurs inconnues ignorées', () => {
    const r = newRun(BIOME_1);
    const ok = decodeSave(serialize(r, { ...DEFAULT_OPTIONS, comfort: 1.5, speed: 0.8 }));
    expect(ok.options.comfort).toBe(1.5);
    expect(ok.options.speed).toBe(0.8);
    const bad = decodeSave(serialize(r, { ...DEFAULT_OPTIONS, comfort: 7, speed: 0.1 }));
    expect(bad.options.comfort).toBeUndefined();
    expect(bad.options.speed).toBeUndefined();
  });
  it('vol interrompu : la tolérance du lâcher est gardée pour le rejeu', () => {
    const st = mem();
    startPendingFlight(st, newRun(BIOME_1), { angleDeciDeg: 450, powerPermille: 700 }, 2);
    expect(parsePendingFlight(st.m.get(FLIGHT_KEY) ?? null)?.comfort).toBe(2);
    startPendingFlight(st, newRun(BIOME_1), { angleDeciDeg: 450, powerPermille: 700 });
    expect(parsePendingFlight(st.m.get(FLIGHT_KEY) ?? null)?.comfort).toBeUndefined();
  });
});
