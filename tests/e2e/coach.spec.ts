import { expect, type Page, test } from '@playwright/test';

/** Indices du rebond parfait et du battement (retour du premier test joueur, 15/12/2026). */
type Coach = {
  ring: boolean;
  gold: boolean;
  armed: boolean;
  tip: 'perfect' | 'flap' | 'miss' | null;
  slow: number;
  perfects: number;
  flaps: number;
  flapsLeft: number;
  landX: number;
  tips: { perfectSeen: number; perfectOk: number; flapSeen: number; flapOk: number; missSeen: number };
};
type Hook = {
  phase(): string;
  reset(): void;
  next(): void;
  give(n: number): void;
  buy(id: string): { ok: boolean };
  setTimeScale(k: number): void;
  setReducedFx(on: boolean): void;
  launch(a: number, p: number): void;
  finishAt(x: number, door: boolean): void;
  tap(): void;
  texts(): string[];
  coach(): Coach;
};

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });
  await page.goto('/?test=1');
  await page.waitForFunction(() => !!(window as unknown as { __boingarden?: unknown }).__boingarden);
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.reset());
  return errors;
}

const coach = (page: Page) => page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.coach());

test('rebond parfait : anneau doré, toucher dans la fenêtre, « Parfait ! » et gains', async ({ page }, info) => {
  const errors = await boot(page);
  const name = info.project.name;
  // un premier lancer (sans mot) ; l'aide du rebond parfait commence au 2e
  await page.evaluate(() => {
    const h = (window as unknown as { __boingarden: Hook }).__boingarden;
    h.finishAt(30, false);
  });
  await page.waitForFunction(() => (window as unknown as { __boingarden: Hook }).__boingarden.phase() === 'result');
  await page.evaluate(() => {
    const h = (window as unknown as { __boingarden: Hook }).__boingarden;
    h.next();
    h.setTimeScale(2);
    h.launch(450, 700);
  });
  // approche d'un chapeau : anneau blanc qui se resserre, main et indice, ralenti
  await page.waitForFunction(() => (window as unknown as { __boingarden: Hook }).__boingarden.coach().ring, null, {
    timeout: 10000,
  });
  // toucher pile quand l'anneau devient doré (comme un joueur qui suit l'anneau) : guetteur posé tout de suite,
  // la capture d'écran pouvant durer plus que l'approche
  await page.evaluate(() => {
    const w = window as unknown as { __boingarden: Hook; __tapOnGold: Promise<void> };
    w.__tapOnGold = new Promise<void>((res, rej) => {
      const t0 = performance.now();
      const id = setInterval(() => {
        if (w.__boingarden.coach().gold) {
          clearInterval(id);
          w.__boingarden.tap();
          res();
        } else if (performance.now() - t0 > 15000) {
          clearInterval(id);
          rej(new Error('anneau doré jamais vu'));
        }
      }, 4);
    });
  });
  const a = await coach(page);
  expect(a.tip).toBe('perfect');
  const tipTexts = await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.texts());
  expect(tipTexts.some((s) => s === 'Touche au contact !' || s === 'Tap on contact!')).toBe(true);
  await page.screenshot({ path: `test-results/coach-anneau-${name}.png` });
  expect((await coach(page)).slow).toBeLessThan(1);
  await page.evaluate(() => (window as unknown as { __tapOnGold: Promise<void> }).__tapOnGold);
  await page.waitForFunction(() => (window as unknown as { __boingarden: Hook }).__boingarden.coach().armed, null, {
    timeout: 3000,
  });
  // arrêt quasi complet le temps de la capture de l'anneau doré armé
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.setTimeScale(0.01));
  await page.screenshot({ path: `test-results/coach-anneau-or-${name}.png` });
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.setTimeScale(1));
  await page.waitForFunction(
    () => (window as unknown as { __boingarden: Hook }).__boingarden.coach().perfects >= 1,
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  const texts = await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.texts());
  expect(texts.some((s) => /Parfait|Perfect/.test(s))).toBe(true);
  expect(texts.some((s) => /×1[.,]15/.test(s))).toBe(true);
  await page.screenshot({ path: `test-results/coach-parfait-${name}.png` });
  const b = await coach(page);
  expect(b.tips.perfectOk).toBe(1);
  expect(b.tips.perfectSeen).toBe(1);
  expect(errors).toEqual([]);
});

test('battement : indice après l’achat, ailes sous la graine, marqueur de chute recalculé', async ({ page }, info) => {
  const errors = await boot(page);
  const name = info.project.name;
  await page.evaluate(() => {
    const h = (window as unknown as { __boingarden: Hook }).__boingarden;
    h.give(500);
    h.buy('flaps');
    h.setTimeScale(0.8);
    h.launch(450, 700);
  });
  await page.waitForFunction(
    () => (window as unknown as { __boingarden: Hook }).__boingarden.coach().tip === 'flap',
    null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(150);
  const a = await coach(page);
  expect(a.slow).toBeLessThan(1);
  expect(a.flapsLeft).toBe(1);
  await page.screenshot({ path: `test-results/coach-battement-${name}.png` });
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.tap());
  await page.waitForFunction(() => (window as unknown as { __boingarden: Hook }).__boingarden.coach().flaps >= 1);
  const b = await coach(page);
  expect(b.flapsLeft).toBe(0);
  expect(b.landX).not.toBe(a.landX);
  expect(b.tip).not.toBe('flap');
  expect(b.tips.flapOk).toBe(1);
  expect(b.tips.flapSeen).toBe(1);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `test-results/coach-battement-apres-${name}.png` });
  expect(errors).toEqual([]);
});

test('effets réduits : aucun ralenti d’apprentissage', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const h = (window as unknown as { __boingarden: Hook }).__boingarden;
    h.setReducedFx(true);
    h.give(500);
    h.buy('flaps');
    h.launch(450, 700);
  });
  await page.waitForFunction(
    () => (window as unknown as { __boingarden: Hook }).__boingarden.coach().tip === 'flap',
    null,
    { timeout: 15000 },
  );
  expect((await coach(page)).slow).toBe(1);
});

test('fantôme du lancer précédent : pâle en visée, s’efface 3 s après le tirage, caché en vol', async ({ page }) => {
  const errors = await boot(page);
  type G = { ghost(): { points: number; endX: number | null; alpha: number } };
  const ghost = () => page.evaluate(() => (window as unknown as { __boingarden: G }).__boingarden.ghost());
  expect((await ghost()).points).toBe(0);
  const throwOnce = async () => {
    await page.evaluate(() => {
      const h = (window as unknown as { __boingarden: Hook }).__boingarden;
      h.setTimeScale(4);
      h.launch(450, 700);
    });
    await page.waitForFunction(
      () => (window as unknown as { __boingarden: Hook }).__boingarden.phase() === 'result',
      null,
      { timeout: 20_000 },
    );
    await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.next());
  };
  // après le 1er lancer : gardé mais pas encore montré (il arrive seul, au 3e lancer)
  await throwOnce();
  expect((await ghost()).alpha).toBe(0);
  await throwOnce();
  const g = await ghost();
  expect(g.points).toBeGreaterThan(5);
  expect(g.alpha).toBe(1);
  // tirage à la souris : le fantôme reste 3 s puis s'efface
  const vp = page.viewportSize() ?? { width: 800, height: 600 };
  await page.mouse.move(vp.width * 0.3, vp.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(vp.width * 0.3 - 60, vp.height * 0.55 + 40, { steps: 4 });
  expect((await ghost()).alpha).toBe(1);
  await page.waitForTimeout(2000);
  expect((await ghost()).alpha).toBeGreaterThan(0.5);
  await expect.poll(async () => (await ghost()).alpha, { timeout: 8000 }).toBe(0);
  await page.mouse.up();
  expect((await ghost()).alpha).toBe(0);
  expect(errors).toEqual([]);
});
