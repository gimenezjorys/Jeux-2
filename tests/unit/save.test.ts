import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fnv1a32 } from '../../src/core/hash';
import { mulberry32, type Rng } from '../../src/core/rng';
import { BIOME_1 } from '../../src/data/biomes';
import { MAX_MASS } from '../../src/data/tiers';
import { maxLevel } from '../../src/data/upgrades';
import { simulateFlight } from '../../src/sim/flight';
import { baseR } from '../../src/sim/mushroom';
import { buy, endLaunch, endLaunchFromFlight, flightContextOf, newRun, type RunState } from '../../src/sim/run';
import {
  addPendingTouch,
  CORRUPT_KEY,
  DEFAULT_OPTIONS,
  decodeSave,
  FLIGHT_KEY,
  loadGame,
  SAVE_KEY,
  type Storage,
  saveRun,
  serialize,
  startPendingFlight,
} from '../../src/state/save';

function mem(init: Record<string, string> = {}): Storage & { m: Map<string, string> } {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

/** Partie de référence : quelques lancers, un achat. */
function sampleRun(): RunState {
  const r = newRun(BIOME_1);
  for (const [x, b] of [
    [25, 2],
    [31.5, 3],
    [44, 1],
    [52.2, 4],
    [19, 0],
    [70, 5],
  ] as const)
    endLaunch(r, x, false, b, { perfects: 1, ticks: 700, nowMs: 1000 * r.launches });
  buy(r, 'flaps', 9000);
  return r;
}
const bodyOf = (text: string) => JSON.parse(JSON.parse(text).body);

function checkInvariants(r: RunState) {
  const ms = r.garden.mushrooms;
  expect(ms.length).toBeLessThanOrEqual(60);
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    expect(Number.isFinite(m.x)).toBe(true);
    expect(Number.isInteger(m.mass) && m.mass >= 1 && m.mass <= MAX_MASS).toBe(true);
    if (i > 0) expect(m.x - ms[i - 1].x).toBeGreaterThanOrEqual(baseR(m) + baseR(ms[i - 1]));
  }
  expect(Number.isInteger(r.spores) && r.spores >= 0).toBe(true);
  for (const [id, n] of Object.entries(r.levels)) expect(n >= 0 && n <= maxLevel(id as 'flaps')).toBe(true);
  expect(r.objectives.active).toHaveLength(3);
}

describe('sauvegarde v2', () => {
  it('aller-retour exact', () => {
    const r = sampleRun();
    const opts = { music: 0.2, sfx: 0.5, lang: 'en' as const, reducedFx: true };
    const t = serialize(r, opts, 7);
    const d = decodeSave(t);
    expect(d.status).toBe('ok');
    expect(d.rev).toBe(7);
    expect(d.options).toEqual(opts);
    expect(d.run?.levels).toEqual(r.levels);
    expect(d.run?.objectives).toEqual(r.objectives);
    expect(d.run?.records).toEqual(r.records);
    expect(d.run?.metrics).toEqual(r.metrics);
    expect(bodyOf(serialize(d.run as RunState, opts, 7))).toEqual(bodyOf(t));
  });
  it('migration depuis le format 1 (fichier gardé)', () => {
    const text = readFileSync(new URL('../fixtures/save-v1.json', import.meta.url), 'utf8');
    const st = mem({ [SAVE_KEY]: text });
    const g = loadGame(st);
    expect(g.status).toBe('ok');
    expect(g.run.launches).toBe(4);
    expect(g.run.spores).toBe(131);
    expect(g.run.firstFusionAt).toBe(3);
    expect(g.run.records[1].distance).toBe(27.3);
    expect(g.run.garden.mushrooms.map((m) => [m.x, m.mass, m.wild])).toEqual([
      [8, 2, true],
      [14, 3, false],
      [20, 2, true],
      [24.2, 1, false], // 27,3 m : dans la zone de la marguerite, poussé au bord (vague 4)
      [36, 1, true],
      [50, 2, true],
      [66, 1, true],
      [84, 2, true],
      [104, 1, true],
    ]);
    expect(g.run.objectives.active.map((a) => a?.type)).toEqual(['distance', 'bounces', 'garden']);
    expect(g.run.objectives.active[2]?.target).toBe(5);
    expect(g.options).toEqual(DEFAULT_OPTIONS);
  });
  it('sauvegarde trop récente : jeu en mémoire sans écrire', () => {
    const st = mem({ [SAVE_KEY]: '{"v":99,"rev":1,"sum":0,"body":""}' });
    const g = loadGame(st);
    expect(g.status).toBe('tooNew');
    expect(g.writable).toBe(false);
    expect(st.m.has(CORRUPT_KEY)).toBe(false);
  });
  it('champ invalide → valeur par défaut, statut recovered', () => {
    const r = sampleRun();
    const body = bodyOf(serialize(r));
    body.levels.tempo = 99;
    body.garden.push([-3, 1, 'c', 0]);
    const s = JSON.stringify(body);
    const d = decodeSave(JSON.stringify({ v: 2, rev: 1, sum: fnv1a32(s), body: s }));
    expect(d.status).toBe('recovered');
    expect(d.run?.levels.tempo).toBe(0);
    expect(d.run?.garden.mushrooms.length).toBe(r.garden.mushrooms.length);
  });

  it('500 sauvegardes abîmées au hasard ne plantent jamais le chargement', () => {
    const base = serialize(sampleRun(), DEFAULT_OPTIONS, 3);
    const rng = mulberry32(20261215);
    const junk = [null, -1, 1.5, 1e300, 'x', {}, [], true, [1, 2], { a: 1 }, 0, 99999];
    const pick = <T>(g: Rng, a: readonly T[]): T => a[g.int(0, a.length - 1)];
    const counts: Record<string, number> = {};
    for (let n = 0; n < 500; n++) {
      let text: string;
      if (n % 2 === 0) {
        // abîme le texte brut
        const c = [...base];
        const k = rng.int(1, 6);
        for (let i = 0; i < k; i++) {
          const p = rng.int(0, c.length - 1);
          const op = rng.int(0, 3);
          if (op === 0) c[p] = String.fromCharCode(rng.int(32, 126));
          else if (op === 1) c.splice(p, 1);
          else if (op === 2) c.splice(p, 0, pick(rng, ['{', '}', '"', ',', '0', ']']));
          else c.length = p;
        }
        text = c.join('');
      } else {
        // abîme un champ du corps et recalcule la somme : la validation champ par champ travaille
        const body = bodyOf(base);
        const k = rng.int(1, 4);
        for (let i = 0; i < k; i++) {
          let node = body;
          for (let depth = 0; depth < 4; depth++) {
            const keys = Object.keys(node);
            if (!keys.length) break;
            const key = pick(rng, keys);
            const child = node[key];
            if (child && typeof child === 'object' && rng.next() < 0.6) node = child;
            else {
              node[key] = pick(rng, junk);
              break;
            }
          }
        }
        const s = JSON.stringify(body);
        text = JSON.stringify({ v: 2, rev: 3, sum: fnv1a32(s), body: s });
      }
      const st = mem({ [SAVE_KEY]: text });
      const g = loadGame(st);
      counts[g.status] = (counts[g.status] ?? 0) + 1;
      expect(['ok', 'recovered', 'corrupt']).toContain(g.status);
      checkInvariants(g.run);
      if (g.status === 'corrupt') expect(st.m.get(CORRUPT_KEY)).toBe(text);
      // la partie rechargée se joue
      endLaunch(g.run, 40, false, 2);
      checkInvariants(g.run);
    }
    expect(counts.corrupt).toBeGreaterThan(100);
    expect(counts.recovered).toBeGreaterThan(100);
  });
});

describe('essai consommé au lâcher (ARCH 7.4)', () => {
  const touches = [40, 95, 160, 230, 300];
  /** premier tir du balayage qui rebondit au moins deux fois avec ces touchers */
  const input = (() => {
    const r = sampleRun();
    for (let a = 300; a <= 650; a += 10)
      for (let p = 500; p <= 1000; p += 20) {
        const o = simulateFlight(flightContextOf(r), { angleDeciDeg: a, powerPermille: p }, touches);
        if (o.bounces >= 2 && o.flapsUsed + o.perfects > 0) return { angleDeciDeg: a, powerPermille: p };
      }
    throw new Error('aucun tir');
  })();

  it('un vol interrompu donne le même résultat que le vol complet', () => {
    const saved = serialize(sampleRun(), DEFAULT_OPTIONS, 5);
    // vol complet, sans interruption
    const a = decodeSave(saved).run as RunState;
    const o = simulateFlight(flightContextOf(a), input, touches);
    expect(o.bounces).toBeGreaterThanOrEqual(2);
    const resA = endLaunchFromFlight(a, o, a.metrics.lastMs);
    // vol interrompu : lâcher et touchers écrits, page rechargée
    const st = mem({ [SAVE_KEY]: saved });
    const before = decodeSave(saved).run as RunState;
    const p = startPendingFlight(st, before, input);
    for (const t of touches) addPendingTouch(st, p, t);
    expect(JSON.parse(st.m.get(FLIGHT_KEY) as string)).toMatchObject({ launchNo: 7, touchTicks: touches });
    const g = loadGame(st);
    expect(g.replayed).toEqual(resA);
    expect(st.m.has(FLIGHT_KEY)).toBe(false);
    expect(g.run.launches).toBe(7);
    expect(bodyOf(st.m.get(SAVE_KEY) as string)).toEqual(bodyOf(serialize(a, DEFAULT_OPTIONS, 6)));
    expect(decodeSave(st.m.get(SAVE_KEY) as string).rev).toBe(6);
  });
  it('premier lancer interrompu sans sauvegarde : rejoué sur une partie neuve', () => {
    const st = mem();
    const p = startPendingFlight(st, newRun(BIOME_1), input);
    addPendingTouch(st, p, 50);
    const g = loadGame(st);
    expect(g.status).toBe('new');
    expect(g.replayed).not.toBeNull();
    expect(g.run.launches).toBe(1);
    expect(st.m.has(SAVE_KEY)).toBe(true);
    expect(st.m.has(FLIGHT_KEY)).toBe(false);
  });
  it('vol déjà appliqué : clé supprimée sans rejouer ; saveRun de fin de lancer la supprime', () => {
    const r = sampleRun();
    const st = mem();
    startPendingFlight(st, r, input);
    endLaunch(r, 30, false, 1);
    expect(saveRun(st, r)).toBe(true);
    expect(st.m.has(FLIGHT_KEY)).toBe(false);
    startPendingFlight(st, { ...r, launches: r.launches - 1 }, input);
    const g = loadGame(st);
    expect(g.replayed).toBeNull();
    expect(g.run.launches).toBe(r.launches);
    expect(st.m.has(FLIGHT_KEY)).toBe(false);
  });
  it('vol en cours illisible : ignoré', () => {
    const st = mem({ [FLIGHT_KEY]: '{"launchNo":1,"input":{}}' });
    const g = loadGame(st);
    expect(g.replayed).toBeNull();
    expect(st.m.has(FLIGHT_KEY)).toBe(false);
  });
  it('saveRun garde les options en place', () => {
    const st = mem();
    const r = sampleRun();
    saveRun(st, r, { ...DEFAULT_OPTIONS, lang: 'en' });
    saveRun(st, r);
    expect(loadGame(st).options.lang).toBe('en');
    expect(loadGame(st).rev).toBe(2);
  });
});
