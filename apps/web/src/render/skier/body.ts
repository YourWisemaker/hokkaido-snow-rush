import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HAIR, pack } from './chonmage';
import { BONES, PIVOT } from './model';

/** Who the other skiers on the hill are. All of them share the player's rig, so only size and cut differ. */
export type Body = 'man' | 'woman' | 'boy' | 'girl';
/** Height next to the player's. */
export const TALL: Record<Body, number> = { man: 1, woman: 0.94, boy: 0.7, girl: 0.67 };
const HEAD = 1.24; // a child's head is nearly as big as an adult's

const bones = (...names: string[]) => names.map((n) => BONES.indexOf(n));
const SKULL = new Set(bones('head', 'hat', 'pom', 'tail'));
const LINES: [string[], string, string][] = (['L', 'R'] as const).flatMap((s): [string[], string, string][] => [
  [[`arm${s}`, `upper${s}`], 'shoulder', 'elbow'], [[`fore${s}`, `elbow${s}`], 'elbow', 'hand'], [[`thigh${s}`], 'hip', 'knee'], [[`shin${s}`, `knee${s}`], 'knee', 'foot'],
]);
const CLOTH = 1; // jacket is part 0, trousers part 1

/** Long hair out from under the hat, down to the shoulder blades. */
function ponytail(lod: number): THREE.BufferGeometry {
  const along = lod ? 7 : 24, around = lod ? 6 : 16, row = around + 1, place: number[] = [], part: number[] = [], index: number[] = [];
  const line = new THREE.CatmullRomCurve3([[1.6, 0.075], [1.585, 0.118], [1.52, 0.15], [1.43, 0.168], [1.34, 0.178], [1.25, 0.18]].map(([y, z]) => new THREE.Vector3(0, y, z))), at = new THREE.Vector3(), way = new THREE.Vector3();
  for (let i = 0; i <= along; i++) {
    const t = i / along, r = 0.032 * Math.min(1, 0.55 + t * 2.2) * (1 - 0.92 * THREE.MathUtils.smoothstep(t, 0.55, 1));
    line.getPoint(t, at); line.getTangent(t, way);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2, up = Math.sin(a) * r * 0.75;
      place.push(Math.cos(a) * r * 1.15, at.y - way.z * up, at.z + way.y * up); part.push(HAIR);
      if (i < along && j < around) { const o = i * row + j; index.push(o, o + 1, o + row, o + 1, o + row + 1, o + row); }
    }
  }
  const g = pack(place, part, index, 'head', 215), skin = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, [head, chest] = bones('head', 'chest');
  for (let i = 0; i < part.length; i++) { // the end lies on the back, whichever way the head turns
    const k = Math.round(255 * THREE.MathUtils.smoothstep(place[i * 3 + 1], 1.38, 1.58));
    skin[i * 4] = head; skin[i * 4 + 1] = chest; weight[i * 4] = k; weight[i * 4 + 1] = 255 - k;
  }
  return g;
}

/** Recuts a figure's own geometry. Takes it over: use what comes back. */
export function shapeBody(cut: THREE.BufferGeometry, body: Exclude<Body, 'man'>, lod: number): THREE.BufferGeometry {
  const g = body === 'boy' ? cut : mergeGeometries([cut, ponytail(lod)])!, child = body !== 'woman';
  if (g !== cut) { g.boundingSphere = cut.boundingSphere; cut.dispose(); }
  const pos = g.getAttribute('position'), skin = g.getAttribute('skinIndex').array, meta = g.getAttribute('aMeta').array, p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const limb = new Map(LINES.flatMap(([names, from, to]) => bones(...names).map((n): [number, [THREE.Vector3, THREE.Vector3]] => {
    const s = names[0].endsWith('L') ? -1 : 1, end = (j: string) => { const [x, y, z] = PIVOT[`${j}R`]; return new THREE.Vector3(x * s, y, z); };
    return [n, [end(from), end(to)]];
  })));
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    if (child && SKULL.has(skin[i * 4])) {
      const k = 1 + (HEAD - 1) * THREE.MathUtils.smoothstep(p.y, 1.44, 1.56);
      p.set(p.x * k, PIVOT.neck[1] + (p.y - PIVOT.neck[1]) * k, p.z * k);
    } else if (!child && meta[i * 4] <= CLOTH) {
      const line = limb.get(skin[i * 4]);
      if (line) { // slimmer sleeves and trousers
        a.subVectors(line[1], line[0]); const t = THREE.MathUtils.clamp(b.subVectors(p, line[0]).dot(a) / a.lengthSq(), 0, 1);
        p.lerp(b.copy(line[0]).addScaledVector(a, t), 0.12);
      } else p.x *= 1 - 0.13 * THREE.MathUtils.smoothstep(p.y, 1.0, 1.12) * (1 - THREE.MathUtils.smoothstep(p.y, 1.18, 1.36)); // a fitted waist
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return g;
}
