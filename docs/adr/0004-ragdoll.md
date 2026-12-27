# ADR 4: The crash is a physical body

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Canned fall animations look wrong on uneven ground, and patching each bad case never ends.

**Decision.** On impact the skier becomes 15 Verlet particles joined by distance constraints, seeded with the real velocity, colliding with the same height function. No physics engine.

**Cost.** No body-to-tree collision beyond what the ragdoll module adds itself.

---

<a id="ja"></a>

# ADR 4: 転倒した体は物理演算で動かす

**背景：** 作り置きの転倒アニメーションは凹凸のある地面では不自然に見え、おかしなケースを1つずつ直していてもきりがない。

**決定：** 衝突すると、スキーヤーは距離の拘束でつながれた15個のVerlet粒子になる。初速には実際の速度を与え、同じ高さ関数と衝突させる。物理エンジンは使わない。

**代償：** 体と木の衝突は、ラグドールのモジュール自身が加えている分しかない。

---

<a id="zh-cn"></a>

# ADR 4：摔倒由物理身体模拟

**背景：** 预制的摔倒动画在不平的地面上显得不对，而逐个修补出错的情况永远没有尽头。

**决策：** 撞击时，滑雪者变成 15 个由距离约束连接的 Verlet 粒子，以真实速度作为初始值，并与同一个高度函数做碰撞。不使用物理引擎。

**代价：** 除了布娃娃模块自己加入的部分，身体与树木之间没有碰撞。

---

<a id="zh-hant"></a>

# ADR 4：摔倒是一個物理身體

**背景。** 預先做好的摔倒動畫在不平的地面上看起來不對勁，而逐一修補每個出錯的情況永遠修不完。

**決策。** 撞擊時，滑雪者變成 15 個以距離約束相連的 Verlet 粒子，以真實速度作為初始值，並與同一個高度函式碰撞。不使用物理引擎。

**代價。** 除了布娃娃模組自己加上的部分之外，身體與樹木之間沒有碰撞。
