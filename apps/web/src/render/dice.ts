// The gacha: a lacquered cup shakes one die for each outfit and throws them on the snow. Everything follows from the time, so any moment can be drawn alone.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { cos, float, normalView, pass, uniform, uv, vec3 } from 'three/tsl';
import { clamp, lerp, rng, smoothstep } from '@snow/sim/math';
import type { Rarity } from '../config/gear';

export type DiceSound = 'shake' | 'hit' | Rarity;
export interface DiceShow { length: number; draw(t: number): void; dispose(): void }

const GLOW: Record<Rarity, number> = { r: 0x2f8dff, sr: 0x9448ff, ssr: 0xffb31a };
const FLICKER = [0x2f8dff, 0x9448ff, 0xffb31a, 0xff4d8f, 0x23d0d8].map((c) => new THREE.Color(c));
const SHAKE = 0.3, THROW = 1.65, FLY = 1.25, STOP = 3.05;
const FACES = [3, 4, 1, 6, 2, 5]; // right, left, top, bottom, front, back
const NORMAL = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const HOPS = [[0, 0.44, 0], [0.44, 0.74, 1.25], [0.74, 0.91, 0.4], [0.91, 1, 0.1]]; // from, to, height
const UP = new THREE.Vector3(0, 1, 0);

/** When each die stops flickering, one after the other with the best last. */
export function stops(rarities: Rarity[]): number[] {
  const rank = { r: 0, sr: 1, ssr: 2 }, order = rarities.map((_, i) => i).sort((a, b) => rank[rarities[a]] - rank[rarities[b]] || a - b);
  const at: number[] = [];
  order.forEach((die, k) => { at[die] = STOP + k * 0.12 + (k === order.length - 1 && k ? 0.3 : 0); });
  return at;
}

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const PIPS: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
/** Six faces side by side. The six is a star. */
const faces = (back: string, mark: string) => paint(1536, 256, (g) => {
  g.fillStyle = back; g.fillRect(0, 0, 1536, 256); g.fillStyle = mark;
  FACES.forEach((n, i) => {
    const x = i * 256 + 128, y = 128;
    g.beginPath();
    if (n === 6) for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, r = k % 2 ? 38 : 88; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    else for (const [u, v] of PIPS[n]) { const r = n === 1 ? 40 : 25; g.moveTo(x + u * 58 + r, y + v * 58); g.arc(x + u * 58, y + v * 58, r, 0, 7); }
    g.fill();
  });
});

function flake(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let k = 0; k < 6; k++) {
    g.save(); g.translate(x, y); g.rotate((k * Math.PI) / 3); g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, -r);
    for (const s of [0.45, 0.7]) { g.moveTo(-r * 0.24, -r * (s + 0.2)); g.lineTo(0, -r * s); g.lineTo(r * 0.24, -r * (s + 0.2)); }
    g.stroke(); g.restore();
  }
}

function cup(own: <T extends { dispose(): void }>(x: T) => T): THREE.Group {
  const gold = '#f0c15a', skin = own(paint(2048, 512, (g) => {
    const red = g.createLinearGradient(0, 0, 0, 512); red.addColorStop(0, '#c3202c'); red.addColorStop(1, '#7d0f1c');
    g.fillStyle = red; g.fillRect(0, 0, 2048, 512); g.strokeStyle = gold; g.lineCap = 'round';
    for (let i = 0; i <= 8; i++) { g.lineWidth = 9; flake(g, i * 256 + 128, 236, 92); g.lineWidth = 5; flake(g, i * 256, i % 2 ? 130 : 345, 42); }
    g.fillStyle = gold; g.fillRect(0, 440, 2048, 12); g.fillRect(0, 462, 2048, 5); g.fillRect(0, 46, 2048, 6);
  }));
  const wall = (pts: number[][]) => own(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64));
  const lacquer = own(new THREE.MeshPhysicalNodeMaterial({ map: skin, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }));
  const dark = own(new THREE.MeshPhysicalNodeMaterial({ color: 0x120a10, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide }));
  const brass = own(new THREE.MeshStandardNodeMaterial({ color: 0xf3c04e, metalness: 1, roughness: 0.24 }));
  const g = new THREE.Group();
  const rim = new THREE.Mesh(own(new THREE.TorusGeometry(1.78, 0.1, 12, 64)), brass); rim.rotation.x = Math.PI / 2; rim.position.y = 3.5;
  const foot = new THREE.Mesh(own(new THREE.TorusGeometry(1.24, 0.1, 12, 64)), brass); foot.rotation.x = Math.PI / 2; foot.position.y = 0.08;
  g.add(new THREE.Mesh(wall([[1.24, 0.05], [1.42, 0.5], [1.54, 1.2], [1.64, 2], [1.72, 2.8], [1.79, 3.5]]), lacquer), new THREE.Mesh(wall([[0, 0.16], [1.1, 0.16], [1.36, 0.6], [1.52, 2], [1.7, 3.5]]), dark), rim, foot);
  return g;
}

/** Night on the mountain: snow, a ridge and a line of firs. */
function place(scene: THREE.Scene, own: <T extends { dispose(): void }>(x: T) => T) {
  const rand = rng(7);
  scene.background = own(paint(1024, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#050a22'); sky.addColorStop(0.5, '#16296a'); sky.addColorStop(1, '#4b74c4');
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(220,235,255,${0.2 + rand() * 0.7})`; g.beginPath(); g.arc(rand() * 1024, rand() * 270, 0.4 + rand() * 0.7, 0, 7); g.fill(); }
  }));
  const studio = own(paint(512, 256, (g) => { // what the lacquer mirrors
    const sky = g.createLinearGradient(0, 0, 0, 256); sky.addColorStop(0, '#1b2f72'); sky.addColorStop(0.5, '#6f93dc'); sky.addColorStop(0.52, '#b9cdf0'); sky.addColorStop(1, '#8ba6da');
    g.fillStyle = sky; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.fillRect(60, 30, 70, 60); g.fillRect(330, 40, 34, 80);
  }));
  studio.mapping = THREE.EquirectangularReflectionMapping; scene.environment = studio; scene.environmentIntensity = 0.7;
  scene.fog = new THREE.Fog(0x24428f, 20, 95);
  const ground = own(new THREE.PlaneGeometry(160, 120, 80, 60)); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, -34);
  const p = ground.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), far = smoothstep(7, 26, Math.hypot(x, z)), back = smoothstep(-34, -80, z);
    p.setY(i, far * (Math.sin(x * 0.21 + z * 0.1) * 0.8 + Math.sin(z * 0.33 - x * 0.12) * 0.6) + back * (9 + 11 * Math.abs(Math.sin(x * 0.075 + 1)) + 6 * Math.abs(Math.sin(x * 0.19 + z * 0.13)) + rand() * 3));
  }
  ground.computeVertexNormals();
  const snow = new THREE.Mesh(ground, own(new THREE.MeshStandardNodeMaterial({ color: 0xd9e6fb, roughness: 0.85, envMapIntensity: 0.22 }))); snow.receiveShadow = true;
  const cone = own(new THREE.ConeGeometry(1, 1, 7)), firs = own(new THREE.InstancedMesh(cone, own(new THREE.MeshStandardNodeMaterial({ color: 0x5f7fae, roughness: 1, flatShading: true, envMapIntensity: 0.35 })), 180)), o = new THREE.Object3D();
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1, x = side * (7 + rand() * 32), z = -14 - rand() * 22, h = 3 + rand() * 3.5;
    for (let k = 0; k < 3; k++) { o.position.set(x, h * (0.3 + k * 0.27), z); o.scale.set(h * (0.3 - k * 0.075), h * 0.46, h * (0.3 - k * 0.075)); o.rotation.y = k + i; o.updateMatrix(); firs.setMatrixAt(i * 3 + k, o.matrix); }
  }
  scene.add(snow, firs);
}

/** Where the dice come to rest: three for one pull, one each for ten. */
function spots(n: number, tall: boolean): THREE.Vector3[] {
  const rows = n === 3 ? [3] : tall ? [3, 4, 3] : [5, 5], out: THREE.Vector3[] = [], rand = rng(n + 1);
  rows.forEach((k, r) => { for (let i = 0; i < k; i++) out.push(new THREE.Vector3((i - (k - 1) / 2) * 1.95 + (rand() - 0.5) * 0.35, 0, 1.6 + (r - (rows.length - 1) / 2) * 2.05 + (rand() - 0.5) * 0.4 + (n === 3 && i === 1 ? 0.5 : 0))); });
  return out;
}

export async function createDice(canvas: HTMLCanvasElement, rarities: Rarity[], sound: (s: DiceSound) => void): Promise<DiceShow> {
  const owned: { dispose(): void }[] = [], own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: true }); // one short scene: WebGL starts faster and is everywhere
  await renderer.init();
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200), n = rarities.length, at = stops(rarities), last = Math.max(...at), best = at.indexOf(last), rand = rng(n * 31 + 5);
  place(scene, own);
  const moon = new THREE.DirectionalLight(0xdfe9ff, 0.95); moon.position.set(-7, 13, 8); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.radius = 5; moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
  Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
  const lamp = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  scene.add(moon, new THREE.HemisphereLight(0x6d92f0, 0x8ea6dd, 0.28), lamp);

  const pot = cup(own); pot.traverse((m) => { m.castShadow = true; }); scene.add(pot);
  const box = own(new RoundedBoxGeometry(1.15, 1.15, 1.15, 5, 0.2)), tex = box.attributes.uv as THREE.BufferAttribute;
  for (const s of box.groups) for (let i = s.start; i < s.start + s.count; i++) tex.setX(i, (clamp(tex.getX(i), 0.01, 0.99) + s.materialIndex!) / 6);
  box.clearGroups();
  const skin = own(faces('#fff', '#1a1430')), light = own(faces('#3a3a3a', '#fff'));
  const dice = rarities.map((r, i) => {
    const mat = own(new THREE.MeshPhysicalNodeMaterial({ map: skin, emissiveMap: light, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 })), mesh = new THREE.Mesh(box, mat);
    mesh.castShadow = true; scene.add(mesh);
    const face = FACES.indexOf(r === 'ssr' ? 6 : r === 'sr' ? 5 : 1 + Math.floor(rand() * 4)), rest = new THREE.Quaternion().setFromAxisAngle(UP, (rand() - 0.5) * 1.1);
    rest.multiply(new THREE.Quaternion().setFromUnitVectors(NORMAL[face], UP));
    return { mesh, mat, rest, axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), turns: 11 + rand() * 6, go: THROW + 0.12 + (i / n) * 0.22, a: (i / n) * 6.28 + 0.4, own: new THREE.Color(GLOW[r]), now: new THREE.Color(), from: new THREE.Vector3(0, 4, 1) };
  });

  // Light that adds up: a pool under each die, a ring as it stops, and a pillar over the rare ones.
  const adds = (m: THREE.MeshBasicNodeMaterial) => { m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; return own(m); };
  const flat = (g: THREE.BufferGeometry) => own(g.rotateX(-Math.PI / 2)), many = (g: THREE.BufferGeometry, m: THREE.Material, k: number) => { const x = own(new THREE.InstancedMesh(g, m, k)); x.frustumCulled = false; x.setColorAt(0, new THREE.Color(0)); scene.add(x); return x; };
  const from = uv().sub(0.5).length().mul(2);
  const poolMat = adds(new THREE.MeshBasicNodeMaterial()); poolMat.opacityNode = from.oneMinus().clamp(0, 1).pow(2);
  const ringMat = adds(new THREE.MeshBasicNodeMaterial()); ringMat.opacityNode = from.sub(0.86).abs().mul(9).oneMinus().clamp(0, 1).pow(2);
  const edge = normalView.z.abs().pow(1.6), pillar = own(new THREE.CylinderGeometry(1, 1, 16, 40, 1, true).translate(0, 8, 0));
  const beamMat = adds(new THREE.MeshBasicNodeMaterial()); beamMat.opacityNode = uv().y.oneMinus().pow(1.7).mul(edge);
  const time = uniform(0), bow = adds(new THREE.MeshBasicNodeMaterial()); // all colours at once, for an SSR
  bow.colorNode = cos(vec3(0, 2.1, 4.2).add(uv().x.mul(12.57)).add(time.mul(2))).mul(0.5).add(0.55); const strength = uniform(0); bow.opacityNode = uv().y.oneMinus().pow(1.4).mul(edge).mul(strength);
  const pools = many(flat(new THREE.PlaneGeometry(1, 1)), poolMat, n), rings = many(flat(new THREE.PlaneGeometry(1, 1)), ringMat, n), beams = many(pillar, beamMat, n);
  const rainbow = new THREE.Mesh(pillar, bow); rainbow.visible = false; scene.add(rainbow);
  const dotMat = adds(new THREE.MeshBasicNodeMaterial()); dotMat.opacityNode = from.oneMinus().clamp(0, 1).mul(float(1.6)).clamp(0, 1);
  const quad = own(new THREE.PlaneGeometry(1, 1)), snowing = many(quad, dotMat, 130), sparks = many(quad, dotMat, 90);
  const bits = Array.from({ length: 220 }, () => [rand(), rand(), rand(), rand()]);

  const pipe = own(new THREE.RenderPipeline(renderer)), view = pass(scene, camera, { samples: 4 }), glow = bloom(view.getTextureNode(), 0.42, 0.55, 0.95); own(view); own(glow as unknown as { dispose(): void });
  pipe.outputNode = view.rgb.add((glow as unknown as { getTextureNode(): typeof view }).getTextureNode().rgb);

  const o = new THREE.Object3D(), c = new THREE.Color(), m = new THREE.Matrix4(), v = new THREE.Vector3(), look = new THREE.Vector3(), near = new THREE.Vector3(), lip = new THREE.Vector3();
  const put = (mesh: THREE.InstancedMesh, i: number, sx: number, sy: number, colour: THREE.Color, power: number) => { o.scale.set(sx, sy, sx); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.copy(colour).multiplyScalar(power)); };
  let w = 0, h = 0, rest = spots(n, false), before = 0;

  function draw(t: number) {
    const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
    if (cw !== w || ch !== h) {
      w = cw; h = ch; rest = spots(n, w < h);
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2.6e6 / (w * h)))); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = w < h ? 48 : 36; camera.updateProjectionMatrix();
    }
    time.value = t;
    // The cup: drops in, shakes, tips over towards us, and sets itself down behind the dice.
    const shake = smoothstep(SHAKE, SHAKE + 0.2, t) * (1 - smoothstep(THROW - 0.18, THROW, t)), tip = smoothstep(THROW - 0.1, THROW + 0.2, t) * (1 - smoothstep(THROW + 0.45, THROW + 1, t)), away = smoothstep(THROW + 0.4, THROW + 1.05, t), wind = smoothstep(THROW - 0.3, THROW - 0.1, t) * (1 - smoothstep(THROW - 0.1, THROW + 0.05, t));
    pot.position.set(Math.sin(t * 31) * 0.34 * shake, lerp(7, 1.3, 1 - (1 - clamp(t / 0.32, 0, 1)) ** 3) + Math.abs(Math.sin(t * 23)) * 0.75 * shake + wind * 0.5 + tip * 3.6 - away * 1.3, Math.cos(t * 27) * 0.2 * shake - away * (n > 3 ? 4.4 : 3) - wind * 0.7);
    pot.rotation.set(tip * 2.15 - wind * 0.4 + Math.cos(t * 27) * 0.1 * shake, t * 0.5, Math.sin(t * 31 + 0.6) * 0.17 * shake, 'XYZ');
    pot.updateMatrixWorld(); lip.set(0, 3.2, 0).applyMatrix4(pot.matrixWorld);

    dice.forEach((d, i) => {
      const u = clamp((t - d.go) / FLY, 0, 1), left = (1 - u) ** 2, spin = d.turns * left, stopped = t >= at[i], pop = stopped ? Math.exp(-(t - at[i]) * 6) : 0;
      if (t < d.go) { // still in the cup, jumping over its edge
        const jump = Math.abs(Math.sin(t * 11.5 + i * 2.1)) * shake, ring = n > 3 ? 0.3 + (i % 3) * 0.2 : 0.55;
        d.mesh.position.set(Math.cos(d.a) * ring, 2 + (i % 3) * 0.28 + jump * 1.9, Math.sin(d.a) * ring).applyMatrix4(pot.matrixWorld);
        d.from.copy(d.mesh.position);
        d.mesh.quaternion.setFromAxisAngle(d.axis, t * 9 * (0.25 + shake) + i);
      } else {
        d.mesh.quaternion.setFromAxisAngle(d.axis, spin).multiply(d.rest);
        const e = m.makeRotationFromQuaternion(d.mesh.quaternion).elements, low = Math.min(0.575 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])), 0.575 + left * 0.3), k = HOPS.findIndex((x) => u <= x[1]), [a, b, high] = HOPS[k], s = (u - a) / (b - a);
        v.copy(rest[i]).y = low + (k ? 4 * high * s * (1 - s) : (d.from.y - 0.6) * (1 - s * s));
        const side = 1 - (1 - u) ** 1.8;
        d.mesh.position.set(lerp(d.from.x, v.x, side), v.y, lerp(d.from.z, v.z, side));
        for (const x of HOPS) { const hit = d.go + x[1] * FLY; if (before < hit && t >= hit && x[2] !== 0.4) sound('hit'); }
      }
      d.mesh.scale.setScalar(lerp(0.76, 1, smoothstep(0, 0.3, u)) + pop * 0.28);
      if (stopped) d.now.copy(d.own); else { const step = (t < THROW ? t * 11 : t * 13 - (Math.max(0, t - THROW) ** 2) * 1.2) + i * 1.7, f = Math.floor(step); d.now.copy(FLICKER[f % 5]).lerp(FLICKER[(f + 1) % 5], smoothstep(0.55, 1, step - f)); }
      if (stopped && before < at[i]) sound(rarities[i]);
      d.mat.color.copy(d.now); d.mat.emissive.copy(d.now).lerp(c.set(0xffffff), 0.08).multiplyScalar(0.9 + pop * 5);

      const down = smoothstep(0.35, 0.6, u), late = Math.max(0, t - at[i]), grow = 1 - Math.exp(-late * 5), rare = rarities[i] !== 'r';
      o.position.set(d.mesh.position.x, 0.03 + i * 0.002, d.mesh.position.z); o.quaternion.identity();
      put(pools, i, 4.4, 1, d.now, down * (0.5 + pop * 1.6)); o.position.y += 0.02;
      put(rings, i, 0.6 + grow * (rare ? 6 : 4), 1, d.now, stopped ? 1.8 * Math.exp(-late * 3.2) : 0);
      put(beams, i, (rare ? 0.75 : 0.5) * (0.25 + grow * 0.75), rare ? 1 : 0.4, d.now, stopped ? (rarities[i] === 'ssr' ? 0.35 : rare ? 0.7 : 0.5 * Math.exp(-late * 1.6)) : 0);
    });

    const b = dice[best], done = Math.max(0, t - last), top = rarities[best], big = top === 'r' ? 0 : 1 - Math.exp(-done * 4);
    rainbow.visible = top === 'ssr' && t >= last; rainbow.position.copy(b.mesh.position).setY(0); rainbow.scale.set(0.4 + big * 1.3, 1, 0.4 + big * 1.3); strength.value = big * 0.5;
    if (t < THROW + 0.1) lamp.position.copy(lip); else lamp.position.copy(b.mesh.position).setY(1.9);
    lamp.color.copy(b.now); lamp.intensity = t < THROW ? 26 * shake + 6 : 12 + 34 * Math.exp(-done * 5) * (t >= last ? 1 : 0);

    // Low and close for the cup, then up and over the dice. A narrow screen stands further back.
    const over = smoothstep(THROW - 0.05, THROW + 0.75, t), half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect, wide = n === 3 ? 2.8 : w < h ? 4.4 : 5.9;
    const push = 1 - 0.07 * smoothstep(STOP, last + 1, t), jolt = 0.16 * Math.exp(-done * 9) * (t >= last ? Math.sin(t * 90) : 0);
    look.set(0, lerp(3.1, n === 3 ? 1.25 : 1.1, over), lerp(0, n === 3 ? 1 : 0.9, over));
    near.set(0, lerp(0.13, 0.52, over), 1).normalize().multiplyScalar(lerp(Math.max(12, 3.6 / half), Math.max(n === 3 ? 10.5 : 13, wide / half), over) * push);
    camera.position.copy(look).add(near); camera.position.x += Math.sin(t * 0.7) * 0.35; camera.position.y += jolt; camera.lookAt(look);

    o.quaternion.copy(camera.quaternion);
    for (let i = 0; i < 130; i++) { const [x, y, z, s] = bits[i]; o.position.set((x - 0.5) * 26 + Math.sin(t + i) * 0.3, ((((y * 14 - t * (0.8 + s)) % 14) + 14) % 14), 7 - z * 22); put(snowing, i, 0.06 + s * 0.09, 0.06 + s * 0.09, c.set(0xcfe2ff), 0.8); }
    for (let i = 0; i < 90; i++) {
      const [x, y, z, s] = bits[130 + i], a = x * 6.28, power = top === 'ssr' ? 1 : top === 'sr' ? 0.8 : 0.5, live = t >= last ? Math.exp(-done * (1.1 + s)) : 0, r = (1 - Math.exp(-done * 2.6)) * (1.4 + y * 4.4) * power;
      o.position.set(b.mesh.position.x + Math.cos(a) * r, 0.7 + (1 - Math.exp(-done * 3)) * z * 6.5 * power - done * done * 0.9, b.mesh.position.z + Math.sin(a) * r);
      const size = (0.1 + s * 0.2) * live; put(sparks, i, size, size, top === 'ssr' ? FLICKER[i % 5] : b.own, live * 2.6);
    }
    for (const x of [pools, rings, beams, snowing, sparks]) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; }
    if (shake > 0.4 && Math.floor(t * 9) !== Math.floor(before * 9)) sound('shake');
    before = t;
    pipe.render();
  }
  return { length: last + (n === 3 ? 1.5 : 1.3), draw, dispose() { for (const x of owned) x.dispose(); void renderer.dispose(); } };
}
