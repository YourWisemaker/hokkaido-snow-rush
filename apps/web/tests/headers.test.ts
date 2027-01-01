import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('no other site can frame the game, and it may reach its own race server', () => {
  const { headers } = JSON.parse(read('../../../vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const all = Object.fromEntries(headers.find((h) => h.source === '/(.*)')!.headers.map((h) => [h.key, h.value]));
  const csp = all['Content-Security-Policy']!, server = /https:\/\/([\w.-]+\.onrender\.com)/.exec(read('../src/net/server.ts'))![1];
  const coop = headers.filter((h) => h.headers.some((x) => x.key === 'Cross-Origin-Opener-Policy')).map((h) => new RegExp(`^${h.source}$`));
  expect(['/', '/privacy.html', '/login.html'].map((path) => coop.some((c) => c.test(path)))).toEqual([true, true, false]); // the login window must still know the game that opened it
  expect(all['X-Frame-Options']).toBe('DENY');
  expect(csp).toContain("frame-ancestors 'none'");
  expect(/script-src ([^;]+)/.exec(csp)![1]).toBe("'self'");
  for (const way of ['https', 'wss']) expect(csp).toContain(`${way}://${server}`);
});
