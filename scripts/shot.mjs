// Deterministic screenshots of the running game. Usage:
//   node scripts/shot.mjs --out shots/x.png [--loc hirafu] [--sec 8] [--seed 5] [--port 5173] [--w 1280 --h 720]
//     [--cam yaw,pitch,dist,fov]   orbit the skier in photo mode (degrees)
//     [--eval "js run after stepping, __game is in scope"] [--after n]  extra frames after eval  [--menu]  [--ui]  keep UI visible
//     [--mobile]  [--webgl]  force the WebGL2 backend
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';

const a = Object.fromEntries(process.argv.slice(2).join('\u0001').split(/\u0001?--/).filter(Boolean).map((p) => { const [k, ...v] = p.split('\u0001'); return [k, v.length ? v.join(' ') : true]; }));
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] });
const mobile = !!a.mobile;
const page = await browser.newPage({ viewport: { width: +(a.w ?? (mobile ? 844 : 1280)), height: +(a.h ?? (mobile ? 390 : 720)) }, hasTouch: mobile, isMobile: mobile });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 600)));
await page.goto(`http://localhost:${a.port ?? 5173}/${a.webgl ? '?webgl' : ''}`);
try { await page.waitForFunction(() => window.__game?.state().ready, null, { timeout: 15000 }); }
catch { console.log(`game did not start\n${[...new Set(errors)].join('\n') || 'no console output'}`); await browser.close(); process.exit(1); }
const out = await page.evaluate(({ a }) => {
  const g = window.__game;
  g.manual(true);
  if (!a.menu) { g.start(a.loc ?? 'hirafu', +(a.seed ?? 5)); g.auto(true); }
  g.step(Math.round(+(a.sec ?? 8) * 60));
  if (a.eval) (0, eval)(`(() => { ${a.eval} })()`);
  if (a.after) g.step(+a.after, true);
  if (a.cam) {
    const [yaw, pitch, dist, fov] = a.cam.split(',').map(Number);
    g.api.pause(); g.api.enterPhoto();
    Object.assign(g.rig.photo, { yaw: (yaw * Math.PI) / 180, pitch: (pitch * Math.PI) / 180, dist, fov: fov || 45 });
    g.step(2, true);
  }
  return { gl: g.gl(), info: g.info(), s: g.ctx.sim.s, kmh: g.ctx.skier.speed * 3.6, mode: g.ctx.skier.mode };
}, { a });
if (!a.ui) await page.addStyleTag({ content: '#root > :not(canvas){visibility:hidden!important} #root *:not(canvas){visibility:hidden!important}' });
// Real frames, not a burst: temporal anti-aliasing only builds up over presented frames.
await page.evaluate(async () => { for (let i = 0; i < 12; i++) { await new Promise(requestAnimationFrame); window.__game.step(1, true); } });
const file = a.out ?? 'shots/shot.png';
mkdirSync(dirname(file), { recursive: true });
await page.screenshot({ path: file });
console.log(JSON.stringify(out), errors.length ? `\nERRORS ${errors.length}\n${[...new Set(errors)].slice(0, 8).join('\n')}` : '\nno console errors');
await browser.close();
