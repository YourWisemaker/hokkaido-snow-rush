import * as THREE from 'three';
import { Fn, cameraProjectionMatrix, cameraViewMatrix, exp, float, mrt, positionGeometry, screenSize, varying, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';

interface Look { dir: Node<'vec3'>; size: Node<'float'>; color: Node<'vec3'>; depth: Node<'float'> | number }

/**
 * Points of light at the edge of the world: stars and far street lamps. Each is a soft spot of a fixed size in pixels, so it neither shimmers nor grows.
 * `data` holds four numbers per dot, read as the attribute `dot`. `size` is the half width in pixels, `depth` the share of the depth range.
 */
export function createDots(data: Float32Array, { dir, size, color, depth }: Look): THREE.Mesh {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute('dot', new THREE.InstancedBufferAttribute(data, 4));
  geo.instanceCount = data.length / 4;
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), corner = varying(positionGeometry.xy);
  mat.vertexNode = Fn(() => {
    const clip = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(dir, 0)).xyz, 1)).toVar();
    return vec4(clip.xy.add(positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w)), clip.w.mul(depth), clip.w);
  })();
  mat.colorNode = varying(color).mul(exp(corner.dot(corner).mul(-4.5)));
  mat.opacityNode = float(1);
  mat.mrtNode = mrt({ velocity: vec4(0) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 10; // over the finished sky
  return mesh;
}
