// Captures pour la page itch.io : node tools/itch_captures.cjs <url> <dossier>
// Le jeu doit tourner (vite preview) ; utilise le crochet de test ?test=1.
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const [url = 'http://localhost:4175/', out = 'itch/raw'] = process.argv.slice(2);
(async () => {
  const fs = require('node:fs');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`${url}?test=1`);
  await p.waitForFunction(() => window.__boingarden && window.__boingarden.zones().length > 0);
  await p.evaluate(() => { const h = window.__boingarden; h.reset(); h.setClock(Date.UTC(2026, 11, 15, 12)); h.setPlayMs(90000); });
  const H = (f, a) => p.evaluate(f, a);
  const result = () => p.waitForFunction(() => window.__boingarden.phase() === 'result', null, { timeout: 30000 });
  // un jardin déjà fourni : quelques lancers posés à des distances variées
  for (const x of [22, 38, 55, 71, 90, 112]) { await H((x) => window.__boingarden.finishAt(x, false), x); await result(); await H(() => window.__boingarden.next()); }
  await H(() => { const h = window.__boingarden; h.give(5000); for (const id of ['spring', 'flaps', 'tempo', 'wideCap']) for (let i = 0; i < 3; i++) h.buy(id); });
  await p.waitForTimeout(600);
  // vol réel, rafale d'images (on choisit la meilleure à la main)
  const flight = async (tag, angle, power) => {
    await H(([a, w]) => { window.__boingarden.setTimeScale(1); window.__boingarden.launch(a, w); }, [angle, power]);
    for (let k = 0; k < 40; k++) {
      await p.screenshot({ path: `${out}/${tag}-${String(k).padStart(2, '0')}.png` });
      await p.waitForTimeout(90);
      if ((await H(() => window.__boingarden.phase())) === 'result') break;
    }
    await result(); await H(() => window.__boingarden.next()); await p.waitForTimeout(500);
  };
  await flight('pre', 380, 1000);
  for (const id of [2, 3, 4]) {
    await H((id) => window.__boingarden.travel(id), id); await p.waitForTimeout(500);
    for (const x of [30, 48, 66]) { await H((x) => window.__boingarden.finishAt(x, false), x); await result(); await H(() => window.__boingarden.next()); }
    await flight(`b${id}`, 380, 1000);
  }
  await H(() => window.__boingarden.openMap()); await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/carte.png` });
  await b.close();
})();
