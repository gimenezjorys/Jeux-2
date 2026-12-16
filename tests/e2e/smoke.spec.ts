import { expect, type Page, test } from '@playwright/test';

/** Fumées 1 à 8 d'ARCHITECTURE 9.2, plus boutique, pause, première minute, relais et porte. */
type Mush = { id: number; x: number; mass: number; wild: boolean; type: string };
type State = {
  phase: string;
  status: string;
  modal: string | null;
  lang: string;
  options: { music: number; sfx: number; lang: string | null; reducedFx: boolean | null };
  launches: number;
  spores: number;
  levels: Record<string, number>;
  relayLit: boolean;
  relays: number;
  doorReached: boolean;
  biome: number;
  unlocked: number;
  achievements: string[];
  mushrooms: Mush[];
  pending: { launchNo: number; input: { angleDeciDeg: number; powerPermille: number }; touchTicks: number[] } | null;
  stateHash: number;
};
type Zone = { id: string; x: number; y: number; w: number; h: number };
type Hook = {
  phase(): string;
  state(): State;
  run(): { launches: number; spores: number; mushrooms: Mush[] };
  viewport(): { seedCssPx: number; cap1CssPx: number; portrait: boolean };
  lastInputs(): { touches: number[] } | null;
  measures(): Record<string, unknown>;
  objects(): number;
  texts(): string[];
  zones(): Zone[];
  referenceHash(pre: string, pending: string): number | null;
  setTimeScale(k: number): void;
  launch(a: number, p: number): void;
  launchScripted(a: number, p: number, ticks: number[]): void;
  finishAt(x: number, door: boolean): void;
  buy(id: string): { ok: boolean };
  give(n: number): void;
  tap(): void;
  next(): void;
  reset(): void;
  travel(id: number): boolean;
  daily(): {
    open: boolean;
    active: boolean;
    used: number;
    left: number;
    best: number;
    streak: number;
    gotReward: number;
  };
  enterDaily(): boolean;
  friche(): {
    open: boolean;
    active: boolean;
    parcel: number;
    reserve: number;
    over: boolean;
    score: { parcels: number; meters: number } | null;
    best: { parcels: number; meters: number } | null;
  };
  enterFriche(): boolean;
  winter(): {
    open: boolean;
    active: boolean;
    started: boolean;
    spring: boolean;
    relaysLit: number;
    relays: number;
    next: { have: number; need: number } | null;
    frozen: number;
    biome: number;
    springs: number;
    patins: boolean;
    done: boolean;
  };
  enterWinter(): boolean;
  winterLightAll(): void;
  exitSide(): void;
  openMap(): void;
  setClock(ms: number): void;
  setPlayMs(ms: number): void;
  autoPerfect(on: boolean): void;
  saveCode(): string;
  applySaveCode(code: string): string;
  petals(): { owned: number[]; hat: string | null; trail: string | null };
  givePetals(ids: number[]): void;
};
declare global {
  interface Window {
    __boingarden: Hook;
  }
}

/** Nombres, unités et signes seulement : aucun mot pendant la première minute (GDD 2). */
const NO_WORDS = /^[\d\s.,%°m+×−\-➜  ]*$/;

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });
  page.on('requestfailed', (r) => errors.push(`requête en échec : ${r.url()}`));
  return errors;
}

async function boot(page: Page, reset = true): Promise<string[]> {
  const errors = watch(page);
  await page.goto('/?test=1');
  await page.waitForFunction(() => !!window.__boingarden && window.__boingarden.zones().length > 0, null, {
    timeout: 5000,
  });
  if (reset) await page.evaluate(() => window.__boingarden.reset());
  return errors;
}

const st = (page: Page) => page.evaluate(() => window.__boingarden.state());

async function waitPhase(page: Page, phase: string, timeout = 20000) {
  await page.waitForFunction((p) => window.__boingarden.phase() === p, phase, { timeout });
}

/**
 * Recharge la page en écrivant le stockage avant le démarrage du jeu : un rechargement cache l'onglet,
 * et le jeu sauvegarde alors (ARCH 7.2), ce qui écraserait une valeur posée juste avant.
 */
async function reloadWith(page: Page, set: Record<string, string | null>) {
  const tag = `inj-${Math.random()}`;
  await page.addInitScript(
    ([set, tag]) => {
      if (sessionStorage.getItem(tag as string)) return;
      sessionStorage.setItem(tag as string, '1');
      for (const [k, v] of Object.entries(set as Record<string, string | null>)) {
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      }
    },
    [set, tag] as const,
  );
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
}

async function zone(page: Page, id: string): Promise<Zone> {
  const zs = await page.evaluate(() => window.__boingarden.zones());
  const z = zs.find((k) => k.id === id);
  if (!z) throw new Error(`zone ${id} absente : ${zs.map((k) => k.id).join(', ')}`);
  return z;
}

async function click(page: Page, id: string) {
  const z = await zone(page, id);
  await page.mouse.click(z.x + z.w / 2, z.y + z.h / 2);
}

test('fumée 1 : chargement, 3 sauvages, cibles ≥ 48 px, aucun mot, main fantôme (0 s)', async ({ page }, info) => {
  const t0 = Date.now();
  const errors = await boot(page);
  await waitPhase(page, 'aim', 5000);
  expect(Date.now() - t0).toBeLessThan(5000);
  await expect(page.locator('canvas')).toHaveCount(1);
  const s = await st(page);
  expect(s.mushrooms.map((m) => m.x)).toEqual([8, 14, 20]);
  const vp = await page.evaluate(() => window.__boingarden.viewport());
  expect(vp.seedCssPx).toBeGreaterThanOrEqual(24);
  expect(vp.cap1CssPx).toBeGreaterThanOrEqual(40 - 0.5);
  const size = page.viewportSize();
  if (!size) throw new Error('viewport');
  for (const z of await page.evaluate(() => window.__boingarden.zones())) {
    expect(Math.min(z.w, z.h), z.id).toBeGreaterThanOrEqual(48);
    // rien d'utile dans les 8 % du bord
    expect(z.x).toBeGreaterThanOrEqual(size.width * 0.08 - 1);
    expect(z.y + z.h).toBeLessThanOrEqual(size.height * 0.92 + 1);
  }
  for (const s of await page.evaluate(() => window.__boingarden.texts())) expect(s).toMatch(NO_WORDS);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `test-results/minute-00s-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 2 : tirer-lâcher au pointeur, toucher en vol, 5 sauvages après le lancer 1 (5 s)', async ({
  page,
}, info) => {
  const errors = await boot(page);
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('canevas absent');
  const x = box.x + box.width * 0.55;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 90, y + 90, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__boingarden.phase())).toBe('flight');
  await page.mouse.click(x, y);
  for (const s of await page.evaluate(() => window.__boingarden.texts())) expect(s).toMatch(NO_WORDS);
  await page.screenshot({ path: `test-results/vol-${info.project.name}.png` });
  await waitPhase(page, 'result');
  const s = await st(page);
  expect(s.launches).toBe(1);
  expect(s.spores).toBeGreaterThan(0);
  const own = s.mushrooms.filter((m) => !m.wild).length;
  const masses = s.mushrooms.reduce((a, m) => a + m.mass, 0);
  expect(own > 0 || masses > 6).toBe(true);
  for (const wx of [36, 50, 66, 84, 104]) expect(s.mushrooms.some((m) => Math.abs(m.x - wx) < 3)).toBe(true);
  await page.waitForTimeout(1600);
  for (const s of await page.evaluate(() => window.__boingarden.texts())) expect(s).toMatch(NO_WORDS);
  await page.screenshot({ path: `test-results/minute-05s-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 3 : rechargement après des lancers, achat à la boutique puis rechargement (25 s)', async ({
  page,
}, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.setTimeScale(6));
  for (let i = 0; i < 3; i++) {
    await page.evaluate((i) => window.__boingarden.launch(380 + i * 60, 650 + i * 100), i);
    await waitPhase(page, 'result');
  }
  const s0 = await st(page);
  if (s0.spores < 75) await page.evaluate((n) => window.__boingarden.give(n), 75 - s0.spores);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/minute-25s-${info.project.name}.png` });
  // boutique au pointeur : seules les Ailes s'achètent tant qu'elles ne sont pas achetées ;
  // les autres cartes sont visibles mais verrouillées (GDD 6.2)
  await click(page, 'shop');
  await expect.poll(async () => (await st(page)).modal).toBe('shop');
  const ids = async (p: string) =>
    (await page.evaluate(() => window.__boingarden.zones())).filter((z) => z.id.startsWith(p)).map((z) => z.id);
  expect(await ids('card:')).toEqual(['card:flaps']);
  expect(await ids('buy:')).toEqual(['buy:flaps']);
  const texts0 = await page.evaluate(() => window.__boingarden.texts());
  expect(texts0.some((s) => /0 → 1/.test(s))).toBe(true);
  expect(texts0.some((s) => /Ailes|Wings/.test(s) && /abord|first/.test(s))).toBe(true);
  await click(page, 'buy:flaps');
  await expect.poll(async () => (await st(page)).levels.flaps).toBe(1);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/boutique-${info.project.name}.png` });
  expect(await ids('card:')).toHaveLength(5); // + Foulée (M59)
  expect(await ids('buy:')).toHaveLength(5);
  // toucher une carte la choisit (aperçu) sans l'acheter
  const before0 = await st(page);
  await click(page, 'card:tempo');
  await page.waitForTimeout(100);
  expect((await st(page)).spores).toBe(before0.spores);
  for (const z of await page.evaluate(() => window.__boingarden.zones()))
    expect(Math.min(z.w, z.h), z.id).toBeGreaterThanOrEqual(48);
  await click(page, 'close');
  await expect.poll(async () => (await st(page)).modal).toBe(null);
  const before = await st(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
  const after = await st(page);
  expect(after.status).toBe('ok');
  expect(after.mushrooms).toEqual(before.mushrooms);
  expect(after.spores).toBe(before.spores);
  expect(after.levels).toEqual(before.levels);
  expect(after.stateHash).toBe(before.stateHash);
  expect(errors).toEqual([]);
});

test('fumée 4 : changement d’orientation en plein vol', async ({ page }, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.setTimeScale(0.5));
  await page.evaluate(() => window.__boingarden.launch(450, 900));
  await waitPhase(page, 'flight');
  const size = page.viewportSize();
  if (!size) throw new Error('viewport');
  await page.setViewportSize({ width: size.height, height: size.width });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/rotation-${info.project.name}.png` });
  expect((await page.evaluate(() => window.__boingarden.viewport())).portrait).toBe(size.width > size.height);
  await page.evaluate(() => window.__boingarden.setTimeScale(4));
  await waitPhase(page, 'result');
  expect((await st(page)).launches).toBe(1);
  expect(errors).toEqual([]);
});

test('fumée 5 : sauvegarde abîmée injectée', async ({ page }, info) => {
  const errors = await boot(page);
  await reloadWith(page, { 'boingarden:A': '{"v":2,"rev":4,"sum":1,"body":"{}"}' });
  const s = await st(page);
  expect(['recovered', 'corrupt']).toContain(s.status);
  expect(s.phase).toBe('aim');
  expect(s.mushrooms).toHaveLength(3);
  expect(await page.evaluate(() => localStorage.getItem('boingarden:corrupt'))).not.toBeNull();
  await page.screenshot({ path: `test-results/abimee-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 6 : clavier seul (lancer, toucher, Espace maintenu, pause et boutique)', async ({ page }, info) => {
  const errors = await boot(page);
  await page.locator('canvas').click({ position: { x: 5, y: 5 }, force: true });
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  // Échap annule d'abord la visée, puis met en pause
  await page.keyboard.press('Escape');
  expect((await st(page)).modal).toBe(null);
  await page.keyboard.press('Escape');
  expect((await st(page)).modal).toBe('pause');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  expect((await st(page)).options.music).toBeCloseTo(0.6);
  await page.keyboard.press('Escape');
  expect((await st(page)).modal).toBe(null);
  await page.keyboard.press('KeyB');
  expect((await st(page)).modal).toBe('shop');
  await page.keyboard.press('KeyB');
  expect((await st(page)).modal).toBe(null);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__boingarden.phase())).toBe('flight');
  await page.keyboard.press('Space');
  await waitPhase(page, 'result');
  expect((await page.evaluate(() => window.__boingarden.lastInputs()))?.touches.length).toBe(1);
  // Espace maintenu au retour au lance-pierre ne lance jamais
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__boingarden.phase())).toBe('aim');
  await page.keyboard.up('Space');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__boingarden.phase())).toBe('aim');
  await page.screenshot({ path: `test-results/clavier-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 7 : dix lancers enchaînés, objets affichés stables', async ({ page }, info) => {
  // dix vols complets : ~29 s en portrait sur la machine de test (rendu logiciel, sans GPU) ; marge doublée
  test.setTimeout(60_000);
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.setTimeScale(6));
  let count = 0;
  for (let i = 0; i < 10; i++) {
    await page.evaluate((i) => window.__boingarden.launch(350 + (i % 4) * 60, 600 + (i % 3) * 150), i);
    await waitPhase(page, 'result');
    if (i === 1) count = await page.evaluate(() => window.__boingarden.objects());
  }
  expect(await page.evaluate(() => window.__boingarden.objects())).toBe(count);
  const s = await st(page);
  expect(s.launches).toBe(10);
  expect(s.mushrooms.some((m) => !m.wild)).toBe(true);
  const m = await page.evaluate(() => window.__boingarden.measures());
  expect(m.firstCrash).not.toBeNull();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/jardin-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 8 : rechargement en plein vol après 2 touchers, essai consommé', async ({ page }) => {
  const errors = await boot(page);
  const pre = await page.evaluate(() => localStorage.getItem('boingarden:A'));
  if (!pre) throw new Error('sauvegarde absente');
  await page.evaluate(() => window.__boingarden.setTimeScale(0.3));
  await page.evaluate(() => window.__boingarden.launch(450, 900));
  await waitPhase(page, 'flight');
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(150);
    await page.evaluate(() => window.__boingarden.tap());
  }
  await expect.poll(async () => (await st(page)).pending?.touchTicks.length).toBe(2);
  expect(await page.evaluate(() => window.__boingarden.phase())).toBe('flight');
  const pend = await page.evaluate(() => localStorage.getItem('boingarden:vol'));
  if (!pend) throw new Error('vol en cours absent');
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
  const a = await st(page);
  expect(a.launches).toBe(1);
  expect(a.phase).toBe('result');
  expect(a.pending).toBeNull();
  expect(await page.evaluate(([p, v]) => window.__boingarden.referenceHash(p, v), [pre, pend])).toBe(a.stateHash);
  // le même vol joué en entier dans la boucle réelle, avec ces 2 touchers
  const p = JSON.parse(pend) as { input: { angleDeciDeg: number; powerPermille: number }; touchTicks: number[] };
  await reloadWith(page, { 'boingarden:A': pre, 'boingarden:vol': null });
  expect((await st(page)).launches).toBe(0);
  await page.evaluate(() => window.__boingarden.setTimeScale(4));
  await page.evaluate(
    (p) => window.__boingarden.launchScripted(p.input.angleDeciDeg, p.input.powerPermille, p.touchTicks),
    p,
  );
  await waitPhase(page, 'result');
  expect((await st(page)).stateHash).toBe(a.stateHash);
  // impossible de rejouer l'essai : un rechargement ne rejoue rien
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
  expect((await st(page)).launches).toBe(1);
  expect(errors).toEqual([]);
});

test('pause : langue immédiate, effets réduits, effacement en double confirmation', async ({ page }, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.launch(450, 700));
  await waitPhase(page, 'result');
  await click(page, 'pause');
  expect((await st(page)).modal).toBe('pause');
  await click(page, 'lang-en');
  expect((await st(page)).lang).toBe('en');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__boingarden.texts())).toContain('Resume');
  await click(page, 'lang-fr');
  expect(await page.evaluate(() => window.__boingarden.texts())).toContain('Reprendre');
  // effets réduits, tolérance et vitesse : panneau « Rythme & confort » (M48)
  await click(page, 'comfort');
  expect((await st(page)).modal).toBe('comfort');
  await click(page, 'reduced');
  expect((await st(page)).options.reducedFx).not.toBeNull();
  await click(page, 'comfort-1.5');
  await click(page, 'speed-0.8');
  expect((await st(page)).options).toMatchObject({ comfort: 1.5, speed: 0.8 });
  await click(page, 'comfort-back');
  expect((await st(page)).modal).toBe('pause');
  await page.screenshot({ path: `test-results/pause-${info.project.name}.png` });
  await click(page, 'erase');
  await click(page, 'erase-yes');
  expect((await st(page)).launches).toBe(1);
  await click(page, 'erase-yes');
  const s = await st(page);
  expect(s.launches).toBe(0);
  expect(s.mushrooms).toHaveLength(3);
  // « Tes données » (M47) : la ligne 🔒 ouvre l'écran, Retour ramène à la Pause
  await click(page, 'privacy');
  expect((await st(page)).modal).toBe('data');
  await click(page, 'data-back');
  expect((await st(page)).modal).toBe('pause');
  await click(page, 'resume');
  expect((await st(page)).modal).toBe(null);
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
  expect((await st(page)).launches).toBe(0);
  expect(errors).toEqual([]);
});

test('relais et porte : lance-pierre qui sort de terre, biome terminé, on continue', async ({ page }, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.finishAt(142.4, false));
  await waitPhase(page, 'result');
  const s = await st(page);
  expect(s.relayLit).toBe(true);
  expect(s.relays).toBe(1); // 1er des 3 relais du Pré (livraison 1)
  // des sauvages poussent après le relais (151, 161, 172 m) ; celui de 161 m, sur la place du polypore (160 m), est
  // décalé à son bord (164 m) ; celui de 151 m peut se confondre avec le champignon planté à côté
  expect(s.mushrooms.filter((m) => m.x > 142.3).length).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `test-results/relais-${info.project.name}.png` });
  const spores = s.spores;
  await page.evaluate(() => window.__boingarden.finishAt(569, true));
  await expect.poll(async () => (await st(page)).modal).toBe('door');
  const d = await st(page);
  expect(d.doorReached).toBe(true);
  expect(d.spores - spores).toBeGreaterThanOrEqual(200);
  expect(d.mushrooms.some((m) => m.x >= 568)).toBe(false);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/porte-${info.project.name}.png` });
  expect(d.unlocked).toBe(2);
  // Entrée = gros bouton « vers le Marais »
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await st(page)).phase).toBe('aim');
  const m = await st(page);
  expect(m.modal).toBe(null);
  expect(m.biome).toBe(2);
  expect(m.mushrooms.map((k) => k.x)).toEqual([10, 21, 40, 75, 110]);
  expect(errors).toEqual([]);
});

test('Marais : nénuphar dans une mare, carte, retour au Pré, rechargement', async ({ page }, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.finishAt(60, false));
  await waitPhase(page, 'result');
  await page.evaluate(() => {
    window.__boingarden.next();
    window.__boingarden.travel(2);
  });
  await expect.poll(async () => (await st(page)).biome).toBe(2);
  await page.evaluate(() => window.__boingarden.finishAt(30, false));
  await waitPhase(page, 'result');
  const s = await st(page);
  expect(s.mushrooms.some((m) => m.type === 'lily' && m.x > 27 && m.x < 35)).toBe(true);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/marais-${info.project.name}.png` });
  // carte : bouton du HUD, puis retour au Pré
  await page.evaluate(() => window.__boingarden.next());
  const z = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'map');
  expect(z).toBeTruthy();
  await page.mouse.click((z?.x ?? 0) + 20, (z?.y ?? 0) + 20);
  await expect.poll(async () => (await st(page)).modal).toBe('map');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/carte-${info.project.name}.png` });
  const go = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'go:1');
  expect(go).toBeTruthy();
  await page.mouse.click((go?.x ?? 0) + 30, (go?.y ?? 0) + 20);
  await expect.poll(async () => (await st(page)).biome).toBe(1);
  expect((await st(page)).mushrooms.some((m) => Math.abs(m.x - 60) < 3)).toBe(true);
  // rechargement : on reste au Pré, le Marais garde son nénuphar
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  expect((await st(page)).biome).toBe(1);
  await page.evaluate(() => window.__boingarden.travel(2));
  await expect.poll(async () => (await st(page)).biome).toBe(2);
  expect((await st(page)).mushrooms.some((m) => m.type === 'lily')).toBe(true);
  expect(errors).toEqual([]);
});

test('Lancer du jour : 5 essais, récompense unique, retour à l’aventure, rien rendu au rechargement', async ({
  page,
}, info) => {
  const DAY = Date.UTC(2026, 11, 15, 12);
  // date figée (Date seulement, les minuteries tournent) : le rechargement retrouve le même jour
  await page.clock.setFixedTime(DAY);
  const errors = await boot(page);
  await page.evaluate((ms) => window.__boingarden.setClock(ms), DAY);
  // fermé avant la porte du Pré
  expect(await page.evaluate(() => window.__boingarden.enterDaily())).toBe(false);
  await page.evaluate(() => window.__boingarden.travel(2));
  await expect.poll(async () => (await st(page)).biome).toBe(2);
  const sporesBefore = (await st(page)).spores;
  expect(await page.evaluate(() => window.__boingarden.daily().open)).toBe(true);
  // la carte propose le jour
  await page.evaluate(() => window.__boingarden.next());
  const mz = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'map');
  await page.mouse.click((mz?.x ?? 0) + 20, (mz?.y ?? 0) + 20);
  await expect.poll(async () => (await st(page)).modal).toBe('map');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/carte-jour-${info.project.name}.png` });
  const dz = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'daily');
  expect(dz).toBeTruthy();
  await page.mouse.click((dz?.x ?? 0) + 30, (dz?.y ?? 0) + 20);
  await expect.poll(async () => page.evaluate(() => window.__boingarden.daily().active)).toBe(true);
  // pas de boutique dans le jardin du jour
  expect((await page.evaluate(() => window.__boingarden.zones())).some((k) => k.id === 'shop')).toBe(false);
  for (let i = 0; i < 2; i++) {
    await page.evaluate((x) => window.__boingarden.finishAt(x, false), 40 + i * 10);
    await waitPhase(page, 'result');
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/jour-${info.project.name}.png` });
  // rechargement : les essais joués restent joués, le jardin du jour aussi
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  await page.evaluate((ms) => window.__boingarden.setClock(ms), DAY);
  expect((await st(page)).biome).toBe(2);
  expect(await page.evaluate(() => window.__boingarden.enterDaily())).toBe(true);
  const d2 = await page.evaluate(() => window.__boingarden.daily());
  expect(d2.used).toBe(2);
  expect(d2.best).toBeCloseTo(50, 0);
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.__boingarden.finishAt(30, false));
    await waitPhase(page, 'result');
  }
  // le bilan s'ouvre 0,7 s (temps du jeu) après le dernier atterrissage
  await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('dailyEnd');
  const d5 = await page.evaluate(() => window.__boingarden.daily());
  expect(d5.left).toBe(0);
  expect(d5.gotReward).toBe(100);
  expect(d5.streak).toBe(1);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/jour-bilan-${info.project.name}.png` });
  const cz = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'continue');
  await page.mouse.click((cz?.x ?? 0) + 30, (cz?.y ?? 0) + 20);
  await expect.poll(async () => page.evaluate(() => window.__boingarden.daily().active)).toBe(false);
  expect((await st(page)).biome).toBe(2);
  expect((await st(page)).spores).toBe(sporesBefore + 100);
  // une seule récompense par jour
  expect(await page.evaluate(() => window.__boingarden.enterDaily())).toBe(true);
  await expect.poll(async () => (await st(page)).modal).toBe('dailyEnd');
  expect((await page.evaluate(() => window.__boingarden.daily())).gotReward).toBe(0);
  expect(errors).toEqual([]);
});

test('Friche : fermée avant la fin, porte = parcelle suivante, graine gardée débitée, bilan et record', async ({
  page,
}, info) => {
  const errors = await boot(page);
  const fr = () => page.evaluate(() => window.__boingarden.friche());
  expect(await page.evaluate(() => window.__boingarden.enterFriche())).toBe(false);
  // fin du jeu : porte de la Grotte
  await page.evaluate(() => window.__boingarden.travel(4));
  await expect.poll(async () => (await st(page)).biome).toBe(4);
  await page.evaluate(() => window.__boingarden.finishAt(1000, true));
  await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('end');
  await page.waitForTimeout(1800);
  await click(page, 'friche');
  await expect.poll(async () => (await fr()).active).toBe(true);
  const sporesBefore = (await st(page)).spores;
  expect((await fr()).parcel).toBe(1);
  expect((await fr()).reserve).toBe(12);
  expect((await page.evaluate(() => window.__boingarden.zones())).some((k) => k.id === 'shop')).toBe(false);
  await page.evaluate(() => window.__boingarden.finishAt(20, false));
  await waitPhase(page, 'result');
  await page.evaluate(() => window.__boingarden.finishAt(1000, true));
  await expect.poll(async () => (await fr()).parcel, { timeout: 15000 }).toBe(2);
  expect((await fr()).reserve).toBe(14);
  await waitPhase(page, 'aim');
  await page.screenshot({ path: `test-results/friche-${info.project.name}.png` });
  // rechargement : la partie reprend à la parcelle 2, l'aventure n'a rien gagné
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  expect((await st(page)).spores).toBe(sporesBefore);
  expect(await page.evaluate(() => window.__boingarden.enterFriche())).toBe(true);
  expect((await fr()).parcel).toBe(2);
  for (let i = 0; i < 20 && !(await fr()).over; i++) {
    await page.evaluate((x) => window.__boingarden.finishAt(x, false), 10 + i);
    await waitPhase(page, 'result');
  }
  await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('fricheEnd');
  const f = await fr();
  expect(f.score).toEqual({ parcels: 1, meters: 23 });
  expect(f.best).toEqual({ parcels: 1, meters: 23 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/friche-bilan-${info.project.name}.png` });
  await click(page, 'continue');
  await expect.poll(async () => (await fr()).active).toBe(false);
  expect((await st(page)).biome).toBe(4);
  expect((await st(page)).spores).toBe(sporesBefore);
  expect(errors).toEqual([]);
});

test('Hiver : fermé avant la fin, ouvert depuis la carte, jardin gelé, porte fermée, reprise au rechargement', async ({
  page,
}, info) => {
  test.setTimeout(60_000); // 4 biomes enchaînés : ~30 s
  const errors = await boot(page);
  const wi = () => page.evaluate(() => window.__boingarden.winter());
  expect(await page.evaluate(() => window.__boingarden.enterWinter())).toBe(false);
  await page.evaluate(() => window.__boingarden.travel(4));
  await expect.poll(async () => (await st(page)).biome).toBe(4);
  await page.evaluate(() => window.__boingarden.finishAt(1000, true));
  await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('end');
  await page.waitForTimeout(1800);
  await click(page, 'continue');
  await page.evaluate(() => window.__boingarden.openMap());
  await expect.poll(async () => (await st(page)).modal).toBe('map');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/hiver-carte-${info.project.name}.png` });
  await click(page, 'go:winter');
  await expect.poll(async () => (await wi()).active).toBe(true);
  const w = await wi();
  expect(w.relays).toBe(3);
  expect(w.relaysLit).toBe(0);
  expect((await st(page)).biome).toBe(1);
  expect((await page.evaluate(() => window.__boingarden.zones())).some((k) => k.id === 'shop')).toBe(false);
  await waitPhase(page, 'aim');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `test-results/hiver-${info.project.name}.png` });
  const sporesBefore = (await st(page)).spores;
  // la porte reste fermée tant que les relais dorment : pas de printemps
  await page.evaluate(() => window.__boingarden.finishAt(1000, true));
  await waitPhase(page, 'result');
  expect((await st(page)).modal).not.toBe('spring');
  expect((await wi()).spring).toBe(false);
  expect((await st(page)).spores).toBe(sporesBefore);
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  expect((await wi()).started).toBe(true);
  expect(await page.evaluate(() => window.__boingarden.enterWinter())).toBe(true);
  expect((await wi()).active).toBe(true);
  // relais allumés : la porte ouvre le Printemps, tout le jardin dégèle
  await waitPhase(page, 'aim');
  await page.evaluate(() => window.__boingarden.winterLightAll());
  await page.evaluate(() => window.__boingarden.finishAt(1000, true));
  await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('spring');
  expect((await wi()).spring).toBe(true);
  expect((await wi()).frozen).toBe(0);
  expect((await st(page)).spores).toBe(sporesBefore);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `test-results/hiver-printemps-${info.project.name}.png` });
  expect((await wi()).patins).toBe(true);
  await click(page, 'continue');
  // biomes d'hiver suivants : Marais gelé, Crêtes enneigées, Grotte de givre
  for (const id of [2, 3, 4]) {
    await expect.poll(async () => (await wi()).biome).toBe(id);
    expect((await st(page)).biome).toBe(id);
    await waitPhase(page, 'aim');
    if (id !== 3) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: `test-results/hiver-${id}-${info.project.name}.png` });
    }
    await page.evaluate(() => window.__boingarden.winterLightAll());
    await page.evaluate(() => window.__boingarden.finishAt(1000, true));
    await expect.poll(async () => (await st(page)).modal, { timeout: 15000 }).toBe('spring');
    await page.waitForTimeout(800); // boutons du bilan après 0,6 s
    if (id === 4) await page.screenshot({ path: `test-results/hiver-fin-${info.project.name}.png` });
    await click(page, 'continue');
  }
  await expect.poll(async () => (await st(page)).modal).toBe(null);
  expect((await wi()).done).toBe(true);
  expect((await wi()).biome).toBe(4);
  expect((await st(page)).spores).toBe(sporesBefore);
  expect(errors).toEqual([]);
});

test('Succès : première pousse annoncée, écran Records depuis la carte', async ({ page }, info) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.finishAt(20, false));
  await waitPhase(page, 'result');
  // selon l'endroit, le premier crash plante (première pousse) ou adopte un sauvage (fusion)
  await expect.poll(async () => (await page.evaluate(() => window.__boingarden.state())).achievements.length).toBe(1);
  const first = (await page.evaluate(() => window.__boingarden.state())).achievements[0];
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/succes-toast-${info.project.name}.png` });
  await page.evaluate(() => window.__boingarden.openMap());
  await expect.poll(async () => (await st(page)).modal).toBe('map');
  const rz = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === 'records');
  expect(rz).toBeTruthy();
  await page.mouse.click((rz?.x ?? 0) + 24, (rz?.y ?? 0) + 24);
  await expect.poll(async () => (await st(page)).modal).toBe('records');
  const az = (await page.evaluate(() => window.__boingarden.zones())).find((k) => k.id === `ach:${first}`);
  expect(az).toBeTruthy();
  await page.mouse.click((az?.x ?? 0) + 20, (az?.y ?? 0) + 20);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/records-${info.project.name}.png` });
  // rechargement : le succès reste
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  expect((await page.evaluate(() => window.__boingarden.state())).achievements).toContain(first);
  expect(errors).toEqual([]);
});

test('Code de sauvegarde : copier, effacer, coller rend la même partie', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => window.__boingarden.finishAt(30, false));
  await waitPhase(page, 'result');
  await page.evaluate(() => window.__boingarden.give(500));
  const before = await st(page);
  const code = await page.evaluate(() => window.__boingarden.saveCode());
  expect(code.startsWith('BG1.')).toBe(true);
  await page.evaluate(() => window.__boingarden.reset());
  expect((await st(page)).spores).toBe(0);
  expect(await page.evaluate(() => window.__boingarden.applySaveCode('BG1.abimé'))).toBe('bad');
  await Promise.all([page.waitForEvent('load'), page.evaluate((c) => window.__boingarden.applySaveCode(c), code)]);
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  const after = await st(page);
  expect(after.spores).toBe(before.spores);
  expect(after.launches).toBe(before.launches);
  expect(errors).toEqual([]);
});

test('Pétales et tenues : ramassage en vol sans mot, Herbier, équiper, porte, rechargement', async ({ page }, info) => {
  const errors = await boot(page);
  const shot = (name: string) =>
    page.screenshot({ path: `${process.env.SHOTS_DIR ?? 'test-results'}/${name}-${info.project.name}.png` });
  // ce lancer sans toucher passe par le premier pétale du Pré (28 m, 3,5 m) : mesuré avec la simulation
  test.setTimeout(90_000);
  await page.waitForTimeout(400);
  await shot('petale-visee');
  await page.evaluate(() => window.__boingarden.setTimeScale(4));
  await page.evaluate(() => window.__boingarden.launchScripted(450, 700, []));
  await expect
    .poll(async () => (await page.evaluate(() => window.__boingarden.petals())).owned, { timeout: 40_000 })
    .toEqual([0]);
  // aucun mot pendant la première minute, même au ramassage
  for (const s of await page.evaluate(() => window.__boingarden.texts())) expect(s).toMatch(NO_WORDS);
  await waitPhase(page, 'result', 40_000);
  // 1 pétale : chapeau feuille porté aussitôt
  expect((await page.evaluate(() => window.__boingarden.petals())).hat).toBe('leaf');
  await page.evaluate(() => window.__boingarden.givePetals([1, 2, 3, 4, 5, 6, 7]));
  expect(await page.evaluate(() => window.__boingarden.petals())).toEqual({
    owned: [0, 1, 2, 3, 4, 5, 6, 7],
    hat: 'mush',
    trail: 'sparkle',
  });
  // vol avec chapeau et traînée
  await page.evaluate(() => window.__boingarden.next());
  await page.evaluate(() => window.__boingarden.autoPerfect(true));
  await page.evaluate(() => window.__boingarden.launch(450, 800));
  await page.waitForTimeout(2500);
  await shot('tenue-vol');
  await waitPhase(page, 'result', 40_000);
  await page.evaluate(() => window.__boingarden.autoPerfect(false));
  // Herbier depuis la carte
  await page.evaluate(() => window.__boingarden.openMap());
  await expect.poll(async () => (await st(page)).modal).toBe('map');
  await shot('carte-herbier');
  await click(page, 'herbarium');
  await expect.poll(async () => (await st(page)).modal).toBe('herbarium');
  const zs = await page.evaluate(() => window.__boingarden.zones());
  for (const z of zs) {
    expect(z.w).toBeGreaterThanOrEqual(48);
    expect(z.h).toBeGreaterThanOrEqual(48);
  }
  expect(zs.filter((z) => z.id.startsWith('hat:'))).toHaveLength(6);
  expect(zs.filter((z) => z.id.startsWith('trail:'))).toHaveLength(5);
  await click(page, 'hat:acorn');
  expect((await page.evaluate(() => window.__boingarden.petals())).hat).toBe('acorn');
  await click(page, 'hat:wizard'); // verrouillé (20 pétales) : rien ne change
  expect((await page.evaluate(() => window.__boingarden.petals())).hat).toBe('acorn');
  await page.waitForTimeout(200);
  await shot('herbier');
  await click(page, 'trail:sparkle'); // retoucher la tenue portée l'enlève
  expect((await page.evaluate(() => window.__boingarden.petals())).trail).toBeNull();
  await click(page, 'close');
  // porte du Pré : rangée de 5 emplacements
  await page.evaluate(() => window.__boingarden.finishAt(569, true));
  await expect.poll(async () => (await st(page)).modal, { timeout: 8000 }).toBe('door');
  await page.waitForTimeout(300);
  await shot('porte-petales');
  // rechargement : pétales et tenue gardés
  await page.reload();
  await page.waitForFunction(() => window.__boingarden?.phase() === 'aim');
  expect(await page.evaluate(() => window.__boingarden.petals())).toEqual({
    owned: [0, 1, 2, 3, 4, 5, 6, 7],
    hat: 'acorn',
    trail: null,
  });
  await shot('tenue-visee');
  expect(errors).toEqual([]);
});
