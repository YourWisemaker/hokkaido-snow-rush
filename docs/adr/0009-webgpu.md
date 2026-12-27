# ADR 9: WebGPU through Three.js, with a WebGL2 fallback

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants PS3/PS4 realism, which needs contact shadows, light shafts, temporal anti-aliasing and motion blur in real time. Replaces ADR 1.

**Decision.** Three's `WebGPURenderer`. All custom shaders are TSL node materials, which compile to WGSL on WebGPU and GLSL on the WebGL2 fallback. No raw GLSL, no `onBeforeCompile`. Post uses `RenderPipeline` with TRAA, contact shadows, light shafts and motion blur.

**Rejected.** Raw WebGPU without an engine: it drops Three.js, phones without WebGPU, and everything built so far.

**Cost.** Every custom shader is rewritten once. TSL moves fast between Three releases, so the version is pinned and code is written against the installed source. WebGPU does not improve the picture by itself: realism still comes from materials, light and assets.

---

<a id="ja"></a>

# ADR 9: Three.js経由のWebGPUを使い、WebGL2をフォールバックにする

**背景：** AriefはPS3/PS4レベルのリアルさを求めている。それには接触影、光の筋、テンポラルアンチエイリアス、モーションブラーをリアルタイムで処理する必要がある。ADR 1を置き換える。

**決定：** Threeの `WebGPURenderer` を使う。独自シェーダーはすべてTSLのノードマテリアルとし、WebGPUではWGSLに、フォールバックのWebGL2ではGLSLにコンパイルされる。生のGLSLも `onBeforeCompile` も使わない。ポスト処理は `RenderPipeline` で、TRAA、接触影、光の筋、モーションブラーをかける。

**見送った案：** エンジンなしでWebGPUを直接使う案。Three.js、WebGPU非対応のスマートフォン、これまで作ったものをすべて捨てることになる。

**代償：** 独自シェーダーをすべて一度書き直す。TSLはThreeのリリースごとに大きく変わるため、バージョンを固定し、インストール済みのソースに合わせてコードを書く。WebGPUにするだけで絵が良くなるわけではない。リアルさを生むのは、これまでどおりマテリアル、光、アセットである。

---

<a id="zh-cn"></a>

# ADR 9：通过 Three.js 使用 WebGPU，并以 WebGL2 作为后备

**背景：** Arief 想要 PS3/PS4 级别的写实效果，这需要实时的接触阴影、光束、时间性抗锯齿和动态模糊。本 ADR 取代 ADR 1。

**决策：** 使用 Three 的 `WebGPURenderer`。所有自定义着色器都是 TSL 节点材质，在 WebGPU 上编译为 WGSL，在 WebGL2 后备上编译为 GLSL。不写原生 GLSL，不用 `onBeforeCompile`。后期处理使用 `RenderPipeline`，包含 TRAA、接触阴影、光束和动态模糊。

**未采纳的方案：** 不用引擎、直接编写 WebGPU：这会放弃 Three.js、不支持 WebGPU 的手机，以及至今做好的一切。

**代价：** 每个自定义着色器都要重写一次。TSL 在 Three 的各个版本之间变化很快，因此我们锁定版本，并对照已安装的源码编写代码。WebGPU 本身不会让画面变好：写实感仍然来自材质、光照和素材。

---

<a id="zh-hant"></a>

# ADR 9：透過 Three.js 使用 WebGPU，並以 WebGL2 作為備援

**背景。** Arief 想要 PS3/PS4 等級的寫實感，這需要即時的接觸陰影、光束、時間性抗鋸齒和動態模糊。取代 ADR 1。

**決策。** 使用 Three 的 `WebGPURenderer`。所有自訂著色器都是 TSL 節點材質，在 WebGPU 上編譯為 WGSL，在 WebGL2 備援上編譯為 GLSL。不寫原始 GLSL，也不用 `onBeforeCompile`。後製使用 `RenderPipeline`，搭配 TRAA、接觸陰影、光束和動態模糊。

**未採納的方案。** 不用引擎、直接寫 WebGPU：這會失去 Three.js、不支援 WebGPU 的手機，以及到目前為止做好的一切。

**代價。** 每個自訂著色器都要重寫一次。TSL 在 Three 各版本之間變動很快，因此版本固定，程式碼依照已安裝的原始碼來寫。WebGPU 本身不會讓畫面變好：寫實感仍然來自材質、光照和素材。
