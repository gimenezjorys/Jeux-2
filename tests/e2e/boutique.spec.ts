import { expect, type Page, test } from '@playwright/test';

/** Boutique claire (retour du premier test joueur, 15/12/2026) : captures niveau 0, milieu, max, FR et EN. */
type Zone = { id: string; x: number; y: number; w: number; h: number };
type Hook = {
  reset(): void;
  give(n: number): void;
  buy(id: string): { ok: boolean };
  state(): { modal: string | null; spores: number; levels: Record<string, number> };
  texts(): string[];
  zones(): Zone[];
};

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });
  await page.goto('/?test=1');
  await page.waitForFunction(() => !!(window as unknown as { __boingarden?: unknown }).__boingarden);
  await hook(page, 'h.reset()');
  return errors;
}

const hook = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate((b) => new Function('h', b)((window as unknown as { __boingarden: Hook }).__boingarden), body);

async function click(page: Page, id: string) {
  const zs = await hook<Zone[]>(page, 'return h.zones()');
  const z = zs.find((k) => k.id === id);
  if (!z) throw new Error(`zone ${id} absente : ${zs.map((k) => k.id).join(', ')}`);
  await page.mouse.click(z.x + z.w / 2, z.y + z.h / 2);
}

async function shot(page: Page, name: string, info: { project: { name: string } }, previews: string[] = []) {
  await click(page, 'shop');
  await expect.poll(async () => (await hook<{ modal: string }>(page, 'return h.state()')).modal).toBe('shop');
  // aperçu de chaque carte choisie (toucher la carte ne l'achète pas)
  for (const id of previews) {
    const before = await hook<{ spores: number }>(page, 'return h.state()');
    await click(page, `card:${id}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/boutique-${name}-${id}-${info.project.name}.png` });
    expect((await hook<{ spores: number }>(page, 'return h.state()')).spores).toBe(before.spores);
  }
  await page.waitForTimeout(700);
  const size = page.viewportSize();
  if (!size) throw new Error('viewport');
  for (const z of await hook<Zone[]>(page, 'return h.zones()')) {
    expect(Math.min(z.w, z.h), z.id).toBeGreaterThanOrEqual(48);
    expect(z.x).toBeGreaterThanOrEqual(0);
    expect(z.y).toBeGreaterThanOrEqual(0);
    expect(z.x + z.w).toBeLessThanOrEqual(size.width);
    expect(z.y + z.h).toBeLessThanOrEqual(size.height);
  }
  await page.screenshot({ path: `test-results/boutique-${name}-${info.project.name}.png` });
  await click(page, 'close');
  await expect.poll(async () => (await hook<{ modal: string | null }>(page, 'return h.state()')).modal).toBe(null);
  await page.waitForTimeout(250);
}

async function setLang(page: Page, lang: 'fr' | 'en') {
  await click(page, 'pause');
  await page.waitForTimeout(250);
  await click(page, `lang-${lang}`);
  await click(page, 'resume');
  await page.waitForTimeout(250);
}

for (const lang of ['fr', 'en'] as const)
  test(`boutique ${lang} : niveau 0, milieu, max, effets chiffrés et prix`, async ({ page }, info) => {
    test.setTimeout(60_000);
    const errors = await boot(page);
    await hook(page, 'h.reset()');
    await page.waitForTimeout(300);
    await setLang(page, lang);
    // niveau 0 : seules les Ailes, les autres verrouillées ; pas assez de spores (manque affiché)
    await hook(page, 'h.give(20)');
    await shot(page, `0-${lang}`, info);
    // milieu
    await hook(page, 'h.give(4000)');
    for (const id of ['flaps', 'flaps', 'flaps', 'wideCap', 'wideCap', 'wideCap', 'tempo', 'tempo', 'spring', 'spring'])
      expect((await hook<{ ok: boolean }>(page, `return h.buy('${id}')`)).ok, id).toBe(true);
    await shot(page, `milieu-${lang}`, info, lang === 'fr' ? ['wideCap', 'tempo', 'spring'] : []);
    // max
    await hook(page, 'h.give(90000)'); // total des 5 lignes ouvertes : 84 925 (le Plongeon attend le Marais)
    for (const id of ['flaps', 'stride', 'wideCap', 'tempo', 'spring']) await hook(page, `while (h.buy('${id}').ok);`);
    const lv = (await hook<{ levels: Record<string, number> }>(page, 'return h.state()')).levels;
    expect(lv).toEqual({ flaps: 8, stride: 6, wideCap: 16, tempo: 8, spring: 5, dive: 0 });
    await click(page, 'shop');
    await page.waitForTimeout(300);
    const texts = await hook<string[]>(page, 'return h.texts()');
    expect(texts.filter((s) => s === 'Max').length).toBeGreaterThanOrEqual(4);
    expect((await hook<Zone[]>(page, 'return h.zones()')).filter((z) => z.id.startsWith('buy:'))).toHaveLength(0);
    await click(page, 'close');
    await page.waitForTimeout(250);
    await shot(page, `max-${lang}`, info);
    expect(errors).toEqual([]);
  });
