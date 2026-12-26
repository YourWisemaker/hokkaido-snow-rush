import { float, mix, normalView, positionLocal, positionViewDirection, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';

/** What the ghost skier is made of: a white rim, a body one can see the hill through, and legs that fade out. */
export function ghostly() {
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), fade = uniform(0);
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs());
  const there = rim.pow(1.3).mul(0.7).add(0.34).mul(smoothstep(-0.1, 0.7, positionLocal.y).mul(0.75).add(0.25));
  mat.colorNode = vec4(mix(vec3(0.75, 0.9, 1.1), vec3(1.5, 1.6, 1.75), rim), there.mul(fade));
  return { mat, fade };
}
