import { afterAll, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app';
import { site } from '../src/site';

const top = mkdtempSync(join(tmpdir(), 'site-')), dir = join(top, 'dist');
mkdirSync(join(dir, 'assets'), { recursive: true });
writeFileSync(join(dir, 'index.html'), '<p>game</p>'); writeFileSync(join(dir, 'assets', 'a b.js'), 'let a;'); writeFileSync(join(top, 'secret'), 'secret');
const app = createApp([]).use(site(dir)).listen(0), port = app.server!.port!, get = (path: string) => fetch(`http://localhost:${port}${path}`);
afterAll(async () => { await app.stop(true); rmSync(top, { recursive: true }); });

/** As it is written: fetch would tidy the address up first. */
const raw = (path: string) => new Promise<string>((done) => {
  let all = '';
  const s = connect(port, 'localhost', () => s.write(`GET ${path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`));
  s.on('data', (d) => { all += d; }).on('close', () => done(all));
});

test('the game and the race server answer on one address', async () => {
  const home = await get('/');
  expect(home.headers.get('content-type')).toContain('text/html');
  expect(await home.text()).toBe('<p>game</p>');
  const js = await get('/assets/a%20b.js');
  expect(js.headers.get('content-type')).toContain('javascript');
  expect(await (await get('/health')).json()).toMatchObject({ ok: true, guests: true });
  expect((await get('/online/me')).status).toBe(404);
});

test('nothing outside its folder is handed out', async () => {
  for (const path of ['/../secret', '/%2e%2e/secret', '/..%2fsecret', '/assets/..%2f..%2fsecret', '//../secret', '/%00', '/%', '/assets']) {
    const answer = await raw(path);
    expect(answer).toMatch(/^HTTP\/1\.1 4/);
    expect(answer).not.toContain('secret');
  }
});
