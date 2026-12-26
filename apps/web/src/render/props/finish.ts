import * as THREE from 'three';
import type { FrameCtx } from '../../contracts';

const TUBE = 0.55, HIGH = 6.2, SEEN = 900; // metres
const NAVY = '#14284f', GOLD = '#ffd36b';

function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const checks = (g: CanvasRenderingContext2D, x: number, y: number, size: number, cols: number, rows: number) => {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { g.fillStyle = (i + j) % 2 ? '#10151f' : '#f6f8fb'; g.fillRect(x + i * size, y + j * size, size, size); }
};

/** An inflatable arch over the finish, as at any ski race, and a chequered line sprayed on the snow. It stands where the sim put its posts. */
export class FinishArch {
  private root = new THREE.Group();
  private owned: { dispose(): void }[] = [];
  private warm = 3; // drawn in the first frames, so its shaders are ready before it comes into view

  constructor({ sim, scene, terrain }: FrameCtx) {
    const s = sim.finish, [left, right] = sim.gate(), w = right - left, mid = (left + right) / 2, base = terrain.height(mid, -s);
    this.root.position.set(mid, base, -s);
    const foot = (x: number) => terrain.height(mid + x, -s) - base - 0.3, r = 1.7, points: THREE.Vector3[] = [];
    // Straight legs, round shoulders, flat top.
    for (const y of [0, 0.33, 0.66]) points.push(new THREE.Vector3(-w / 2, foot(-w / 2) + (HIGH - r - foot(-w / 2)) * y, 0));
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); points.push(new THREE.Vector3(-w / 2 + r - r * Math.cos(a), HIGH - r + r * Math.sin(a), 0)); }
    const other = points.map((p) => new THREE.Vector3(-p.x, p.y, 0)).reverse();
    other.slice(-3).forEach((p, i) => { const f = foot(w / 2); p.y = f + (HIGH - r - f) * [0.66, 0.33, 0][i]; });
    const curve = new THREE.CatmullRomCurve3([...points, ...other], false, 'centripetal');
    const bands = picture(1024, 8, (g) => { g.fillStyle = NAVY; g.fillRect(0, 0, 1024, 8); for (const [x, n, c] of [[70, 34, '#f6f8fb'], [104, 14, GOLD], [920, 34, '#f6f8fb'], [906, 14, GOLD]] as const) { g.fillStyle = c; g.fillRect(x, 0, n, 8); } });
    this.add(new THREE.TubeGeometry(curve, 96, TUBE, 18), new THREE.MeshStandardMaterial({ map: bands, roughness: 0.42 }), true);

    const wide = w - 2 * r, tall = wide / 9;
    const words = picture(2048, 228, (g) => {
      g.fillStyle = '#f6f8fb'; g.fillRect(0, 0, 2048, 228);
      checks(g, 0, 0, 38, 10, 6); checks(g, 2048 - 380, 0, 38, 10, 6);
      g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 150px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif';
      g.fillText('FINISH ゴール', 1024, 122, 1200);
    });
    const cloth = new THREE.PlaneGeometry(wide, tall, 24, 1).translate(0, HIGH - TUBE - tall / 2, 0);
    this.add(cloth, new THREE.MeshStandardMaterial({ map: words, roughness: 0.8, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: words, emissiveIntensity: 0.1 }), true);

    // The line follows the snow, a hand above it so the drawn snow never covers it.
    const line = new THREE.PlaneGeometry(w - 2, 1.6, 48, 4).rotateX(-Math.PI / 2), p = line.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, terrain.height(mid + p.getX(i), -s + p.getZ(i)) - base + 0.05);
    line.computeVertexNormals();
    const chequer = picture(64, 64, (g) => checks(g, 0, 0, 32, 2, 2));
    chequer.wrapS = chequer.wrapT = THREE.RepeatWrapping; chequer.repeat.set(Math.round((w - 2) / 0.8), 2); chequer.offset.y = 0;
    this.add(line, new THREE.MeshStandardMaterial({ map: chequer, roughness: 0.9, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }), false);
    scene.add(this.root);
  }

  private add(geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, shadow: boolean): void {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow; m.receiveShadow = true;
    this.root.add(m); this.owned.push(geo, mat, mat.map!);
  }

  update({ skier: k, sim }: FrameCtx): void {
    const near = sim.finish + k.z < SEEN;
    this.root.visible = near || this.warm > 0;
    for (const m of this.root.children) m.frustumCulled = this.warm <= 0;
    if (this.warm > 0) this.warm--;
  }
  dispose(): void { this.root.removeFromParent(); for (const o of this.owned) o.dispose(); }
}
