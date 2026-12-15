import { expect, test } from '@playwright/test';

type Hook = {
  phase(): string;
  reset(): void;
  showcase(): void;
  setTimeScale(k: number): void;
  launch(a: number, p: number): void;
  tap(): void;
  fx(): { fired: number; particles: number; reduced: boolean };
  setReducedFx(on: boolean): void;
};
const hook = () => (window as unknown as { __boingarden: Hook }).__boingarden;

test('visuel : 4 paliers et un sauvage, visée, vol, crash (captures)', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/?test=1');
  await page.waitForFunction(() => !!(window as unknown as { __boingarden?: unknown }).__boingarden);
  const name = info.project.name;
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.showcase());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/da-paliers-${name}.png` });

  // visée au pointeur : élastique tendu, graine plissée
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('canevas absent');
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 80, y + 60, { steps: 6 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `test-results/da-visee-${name}.png` });
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.phase()))
    .toBe('flight');
  await page.waitForTimeout(350);
  await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.tap());
  await page.waitForTimeout(90);
  await page.screenshot({ path: `test-results/da-vol-${name}.png` });
  await page.waitForFunction(
    () => (window as unknown as { __boingarden: Hook }).__boingarden.phase() === 'result',
    null,
    {
      timeout: 20000,
    },
  );
  await page.waitForTimeout(120);
  await page.screenshot({ path: `test-results/da-crash-${name}.png` });
  const fx = await page.evaluate(() => (window as unknown as { __boingarden: Hook }).__boingarden.fx());
  expect(fx.fired).toBeGreaterThan(1);
  expect(errors).toEqual([]);
  void hook;
});
