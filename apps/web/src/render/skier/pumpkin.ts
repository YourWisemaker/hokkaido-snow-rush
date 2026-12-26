import * as THREE from 'three';
import { BONES } from './model';

/** Middle and half sizes in metres. Wide enough to swallow the head and any goggles on it. */
export const PUMPKIN = { x: 0, y: 1.668, z: -0.008, rx: 0.205, ry: 0.165, rz: 0.195 };
export const PUMPKIN_PART = 51;
const RIBS = 10;

/** A hollow-looking pumpkin with a bent stalk, in the same layout as the baked gear. The face is painted on by gearpaint.ts. */
export function pumpkin(lod: number): THREE.BufferGeometry {
  const around = lod ? 20 : 80, up = lod ? 10 : 36, g = new THREE.SphereGeometry(1, around, up), pos = g.getAttribute('position'), n = pos.count;
  const stalk = new THREE.CylinderGeometry(0.62, 1, 1, lod ? 5 : 10, lod ? 1 : 4), sp = stalk.getAttribute('position'), all = n + sp.count;
  const place = new Float32Array(all * 3), meta = new Uint8Array(all * 4), skin = new Uint8Array(all * 4), weight = new Uint8Array(all * 4), tangent = new Float32Array(all * 4), bone = BONES.indexOf('hat');
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), flat = Math.hypot(x, z);
    const crease = Math.abs(Math.cos((Math.atan2(x, z) * RIBS) / 2)) ** 0.55, k = 1 - 0.11 * (1 - crease) * flat;
    const dimple = 0.2 * Math.exp(-((flat / 0.32) ** 2)) * Math.sign(y); // sunk in where the stalk sits, and below
    place.set([PUMPKIN.x + x * k * PUMPKIN.rx, PUMPKIN.y + (y * (0.93 + 0.07 * crease) - dimple) * PUMPKIN.ry, PUMPKIN.z + z * k * PUMPKIN.rz], i * 3);
    meta[i * 4 + 1] = meta[i * 4 + 2] = 150 + 105 * crease;
  }
  for (let i = 0; i < sp.count; i++) {
    const t = sp.getY(i) + 0.5, r = 0.03 - 0.008 * t;
    place.set([PUMPKIN.x + sp.getX(i) * r + 0.03 * t * t, PUMPKIN.y + PUMPKIN.ry * 0.78 + t * 0.075, PUMPKIN.z + sp.getZ(i) * r + 0.012 * t], (n + i) * 3);
    meta[(n + i) * 4 + 1] = meta[(n + i) * 4 + 2] = 150 + 105 * t;
  }
  for (let i = 0; i < all; i++) { meta[i * 4] = PUMPKIN_PART; skin[i * 4] = bone; weight[i * 4] = 255; tangent[i * 4] = tangent[i * 4 + 3] = 1; }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(Uint16Array.from([...g.index!.array, ...Array.from(stalk.index!.array, (k) => k + n)]), 1));
  out.setAttribute('position', new THREE.BufferAttribute(place, 3));
  out.computeVertexNormals();
  // The sphere's first and last column are the same line: share their normals, or a seam runs down the back.
  const nor = out.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let r = 0; r <= up; r++) { const i = r * (around + 1), j = i + around; a.fromBufferAttribute(nor, i).add(b.fromBufferAttribute(nor, j)).normalize(); nor.setXYZ(i, a.x, a.y, a.z); nor.setXYZ(j, a.x, a.y, a.z); }
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(all * 2), 2));
  out.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4, true));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  out.setAttribute('tangent', new THREE.BufferAttribute(tangent, 4));
  out.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(all * 3), 3));
  g.dispose(); stalk.dispose();
  return out;
}
