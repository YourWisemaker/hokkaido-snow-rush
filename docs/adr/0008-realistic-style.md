# ADR 8: Realism at PS3/PS4 level, forest layout kept

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** The first brief asked for stylised anime graphics. On 2026-12-25 Arief first chose a mix of anime shapes and realistic light, then the same day moved the target to realism at the level of PS3/PS4 games, without redoing the forest.

**Decision.** Sky, clouds, Mount Yotei, moon, lake, snow, skier, buildings and camera aim for realism: physically plausible light, fine surface detail, real reflections, lens behaviour. The forest keeps its layout, species, sizes and LOD scheme. Its surfaces are upgraded while its shaders move to TSL (ADR 9).

**Rejected.** Large prepared data files with a hand-written renderer. We stay on Three.js and small downloads (ADR 5, ADR 9).

**Cost.** More shader work per pixel, so the low tier has to drop effects on phones.

---

<a id="ja"></a>

# ADR 8: PS3/PS4レベルのリアルさを目指し、森の配置は残す

**背景：** 最初の要件は、様式化したアニメ調のグラフィックだった。2026-12-25、Ariefはまずアニメ調の形とリアルな光の組み合わせを選び、同じ日のうちに、森は作り直さずにPS3/PS4のゲームと同じレベルのリアルさを目指す方針へ変えた。

**決定：** 空、雲、羊蹄山、月、湖、雪、スキーヤー、建物、カメラはリアルさを目指す。物理的に説得力のある光、細かな表面のディテール、本物らしい反射、レンズの挙動を備える。森は配置、樹種、大きさ、LODの方式をそのまま残す。表面の質は、シェーダーをTSLへ移す際に高める（ADR 9）。

**見送った案：** 大きな事前作成データと自作レンダラーの組み合わせ。Three.jsと小さなダウンロード量を維持する（ADR 5、ADR 9）。

**代償：** ピクセルあたりのシェーダー処理が増えるので、スマートフォンの低画質設定ではエフェクトを削る必要がある。

---

<a id="zh-cn"></a>

# ADR 8：PS3/PS4 水准的写实风格，保留森林布局

**背景：** 最初的需求是风格化的动漫画面。2026-12-25，Arief 先选择了动漫造型与真实光照的混合，同一天又把目标改为 PS3/PS4 游戏水准的写实，但不重做森林。

**决策：** 天空、云、羊蹄山、月亮、湖、雪、滑雪者、建筑和镜头都以写实为目标：符合物理的光照、精细的表面细节、真实的反射和镜头表现。森林保留原有的布局、树种、尺寸和 LOD 方案，并在着色器迁移到 TSL 的同时提升表面质量（ADR 9）。

**未采纳的方案：** 使用大型预制数据文件和自行编写的渲染器。我们继续使用 Three.js，并保持较小的下载量（ADR 5、ADR 9）。

**代价：** 每个像素的着色计算更多，因此手机上的低画质档必须去掉一些效果。

---

<a id="zh-hant"></a>

# ADR 8：PS3/PS4 等級的寫實感，保留森林配置

**背景。** 最初的需求要的是風格化的動漫畫面。2026-12-25，Arief 先選擇了動漫造型加寫實光影的混合風格，同一天又把目標改為 PS3/PS4 遊戲等級的寫實感，但不重做森林。

**決策。** 天空、雲、羊蹄山、月亮、湖、雪、滑雪者、建築和鏡頭都以寫實為目標：符合物理的光照、細緻的表面細節、真實的反射、鏡頭特性。森林保留配置、樹種、尺寸和 LOD 方案。在它的著色器移轉到 TSL（ADR 9）的同時，提升其表面品質。

**未採納的方案。** 大型的預先準備資料檔搭配手寫算繪器。我們繼續使用 Three.js 並維持小下載量（ADR 5、ADR 9）。

**代價。** 每個像素的著色器運算量增加，因此低畫質等級在手機上必須捨棄一些效果。
