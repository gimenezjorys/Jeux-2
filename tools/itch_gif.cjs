// GIF d'un lancer pour la page itch.io : node tools/itch_gif.cjs <url> <dossier>
// Enregistre la page (vidéo Playwright) puis ffmpeg en fait un GIF 480 px.
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const [url = 'http://localhost:4175/', out = 'itch'] = process.argv.slice(2);
(async () => {
  const tmp = fs.mkdtempSync(`${require('node:os').tmpdir()}/gif-`);
  const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  // préparation hors enregistrement : un jardin déjà fourni, améliorations achetées
  const ctx0 = await b.newContext({ viewport: { width: 960, height: 600 } });
  const p0 = await ctx0.newPage();
  await p0.goto(`${url}?test=1`);
  await p0.waitForFunction(() => window.__boingarden && window.__boingarden.zones().length > 0);
  await p0.evaluate(async () => { const h = window.__boingarden; h.reset(); h.setClock(Date.UTC(2026, 11, 15, 12)); });
  const H0 = (f, a) => p0.evaluate(f, a);
  for (const x of [24, 42, 60, 85, 120, 127, 134, 142, 151, 162, 176]) {
    await H0((x) => window.__boingarden.finishAt(x, false), x);
    await p0.waitForFunction(() => window.__boingarden.phase() === 'result');
    await H0(() => window.__boingarden.next());
  }
  await H0(() => { const h = window.__boingarden; h.give(8000); for (const id of ['spring', 'flaps', 'tempo', 'wideCap']) for (let i = 0; i < 4; i++) h.buy(id); });
  const state = await p0.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
  await ctx0.close();
  // enregistrement : même sauvegarde, puis un lancer
  const ctx = await b.newContext({ viewport: { width: 960, height: 600 }, recordVideo: { dir: tmp, size: { width: 960, height: 600 } } });
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('gifInit')) { for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); sessionStorage.setItem('gifInit', '1'); } }, state);
  const p = await ctx.newPage();
  const tv = Date.now(); // début approximatif de la vidéo
  await p.goto(`${url}?test=1`);
  await p.waitForFunction(() => window.__boingarden && window.__boingarden.zones().length > 0);
  await p.evaluate(() => { window.__boingarden.setPlayMs(90000); window.__boingarden.autoPerfect(true); });
  await p.waitForTimeout(1200);
  const t0 = Date.now();
  await p.evaluate(() => window.__boingarden.launch(400, 1000));
  await p.waitForFunction(() => window.__boingarden.phase() === 'result', null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const dur = (Date.now() - t0) / 1000;
  const vid = await p.video().path();
  await ctx.close();
  await b.close();
  fs.mkdirSync(out, { recursive: true });
  const start = Math.max(0, (t0 - tv) / 1000 - 0.4);
  const vf = 'fps=15,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', start.toFixed(2), '-t', (dur + 0.4).toFixed(2), '-i', vid, '-vf', vf, `${out}/lancer.gif`]);
  console.log(`GIF ${dur.toFixed(1)} s -> ${out}/lancer.gif`);
})();
