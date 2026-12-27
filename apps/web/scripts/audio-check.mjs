// Renders the game's audio offline with the real sim and measures it. Needs the dev server.
//   node scripts/audio-check.mjs [--port 5188] [--path sub/] [--out shots/audio] [--wav] [--only form|events|game|...]
// Writes a spectrogram per take (and WAVs with --wav) and prints peak, loudness, centroid and gaps.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const arg = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', 5188), out = arg('out', 'shots/audio'), wav = argv.includes('--wav');
mkdirSync(out, { recursive: true });

const LOCS = ['hirafu', 'furano', 'rusutsu', 'midnight', 'tomamu', 'teine', 'kurodake'];
const TAKES = [
  ...LOCS.map((loc) => ({ name: `${loc}-run`, loc })),
  { name: 'menu-run', loc: 'hirafu', screen: 'menu' },
  ...LOCS.map((loc) => ({ name: `${loc}-music`, loc, sfx: 0, music: 1 })),
  ...LOCS.map((loc) => ({ name: `${loc}-sfx`, loc, sfx: 1, music: 0 })),
  ...LOCS.map((loc) => ({ name: `${loc}-worst`, loc, sfx: 1, music: 1, worst: true })),
  // Each song once through at full cruise, music alone: the takes to match loudness on and to listen to.
  ...[...LOCS, 'menu'].map((song) => ({ name: `${song}-form`, loc: song === 'menu' ? 'hirafu' : song, screen: song === 'menu' ? 'menu' : 'playing', song, sfx: 0, music: 1, script: 'cruise' })),
  // Standing still while one kind of landmark passes from the right ear to the left.
  ...['house', 'onsen', 'liftTower'].map((kind) => ({ name: `spot-${kind}`, loc: 'hirafu', sfx: 1, music: 0, script: 'spot', kind })),
  // Standing still with no music, one event every 2 s: each one's own level.
  { name: 'events', loc: 'hirafu', sfx: 0.8, music: 0, script: 'events', seconds: 28 },
  { name: 'events-music', loc: 'hirafu', sfx: 0.8, music: 0.6, script: 'events', seconds: 28, speed: 25 },
  // The avalanche 30 m behind, its song and its rumble apart: the rumble must not drown.
  { name: 'chase-song', loc: 'hirafu', sfx: 0, music: 0.6, script: 'chase', seconds: 12 },
  { name: 'chase-rumble', loc: 'hirafu', sfx: 0.8, music: 0, script: 'chase', seconds: 12 },
  { name: 'states', loc: 'rusutsu', script: 'states', seconds: 24 },
];

async function render(take) {
  const load = (p) => import(/* @vite-ignore */ p);
  const [{ Rig }, { Sim, DT }, { autopilot }, { LOCATIONS }, { Emitter }, { SONGS }] = await Promise.all(
    ['/src/audio/rig.ts', '/@id/@snow/sim/sim', '/@id/@snow/sim/autopilot', '/@id/@snow/sim/locations', '/@id/@snow/sim/events', '/src/audio/songs.ts'].map(load));
  const sr = 44100, seconds = take.seconds ?? (take.song ? Math.ceil((SONGS[take.song].beats * 60) / SONGS[take.song].bpm) + 1 : 20);
  const ac = new OfflineAudioContext(2, sr * seconds, sr);
  const rig = new Rig(ac, take.music ?? 0.6, take.sfx ?? 0.8);
  const events = new Emitter(), queue = [];
  for (const n of ['jump', 'takeoff', 'land', 'trick', 'coin', 'nearMiss', 'crash', 'respawn', 'shortcut', 'avalancheStart', 'avalancheEnd', 'boost']) events.on(n, (p) => queue.push([n, p]));
  const loc = LOCATIONS[take.loc], newSim = () => new Sim(loc, 5, events);
  let sim = newSim();
  const wish = { steer: 0, accel: false, brake: false, jump: false, boost: false };
  const ctx = { loc, sim, skier: sim.skier, screen: take.screen ?? 'playing' };
  const dt = 1 / 30;
  let simT = 0, mark = 0;
  const cost = { total: 0, max: 0 };
  const once = new Set();
  const at = (t, when, fn) => { if (t >= when && !once.has(when)) { once.add(when); fn(); } };
  const EACH = [['jump', { power: 1 }], ['land', { impact: 10, airTime: 1.5, clean: true }], ['coin', { value: 10 }], ['trick', { points: 1500 }], ['nearMiss', { points: 40 }],
    ['crash', { speed: 22, kind: 'pine' }], ['respawn', {}], ['shortcut', { points: 800 }], ['challenge', { id: 'x' }], ['avalancheStart', {}], ['avalancheEnd', { survived: true }], ['boost', { on: true }], ['takeoff', { speed: 25 }]];
  const frame = () => {
    const t = ac.currentTime;
    if (take.script === 'spot') {
      const chunks = take.kind ? new Map([[0, { landmarks: [{ kind: take.kind, x: 0, z: -10 }] }]]) : new Map();
      ctx.skier = { ...sim.skier, speed: 0, x: -40 + t * 4, z: 0 };
      ctx.sim = { chunks, s: 0, stats: { combo: 1 }, avalanche: { active: false, s: 0, intensity: 0 } };
    }
    if (take.script === 'chase') { ctx.skier = { ...sim.skier, speed: 25, mode: 'ground' }; ctx.sim = { chunks: new Map(), s: 500, stats: { combo: 1 }, avalanche: { active: true, s: 470, intensity: 1 } }; rig.sim = ctx.sim; }
    if (take.script === 'cruise') ctx.skier = { ...sim.skier, speed: 30, mode: 'ground' };
    if (take.script === 'events') {
      ctx.skier = { ...sim.skier, speed: take.speed ?? 0 };
      EACH.forEach((e, i) => at(t, 2 + i * 2, () => queue.push(e)));
    }
    if (take.script === 'states') {
      // play, pause, resume, crash, restart mid-crash, avalanche, restart mid-avalanche, results
      at(t, 6, () => { ctx.screen = 'paused'; });
      at(t, 9, () => { ctx.screen = 'playing'; });
      at(t, 11, () => sim.crash('test'));
      at(t, 12, () => { sim = newSim(); ctx.sim = sim; });
      at(t, 14, () => sim.startAvalanche());
      at(t, 18, () => { sim = newSim(); ctx.sim = sim; });
      at(t, 20, () => { ctx.screen = 'over'; });
    }
    while (!['events', 'spot', 'cruise', 'chase'].includes(take.script) && ctx.screen !== 'paused' && ctx.screen !== 'over' && simT < t) {
      autopilot(sim, wish);
      if (ctx.screen === 'menu') wish.accel = wish.boost = false;
      sim.step(wish);
      simT += DT;
      if (ctx.screen === 'menu') { sim.stats.falls = 0; sim.avalanche.active = false; }
    }
    if (ctx.screen === 'paused' || ctx.screen === 'over') simT = t;
    if (!['events', 'spot', 'cruise', 'chase'].includes(take.script)) ctx.skier = sim.skier;
    if (take.worst) {
      // Everything loud at once: full speed, the avalanche on the skier's heels, then tricks and a crash.
      ctx.skier = { ...sim.skier, speed: 36, mode: 'ground', boosting: true, lean: Math.sin(t * 2.5) * 0.7, brake: t % 4 < 1 ? 1 : 0, skid: t % 4 < 1 ? 1 : 0 };
      ctx.sim = { ...{ chunks: sim.chunks, stats: { combo: 8 } }, s: 500, avalanche: { active: true, s: 492, intensity: 1 } };
      rig.sim = ctx.sim;
      if (t > mark) { mark = t + 0.14; queue.push(['coin', { value: 10 }]); }
      at(t, 3, () => queue.push(['boost', { on: true }], ['trick', { points: 5000 }], ['shortcut', { points: 1 }]));
      at(t, 8, () => queue.push(['jump', { power: 1 }], ['land', { impact: 14, airTime: 2, clean: false }], ['nearMiss', { points: 1 }]));
      at(t, 10, () => queue.push(['crash', { speed: 36, kind: 'pine' }], ['avalancheStart', {}]));
      at(t, 10.1, () => queue.push(['trick', { points: 5000 }]));
    }
    const began = performance.now();
    rig.update(ctx);
    const ms = performance.now() - began;
    if (t > 0.1) { cost.total += ms; cost.max = Math.max(cost.max, ms); }
    if (ctx.screen === 'playing') for (const [n, p] of queue) rig.event(n, p);
    queue.length = 0;
  };
  for (let i = 1; i * dt < seconds; i++) ac.suspend(i * dt).then(() => { frame(); ac.resume(); });
  frame();
  // The songs come over the network: wait for all of them, so every take starts the same way.
  const { songs } = rig.music, need = ctx.screen === 'menu' ? 1 : 3;
  while ([...songs.values()].filter(Array.isArray).length < need || !rig.music.kit.shots) { rig.update(ctx); await new Promise((r) => setTimeout(r, 20)); }
  const buf = await ac.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);

  const db = (x) => +(20 * Math.log10(x + 1e-9)).toFixed(1);
  /** Integrated loudness, BS.1770: K-weighted, gated in 400 ms blocks. */
  const lufs = (...chans) => {
    const step = sr / 10, power = new Float64Array(Math.floor(seconds * 10));
    for (const c of chans) {
      const f = (freq, q, shelf) => { const w = (2 * Math.PI * freq) / sr, cos = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (4 / 40), r = 2 * Math.sqrt(A) * al;
        return shelf ? [A * (A + 1 + (A - 1) * cos + r), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - r), A + 1 - (A - 1) * cos + r, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - r]
          : [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + al, -2 * cos, 1 - al]; };
      const st = [f(1682, 0.707, true), f(38, 0.5, false)].map((k) => ({ k, x1: 0, x2: 0, y1: 0, y2: 0 }));
      for (let i = 0; i < power.length * step; i++) {
        let v = c[i];
        for (const s of st) { const y = (s.k[0] * v + s.k[1] * s.x1 + s.k[2] * s.x2 - s.k[4] * s.y1 - s.k[5] * s.y2) / s.k[3]; s.x2 = s.x1; s.x1 = v; s.y2 = s.y1; s.y1 = y; v = y; }
        power[Math.floor(i / step)] += (v * v) / step;
      }
    }
    const blocks = [];
    for (let i = 0; i + 4 <= power.length; i++) blocks.push((power[i] + power[i + 1] + power[i + 2] + power[i + 3]) / 4);
    const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1), loud = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
    const heard = blocks.filter((p) => loud(p) > -70), gate = loud(mean(heard)) - 10;
    return +loud(mean(heard.filter((p) => loud(p) > gate))).toFixed(1);
  };
  let peak = 0, sum = 0, jump = 0;
  for (const c of [L, R]) for (let i = 0; i < c.length; i++) {
    peak = Math.max(peak, Math.abs(c[i])); sum += c[i] * c[i];
    if (i) jump = Math.max(jump, Math.abs(c[i] - c[i - 1]));
  }
  const win = sr / 10, env = [];
  for (let i = 0; i + win <= L.length; i += win) {
    let s = 0;
    for (let j = i; j < i + win; j++) s += (L[j] * L[j] + R[j] * R[j]) / 2;
    env.push(db(Math.sqrt(s / win)));
  }
  // Short-time FFT for the centroid and the picture.
  const N = 2048, W = 1200, H = 360, cv = document.createElement('canvas');
  cv.width = W; cv.height = H + 80;
  const g = cv.getContext('2d'), img = g.createImageData(W, H);
  let num = 0, den = 0;
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let x = 0; x < W; x++) {
    const start = Math.floor((x / W) * (L.length - N));
    for (let i = 0; i < N; i++) { re[i] = ((L[start + i] + R[start + i]) / 2) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    for (let i = 1, j = 0; i < N; i++) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const a = (-2 * Math.PI) / len;
      for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
        const tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
      }
    }
    for (let k = 1; k < N / 2; k++) { const m = re[k] * re[k] + im[k] * im[k]; num += m * ((k * sr) / N); den += m; }
    for (let y = 0; y < H; y++) {
      // Log frequency, 40 Hz at the bottom to 16 kHz at the top.
      const k = Math.round((40 * (16000 / 40) ** (1 - y / H) * N) / sr);
      const v = Math.max(0, Math.min(1, (20 * Math.log10(Math.hypot(re[k], im[k]) / (N / 4) + 1e-9) + 90) / 75));
      const o = (y * W + x) * 4;
      img.data[o] = 255 * Math.min(1, v * 1.7); img.data[o + 1] = 255 * Math.max(0, v * 1.6 - 0.5); img.data[o + 2] = 255 * (v < 0.5 ? v * 1.2 : 1.2 - v * 1.2); img.data[o + 3] = 255;
    }
  }
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H + 80);
  g.putImageData(img, 0, 0);
  g.fillStyle = '#6cf';
  env.forEach((v, i) => { const h = Math.max(0, (v + 60) * 1.3); g.fillRect((i / env.length) * W, H + 80 - h, W / env.length - 1, h); });
  g.fillStyle = '#fff'; g.font = '12px sans-serif';
  for (const f of [100, 300, 1000, 3000, 10000]) g.fillText(`${f} Hz`, 4, H - (H * Math.log(f / 40)) / Math.log(400));
  for (let s = 0; s < seconds; s += 2) g.fillText(`${s}s`, (s / seconds) * W, H + 12);

  let wavData = null;
  if (take.wav) {
    const v = new DataView(new ArrayBuffer(44 + L.length * 4));
    const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + L.length * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, L.length * 4, true);
    for (let i = 0; i < L.length; i++) { v.setInt16(44 + i * 4, L[i] * 32767, true); v.setInt16(46 + i * 4, R[i] * 32767, true); }
    let bin = '';
    const bytes = new Uint8Array(v.buffer);
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    wavData = btoa(bin);
  }
  const span = (c, a, b) => { let s = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr); i++) s += c[i] * c[i]; return s / ((b - a) * sr); };
  const rmsOf = (a, b) => db(Math.sqrt((span(L, a, b) + span(R, a, b)) / 2));
  const lr = (a, b) => +(10 * Math.log10(span(L, a, b) / span(R, a, b))).toFixed(1);
  const extra = take.script === 'spot' ? { before: rmsOf(5, 9), after: rmsOf(11, 15), far: rmsOf(0.5, 1.5), lrBefore: lr(5, 9), lrAfter: lr(11, 15) } : {};
  const sorted = [...env].sort((a, b) => a - b);
  return {
    peak: db(peak), lufs: lufs(L, R), rms: db(Math.sqrt(sum / (L.length * 2))), centroid: Math.round(num / (den || 1)),
    p10: sorted[Math.floor(env.length * 0.1)], p95: sorted[Math.floor(env.length * 0.95)],
    gaps: env.filter((v) => v < -55).length / 10, jump: +jump.toFixed(2),
    update: `${((cost.total / seconds) * dt).toFixed(3)} / ${cost.max.toFixed(1)} ms`,
    env: ['states', 'events'].includes(take.script) ? env : undefined,
    extra,
    each: take.script === 'events' ? Object.fromEntries(['(bed)', ...EACH.map((e) => e[0])].map((n, i) => [n, Math.max(...env.slice(i * 20 + (i ? 0 : 5), i * 20 + 18))])) : undefined, png: cv.toDataURL(), wavData,
  };
}

const browser = await chromium.launch({ channel: 'chromium', args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const watch = (page) => {
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 400)); });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 400)));
};
const only = arg('only', '');
const page = await browser.newPage();
watch(page);
// A blank page on the dev server: modules can be imported without booting the game.
await page.route('**/__audio', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>audio</title>' }));
await page.goto(`http://localhost:${port}/__audio`);
const rows = {};
for (const take of TAKES) {
  if (only && !take.name.includes(only)) continue;
  const { png, wavData, env, each, extra, ...m } = await page.evaluate(render, { ...take, wav });
  writeFileSync(`${out}/${take.name}.png`, Buffer.from(png.split(',')[1], 'base64'));
  if (wavData) writeFileSync(`${out}/${take.name}.wav`, Buffer.from(wavData, 'base64'));
  rows[take.name] = m;
  if (Object.keys(extra).length) console.log(take.name, JSON.stringify(extra));
  if (each) console.log('loudest 100 ms per event, dB:', each);
  else if (env) console.log('state envelope, dB per 0.5 s:', env.filter((_, i) => i % 5 === 2).join(' '));
}
console.table(rows);

// The real thing: one click in the real game, listening at the speakers.
if (!only || only === 'game') {
  const game = await browser.newPage();
  watch(game);
  await game.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    // Every long recording that is sounding, told apart by its length.
    const live = new Map(), { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (at = 0, ...rest) {
      if (this.buffer.duration > 5 && !this.loop) { live.set(this, at); this.addEventListener('ended', () => live.delete(this)); }
      return start.call(this, at, ...rest);
    };
    window.__songs = () => [...live].filter(([src, at]) => at <= src.context.currentTime).map(([src]) => src.buffer.duration.toFixed(1)).join(' ') || 'none';
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination) {
        const an = this.context.createAnalyser();
        connect.call(this, an);
        window.__level = () => { const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); return [this.context.state, +Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length).toFixed(4)]; };
      }
      return connect.call(this, to, ...rest);
    };
  });
  game.on('response', (r) => { if (r.url().includes('.m4a') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await game.goto(`http://localhost:${port}/${arg('path', '')}`);
  await game.waitForFunction(() => window.__game?.state().ready, null, { timeout: 30000 });
  // Loudest of a second of samples, so a gap between notes is not read as silence.
  const level = () => game.evaluate(async () => {
    if (!window.__level) return 'no context';
    let best = window.__level();
    for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 50)); const l = window.__level(); if (l[1] > best[1]) best = l; }
    return best;
  });
  console.log('before a gesture:', await level());
  await game.mouse.click(5, 5);
  await game.waitForTimeout(8000);
  console.log('menu after click:', await level());
  await game.evaluate(() => { window.__game.start('rusutsu', 5); window.__game.auto(true); });
  await game.waitForTimeout(5000);
  console.log('running:', await level());
  await game.evaluate(() => window.__game.api.pause());
  await game.waitForTimeout(1500);
  console.log('paused:', await level());
  await game.evaluate(() => window.__game.api.resume());
  await game.waitForTimeout(1500);
  console.log('resumed:', await level());
  const songs = async (when, wait) => { await game.waitForTimeout(wait); console.log(`${when}: song lengths ${await game.evaluate(() => window.__songs())}, level`, await level()); };
  await songs('before the avalanche', 3000);
  await game.evaluate(() => window.__game.avalanche());
  await songs('avalanche', 1200);
  await game.evaluate(() => window.__game.api.pause());
  await songs('avalanche, paused', 1200);
  await game.evaluate(() => window.__game.api.resume());
  await songs('avalanche, resumed', 1200);
  await game.evaluate(() => window.__game.crash());
  await songs('fell during the chase', 600);
  await game.evaluate(() => { window.__game.start('rusutsu', 8); window.__game.avalanche(); });
  await songs('new run, avalanche', 1500);
  await game.evaluate(() => { const { sim } = window.__game.ctx; sim.avalanche.s = sim.s - 1; });
  await songs('caught by the avalanche', 600);
  await game.evaluate(() => window.__game.start('rusutsu', 6));
  await songs('restarted', 2500);
  await game.evaluate(() => window.__game.avalanche());
  await songs('second avalanche', 1200);
  // Skip to the end of the chase: it gives up after 24 seconds and fades for 3.
  await game.evaluate(() => { const a = window.__game.ctx.sim.avalanche; a.time = 24; a.intensity = 0.2; a.s -= 60; });
  await songs('last chord', 1300);
  await songs('escaped', 2500);
  await game.evaluate(() => { window.__game.avalanche(); });
  await songs('third avalanche', 1200);
  await game.evaluate(() => window.__game.api.toMenu());
  await songs('menu', 4000);
}
console.log(errors.length ? `ERRORS ${errors.length}\n${[...new Set(errors)].slice(0, 8).join('\n')}` : 'no console errors');
await browser.close();
