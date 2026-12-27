# ADR 6: React for menus, a plain loop for the game

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Per-frame React updates drop frames.

**Decision.** The engine owns the loop. React reads a tiny external store that the engine writes about 12 times a second. UI calls the game only through `GameApi`.

**Cost.** Anything needing smooth 60 FPS motion on screen (speed bar, edge effects) has to use CSS transitions or live in the 3D scene.

---

<a id="ja"></a>

# ADR 6: メニューはReact、ゲームは素のループ

**背景：** フレームごとにReactを更新すると、フレーム落ちが起きる。

**決定：** ループはエンジンが持つ。Reactは、エンジンが1秒に約12回書き込む小さな外部ストアを読む。UIがゲームを呼び出す手段は `GameApi` だけとする。

**代償：** 画面上で60 FPSの滑らかな動きが必要なもの（速度バー、画面端のエフェクト）は、CSSトランジションを使うか、3Dシーンの中に置くしかない。

---

<a id="zh-cn"></a>

# ADR 6：菜单用 React，游戏用普通循环

**背景：** 每帧更新 React 会导致掉帧。

**决策：** 循环归引擎所有。React 读取一个很小的外部 store，由引擎每秒写入约 12 次。UI 只通过 `GameApi` 调用游戏。

**代价：** 屏幕上任何需要 60 FPS 流畅运动的东西（速度条、边缘效果），都必须使用 CSS 过渡或放在 3D 场景中。

---

<a id="zh-hant"></a>

# ADR 6：選單用 React，遊戲用單純的迴圈

**背景。** 每一幀都更新 React 會掉幀。

**決策。** 迴圈由引擎掌管。React 讀取一個很小的外部 store，引擎每秒大約寫入 12 次。介面只透過 `GameApi` 呼叫遊戲。

**代價。** 螢幕上任何需要 60 FPS 流暢動態的東西（速度條、邊緣效果），都必須使用 CSS transition，或放在 3D 場景裡。
