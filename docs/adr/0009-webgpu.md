# ADR 9: WebGPU through Three.js, with a WebGL2 fallback

**Context.** Arief wants PS3/PS4 realism, which needs contact shadows, light shafts, temporal anti-aliasing and motion blur in real time. Replaces ADR 1.

**Decision.** Three's `WebGPURenderer`. All custom shaders are TSL node materials, which compile to WGSL on WebGPU and GLSL on the WebGL2 fallback. No raw GLSL, no `onBeforeCompile`. Post uses `RenderPipeline` with TRAA, contact shadows, light shafts and motion blur.

**Rejected.** Raw WebGPU without an engine: it drops Three.js, phones without WebGPU, and everything built so far.

**Cost.** Every custom shader is rewritten once. TSL moves fast between Three releases, so the version is pinned and code is written against the installed source. WebGPU does not improve the picture by itself: realism still comes from materials, light and assets.
