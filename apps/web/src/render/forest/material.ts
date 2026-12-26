import * as THREE from 'three';
import { MeshLambertNodeMaterial, PhongLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  Fn, attribute, cameraViewMatrix, cos, cross, dFdx, dFdy, diffuseColor, float, fract, frontFacing, length, max, min, mix, normalGeometry, normalView,
  positionGeometry, positionPrevious, positionViewDirection, positionWorld, screenCoordinate, sin, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import type { Atmosphere } from '../../contracts';
import { BIRCH_BARK, FIR_BARK, FROND, ROCK, SNOW, SPRIG, TWIG } from './geometry';
import { ATLAS_SIZE, atlas, grain, rockSkin, slopes } from './textures';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

export const createUniforms = () => ({
  uEye: uniform(new THREE.Vector3()), // player camera, also inside the shadow pass
  uOrigin: uniform(new THREE.Vector3()), // where the forest group sits
  uShift: uniform(new THREE.Vector3()), // how far that origin moved this frame, for motion vectors
  uSkier: uniform(new THREE.Vector3()), // nothing may hide the skier
  uLastTime: uniform(0),
  uPlain: uniform(1), // sunlight a plain slope gets, 0..1
  uWhiten: uniform(new THREE.Vector3(1, 1, 1)), // turns the sun's own colour into the white that sun and sky make together
  uJitter: uniform(0), // moves the fade noise every frame when temporal anti-aliasing is there to average it
});
export type ForestUniforms = ReturnType<typeof createUniforms>;
export interface Shared { atmos: Atmosphere; u: ForestUniforms }
/** Distance bands where this level dithers in and out. */
export interface Fade { in: [number, number]; out: [number, number]; pieces?: 'in' | 'out' } // `pieces`: that end swaps lumps of the tree instead of pixels

/** Per instance: xyz from the group origin and `variant * 2 + height factor`, then cos and sin of the heading times the scale and the slope of the ground along x and z. */
export const place = attribute<'vec4'>('iPlace', 'vec4');
export const spin = attribute<'vec4'>('iSpin', 'vec4');
const variant = place.w.mul(0.5).floor(), tall = place.w.sub(variant.mul(2)), size = length(spin.xy);

// ---------------------------------------------------------------- light

/** Lambert for real scene lights, softened for snow, plus light coming through thin frost from behind. */
class SnowLight extends PhongLightingModel {
  constructor(private mat: SnowMaterial) { super(false); }
  direct({ lightDirection, lightColor, reflectedLight }: LightingModelDirectInput): void {
    const { thinNode, softNode, openNode, plainNode, whitenNode } = this.mat, L = lightDirection as V3, sun = lightColor as V3;
    const ndl = normalView.dot(L);
    const front = ndl.add(softNode).div(softNode.add(1)).clamp();
    const ahead = max(positionViewDirection.dot(L).negate(), 0);
    const through = ahead.pow(5).mul(0.9).add(ndl.negate().clamp().mul(0.28)).mul(thinNode);
    const albedo = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.05), thinNode.mul(0.3)); // light that went through ice has lost less to the wood
    // The sun alone is yellow. As on the ground, whatever catches more of it than a plain slope does turns whiter, not yellower.
    const facing = min(front, plainNode).add(whitenNode.mul(max(front.sub(plainNode), 0)));
    const sum = diffuseColor.rgb.mul(facing).add(albedo.mul(through).mul(whitenNode)).mul(openNode).mul(sun).mul(1 / Math.PI);
    (reflectedLight.directDiffuse as unknown as { addAssign(n: Node): void }).addAssign(sum);
  }
}
class SnowMaterial extends MeshLambertNodeMaterial {
  thinNode: F = float(0); // how much light passes through
  softNode: F = float(0.1); // how far light wraps round the terminator
  openNode: F = float(1); // direct light left after small-scale occlusion
  plainNode: F = float(1);
  whitenNode: V3 = vec3(1) as V3;
  setupLightingModel(): PhongLightingModel { return new SnowLight(this); }
}

// ---------------------------------------------------------------- surface

export interface Surface { albedo: V3; normal: V3; ao: F; thin: F; alpha: F; airy?: F } // airy: 0 solid .. 1 a loose crown the sun gets through
const is = (kind: F, k: number) => step(kind.sub(k).abs(), 0.5) as unknown as F;

/** Tilt a normal by a height field, in the space of `p`. */
const relief = Fn(([n, p, h]: [V3, V3, F]) => {
  const px = dFdx(p), py = dFdy(p), a = cross(py, n), b = cross(n, px), det = px.dot(a);
  const g = a.mul(dFdx(h)).add(b.mul(dFdy(h))).mul(det.sign());
  return n.mul(det.abs().add(1e-7)).sub(g).normalize();
});

/** Light bounces on between white surfaces, so snow in a hollow is less dark than wood in it. */
const bounce = (ao: F, albedo: F): F => ao.div(ao.oneMinus().mul(albedo.mul(-0.75)).add(1)) as F;
const SNOW_WHITE = vec3(0.96, 0.955, 0.97);

/** What is seen at a fragment of any tree mesh, in tree space. The far level bakes exactly this. */
export function treeSurface(detail: boolean): Surface {
  const data = varying(attribute<'vec3'>('aData', 'vec3')), kind = data.z, tan = varying(attribute<'vec3'>('aTan', 'vec3')), p = varying(positionGeometry), at = uv();
  const cut = texture(atlas, at);
  const leaf = kind.lessThan(TWIG + 0.5).select(1, 0) as unknown as F;
  const px = at.mul(ATLAS_SIZE), blur = max(dFdx(px).dot(dFdx(px)), dFdy(px).dot(dFdy(px))).max(1).log2().mul(0.5);
  // Mips thin fine lines out, so coverage is lifted with distance or crowns vanish.
  const alpha = mix(1, cut.a.mul(blur.mul(mix(0.14, 0.24, is(kind, TWIG))).add(1)), leaf) as unknown as F;

  // Seen from below a frond shows needles, not the snow lying on it.
  const under = is(kind, FROND).mul(frontFacing.select(0, 1));
  const shade = cut.b.mul(under.mul(-0.55).add(1));
  const white = smoothstep(0.45, 0.57, shade), dim = mix(shade.mul(2), shade.mul(2).sub(1), white);
  const wood = mix(vec3(0.03, 0.058, 0.042), vec3(0.09, 0.062, 0.05), is(kind, TWIG));
  const rime = mix(wood.mul(dim.mul(1.6).add(0.5)), vec3(0.66, 0.72, 0.8), smoothstep(0.14, 0.9, dim).mul(0.85));
  const leafColor = mix(rime, SNOW_WHITE, white);

  // Trunks and the drift around them: one lookup whose coordinates depend on the part.
  const birchy = is(kind, BIRCH_BARK), firry = is(kind, FIR_BARK), snowy = is(kind, SNOW);
  const g = texture(grain, varying(mix(uv(), positionGeometry.xz.mul(0.55), step(SNOW - 0.5, attribute<'vec3'>('aData', 'vec3').z))));
  const peel = smoothstep(0.56, 0.7, g.r);
  const birch = mix(mix(vec3(0.6, 0.57, 0.53), vec3(0.42, 0.29, 0.2), peel.mul(0.75)).mul(g.b.mul(0.3).add(0.8)), vec3(0.028, 0.024, 0.024), g.a.mul(0.92));
  const fir = mix(vec3(0.03, 0.023, 0.019), vec3(0.13, 0.105, 0.09), g.r.mul(g.g));
  // Rime sticks to the windward side of a trunk and to the top of a limb.
  const n0 = varying(normalGeometry).normalize();
  const caught = smoothstep(0.62, 0.8, n0.x.mul(0.3).add(max(n0.y, 0).mul(1.4)).add(data.x.mul(0.5)).add(g.r.mul(0.55))).mul(firry.add(birchy)).add(snowy).clamp();
  const barkColor = mix(mix(birch, fir, firry), SNOW_WHITE, caught);

  const across = mix(vec3(0, 1, 0), cross(vec3(0, 1, 0), tan), is(kind, FROND));
  let normal = n0.add(tan.mul(cut.r.sub(0.5)).add(across.mul(cut.g.sub(0.5))).mul(leaf.mul(1.7))).normalize() as V3;
  if (detail) {
    const h = mix(g.r.mul(0.012).sub(g.a.mul(0.004)), g.g.mul(0.012), firry).mul(caught.oneMinus());
    normal = mix(relief(normal, p, h), normal, leaf).normalize() as V3;
  }
  return {
    albedo: mix(barkColor, leafColor, leaf) as V3, normal,
    ao: bounce(data.y as F, mix(barkColor, leafColor, leaf).g as F).mul(mix(1, mix(0.85, dim.mul(0.75).add(0.25), white), leaf)) as F,
    thin: mix(snowy.mul(0.1), mix(0.45, 0.6, white).mul(data.x), leaf).mul(mix(1, 1.5, is(kind, TWIG))).mul(is(kind, SPRIG).mul(0.1).add(1)) as F,
    alpha, airy: leaf.mul(is(kind, TWIG).mul(0.6).add(0.4)) as F,
  };
}

/** Rocks and snowbanks. */
function groundSurface(detail: boolean): Surface {
  const data = varying(attribute<'vec3'>('aData', 'vec3')), p = varying(positionGeometry), n0 = varying(normalGeometry).normalize() as V3, stone = is(data.z, ROCK);
  const skin = texture(rockSkin, uv()), lying = smoothstep(0.44, 0.54, skin.a), dim = mix(skin.a.mul(2), skin.a.mul(2).sub(1), lying);
  const fine = texture(grain, p.xy.add(p.zy).mul(0.9)), n1 = skin.rgb.mul(2).sub(1).normalize();
  // Rime on the windward and upper faces of the stone.
  const rime = smoothstep(0.5, 0.95, n1.y.mul(0.35).add(n1.x.mul(0.2)).add(fine.r.mul(0.7)).add(fine.b.mul(0.2))).mul(0.45);
  const basalt = mix(mix(vec3(0.045, 0.046, 0.052), vec3(0.25, 0.235, 0.225), dim).mul(fine.b.mul(0.5).add(0.75)), vec3(0.6, 0.66, 0.72), rime);
  const white = max(lying, stone.oneMinus());
  // Drifts are combed by the wind along x: long soft ribs across it, crumbs on top.
  const rib = texture(slopes, p.xz.mul(vec2(0.5, 0.17))).sub(0.5), crumb = texture(slopes, p.xz.mul(1.3)).sub(0.5);
  const drifted = detail ? n0.sub(vec3(rib.r.mul(0.5), 0, rib.g.mul(0.28))).sub(vec3(crumb.b, 0, crumb.a).mul(0.3)) : n0;
  return {
    albedo: mix(basalt, SNOW_WHITE, white) as V3, normal: mix(drifted, n1, stone).normalize() as V3,
    ao: bounce(data.y as F, white as F).mul(mix(1, dim.mul(0.6).add(0.4), stone)) as F, thin: white.mul(0.08) as F, alpha: float(1),
  };
}

// ---------------------------------------------------------------- placing and fading

/** Tree space to world: turn by the heading. */
const turn = (v: V3, c: F, s: F): V3 => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))) as V3;

/** Grows with height squared, so trunks stay put at the base. */
function sway(a: Atmosphere, time: F, y: F): V3 {
  const h = y.div(9).clamp(), gust = length(a.uWind).mul(0.02).add(0.035), ph = tall.mul(97);
  return vec3(
    sin(time.mul(1.3).add(ph)).mul(h).mul(h).mul(gust).mul(2).add(sin(time.mul(3.1).add(ph).add(y.mul(2)).add(positionGeometry.z.mul(3))).mul(h).mul(0.012)),
    0, cos(time.mul(1.1).add(ph)).mul(h).mul(h).mul(gust)) as V3;
}

function vertex({ atmos, u }: Shared, still: V3, y: F, sways: boolean): V3 {
  return Fn((_: unknown, builder: NodeBuilder) => {
    // Motion vectors: the same point a frame ago. Instance slots are reshuffled all the time, so nothing else knows it.
    if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) positionPrevious.assign((sways ? still.add(sway(atmos, u.uLastTime as F, y)) : still).add(u.uShift));
    return sways ? still.add(sway(atmos, atmos.uTime as F, y)) : still;
  })() as unknown as V3;
}

/** Interleaved gradient noise. Every level uses the same value, so what one drops the next one keeps. */
const noise = (u: ForestUniforms): F => {
  const q = screenCoordinate.xy.add(u.uJitter.mul(5.588238));
  return fract(fract(q.x.mul(0.06711056).add(q.y.mul(0.00583715))).mul(52.9829189)) as F;
};

function kept({ u }: Shared, fade: Fade, alpha: F, seeThrough: boolean, solid: F = float(1)) {
  const d = varying(length(place.xyz.add(u.uOrigin).sub(u.uEye).xz)), n = noise(u);
  // Near and mid trees grow the same boughs, so swapping them lump by lump hides the change without any dots.
  const lump = fract(sin(varying(positionGeometry).mul(2.2).floor().dot(vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const [came, goes] = [fade.pieces === 'in' ? lump : n, fade.pieces === 'out' ? lump : n];
  let keep: F = float(1);
  if (seeThrough) {
    // Thin out whatever sits on the lens, and trees standing between the camera and the skier.
    const rel = positionWorld.sub(u.uEye), to = u.uSkier.sub(u.uEye), t = rel.dot(to).div(max(to.dot(to), 1e-3)).clamp();
    const near = smoothstep(1.5, 4.2, length(rel)), hides = smoothstep(0.8, 2.4, length(rel.sub(to.mul(t)))).add(0.12);
    keep = min(near, t.lessThan(0.9).select(hides, 1)) as unknown as F;
  }
  return goes.greaterThanEqual(smoothstep(fade.out[0], fade.out[1], d)).and(came.lessThan(smoothstep(fade.in[0], fade.in[1], d).mul(1.001))).and(n.lessThanEqual(solid)).and(n.lessThanEqual(keep)).and(alpha.greaterThan(0.4));
}

const toView = (n: V3): V3 => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize() as unknown as V3;

/** `pose`: heading (cos, sin) and ground slope, one varying because WebGPU allows only 16 and the near trees use nearly all. */
function dress(mat: SnowMaterial, { atmos, u }: Shared, s: Surface, pose: Node<'vec4'>, soft: number, airy?: F): SnowMaterial {
  mat.colorNode = s.albedo;
  const n = turn(s.normal, pose.x as F, pose.y as F);
  mat.normalNode = toView(n.sub(vec3(pose.z, 0, pose.w).mul(n.y)) as V3);
  mat.aoNode = s.ao;
  mat.plainNode = u.uPlain as unknown as F; mat.whitenNode = u.uWhiten as unknown as V3;
  mat.thinNode = s.thin; mat.softNode = float(soft);
  mat.openNode = smoothstep(0.05, 0.6, s.ao).mul(airy ? 0.74 : 1) as unknown as F;
  // A crown shadows itself through one flat silhouette, so look the shadow up a little nearer the sun, and let some sun through the gaps.
  if (airy) {
    mat.receivedShadowPositionNode = positionWorld.add(atmos.uSunDir.mul(airy.mul(1.9)));
    mat.receivedShadowNode = ((shade: F) => mix(airy.mul(0.2), 1, shade)) as unknown as typeof mat.receivedShadowNode;
  }
  return mat;
}

/** Near and mid trees, or (`ground`) rocks and snowbanks. */
export function meshMaterial(shared: Shared, fade: Fade, detail: boolean, ground = false): THREE.Material {
  const mat = new SnowMaterial({ side: ground ? THREE.FrontSide : THREE.DoubleSide });
  const s = ground ? groundSurface(detail) : treeSurface(detail), g = positionGeometry;
  // Drifts and the snow around trunks lie along the hill, everything else stands upright.
  const flat = turn(vec3(g.x, g.y.mul(tall).mul(size), g.z) as V3, spin.x, spin.y), lies = is(attribute<'vec3'>('aData', 'vec3').z as F, SNOW);
  const local = vec3(flat.x, flat.y.add(flat.xz.dot(spin.zw).mul(lies)), flat.z);
  mat.positionNode = vertex(shared, place.xyz.add(local) as V3, g.y as F, !ground);
  mat.maskNode = kept(shared, fade, s.alpha, !ground, varying(uv().x.mul(lies)).oneMinus() as F); // drifts dissolve into the ground at the rim
  mat.maskShadowNode = s.alpha.greaterThan(0.4);
  return dress(mat, shared, s, varying(vec4(spin.xy.div(size), spin.zw.mul(lies))) as Node<'vec4'>, ground ? 0.05 : 0.25, ground ? undefined : s.airy);
}

// ---------------------------------------------------------------- far trees: pictures of the near ones

/** The picture frame around a tree in metres, and the atlas grid: one row per tree shape, one column per heading. */
export const FRAME = { w: 6.6, h: 11.9, y: -0.9, views: 8, rows: 8 };
export interface Pictures { normal: THREE.Texture; color: THREE.Texture }

/** A card turned towards `facing`: the eye for the far level, the sun for shadows. `kind` 0 picks the fir rows, 1 the birch rows. */
export function pictureMaterial(shared: Shared, fade: Fade | null, pics: Pictures, kind: number): THREE.Material {
  const { atmos, u } = shared, mat = new SnowMaterial({ side: THREE.DoubleSide });
  const { w, h, y, views, rows } = FRAME, g = positionGeometry;
  const to = fade ? u.uEye.sub(u.uOrigin).sub(place.xyz) : atmos.uSunDir, d = to.xz.normalize();
  const c = spin.x.div(size), z = spin.y.div(size);
  // Which side of the tree is that? Undo its heading, then take the nearest picture.
  const own = vec2(d.x.mul(c).sub(d.y.mul(z)), d.x.mul(z).add(d.y.mul(c)));
  const view = own.x.atan(own.y).div(Math.PI * 2).mul(views).add(views + 0.5).floor().mod(views);
  const cell = varying(vec2(view.add(g.x.add(0.5)), variant.add(kind * 4).add(g.y.oneMinus())).div(vec2(views, rows)));
  const still = place.xyz.add(vec3(d.y.mul(g.x.mul(w)).mul(size), g.y.mul(h).add(y).mul(tall).mul(size), d.x.mul(g.x.mul(w)).mul(size).negate()));
  mat.positionNode = vertex(shared, still as V3, g.y.mul(h).add(y) as F, true);
  const n = texture(pics.normal, cell), color = texture(pics.color, cell);
  const { width, height } = pics.normal.image as { width: number; height: number };
  const px = cell.mul(vec2(width, height)), blur = max(dFdx(px).dot(dFdx(px)), dFdy(px).dot(dFdy(px))).max(1).log2().mul(0.5);
  const alpha = n.a.mul(blur.mul(kind ? 0.2 : 0.08).add(1)).mul(varying(g.y).lessThan(0.92).select(1, 0)) as F; // the top strip is empty but for blur from the picture above
  mat.maskShadowNode = alpha.greaterThan(0.4);
  if (!fade) { mat.maskNode = alpha.greaterThan(0.4); return mat; }
  mat.maskNode = kept(shared, fade, alpha, false);
  return dress(mat, shared, { albedo: color.rgb.mul(color.rgb) as V3, normal: n.rgb.mul(2).sub(1) as V3, ao: color.a as F, thin: float(kind ? 0.8 : 0.4), airy: float(kind ? 1 : 0.4), alpha }, varying(vec4(c, z, 0, 0)) as Node<'vec4'>, 0.25, float(kind ? 1 : 0.4));
}
