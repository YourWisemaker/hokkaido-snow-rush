# ADR 10: `main` stays playable while WebGPU is built beside it

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Moving to WebGPU (ADR 9) rewrites every custom shader. For a while the new version has missing scenery.

**Decision.** `main` keeps the complete WebGL2 game and is always deployable. The move happens on branch `webgpu`, area by area. Fixes to gameplay, menus and sound land on `main` and are merged into `webgpu`, never the other way round. `webgpu` replaces `main` once all four locations look better, the same tests pass on both backends, and a five minute run logs no errors.

**Cost.** Two versions of the shaders exist for a short time, and visual fixes made only on `main` are thrown away.

---

<a id="ja"></a>

# ADR 10: `main` は遊べる状態に保ち、WebGPU版は並行して作る

**背景：** WebGPUへの移行（ADR 9）では、独自シェーダーをすべて書き直す。しばらくの間、新しい版には景色の欠けた部分ができる。

**決定：** `main` には完全なWebGL2版のゲームを残し、いつでもデプロイできる状態にする。移行は `webgpu` ブランチで、領域ごとに進める。ゲームプレイ、メニュー、音の修正は `main` に入れて `webgpu` にマージし、逆方向のマージは決してしない。4つのコースすべての見た目が今より良くなり、同じテストが両方のバックエンドで通り、5分間の滑走でエラーが1つも記録されなくなったら、`webgpu` が `main` を置き換える。

**代償：** 短い期間、2つの版のシェーダーが並存する。`main` だけに入れた見た目の修正は捨てることになる。

---

<a id="zh-cn"></a>

# ADR 10：在旁边开发 WebGPU 版本时，`main` 始终可玩

**背景：** 迁移到 WebGPU（ADR 9）需要重写每一个自定义着色器。在一段时间内，新版本会缺少部分景物。

**决策：** `main` 保留完整的 WebGL2 游戏，并且随时可以部署。迁移在 `webgpu` 分支上逐个部分进行。对玩法、菜单和声音的修正先进入 `main`，再合并到 `webgpu`，绝不反向合并。等四个雪场都更好看、同样的测试在两种后端上都通过、并且五分钟的滑行没有任何错误日志后，`webgpu` 就取代 `main`。

**代价：** 短期内会存在两个版本的着色器，只在 `main` 上做的画面修正最终会被丢弃。

---

<a id="zh-hant"></a>

# ADR 10：在旁邊開發 WebGPU 的同時，`main` 保持可玩

**背景。** 移轉到 WebGPU（ADR 9）要重寫每個自訂著色器。有一段時間，新版本會缺少部分景物。

**決策。** `main` 保留完整的 WebGL2 遊戲，隨時可以部署。移轉工作在 `webgpu` 分支上逐區進行。對遊戲玩法、選單和聲音的修正提交到 `main`，再合併到 `webgpu`，絕不反向進行。等到四個雪場全都更好看、同一批測試在兩種後端上都通過，而且滑行五分鐘不記錄任何錯誤之後，`webgpu` 就取代 `main`。

**代價。** 短時間內會有兩個版本的著色器並存，而只在 `main` 上做的視覺修正會被丟棄。
