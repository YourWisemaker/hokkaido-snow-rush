import { Elysia } from 'elysia';
import { resolve, sep } from 'node:path';

/** Hands out the built game from dir, so that one container is both game and race server. */
export function site(dir: string) {
  const root = resolve(dir);
  return new Elysia().get('/*', async ({ request }) => {
    let path: string;
    try { path = decodeURIComponent(new URL(request.url).pathname); } catch { return new Response('bad address', { status: 400 }); }
    const file = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    if (!file.startsWith(root + sep) || file.includes('\0') || !await Bun.file(file).exists()) return new Response('not found', { status: 404 });
    return new Response(Bun.file(file));
  });
}
