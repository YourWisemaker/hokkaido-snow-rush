# ADR 2: Simulation is separate from rendering

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Physics tied to frame rate feels different on every machine and cannot be tested.

**Decision.** `src/sim` runs at a fixed 120 Hz with no Three, React or DOM. Rendering interpolates between the last two steps. Tests, the menu backdrop and screenshots drive the same sim with an autopilot.

**Cost.** Two copies of the skier state, and render code must read the interpolated one.

---

<a id="ja"></a>

# ADR 2: シミュレーションを描画から切り離す

**背景：** 物理演算がフレームレートに結びついていると、マシンごとに操作感が変わり、テストもできない。

**決定：** `src/sim` は120 Hzの固定ステップで動き、Three、React、DOMを使わない。描画側は直近2ステップの間を補間する。テスト、メニューの背景、スクリーンショットは、同じシミュレーションを自動操縦で動かす。

**代償：** スキーヤーの状態が2つ存在し、描画コードは補間済みの方を読まなければならない。

---

<a id="zh-cn"></a>

# ADR 2：模拟与渲染分离

**背景：** 如果物理和帧率绑在一起，每台机器上的手感都会不同，而且无法测试。

**决策：** `src/sim` 以固定的 120 Hz 运行，不依赖 Three、React 或 DOM。渲染在最近两个步进之间插值。测试、菜单背景和截图都用自动驾驶来驱动同一套模拟。

**代价：** 滑雪者状态有两份，渲染代码必须读取插值后的那一份。

---

<a id="zh-hant"></a>

# ADR 2：模擬與算繪分離

**背景。** 物理若與影格率綁在一起，在每台機器上的手感都不同，也無法測試。

**決策。** `src/sim` 以固定的 120 Hz 執行，不含 Three、React 或 DOM。算繪在最後兩步之間內插。測試、選單背景和螢幕截圖都用自動駕駛來驅動同一套模擬。

**代價。** 滑雪者狀態有兩份，算繪程式碼必須讀取內插後的那一份。
