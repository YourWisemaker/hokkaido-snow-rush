/** Name of the graphics card as the browser tells it, or an empty string where it hides it. */
export function gpuName(): string {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

/** Drawn by the processor, because the computer has no graphics card or the browser may not use it. */
export const isSoftware = (name: string): boolean => /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i.test(name);

/** As fast as an RTX 4060 or faster. A card it does not know counts as slower: the player can still choose High. */
export function strongGpu(name: string): boolean {
  const rtx = /RTX (\d)0(\d0)( ?Ti)?/i.exec(name);
  if (rtx) {
    const series = +rtx[1], model = +rtx[2];
    return series >= 4 ? model >= 60 : series === 3 ? model >= 70 || (model === 60 && !!rtx[3]) : model >= 80;
  }
  const rx = /RX (\d{4})/i.exec(name);
  if (rx) return +rx[1] >= 7600 || (+rx[1] >= 6650 && +rx[1] < 7000);
  const apple = /Apple M(\d+) (Max|Ultra)/i.exec(name);
  if (apple) return apple[2] === 'Ultra' || +apple[1] >= 3;
  return /Arc.* B580/i.test(name);
}
