import * as THREE from 'three';
import { MeshBasicNodeMaterial, RenderTarget, type WebGPURenderer } from 'three/webgpu';
import { positionGeometry, varying, vec4 } from 'three/tsl';
import { FRAME, treeSurface, type Pictures } from './material';

const taken = new WeakMap<WebGPURenderer, Map<number, Pictures>>();

/** Photographs every near tree from eight sides, once per page. Far trees and tree shadows show these, so they match the real thing. */
export function takePictures(renderer: WebGPURenderer, shapes: THREE.InstancedBufferGeometry[], cell: number): Pictures {
  const mine = taken.get(renderer) ?? new Map<number, Pictures>();
  taken.set(renderer, mine);
  const done = mine.get(cell);
  if (done) return done;

  const { w, h, y, views, rows } = FRAME, scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, w * views, 0, -h * rows, 0, 40);
  camera.position.z = 20;
  const s = treeSurface(false);
  const film = (out: typeof s.albedo, a: typeof s.ao | number) => {
    const m = new MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    m.maskNode = s.alpha.greaterThan(0.4).and(varying(positionGeometry.y).greaterThan(-0.5)); // nothing may reach into the next picture
    m.fragmentNode = vec4(out, a);
    return m;
  };
  const films = [film(s.normal.mul(0.5).add(0.5) as typeof s.albedo, 1), film(s.albedo.sqrt() as typeof s.albedo, s.ao)];
  // Empty film holds neutral values, so filtering at an outline changes neither its light nor its colour.
  const walls = [vec4(0.5, 0.8, 0.5, 0), vec4(0.85, 0.87, 0.9, 0.7)].map((v) => { const m = new MeshBasicNodeMaterial(); m.fragmentNode = v; return m; });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w * views, h * rows), walls[0]);
  back.position.set((w * views) / 2, (-h * rows) / 2, -15);
  scene.add(back);
  const trees = shapes.flatMap((shape, row) => Array.from({ length: views }, (_, i) => {
    shape.instanceCount = 1;
    const t = new THREE.Mesh(shape, films[0]);
    t.position.set((i + 0.5) * w, -(row + 1) * h - y, 0);
    t.rotation.y = (-i / views) * Math.PI * 2;
    t.frustumCulled = false;
    scene.add(t);
    return t;
  }));

  const before = renderer.getRenderTarget();
  const [normal, color] = films.map((m, i) => {
    const target = new RenderTarget((cell / 2) * views, cell * rows, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 });
    for (const t of trees) t.material = m;
    back.material = walls[i];
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    return target.texture;
  });
  renderer.setRenderTarget(before);
  for (const m of [...films, ...walls]) m.dispose();
  back.geometry.dispose();
  const pics = { normal, color };
  mine.set(cell, pics);
  return pics;
}
