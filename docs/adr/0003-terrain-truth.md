# ADR 3: One pure height function, no origin rebasing

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Skis float or sink when the mesh and the physics disagree about the ground. Endless worlds also lose float precision far from the origin.

**Decision.** `Terrain.height(x, z)` is a pure function of position and seed. Mesh, physics, props, tracks and the crash body all read it. Vertex data is stored relative to its chunk, and Three builds model-view matrices in double precision, so we skip rebasing.

**Cost.** World-space values inside shaders get about 2 mm coarse after 20 km. That is a 15 minute run at full speed. If runs get longer, rebase z and y together.

---

<a id="ja"></a>

# ADR 3: 高さは1つの純粋関数で決め、原点の移動はしない

**背景：** 地面の高さについてメッシュと物理演算が食い違うと、スキーが浮いたり沈んだりする。また、果てしなく続くワールドでは、原点から離れるほど浮動小数点の精度が落ちる。

**決定：** `Terrain.height(x, z)` は、位置とシード値だけで決まる純粋関数とする。メッシュ、物理演算、オブジェクト、シュプール、転倒時の体は、すべてこの関数を読む。頂点データはチャンクからの相対位置で保存し、Threeはモデルビュー行列を倍精度で計算するので、原点の移動は行わない。

**代償：** シェーダー内のワールド座標の値は、20 kmを過ぎると約2 mmの粗さになる。これは最高速度で15分滑った距離にあたる。滑走がもっと長くなるなら、zとyの原点を一緒に移動する。

---

<a id="zh-cn"></a>

# ADR 3：只用一个纯高度函数，不做原点重置

**背景：** 如果网格和物理对地面高度的判断不一致，滑雪板就会悬空或陷进雪里。无尽的世界在远离原点后还会损失浮点精度。

**决策：** `Terrain.height(x, z)` 是只取决于位置和种子值的纯函数。网格、物理、场景物件、雪痕和摔倒时的身体都从它读取高度。顶点数据相对于所在区块存储，而 Three 用双精度计算模型视图矩阵，因此我们不做原点重置。

**代价：** 滑行 20 km 后，着色器中的世界坐标精度会降到约 2 mm。这相当于全速滑行 15 分钟。如果以后单次滑行更长，就需要同时重置 z 和 y。

---

<a id="zh-hant"></a>

# ADR 3：單一的純高度函式，不重設原點

**背景。** 網格和物理對地面高度的認定不一致時，滑雪板會浮起或陷入雪中。無盡的世界在遠離原點處也會損失浮點數精度。

**決策。** `Terrain.height(x, z)` 是只取決於位置和種子值的純函式。網格、物理、道具、滑行痕跡和摔倒時的身體都讀取它。頂點資料以相對於所屬區塊的座標儲存，而 Three 以雙精度建立模型視圖矩陣，因此我們不重設原點。

**代價。** 過了 20 km 之後，著色器裡的世界座標值精度會降到約 2 mm。那相當於以全速滑 15 分鐘。如果滑行時間變得更長，就把 z 和 y 一起重設。
