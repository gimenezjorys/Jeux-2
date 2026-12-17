import { describe, expect, it } from 'vitest';
import { BIOME_1, BIOME_2, LAST_BIOME } from '../../src/data/biomes';
import { TUNING } from '../../src/data/tuning';
import { bounceOnCaps } from '../../src/sim/bounce';
import { createFlight, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import type { Garden } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout } from '../../src/sim/loadout';
import { endLaunch, flightContextOf, newRun } from '../../src/sim/run';
import {
  hasPatins,
  newWinter,
  nextWinter,
  parseWinter,
  preGarden,
  winterLanded,
  winterNeed,
  winterRun,
} from '../../src/sim/winter';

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
    // souvenir : le plus ancien champignon planté (pas un sauvage)
    const planted = (g?.mushrooms ?? []).filter((m) => !m.wild).sort((p, q) => p.id - q.id);
    expect(planted.length).toBeGreaterThan(0);
    expect(st.souvenir).toBe(planted[0].x);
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

  it('3 parfaits sur la glace d’affilée : les gelés tout proches fondent aussi (M62)', () => {
    const at = (id: number, x: number) => ({ id, x, mass: 2, type: 'common' as const, wild: false, frozen: true });
    const garden: Garden = {
      biome: 1,
      nextId: 6,
      mushrooms: [at(1, 10), at(2, 20), at(3, 30), at(4, 32.6), at(5, 45)],
    };
    const ctx = makeContext(TUNING, BIOME_1, buildGardenView(garden, lo), lo, 0);
    const v = ctx.view;
    const play = (resetAfter: number | null) => {
      const s = createFlight(ctx, input);
      const out: SimEvent[] = [];
      for (const i of [0, 1, 2]) {
        Object.assign(s, { x: v.x[i], y: v.h[i] + 0.1, vx: 6, vy: -8, perfectArmed: i !== resetAfter });
        bounceOnCaps(s, ctx, out);
      }
      return { s, thaws: out.filter((e) => e.t === 'thaw').map((e) => (e as { mushroomId: number }).mushroomId) };
    };
    const ok = play(null);
    expect(ok.thaws).toEqual([1, 2, 3, 4]); // le voisin à 2,6 m fond, pas celui à 15 m
    expect(ok.s.iceRun).toBe(0);
    // un rebond raté sur la glace casse la suite
    expect(play(1).thaws).toEqual([1, 3]);
  });

  it('acte 2 : Printemps du Pré → Patins et Marais gelé, … jusqu’à la Grotte', () => {
    const adv = adventure();
    let st = newWinter(adv);
    expect(nextWinter(st, adv)).toBeNull(); // pas avant le Printemps
    expect(hasPatins(st)).toBe(false);
    expect(flightContextOf(winterRun(st, adv)).iceRest).toBe(TUNING.iceRest);
    // pas de spores en hiver : pas de bouffées dans le ciel (l'aventure en a)
    expect(flightContextOf(winterRun(st, adv)).sky.n).toBe(0);
    expect(flightContextOf(adv).sky.n).toBeGreaterThan(0);
    const r = winterRun(st, adv);
    r.relaysLit = BIOME_1.relays.length;
    winterLanded(st, r, true);
    expect(st.spring).toBe(true);
    expect(st.springs).toBe(1);
    expect(hasPatins(st)).toBe(true);
    const n2 = nextWinter(st, adv);
    expect(n2?.biome).toBe(2);
    expect(n2?.spring).toBe(false);
    st = n2 ?? st;
    const r2 = winterRun(st, adv);
    expect(r2.biome).toBe(BIOME_2);
    expect(r2.garden.biome).toBe(2);
    expect(flightContextOf(r2).iceRest).toBe(TUNING.iceRestPatins);
    // la Grotte finie : plus de biome d'hiver après
    st.biome = LAST_BIOME;
    st.spring = true;
    st.springs = LAST_BIOME;
    expect(nextWinter(st, adv)).toBeNull();
    // aller-retour de sauvegarde
    expect(parseWinter(JSON.stringify(st))).toEqual(st);
  });

  it('sauvegarde gen 1 (Pré seul) reprise : biome 1, Printemps compté', () => {
    const old = {
      gen: 1,
      garden: [[12, 2, 0, 0, 1]],
      best: 40,
      relaysLit: 1,
      thawSince: 0,
      need: [2, 0, 0],
      launches: 3,
      spring: true,
    };
    const st = parseWinter(JSON.stringify(old));
    expect(st?.gen).toBe(2);
    expect(st?.biome).toBe(1);
    expect(st?.springs).toBe(1);
    expect(st?.garden.length).toBe(1);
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
