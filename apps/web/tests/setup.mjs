import { readFile } from 'node:fs/promises';

/** No server under test: baked files come from the disk. */
const real = globalThis.fetch;
globalThis.fetch = async (url, init) => (typeof url === 'string' && url.startsWith('/src/assets/') ? new Response(await readFile(`.${url}`)) : real(url, init));
