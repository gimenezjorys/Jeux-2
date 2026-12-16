import { describe, expect, it } from 'vitest';
import { BIOME_1 } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { createFlight, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';
import { endLaunch, flightContextOf, newRun } from '../../src/sim/run';
import { newWinter, parseWinter, preGarden, winterLanded, winterNeed, winterRun } from '../../src/sim/winter';

const lo = deriveLoadout({ flaps: 1, tempo: 0, spring: 0, wideCap: 0, dive: 0, stride: 0 });
const input = { angleDeciDeg: 450, powerPermille: 650 };

function ctxOf(frozen: boolean) {
  const garden: Garden = {
    biome: 1,
    nextId: 2,
    mushrooms: [{ id: 1, x: 9, mass: 2, type: 'common', wild: false, ...(frozen ? { frozen: true } : {}) }],
  };
  return makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0);
}

/** vol jusqu'au 1er rebond ; `tapEarly` : toucher ce nombre de pas avant le contact (null : aucun) */
function firstBounce(frozen: boolean, tapEarly: number | null) {
  const ctx = ctxOf(frozen);
  const probe = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  while (probe.phase === 'flying' && probe.bounces === 0) stepFlight(probe, ctx, false, ev);
  const tb = probe.tick;
  const s = createFlight(ctx, input);
  const out: SimEvent[] = [];
  while (s.phase === 'flying' && s.bounces === 0)
    stepFlight(s, ctx, tapEarly !== null && s.tick === tb - tapEarly, out);
  return { s, out, ctx };
}

describe('acte 2 Hiver : la glace (M62 R1)', () => {
  it('sans parfait, on glisse : moins haut, jamais moins vite, et le chapeau reste gelé', () => {
    const warm = firstBounce(false, null).s;
    const { s: ice, out } = firstBounce(true, null);
    // contact à gauche du centre : la vitesse de sortie est au plancher vxMin dans les deux cas
    expect(ice.vx).toBeGreaterThanOrEqual(warm.vx);
    expect(ice.vy).toBeLessThan(warm.vy * 0.75);
    expect(ice.thawed[0]).toBe(0);
    expect(out.some((e) => e.t === 'thaw')).toBe(false);
    expect(out.some((e) => e.t === 'glide')).toBe(true);
  });

  it('un parfait sur la glace dégèle le chapeau et rebondit comme un parfait normal', () => {
    const warm = firstBounce(false, 3).s;
    const { s, out } = firstBounce(true, 3);
    expect(out.map((e) => e.t)).not.toContain('glide');
    expect(out.map((e) => e.t)).toContain('thaw');
    expect(s.thawed[0]).toBe(1);
    expect(s.perfects).toBe(1);
    expect(s.vx).toBeCloseTo(warm.vx, 9);
    expect(s.vy).toBeCloseTo(warm.vy, 9);
  });

  it('la fenêtre du parfait est plus courte sur la glace', () => {
    const w = lo.perfectWindowTicks;
    const wi = Math.round(w * TUNING.iceWindowK);
    expect(wi).toBeLessThan(w);
    // juste au bord de la fenêtre normale : parfait sur un chapeau chaud, « bon » sur la glace
    expect(firstBounce(false, w - 1).out.map((e) => e.t)).toContain('perfectArmed');
    expect(firstBounce(true, w - 1).out.map((e) => e.t)).not.toContain('perfectArmed');
    expect(firstBounce(true, wi - 1).out.map((e) => e.t)).toContain('perfectArmed');
  });
});

describe('acte 2 Hiver : le Pré d’hiver', () => {
  function adventure() {
    const adv = newRun(BIOME_1);
    for (const x of [30, 60, 100, 130, 170, 200, 240]) endLaunch(adv, x, false, 0);
    return adv;
  }

  it('copie gelée du jardin du Pré, sans toucher à l’aventure', () => {
    const adv = adventure();
    const st = newWinter(adv);
    const g = preGarden(adv);
    expect(g).not.toBeNull();
    expect(st.garden.length).toBe(g?.mushrooms.length);
    expect(st.garden.every((m) => m[4] === 1)).toBe(true);
    expect(g?.mushrooms.some((m) => m.frozen)).toBe(false);
    expect(st.need.length).toBe(BIOME_1.relays.length);
    for (const n of st.need) expect(n).toBeLessThanOrEqual(8);
  });

  it('garde-fou : N = min(8, ⌈0,6 × gelés du tronçon⌉), 0 sous 3 gelés', () => {
    const mk = (xs: number[]): Garden => ({
      biome: 1,
      nextId: xs.length + 1,
      mushrooms: xs.map((x, i) => ({ id: i + 1, x, mass: 1, type: 'common', wild: false, frozen: true })),
    });
    const R = BIOME_1.relays;
    expect(winterNeed(mk([10, 20]), R)[0]).toBe(0);
    expect(winterNeed(mk([10, 20, 30, 40, 50]), R)[0]).toBe(3);
    expect(winterNeed(mk(Array.from({ length: 20 }, (_, i) => 5 + i * 6)), R)[0]).toBe(8);
  });

  it('le relais attend ses dégels, la porte reste fermée, le Printemps dégèle tout', () => {
    const adv = adventure();
    const st = newWinter(adv);
    st.need = [2, 0, 0];
    let r = winterRun(st, adv);
    expect(flightContextOf(r).doorShut).toBe(true);
    // passé le 1er relais sans dégel : il reste éteint
    endLaunch(r, BIOME_1.relays[0] + 5, false, 0);
    expect(r.relaysLit).toBe(0);
    // deux dégels devant le lance-pierre : il se rallume, le compteur repart à zéro
    const ids = r.garden.mushrooms.filter((m) => m.frozen).map((m) => m.id);
    endLaunch(r, BIOME_1.relays[0] + 5, false, 0, { thawed: ids.slice(0, 2) });
    expect(r.relaysLit).toBe(1);
    expect(r.winter?.thawSince).toBe(0);
    winterLanded(st, r, false);
    // rechargement : même état
    const back = parseWinter(JSON.stringify(st));
    expect(back).toEqual(st);
    r = winterRun(back ?? st, adv);
    expect(r.garden.mushrooms.filter((m) => !m.frozen).length).toBeGreaterThanOrEqual(2);
    // relais suivants (0 dégel demandé) puis porte
    endLaunch(r, BIOME_1.relays[2] + 5, false, 0);
    expect(r.relaysLit).toBe(3);
    expect(flightContextOf(r).doorShut).toBe(false);
    endLaunch(r, BIOME_1.length, true, 0);
    winterLanded(st, r, true);
    expect(st.spring).toBe(true);
    expect(st.garden.every((m) => m[4] === 0)).toBe(true);
  });

  it('porte fermée : la graine s’y arrête au lieu de passer', () => {
    const adv = adventure();
    const st = newWinter(adv);
    st.need = [99, 99, 99];
    st.relaysLit = 3; // relais tous allumés…
    const open = winterRun(st, adv);
    expect(flightContextOf(open).doorShut).toBe(false);
    st.relaysLit = 2; // …sauf un : porte fermée
    const r = winterRun(st, adv);
    const ctx = flightContextOf(r);
    const s = createFlight(ctx, input);
    s.x = BIOME_1.length - 0.01;
    s.y = 20;
    const ev: SimEvent[] = [];
    stepFlight(s, ctx, false, ev);
    expect(s.phase).toBe('crashed');
    expect(s.x).toBe(BIOME_1.length);
  });
});
