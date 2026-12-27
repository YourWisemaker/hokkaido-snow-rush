# ADR 12: Clouds are raymarched into a panorama, a strip per frame

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Realistic clouds need raymarching, which is far too slow to do for the whole screen every frame on a laptop or phone.

**Decision.** The WebGPU version raymarches clouds into a panorama texture, one thin strip per frame. The last two finished panoramas are cross-faded, so clouds still drift and change shape. Sun and sky colour are applied when the sky is drawn, so light changes show at once.

**Rejected.** Full-screen volumetrics (cost), painted sprites (look like cartoons), photo skies (cannot follow our sun, weather or four times of day).

**Cost.** Clouds cannot be flown through and take a few seconds to respond to new weather. Neither matters from the ground.

---

<a id="ja"></a>

# ADR 12: 雲はレイマーチングでパノラマに描き、1フレームに1本ずつ帯を更新する

**背景：** リアルな雲にはレイマーチングが必要だが、ノートパソコンやスマートフォンで毎フレーム画面全体に行うには、あまりに遅い。

**決定：** WebGPU版では、雲をレイマーチングでパノラマのテクスチャに描く。1フレームに描くのは細い帯1本だけとする。完成した直近2枚のパノラマをクロスフェードするので、雲は流れ、形も変わる。太陽と空の色は空を描くときに適用するため、光の変化はすぐに現れる。

**見送った案：** 全画面のボリューム表現（重い）、描いた雲のスプライト（漫画のように見える）、写真の空（ゲーム内の太陽、天気、4つの時間帯に合わせられない）。

**代償：** 雲の中を飛ぶことはできず、天気が変わってから雲に反映されるまで数秒かかる。地上から見る分には、どちらも問題にならない。

---

<a id="zh-cn"></a>

# ADR 12：云通过光线步进画入全景图，每帧一条

**背景：** 写实的云需要光线步进，但在笔记本电脑或手机上，每帧对整个屏幕都这样做实在太慢。

**决策：** WebGPU 版本用光线步进把云画入一张全景纹理，每帧只画一条细长的区域。最近完成的两张全景图会交叉淡化，因此云仍会飘动和变形。太阳和天空的颜色在绘制天空时才应用，因此光线变化会立刻显示出来。

**未采纳的方案：** 全屏体积云（开销太大）、手绘的云朵贴图（看起来像卡通）、照片天空（无法配合我们的太阳、天气或四种时段）。

**代价：** 无法从云中穿过，天气变化后云需要几秒才能跟上。从地面上看，这两点都不重要。

---

<a id="zh-hant"></a>

# ADR 12：以光線步進將雲繪入全景圖，每幀一條

**背景。** 寫實的雲需要光線步進，而在筆電或手機上，每一幀都對整個螢幕這麼做實在太慢。

**決策。** WebGPU 版本以光線步進把雲繪入一張全景紋理，每幀繪製細細的一條。最後兩張完成的全景圖會交叉淡化，所以雲仍會飄動並改變形狀。太陽和天空的顏色在繪製天空時才套用，因此光線變化立即可見。

**未採納的方案。** 全螢幕體積雲（成本）、手繪精靈圖（看起來像卡通）、照片天空（無法跟隨我們的太陽、天氣或四個時段）。

**代價。** 無法飛進雲裡穿過，而且雲要幾秒鐘才會反映新的天氣。從地面上看，這兩點都不重要。
