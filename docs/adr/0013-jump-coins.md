# ADR 13: Coins fly to a skier in the air

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Jump coins hung on one fixed flight path. Measured on the real sim, a normal player caught 10 to 63 % of them. Slower, faster, off centre or pressing jump all missed. Arief called it too hard.

**Decision.** While the skier is airborne, or a coin hangs out of reach, coins within 8 m fly to the skier. Ramps are 1 m wider on each side, small jumps are higher, and a jump released up to 0.3 s after the lip still counts. `tests/jumpcoins.test.ts` holds the catch rate at 80 % or more from 32 to 115 km/h.

**Rejected.** Re-aiming the arc for each takeoff: coins would jump around in view. A bigger invisible pickup zone: coins vanish before they are touched.

**Cost.** Coins move, so anything that draws them reads their position every frame. Coins on the ground still need steering.

---

<a id="ja"></a>

# ADR 13: 空中にいるスキーヤーにはコインが飛んでくる

**背景：** ジャンプで取るコインは、決まった1本の軌道に沿って並んでいた。実際のシミュレーションで測ると、普通のプレイヤーが取れたのは10〜63 %だった。遅すぎても速すぎても、中央からずれても、ジャンプボタンを押しても外れた。Ariefは難しすぎると判断した。

**決定：** スキーヤーが空中にいる間、またはコインが手の届かない高さにあるときは、8 m以内のコインがスキーヤーに向かって飛ぶ。ジャンプ台は左右に1 mずつ広げ、小さなジャンプは高くし、踏み切りの端を過ぎてから0.3秒以内にボタンを離したジャンプも有効とする。`tests/jumpcoins.test.ts` は、32〜115 km/hで80 %以上取れることを保証する。

**見送った案：** 踏み切りのたびにコインの弧を合わせ直す案。見えているコインが急に動いてしまう。見えない取得範囲を広げる案。触れる前にコインが消えてしまう。

**代償：** コインが動くので、コインを描くものはすべて、毎フレーム位置を読む必要がある。地上のコインは、これまでどおり自分で曲がって取りに行く。

---

<a id="zh-cn"></a>

# ADR 13：金币会飞向空中的滑雪者

**背景：** 跳跃金币原本排列在一条固定的飞行轨迹上。在真实模拟中测量，普通玩家只能吃到其中的 10% 到 63%。更慢、更快、偏离中心或主动按跳跃都会错过。Arief 认为这太难了。

**决策：** 当滑雪者在空中，或金币悬在够不到的高度时，8 m 以内的金币会飞向滑雪者。跳台每侧加宽 1 m，小跳跃更高，离开跳台边缘后 0.3 s 内松开的跳跃仍然有效。`tests/jumpcoins.test.ts` 保证在 32 到 115 km/h 之间，接住率不低于 80%。

**未采纳的方案：** 每次起跳都重新调整金币弧线：金币会在玩家眼前跳来跳去。扩大看不见的拾取范围：金币还没碰到就消失了。

**代价：** 金币会移动，因此绘制金币的代码必须每帧读取它们的位置。地面上的金币仍需要转向才能吃到。

---

<a id="zh-hant"></a>

# ADR 13：滑雪者在空中時，金幣會飛向他

**背景。** 跳躍金幣掛在一條固定的飛行路徑上。以真實模擬測量，一般玩家能接到其中的 10 到 63 %。速度較慢、較快、偏離中心或按了跳躍，全都會錯過。Arief 認為太難了。

**決策。** 當滑雪者在空中，或金幣掛在搆不到的地方時，8 m 內的金幣會飛向滑雪者。跳台兩側各加寬 1 m，小跳躍跳得更高，而離開跳台邊緣後 0.3 s 內放開的跳躍仍然算數。`tests/jumpcoins.test.ts` 確保在 32 到 115 km/h 的範圍內，接到的比例維持在 80 % 以上。

**未採納的方案。** 每次起跳都重新瞄準弧線：金幣會在眼前跳來跳去。加大看不見的拾取範圍：金幣還沒碰到就消失。

**代價。** 金幣會移動，所以任何繪製金幣的東西每一幀都要讀取它們的位置。地面上的金幣仍然需要轉向去撿。
