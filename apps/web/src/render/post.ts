import * as THREE from 'three';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { Fn, Loop, float, interleavedGradientNoise, luminance, max, min, mix, mrt, output, pass, perspectiveDepthToViewZ, rand, renderOutput, rtt, screenCoordinate, smoothstep, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl';
import { BlendMode, RenderPipeline, type Node, type TextureNode, type WebGPURenderer } from 'three/webgpu';
import type { FrameCtx, LocationId, PostStack } from '../contracts';
import { clamp, damp, smoothstep as ease } from '@snow/sim/math';

/** bloom strength, bloom threshold (scene linear), light shaft strength, saturation, contrast, vignette */
const LOOK: Record<LocationId, { bloom: number; threshold: number; shafts: number; sat: number; contrast: number; vignette: number }> = {
  hirafu: { bloom: 0.16, threshold: 1.35, shafts: 0.14, sat: 1.06, contrast: 0.16, vignette: 0.14 },
  furano: { bloom: 0.18, threshold: 1.35, shafts: 0.16, sat: 1.0, contrast: 0.1, vignette: 0.12 },
  rusutsu: { bloom: 0.2, threshold: 1.4, shafts: 0.22, sat: 1.04, contrast: 0.18, vignette: 0.16 },
  tomamu: { bloom: 0.16, threshold: 1.35, shafts: 0.1, sat: 1.04, contrast: 0.12, vignette: 0.14 },
  kurodake: { bloom: 0.16, threshold: 1.35, shafts: 0.12, sat: 1.06, contrast: 0.2, vignette: 0.18 },
  teine: { bloom: 0.3, threshold: 0.9, shafts: 0.06, sat: 0.96, contrast: 0.1, vignette: 0.28 },
  midnight: { bloom: 0.3, threshold: 0.9, shafts: 0.08, sat: 1.0, contrast: 0.08, vignette: 0.24 },
};
/** The player's brightness, 0.5 to 1.5. It bends the middle tones: black stays black and snow keeps its detail. */
export const uBright = uniform(1);
const SHUTTER = 0.6; // blur length as a share of the distance moved in a 60th of a second. A film camera is 0.5, games run longer.

type Vec2 = Node<'vec2'>; type Vec3 = Node<'vec3'>; type Vec4 = Node<'vec4'>;
interface Tex { sample(uv: Vec2): Vec4 }
/** The installed types lag behind the sources: every effect node has getTextureNode(). */
const result = (n: unknown) => (n as { getTextureNode(): TextureNode }).getTextureNode();

/**
 * Passes run once per animation frame. Test stepping and photo capture draw several times inside one, so tell the node system time has moved on.
 * shortcut: reaches into a private field, check it when Three is upgraded.
 */
function freshFrame(renderer: WebGPURenderer) {
  const { nodeFrame } = (renderer as unknown as { _nodes: { nodeFrame: { frameId: number; update(): void; drawn?: number } } })._nodes;
  if (nodeFrame.drawn === nodeFrame.frameId) nodeFrame.update();
  nodeFrame.drawn = nodeFrame.frameId;
}

/** Tone curve and print: filmic toe and contrast, colour strength, vignette, light grain. */
const develop = (light: Vec3, look: (typeof LOOK)[LocationId], uTime: Node<'float'>) => Fn(() => {
  const c = renderOutput(vec4(light, 1), THREE.NeutralToneMapping, THREE.SRGBColorSpace).rgb.toVar();
  c.assign(max(mix(vec3(luminance(c)), c, look.sat), 0));
  c.assign(mix(c, c.mul(c).mul(c.mul(-2).add(3)), look.contrast));
  const l = luminance(c).toVar(), q = uv().sub(0.5).mul(vec2(1, 0.9));
  c.mulAssign(smoothstep(0.12, 0.62, q.dot(q).mul(1.6)).mul(look.vignette).mul(smoothstep(0.4, 0.85, l).mul(0.75).oneMinus()).oneMinus()); // snow at the edges must not turn grey
  const grain = rand(uv().add(uTime.mul(0.37).fract())).sub(0.5);
  return vec4(max(c.add(grain.mul(mix(0.026, 0.008, smoothstep(0.35, 0.9, l)))), 0).pow(uBright.reciprocal()), 1);
})();

/** Gets a hidden object ready to be drawn in this pass without holding up a frame: a new shader takes the driver up to two seconds. */
function compile({ renderer, scene, camera }: FrameCtx, view: ReturnType<typeof pass>, o: THREE.Object3D): Promise<void> {
  const target = renderer.getRenderTarget(), outputs = renderer.getMRT();
  renderer.setRenderTarget(view.renderTarget); renderer.setMRT(view.getMRT());
  o.visible = true; // it is only looked at before the first wait
  const done = renderer.compileAsync(o, camera, scene);
  o.visible = false;
  renderer.setRenderTarget(target); renderer.setMRT(outputs);
  return done;
}

/** Phones: hardware anti-aliasing and the print, nothing that reads the frame twice. */
function createBasic(ctx: FrameCtx): PostStack {
  const { renderer, scene, camera, atmos, loc } = ctx;
  const pipe = new RenderPipeline(renderer), view = pass(scene, camera, { samples: ctx.quality.bake < 1 ? 0 : 4 });
  pipe.outputColorTransform = false;
  pipe.outputNode = develop(view.rgb, LOOK[loc.id], atmos.uTime);
  return { render: () => { freshFrame(renderer); pipe.render(); }, compile: (o) => compile(ctx, view, o), resize() {}, dispose() { view.dispose(); pipe.dispose(); } };
}

export function createPost(ctx: FrameCtx): PostStack {
  if (!ctx.quality.post) return createBasic(ctx);
  const { renderer, scene, camera, atmos, quality } = ctx, look = LOOK[ctx.loc.id];
  const pipe = new RenderPipeline(renderer), view = pass(scene, camera, { samples: 0 });
  pipe.outputColorTransform = false;
  // Transparent things write motion by their own opacity, so thin smoke does not drag the background with it.
  view.setMRT(mrt({ output, velocity: vec4(velocity, 0, output.a) }).setBlendMode('velocity', new BlendMode(THREE.MaterialBlending)));
  const depth = view.getTextureNode('depth'), motion = view.getTextureNode('velocity') as unknown as TextureNode;
  const owned: { dispose(): void }[] = [view, pipe];

  let lit = view.getTextureNode('output').rgb as unknown as Vec3;
  if (quality.tier === 'high') {
    const occlusion = ao(depth, null as never, camera);
    occlusion.resolutionScale = 0.5; occlusion.useTemporalFiltering = true;
    occlusion.radius.value = 0.7; occlusion.samples.value = 6; occlusion.thickness.value = 1.2;
    owned.push(occlusion);
    // Contact shadow takes the colour of open shade, never black: snow round a trunk goes blue. Gone where depth gets too coarse.
    const open = mix(result(occlusion).r, 1, smoothstep(40, 110, view.getViewZNode().negate()));
    const tint = atmos.uShadowTint.div(max(max(atmos.uShadowTint.r, atmos.uShadowTint.g), atmos.uShadowTint.b));
    lit = lit.mul(mix(tint.mul(0.62), vec3(1), open)) as unknown as Vec3;
  }
  const steady = traa(vec4(lit, 1), depth, motion, camera);
  owned.push(steady, steady.beautyNode as unknown as { dispose(): void });
  const frame = result(steady) as unknown as Tex;

  const uShutter = uniform(0), uSun = uniform(new THREE.Vector2()), uAspect = uniform(1), uShafts = uniform(0), uHero = uniform(new THREE.Vector3()), uReach = uniform(1);
  const viewZ = (d: Node<'float'>) => perspectiveDepthToViewZ(d, float(camera.near), float(camera.far));
  const noise = interleavedGradientNoise(screenCoordinate.xy);
  // Everything smears along its own path across the frame, except the skier: the camera follows them.
  // Slow pixels are left out of a fast pixel's trail, so the skier does not leak into the background either.
  const away = (at: Vec2) => {
    const beside = smoothstep(0.5, 0.75, at.sub(uHero.xy).mul(vec2(uAspect, 1)).length().mul(uHero.z).mul(uReach).div(2.2)); // metres from their hips, over 2.2
    const behind = smoothstep(1, 1.6, viewZ((depth as unknown as Tex).sample(at).r).add(uHero.z).abs());
    return max(beside, behind);
  };
  const moving = Fn(() => {
    const move = (at: Vec2) => (motion as unknown as Tex).sample(at).xy.mul(vec2(0.5, -0.5)).mul(uShutter).mul(away(at));
    const own = move(uv()).toVar(), speed = own.length().toVar();
    own.mulAssign(min(float(0.045).div(max(speed, 1e-5)), 1));
    const sum = frame.sample(uv()).rgb.toVar(), weight = float(1).toVar();
    Loop(9, ({ i }) => {
      const at = uv().add(own.mul(float(i).add(noise).div(9).sub(0.5))).toVar();
      const w = smoothstep(0.25, 0.7, move(at).length().div(max(speed, 1e-5))).mul(smoothstep(0.0006, 0.002, speed));
      sum.addAssign(min(frame.sample(at).rgb, 8).mul(w)); weight.addAssign(w);
    });
    return sum.div(weight);
  })();

  // Light shafts: bright sky near the sun, smeared away from it, so trunks and ridges cut dark lanes. Two passes of eight taps.
  const smear = (from: Tex, reach: number, first: boolean) => Fn(() => {
    const sum = vec3(0).toVar(), step = uSun.sub(uv()).mul(reach / 8);
    Loop(8, ({ i }) => {
      const at = uv().add(step.mul(float(i).add(first ? noise : 0)));
      const s = min(from.sample(at).rgb, 6);
      sum.addAssign(first ? s.mul(smoothstep(0.9, 2.4, luminance(s))).mul(smoothstep(0.42, 0.04, at.sub(uSun).mul(vec2(uAspect, 1)).length())) : s);
    });
    return vec4(sum.div(8), 1);
  })();
  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const near = rtt(smear(frame, 0.8, true), null, null, half), rays = rtt(smear(near as unknown as Tex, 0.12, false), null, null, half);
  near.setResolutionScale(0.25); rays.setResolutionScale(0.25);
  const glow = bloom(result(steady), look.bloom, 0.75, look.threshold);
  glow.smoothWidth.value = look.threshold;
  owned.push(glow, near, rays);

  // Glow is held back over the skier, so the jacket keeps its colour against the sun.
  const light = moving.add(result(glow).rgb.mul(mix(0.3, 1, away(uv() as unknown as Vec2)))).add((rays as unknown as Tex).sample(uv()).rgb.mul(uShafts));
  pipe.outputNode = develop(light as unknown as Vec3, look, atmos.uTime);

  const v = new THREE.Vector3();
  let speed = 0;
  return {
    compile: (o) => compile(ctx, view, o),
    resize() {}, // every pass follows the drawing buffer by itself
    render(c) {
      v.copy(camera.position).addScaledVector(atmos.uSunDir.value, 1000).project(camera);
      uSun.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5); // texture space, y down
      uShafts.value = look.shafts * (v.z < 1 ? 1 : 0) * (1 - ease(1, 1.5, Math.max(Math.abs(v.x), Math.abs(v.y)))) * (1 - 0.6 * atmos.uSnowfall.value);
      uAspect.value = camera.aspect;
      const k = c.skier;
      v.set(k.x, k.y + 0.9, k.z).applyMatrix4(camera.matrixWorldInverse);
      const away = -v.z;
      v.applyMatrix4(camera.projectionMatrix); uHero.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, away);
      uReach.value = 2 / camera.projectionMatrix.elements[5]; // height of the view one metre away
      const playing = c.screen === 'playing' || c.screen === 'menu';
      speed = playing ? damp(speed, clamp(ease(10, 34, k.speed) + (k.boosting ? 0.5 : 0), 0, 1.5), 5, c.dt) : 0;
      uShutter.value = c.dt > 0 ? speed * SHUTTER / (60 * c.dt) : 0; // same blur at any frame rate
      freshFrame(renderer);
      pipe.render();
    },
    dispose() { for (const o of owned) o.dispose(); },
  };
}
