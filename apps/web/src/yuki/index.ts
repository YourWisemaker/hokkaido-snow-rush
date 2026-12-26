import { IkiPlayer } from '@ikijs/engine';
import atlas from './yuki.webp';
import rig from './yuki.json?url';
import { drive, ease, hair, limit, REST, type YukiPose } from './rig';

export type { YukiPose } from './rig';
export interface Puppet { set(pose: YukiPose): void; update(dt: number): void; resize(): void; dispose(): void }

type Model = Parameters<IkiPlayer['load']>[0];
const WIDTH = 1130, TOP = 836; // the frame, in the model's units: a little wider than her sleeves, from just above her hair

const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
/** The player only takes pictures as data URLs. */
const dataUrl = async (url: string) => {
  const blob = await (await get(url)).blob();
  return new Promise<string>((done, fail) => { const f = new FileReader(); f.onload = () => done(f.result as string); f.onerror = () => fail(f.error); f.readAsDataURL(blob); });
};
const load = () => Promise.all([get(rig).then((r) => r.json() as Promise<Model>), dataUrl(atlas)])
  .then(([m, source]) => ({ ...m, textures: [{ source }] }));

/** The player shrinks pictures without mipmaps, which makes thin hair flicker in the small frames. When it sets its filter, they are made. */
function smooth(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, stencil: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL2 is not available');
  gl.texParameteri = (target, name, value) => {
    const proto = WebGL2RenderingContext.prototype;
    if (name !== gl.TEXTURE_MIN_FILTER) { proto.texParameteri.call(gl, target, name, value); return; }
    proto.texParameteri.call(gl, target, gl.TEXTURE_MAX_LEVEL, 2); // the pieces lie 16 pixels apart
    proto.texParameteri.call(gl, target, name, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(target);
  };
}

/** Her canvas and player are made once and move from screen to screen: loading her picture into the graphics card stalls the page. */
interface Stage { canvas: HTMLCanvasElement; size: { w: number; h: number }; player: IkiPlayer | null; redraw(): void }
let stage: Promise<Stage> | null = null;
async function build(): Promise<Stage> {
  const data = await load(), canvas = document.createElement('canvas');
  const s: Stage = { canvas, size: { w: 0, h: 0 }, player: null, redraw() {} };
  // The player reads these. Twice the size on every screen keeps thin lines smooth, and CSS zoom counts too.
  Object.defineProperties(canvas, { clientWidth: { get: () => s.size.w }, clientHeight: { get: () => s.size.h } });
  smooth(canvas);
  const start = async () => {
    const p = new IkiPlayer(canvas), { failedTextures } = await p.load(data);
    if (failedTextures.length) { p.destroy(); throw new Error('her picture did not load'); }
    s.player = p;
  };
  await start();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); s.player = null; });
  canvas.addEventListener('webglcontextrestored', () => void start().then(() => s.redraw(), (e) => console.warn('Yuki could not be drawn', e)));
  return s;
}

/** The moving Yuki, played by Iki, inside `host`. One at a time. The caller owns the frame loop. */
export async function createYuki(host: HTMLElement): Promise<Puppet> {
  const s = await (stage ??= build().catch((e) => { stage = null; throw e; }));
  const to = { ...REST }, now = { ...REST }, strands = hair(), view = { x: 0, y: 0, width: WIDTH, height: WIDTH };
  let time = 0, started = false;
  const put = (id: string, value: number) => s.player!.setParameter(id, value);
  const draw = (dt: number) => {
    if (!s.player || !s.size.w || s.redraw !== redraw) return;
    drive(now, strands, time, dt, put);
    // She leans in from the bottom edge, which stays where it is.
    const full = (WIDTH * s.size.h) / s.size.w, near = 1 + now.lean * 0.05;
    view.width = WIDTH / near; view.height = full / near; view.y = TOP - full + view.height / 2;
    s.player.setView(view); s.player.renderFrame();
  };
  const redraw = () => draw(0);
  host.append(s.canvas);
  s.redraw = redraw; // whoever came last has her

  return {
    set(pose) { limit(pose, to); if (!started) { Object.assign(now, to); started = true; } },
    update(dt) { time += dt; ease(now, to, dt); draw(dt); },
    resize() { const r = host.getBoundingClientRect(), k = 2 / (devicePixelRatio || 1); s.size.w = r.width * k; s.size.h = r.height * k; draw(0); },
    dispose() { if (s.redraw === redraw) { s.redraw = () => {}; s.canvas.remove(); } },
  };
}
