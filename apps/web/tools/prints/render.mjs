// Draws the jacket pictures into src/assets/prints. Usage: node tools/prints/render.mjs [manga|chibi|neon|huri ...] [--png dir]  also save full-quality copies to look at
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../../src/assets/prints'), args = process.argv.slice(2);
const png = args.includes('--png') ? args.splice(args.indexOf('--png'), 2)[1] : null;
const LIMIT = 150 * 1024;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const name of args.length ? args : ['manga', 'chibi', 'neon', 'huri']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.addScriptTag({ path: join(here, 'ink.js') });
  await page.addScriptTag({ path: join(here, `${name}.js`) });
  const [web, full] = await page.evaluate((limit) => {
    // Drawn at twice the size and halved, for clean edges.
    const big = new OffscreenCanvas(2048, 2048), c = document.createElement('canvas');
    g = big.getContext('2d'); g.scale(2, 2);
    draw();
    c.width = c.height = 1024;
    const s = c.getContext('2d'); s.imageSmoothingQuality = 'high'; s.drawImage(big, 0, 0, 1024, 1024);
    let web, q = 0.93;
    do { web = c.toDataURL('image/webp', q); q -= 0.03; } while (web.length * 0.75 > limit);
    return [web, c.toDataURL('image/png')].map((u) => u.split(',')[1]);
  }, LIMIT);
  writeFileSync(join(out, `${name}.webp`), Buffer.from(web, 'base64'));
  if (png) writeFileSync(join(png, `${name}.png`), Buffer.from(full, 'base64'));
  console.log(name, Math.round(web.length * 0.75 / 1024), 'KB');
  await page.close();
}
await browser.close();
