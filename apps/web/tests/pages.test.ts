import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const dir = resolve(import.meta.dirname, '../public'), pages = readdirSync(dir).filter((f) => f.endsWith('.html') && !f.startsWith('google'));
const read = (f: string) => readFileSync(resolve(dir, f), 'utf8');

it('has no broken link between the pages', () => {
  expect(pages).toEqual(expect.arrayContaining(['404.html', 'privacy.html', 'terms.html']));
  for (const page of pages) for (const [, to] of read(page).matchAll(/(?:href|src|poster)="(?!https?:|#)([^"]+)"/g)) {
    expect(existsSync(resolve(dir, `./${to.replace(/^\//, '')}`)), `${page}: ${to}`).toBe(true);
  }
});

it('lists in the sitemap only pages that exist', () => {
  for (const [, to] of read('sitemap.xml').matchAll(/<loc>https:\/\/[^/]+\/([^<]*)<\/loc>/g)) expect(existsSync(resolve(dir, to || '.')), to).toBe(true);
});
