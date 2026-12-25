import * as THREE from 'three';
import { abs, dFdx, dFdy, dot, float, mix, select, sign, step, texture, uniform, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Where each piece of the jacket sits in the picture: x, y, w, h in pixels from the top left, and pixels per metre of cloth. Same numbers in tools/prints/ink.js. */
const SIZE = 1024, BACK = [0, 0, 704, 1024], FRONT = [704, 480, 320, 544], SLEEVE = [704, 0, 320, 480];
const BACK_DENSITY = 1498, FRONT_DENSITY = 800, SLEEVE_DENSITY = 1000, TOP = 1.524, ARM_TOP = 0.02;
const GUTTER = 3;

/** Loads the picture of a printed outfit. Until it arrives, `paint` gives the plain jacket colour. */
export function loadPrint(url: string) {
  const ready = uniform(0), tex = new THREE.TextureLoader().load(url, () => { ready.value = 1; });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  /** Colour at a point of the jacket. `flat` is metres along the cloth, see material.ts; `sleeve` is 1 on the arms. */
  const paint = (p: V3, flat: V2, px: F, sleeve: F, jacket: V3): V3 => {
    const back = step(0.035, p.z), side = sign(p.x), arm = step(0.5, sleeve);
    // Metres from the top middle of the piece, to the right and down as the picture is looked at. Front and one sleeve would read mirrored without the signs.
    const torso = vec2(flat.x.mul(back.mul(2).sub(1)), float(TOP).sub(flat.y)), sleeved = vec2(float(0.04).sub(flat.x).mul(side), float(ARM_TOP).sub(flat.y));
    const cell = (c: number[], m: V2, density: number) => vec2(m.x.mul(density).add(c[0] + c[2] / 2).clamp(c[0] + GUTTER, c[0] + c[2] - GUTTER), m.y.mul(density).add(c[1]).clamp(c[1] + GUTTER, c[1] + c[3] - GUTTER));
    const onBody = select(back.greaterThan(0.5), cell(BACK, torso as unknown as V2, BACK_DENSITY), cell(FRONT, torso as unknown as V2, FRONT_DENSITY));
    const at = select(arm.greaterThan(0.5), cell(SLEEVE, sleeved as unknown as V2, SLEEVE_DENSITY), onBody).toVar();
    // Footprint of a pixel, worked out from the figure: `at` jumps where pieces meet and its own derivatives would draw a line there.
    const X = p.x.div(0.185), Z = abs(p.z.sub(0.035)).div(0.125), facing = sign(p.z.sub(0.035)), k = float(0.185).div(X.mul(X).add(Z.mul(Z)).max(0.05));
    const foot = (d: V3, plain: V2) => mix(vec2(Z.mul(d.x.div(0.185)).sub(X.mul(facing).mul(d.z.div(0.125))).mul(k).mul(back.mul(2).sub(1)), d.y).mul(mix(float(FRONT_DENSITY), float(BACK_DENSITY), back)), plain, arm).div(SIZE);
    const one = px.mul(SLEEVE_DENSITY);
    const c = texture(tex, vec2(at.x.div(SIZE), float(1).sub(at.y.div(SIZE)))).grad(foot(dFdx(p) as unknown as V3, vec2(one, 0) as unknown as V2), foot(dFdy(p) as unknown as V3, vec2(0, one) as unknown as V2)).rgb.toVar();
    // Ink on cloth, dulled like every other dye of the figure.
    return mix(jacket, mix(c, vec3(dot(c, vec3(0.21, 0.72, 0.07))), 0.07).mul(0.8), ready) as unknown as V3;
  };
  return { paint, free: () => tex.dispose() };
}
