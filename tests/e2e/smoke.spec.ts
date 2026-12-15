import { expect, type Page, test } from '@playwright/test';

type Hook = {
  phase(): string;
  run(): { launches: number; spores: number; mushrooms: { x: number; mass: number; wild: boolean }[] };
  viewport(): { seedCssPx: number; cap1CssPx: number; portrait: boolean };
  setTimeScale(k: number): void;
  launch(a: number, p: number): void;
  next(): void;
  reset(): void;
};
declare global {
  interface Window {
    __boingarden: Hook;
  }
}

async function boot(page: Page, errors: string[]) {
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/?test=1');
  await page.waitForFunction(() => !!window.__boingarden);
  await page.evaluate(() => window.__boingarden.reset());
}

async function waitResult(page: Page) {
  await page.waitForFunction(() => window.__boingarden.phase() === 'result', null, { timeout: 20000 });
}

test('fumée 1 : démarrage sans erreur, 3 sauvages, tailles minimales', async ({ page }, info) => {
  const errors: string[] = [];
  await boot(page, errors);
  const run = await page.evaluate(() => window.__boingarden.run());
  expect(run.mushrooms.map((m) => m.x)).toEqual([8, 14, 20]);
  const vp = await page.evaluate(() => window.__boingarden.viewport());
  expect(vp.seedCssPx).toBeGreaterThanOrEqual(24);
  expect(vp.cap1CssPx).toBeGreaterThanOrEqual(40 - 0.5);
  await page.screenshot({ path: `test-results/visee-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('fumée 2 : tirer-lâcher au pointeur lance un vol, toucher en vol', async ({ page }) => {
  const errors: string[] = [];
  await boot(page, errors);
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('canevas absent');
  const x = box.x + box.width * 0.6;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 90, y + 90, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__boingarden.phase())).toBe('flight');
  await page.mouse.click(x, y);
  await page.screenshot({ path: `test-results/vol-${test.info().project.name}.png` });
  await waitResult(page);
  const run = await page.evaluate(() => window.__boingarden.run());
  expect(run.launches).toBe(1);
  expect(run.spores).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('fumée 3 : 10 lancers enchaînés, sauvegarde relue après rechargement', async ({ page }, info) => {
  const errors: string[] = [];
  await boot(page, errors);
  await page.evaluate(() => window.__boingarden.setTimeScale(6));
  for (let i = 0; i < 10; i++) {
    await page.evaluate((i) => window.__boingarden.launch(350 + (i % 4) * 60, 600 + (i % 3) * 150), i);
    await waitResult(page);
  }
  const before = await page.evaluate(() => window.__boingarden.run());
  expect(before.launches).toBe(10);
  expect(before.mushrooms.some((m) => !m.wild)).toBe(true);
  await page.screenshot({ path: `test-results/jardin-${info.project.name}.png` });
  await page.reload();
  await page.waitForFunction(() => !!window.__boingarden);
  const after = await page.evaluate(() => window.__boingarden.run());
  expect(after).toEqual(before);
  expect(errors).toEqual([]);
});

test('fumée 6 : clavier, Entrée lance et Espace touche', async ({ page }) => {
  const errors: string[] = [];
  await boot(page, errors);
  await page
    .locator('canvas')
    .click({ position: { x: 5, y: 5 }, force: true })
    .catch(() => {});
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__boingarden.phase())).toBe('flight');
  await page.keyboard.press('Space');
  await waitResult(page);
  expect(errors).toEqual([]);
});
