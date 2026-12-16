import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BiomeId } from '../../src/core/types';
import { BIOME_1, BIOME_2, biomeOf } from '../../src/data/biomes';
import { DANDELION_CHAIN, keepOutOf, SPECIALS, SPECIAL_TUNING as ST, specialsOf } from '../../src/data/specials';
import { TUNING } from '../../src/data/tuning';
import { generateDaily } from '../../src/sim/daily';
import { createFlight, FlightState, makeContext, type SimEvent, stepFlight } from '../../src/sim/flight';
import { avoidKeepOut, createGarden, plantAt } from '../../src/sim/garden';
import { buildGardenView } from '../../src/sim/gardenView';
import { deriveLoadout, NO_UPGRADES } from '../../src/sim/loadout';
import { loadoutOf, newRun } from '../../src/sim/run';
import { bounceOnSpecials, buildSpecialsView, checkDandelion, specialEventId } from '../../src/sim/specials';
import { deserialize, serialize } from '../../src/state/save';

const lo = deriveLoadout(NO_UPGRADES);
const ctx1 = () => makeContext(TUNING, BIOME_1, buildGardenView(createGarden(1), lo), lo, 0);

/** Graine qui tombe sur le spécial d'indice i avec la vitesse (vx, vy). */
function dropOn(i: number, vx: number, vy: number, dx = 0, perfect = false): { s: FlightState; ev: SimEvent[] } {
  const v = buildSpecialsView(1);
  const s = new FlightState();
  s.x = v.x[i] + dx;
  s.y = v.y[i] + v.r[i] * 0.5;
  s.vx = vx;
  s.vy = vy;
  s.streak = 3;
  s.flapCap = 2;
  s.perfectArmed = perfect;
  const ev: SimEvent[] = [];
  expect(bounceOnSpecials(s, v, TUNING, ev)).toBe(true);
  return { s, ev };
}

const SHELF = buildSpecialsView(1).kind.indexOf('shelf');
const angle = (s: FlightState) => (Math.atan2(s.vy, s.vx) * 180) / Math.PI;
const speed = (s: FlightState) => Math.hypot(s.vx, s.vy);

describe('vague 4 : champignons spéciaux', () => {
  it('places fixes : 1 à 3 marguerites, 1 à 2 polypores par biome, un seul pissenlit (Pré, ~200 m)', () => {
    for (const id of [1, 2, 3, 4] as BiomeId[]) {
      // places d'origine (un tronçon) ; le biome doublé les répète, cf. le test suivant
      const sp = SPECIALS[id];
      const n = (k: string) => sp.filter((s) => s.kind === k).length;
      expect(n('daisy')).toBeGreaterThanOrEqual(1);
      expect(n('daisy')).toBeLessThanOrEqual(3);
      expect(n('shelf')).toBeGreaterThanOrEqual(1);
      expect(n('shelf')).toBeLessThanOrEqual(2);
      expect(n('dandelion')).toBe(id === 1 ? 1 : 0);
      const b = biomeOf(id);
      for (const s of sp) {
        if (s.kind === 'shelf') expect(s.x).toBeGreaterThan(b.relays[0]);
        expect(s.x).toBeLessThan(b.gainLength - 15);
      }
      const L0 = b.gainLength;
      // tronçons suivants : la même disposition décalée de k × L0 (coupée à L − 10), sauf le pissenlit,
      // remplacé par la chaîne (livraison 2) ; M59 : biomes ×1,15, un 3e tronçon partiel
      const all = specialsOf(id);
      const want: number[] = [];
      for (let k = 0; k * L0 < b.length; k++)
        for (const s of sp)
          if ((k === 0 || s.kind !== 'dandelion') && s.x + k * L0 < b.length - 10) want.push(s.x + k * L0);
      want.push(...DANDELION_CHAIN[id]);
      expect(all.map((s) => s.x)).toEqual(want);
      // aucun sauvage de départ dans une zone interdite (ceux des relais y sont sautés, cf. run.ts)
      const wild = b.wilds.map((w) => w.x);
      for (const [a, e] of keepOutOf(id)) for (const x of wild) expect(x <= a - 1.2 || x >= e + 1.2).toBe(true);
    }
    const first = SPECIALS[1][0];
    expect(first.kind).toBe('daisy');
    expect(first.x).toBeGreaterThanOrEqual(20);
    expect(first.x).toBeLessThanOrEqual(40);
    const d = SPECIALS[1].find((s) => s.kind === 'dandelion');
    expect(d?.x).toBeGreaterThan(180);
    expect(d?.x).toBeLessThan(BIOME_1.length);
  });

  it('marguerite : sortie FIXE (12,5 m/s à 45°) quelle que soit l’arrivée, la série est gardée', () => {
    for (const [vx, vy, dx] of [
      [5, -20, 0.4],
      [9, -3, -0.8],
      [7, -12, 0.9],
    ]) {
      const { s, ev } = dropOn(0, vx, vy, dx);
      expect(speed(s)).toBeCloseTo(ST.daisyV, 9);
      expect(angle(s)).toBeCloseTo(45, 9);
      expect(s.streak).toBe(3);
      expect(s.bounces).toBe(1);
      const b = ev[0];
      expect(b.t === 'bounce' && b.special === 'daisy' && b.mushroomId < 0).toBe(true);
    }
  });

  it('marguerite avec un parfait : 14 m/s à 40°, série +1 et un battement rendu', () => {
    const { s } = dropOn(0, 6, -14, 0, true);
    expect(speed(s)).toBeCloseTo(ST.daisyPerfectV, 9);
    expect(angle(s)).toBeCloseTo(40, 9);
    expect(s.streak).toBe(4);
    expect(s.perfects).toBe(1);
    expect(s.flapsLeft).toBe(1);
  });

  it('polypore : réflexion sur la pente de 25° (+10 %), sortie ≥ 20° vers le haut, jamais vers l’arrière', () => {
    // arrivée qui se réfléchit dans les bornes : réflexion exacte × 1,1
    const vx = 2;
    const vy = -14;
    const { s } = dropOn(SHELF, vx, vy);
    const sn = Math.sin((25 * Math.PI) / 180);
    const cs = Math.cos((25 * Math.PI) / 180);
    const vn = vx * sn + vy * cs;
    const rx = (vx - 2 * vn * sn) * 1.1;
    const ry = (vy - 2 * vn * cs) * 1.1;
    expect(s.vx).toBeCloseTo(Math.min(rx, ST.shelfVxMax), 6);
    expect(s.vy).toBeCloseTo(ry, 6);
    // arrivée rasante et rapide : bornée à 20°, vers l'avant
    for (const [ax, ay] of [
      [9, -6],
      [12, -2],
      [-5, -20],
      [0, -25],
      [5, -1],
    ]) {
      const r = dropOn(SHELF, ax, ay).s;
      expect(r.vx).toBeGreaterThan(0);
      expect(angle(r)).toBeGreaterThanOrEqual(20 - 1e-9);
      expect(angle(r)).toBeLessThanOrEqual(70 + 1e-9);
      expect(r.vx).toBeLessThanOrEqual(ST.shelfVxMax);
      expect(r.streak).toBe(0); // contact non parfait : la série casse (comme un chapeau)
    }
    // parfait : +1 série et 10 % de plus
    const p = dropOn(SHELF, vx, vy, 0, true).s;
    expect(p.streak).toBe(4);
    expect(p.vy / s.vy).toBeCloseTo(1.1, 9); // vx est borné à shelfVxMax
  });

  it('pissenlit : vitesse FIXÉE (12 m/s à 15°) pendant 1,5 s, puis physique normale ; une seule fois par lancer', () => {
    const ctx = ctx1();
    const v = ctx.specials;
    const i = v.kind.indexOf('dandelion');
    const s = createFlight(ctx, { angleDeciDeg: 450, powerPermille: 1000 });
    s.x = v.x[i] - 0.5;
    s.y = v.y[i];
    s.vx = 5;
    s.vy = -8;
    s.streak = 2;
    const ev: SimEvent[] = [];
    stepFlight(s, ctx, false, ev);
    expect(ev.some((e) => e.t === 'dandelion')).toBe(true);
    expect(s.pushTicks).toBe(ST.dandelionTicks);
    const v0 = [s.vx, s.vy];
    expect(Math.hypot(v0[0], v0[1])).toBeCloseTo(ST.dandelionV, 9);
    // pendant la poussée : vitesse inchangée (pas de gravité), touchers ignorés, série gardée
    stepFlight(s, ctx, true, ev);
    expect(ev.at(-1)?.t).toBe('tapIgnored');
    for (let k = 0; k < ST.dandelionTicks - 2; k++) stepFlight(s, ctx, false, ev);
    expect([s.vx, s.vy]).toEqual(v0);
    stepFlight(s, ctx, false, ev);
    expect(s.pushTicks).toBe(0);
    expect(s.vx).toBe(TUNING.vxMax);
    expect(s.streak).toBe(2);
    // repasser dans la tête ne relance rien
    s.x = v.x[i];
    s.y = v.y[i];
    checkDandelion(s, v, TUNING, ev);
    expect(s.pushTicks).toBe(0);
    // pas de pissenlit hors du Pré
    expect(buildSpecialsView(2).kind.includes('dandelion')).toBe(false);
  });

  it('rien ne pousse près d’un spécial : plantation décalée, sans fusion avec lui', () => {
    const [a, b] = keepOutOf(1)[0];
    expect(avoidKeepOut(a + 0.5, keepOutOf(1), 6)).toBe(a);
    expect(avoidKeepOut(b - 0.5, keepOutOf(1), 6)).toBe(b);
    expect(avoidKeepOut(a + 0.5, keepOutOf(1), a + 1)).toBe(b); // sous le plancher : de l'autre côté
    const g = createGarden(1);
    const r = plantAt(g, SPECIALS[1][0].x, { slingX: 0, relays: [117.5], forceFusion: false, keepOut: keepOutOf(1) });
    expect(r.kind).toBe('planted');
    expect(Math.abs(r.x - SPECIALS[1][0].x)).toBeGreaterThanOrEqual(ST.daisyR + ST.clear + ST.clearCapR - 1e-9);
  });

  it('à côté d’un palier 4 plein : le décalage ne ramène pas dans la zone (revue vague 4, n° 3)', () => {
    const [a, b] = keepOutOf(1)[0];
    const g = createGarden(1);
    g.mushrooms.push({ id: 1, x: a, mass: 5, type: 'common', wild: false });
    g.nextId = 2;
    const r = plantAt(g, a + 1, { slingX: 0, relays: [117.5], forceFusion: false, keepOut: keepOutOf(1) });
    expect(r.besideFull).toBe(true);
    expect(r.x <= a || r.x >= b).toBe(true);
  });

  it('ancienne sauvegarde : un champignon dans la zone d’un spécial en est poussé au bord', () => {
    const [a, b] = keepOutOf(1)[0];
    const r = newRun(BIOME_1);
    r.garden.mushrooms.push({ id: r.garden.nextId++, x: SPECIALS[1][0].x, mass: 2, type: 'common', wild: false });
    const back = deserialize(serialize(r));
    for (const m of back?.garden.mushrooms ?? []) expect(m.x <= a || m.x >= b).toBe(true);
    expect(back?.garden.mushrooms.length).toBe(r.garden.mushrooms.length);
  });

  it('aide à la visée : jamais attirée vers un spécial', async () => {
    const { aimAssist } = await import('../../src/sim/aimAssist');
    const c = ctx1();
    const ev: SimEvent[] = [];
    const s = new FlightState();
    for (let p = 300; p <= 1000; p += 50) {
      const inp = aimAssist(c, { angleDeciDeg: 450, powerPermille: p });
      createFlight(c, inp, s);
      s.flapsLeft = 0;
      let first: SimEvent | null = null;
      while (s.phase === 'flying' && !first) {
        stepFlight(s, c, false, ev);
        for (const e of ev) if (e.t === 'bounce' && !first) first = e;
        ev.length = 0;
      }
      if (first?.t === 'bounce' && inp.powerPermille !== p) expect(first.special).toBeUndefined();
    }
  });

  it('mêmes places que les robots Python (tools/sim_equilibrage.py)', () => {
    const py = readFileSync('tools/sim_equilibrage.py', 'utf8');
    const kinds = { SPEC_M: 'daisy', SPEC_P: 'shelf', SPEC_D: 'dandelion' } as const;
    for (const [k, kind] of Object.entries(kinds)) {
      const m = py.match(new RegExp(`${k}=(\\[\\[.*?\\]\\]),`));
      expect(m, k).not.toBeNull();
      const xs = JSON.parse(m?.[1] ?? '[]') as number[][];
      for (const id of [1, 2, 3, 4] as BiomeId[])
        expect(
          SPECIALS[id].filter((s) => s.kind === kind).map((s) => s.x),
          `${k} biome ${id}`,
        ).toEqual(xs[id - 1]);
    }
  });

  it('zones qui se chevauchent fusionnées : planter à côté du pissenlit de 390 m ne tombe pas contre le polypore (revue livraison 2)', () => {
    const k = ST.daisyR; // n'importe : on vérifie contre les zones brutes de chaque spécial
    expect(k).toBeGreaterThan(0);
    const raw = specialsOf(1).map((sp) => {
      const r =
        (sp.kind === 'daisy' ? ST.daisyR : sp.kind === 'shelf' ? ST.shelfR : ST.dandelionR) + ST.clear + ST.clearCapR;
      return [sp.x - r, sp.x + r] as const;
    });
    for (let x = 384; x <= 400; x += 0.1) {
      const g = createGarden(1);
      const r = plantAt(g, x, {
        slingX: 352.5,
        relays: [117.5, 235, 352.5],
        forceFusion: false,
        keepOut: keepOutOf(1),
      });
      for (const [a, e] of raw) expect(r.x <= a + 1e-9 || r.x >= e - 1e-9).toBe(true);
    }
  });

  it('chaîne de pissenlits du Pré : mêmes places que SPEC_D2 du simulateur Python', () => {
    const py = readFileSync('tools/sim_equilibrage.py', 'utf8');
    const m = py.match(/SPEC_D2=(\[\[.*?\]\]),/);
    expect(m).not.toBeNull();
    const xs = JSON.parse(m?.[1] ?? '[]') as number[][];
    for (const id of [1, 2, 3, 4] as BiomeId[]) expect(xs[id - 1]).toEqual([...DANDELION_CHAIN[id]]);
  });

  it('lancer du jour : mêmes places, aucun sauvage dans une zone interdite', () => {
    for (let d = 0; d < 40; d++) {
      const def = generateDaily(20261201 + d);
      const keep = keepOutOf(def.biome.id);
      for (const w of def.biome.wilds) for (const [a, b] of keep) expect(w.x <= a || w.x >= b).toBe(true);
      const sv = makeContext(TUNING, def.biome, buildGardenView(createGarden(def.biome.id), lo), lo, 0).specials;
      const list = specialsOf(def.biome.id);
      expect(sv.x.slice(0, list.length)).toEqual(list.map((s) => s.x));
      // puis le dessus de la souche de chaque polypore, dans la zone interdite de son polypore
      const shelves = list.filter((s) => s.kind === 'shelf');
      expect(sv.kind.slice(list.length)).toEqual(shelves.map(() => 'stump'));
      for (const [j, s] of shelves.entries()) {
        const sx = sv.x[list.length + j];
        expect(sx).toBeCloseTo(s.x - 1.94, 9);
        expect(keep.some(([a, b]) => sx - 0.9 > a && sx + 0.9 < b)).toBe(true);
      }
    }
    expect(BIOME_2.id).toBe(2);
  });
});

describe('souche du polypore (retour joueur du 16/12)', () => {
  it('une graine qui tombe sur le dessus de la souche rebondit vers l’avant, au lieu de passer au travers', () => {
    const lo = loadoutOf(newRun(biomeOf(1)));
    const ctx = makeContext(TUNING, biomeOf(1), buildGardenView(createGarden(1), lo), lo, 0);
    const v = ctx.specials;
    const i = v.kind.indexOf('stump');
    const shelf = v.link[i];
    expect(v.kind[shelf]).toBe('shelf');
    const s = new FlightState();
    s.x = v.x[i];
    s.y = v.y[i] + v.r[i] + TUNING.seedR - 0.01;
    s.vx = 3;
    s.vy = -8;
    const out: SimEvent[] = [];
    expect(bounceOnSpecials(s, v, TUNING, out)).toBe(true);
    expect(s.vy).toBeGreaterThan(0);
    expect(s.vx).toBeGreaterThan(0);
    const e = out.find((o) => o.t === 'bounce');
    expect(e && e.t === 'bounce' && e.special).toBe('shelf');
    expect(e && e.t === 'bounce' && e.mushroomId).toBe(specialEventId(shelf));
  });
});
