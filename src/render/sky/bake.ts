import { NodeMaterial, QuadMesh, RendererUtils, type Node, type RenderTarget, type WebGPURenderer } from 'three/webgpu';

/** Runs a fragment node over a render target. Used to generate textures on the GPU, on both backends. */
export function createBake(node: Node) {
  const mat = new NodeMaterial(), quad = new QuadMesh(mat);
  mat.fragmentNode = node as Node<'vec4'>; mat.depthTest = mat.depthWrite = false;
  let state: ReturnType<typeof RendererUtils.resetRendererState>;
  return {
    render(renderer: WebGPURenderer, target: RenderTarget) {
      state = RendererUtils.resetRendererState(renderer, state);
      renderer.autoClear = false; // a target may be painted strip by strip
      renderer.setRenderTarget(target); quad.render(renderer);
      RendererUtils.restoreRendererState(renderer, state);
    },
    dispose() { mat.dispose(); },
  };
}
