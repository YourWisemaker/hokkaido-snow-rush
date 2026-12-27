# ADR 14: Outfit gacha, paid with coins from skiing

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants a gacha for the skier's outfits, in three rarities, paid with the coins collected on the hill, in pulls of 1 and 10. It should make players want another run.

**Decision.**

| | R (Rare) | SR (Super Rare) | SSR (Super Super Rare) |
|---|---|---|---|
| Chance per pull | 78 % | 17 % | 5 % |
| Also sold in the shop | yes | no | no |
| Look | plain colours | printed Japanese pattern or picture | animated or glowing effect, or a full costume |
| Coins back for a duplicate | ¥6,000 | ¥18,000 | ¥100,000 |

- 1 pull costs ¥30,000, 10 pulls cost ¥300,000 and always hold an SR or better.
- An SSR comes on the 50th pull at the latest. The counter is saved. An SSR never repeats while another is missing.
- When every outfit is owned, pulling closes.
- A pull is paid, drawn and saved before its animation starts, so closing the page loses nothing.
- Outfits change looks only. Skis, which change how you ski, stay out of the gacha.
- Two SR outfits come from a challenge and are not in the pool: Yoru Shinobi, and Snow Friends for overtaking the Yeti. The pool holds 20 outfits: 6 R, 6 SR and 8 SSR.
- Manga Page and Snow Friends (SR) wear a picture instead of a pattern. Each is one webp of at most 150 KB, drawn by `tools/prints` and loaded only when that outfit is worn. Every picture is original.

**Prices.** Measured on the real sim, two minutes on autopilot earn about ¥2,600 to ¥14,000, ¥7,000 on average, and a player who aims for coins earns more. Pulls first cost ¥1,500 and ¥13,500, which gave four pulls for one casual run. Arief raised them to ¥30,000 and ¥300,000, so a pull is now four or five casual runs and a ten-pull is a long goal.

**What brings players back.** The run itself: the results screen shows how close the next pull is, and duplicates pay coins back.

**Limits we keep.** No real money, now or later, without a new decision: paid random rewards are regulated in several countries. The chances and the SSR counter are always visible. No countdowns, no limited-time outfits, no daily login pressure, no fake near misses. Children may play this.

**Rejected.** Selling SR and SSR for a high price: Arief wants them to be gacha only. Better skis in the pool: luck would decide the leaderboard.

**Cost.** The save is in the browser, so a player can edit their coins. Fine for a game with no server and no money.

---

<a id="ja"></a>

# ADR 14: 滑って集めたコインで引くウェアのガチャ

**背景：** Ariefは、スキーヤーのウェアのガチャを求めている。レア度は3種類、支払いは斜面で集めたコイン、引き方は1回と10回とする。もう一度滑りたくなるものでなければならない。

**決定：**

| | R（レア） | SR（スーパーレア） | SSR（スーパースーパーレア） |
|---|---|---|---|
| 1回あたりの確率 | 78 % | 17 % | 5 % |
| ショップでも販売 | する | しない | しない |
| 見た目 | 無地 | 和柄または絵のプリント | 動く、または光るエフェクト、もしくは全身の衣装 |
| 重複時に戻るコイン | ¥6,000 | ¥18,000 | ¥100,000 |

- 1回は¥30,000、10回は¥300,000で、10回には必ずSR以上が1つ入る。
- SSRは遅くとも50回目に出る。回数は保存する。持っていないSSRが残っているうちは、SSRは重複しない。
- すべてのウェアを手に入れたら、ガチャは引けなくなる。
- 支払い、抽選、保存は演出が始まる前に済ませるので、ページを閉じても何も失わない。
- ウェアで変わるのは見た目だけである。滑りに影響する板は、ガチャに入れない。
- SRのウェアのうち2つはチャレンジで手に入り、ガチャには入らない。「夜忍び」と、イエティを追い抜くともらえる「雪のなかまたち」である。ガチャの中身は20着で、R 6着、SR 6着、SSR 8着。
- 「漫画」と「雪のなかまたち」（SR）には、柄ではなく絵が入る。どちらも最大150 KBのwebp 1枚で、`tools/prints` で描き、そのウェアを着ているときだけ読み込む。絵はすべてオリジナルである。

**価格：** 実際のシミュレーションで測ると、自動操縦の2分間で約¥2,600〜¥14,000、平均¥7,000を稼ぎ、コインを狙うプレイヤーはもっと稼ぐ。当初の価格は¥1,500と¥13,500で、気軽な1回の滑走で4回引けた。Ariefがこれを¥30,000と¥300,000に引き上げたため、今は1回引くのに気軽な滑走が4〜5回必要で、10回引くのは長期の目標になる。

**プレイヤーが戻ってくる理由：** 滑走そのもの。結果画面には次のガチャまであとどれくらいかが表示され、重複するとコインが戻る。

**守る制限：** 新たな決定がない限り、今も今後も現実のお金は使わない。有料のランダム報酬は、いくつもの国で規制されている。確率とSSRまでの回数は常に表示する。カウントダウン、期間限定のウェア、毎日のログインを迫る仕組み、偽の「惜しい」演出は入れない。子どもが遊ぶ可能性がある。

**見送った案：** SRとSSRを高額で販売する案。Ariefはガチャ限定を望んでいる。性能の良い板をガチャに入れる案。順位が運で決まってしまう。

**代償：** セーブデータはブラウザにあるので、プレイヤーがコインを書き換えられる。サーバーもお金も関わらないゲームなら問題ない。

---

<a id="zh-cn"></a>

# ADR 14：服装扭蛋，用滑雪获得的金币支付

**背景：** Arief 想为滑雪者的服装加入扭蛋，分三种稀有度，用在山坡上收集的金币支付，可以抽 1 次或 10 次。它应该让玩家想再滑一趟。

**决策：**

| | R（稀有） | SR（超稀有） | SSR（特级稀有） |
|---|---|---|---|
| 每次抽取的概率 | 78% | 17% | 5% |
| 商店也有出售 | 是 | 否 | 否 |
| 外观 | 纯色 | 印有日式花纹或图画 | 动态或发光效果，或整套装扮 |
| 重复时返还的金币 | ¥6,000 | ¥18,000 | ¥100,000 |

- 抽 1 次需要 ¥30,000，抽 10 次需要 ¥300,000，十连必有一件 SR 或更高。
- 最迟第 50 次抽取必得 SSR。计数会保存。只要还有未获得的 SSR，就不会抽到重复的 SSR。
- 拥有全部服装后，扭蛋关闭。
- 每次抽取都在动画开始前完成付款、抽选和保存，因此关闭页面不会有任何损失。
- 服装只改变外观。滑雪板会改变滑行性能，因此不放进扭蛋。
- 有两件 SR 服装来自挑战，不在扭蛋池中：Yoru Shinobi（夜忍），以及超过雪怪获得的 Snow Friends。扭蛋池共有 20 件服装：6 件 R、6 件 SR 和 8 件 SSR。
- Manga Page 和 Snow Friends（SR）使用图画而不是花纹。每张图都是一个不超过 150 KB 的 webp，由 `tools/prints` 绘制，只在穿上该服装时加载。所有图画均为原创。

**价格：** 在真实模拟中测量，自动驾驶滑两分钟约赚 ¥2,600 到 ¥14,000，平均 ¥7,000，而有意收集金币的玩家赚得更多。抽取价格最初为 ¥1,500 和 ¥13,500，轻松滑一趟就能抽四次。Arief 把价格提高到 ¥30,000 和 ¥300,000，因此现在抽一次需要轻松滑四到五趟，十连则是一个长期目标。

**什么让玩家回来：** 滑行本身：结算画面会显示距离下一次抽取还差多少，重复的服装会返还金币。

**我们坚持的界限：** 除非另有新的决策，现在和将来都不使用真实货币：付费随机奖励在一些国家受到监管。概率和 SSR 计数始终可见。没有倒计时，没有限时服装，没有每日登录压力，也不制造“差一点就中”的假象。玩这款游戏的可能有孩子。

**未采纳的方案：** 以高价出售 SR 和 SSR：Arief 希望它们只能从扭蛋获得。在扭蛋池中放入更好的滑雪板：那样排行榜就会由运气决定。

**代价：** 存档在浏览器中，因此玩家可以修改自己的金币。对一款没有服务器、也不涉及金钱的游戏来说，这没有关系。

---

<a id="zh-hant"></a>

# ADR 14：服裝轉蛋，用滑雪得來的金幣支付

**背景。** Arief 想要一個滑雪者服裝的轉蛋，分三種稀有度，用在山上收集的金幣支付，可以抽 1 次或 10 次。它應該讓玩家想再滑一次。

**決策。**

| | R（稀有） | SR（超稀有） | SSR（極稀有） |
|---|---|---|---|
| 每抽機率 | 78 % | 17 % | 5 % |
| 商店也有販售 | 是 | 否 | 否 |
| 外觀 | 素色 | 印有日本花紋或圖畫 | 動態或發光效果，或全套變裝服 |
| 抽到重複時返還的金幣 | ¥6,000 | ¥18,000 | ¥100,000 |

- 抽 1 次要 ¥30,000，抽 10 次要 ¥300,000，而且一定含有一件 SR 或更好的服裝。
- 最晚第 50 抽必得 SSR。計數器會儲存。只要還有未取得的 SSR，就不會抽到重複的 SSR。
- 擁有全部服裝後，轉蛋就會關閉。
- 每次抽取都在動畫開始前就完成付款、抽出和儲存，因此關閉頁面不會有任何損失。
- 服裝只改變外觀。滑雪板會影響滑雪手感，所以不放進轉蛋。
- 有兩件 SR 服裝來自挑戰，不在獎池裡：Yoru Shinobi，以及超過雪怪後獲得的 Snow Friends。獎池共有 20 件服裝：6 件 R、6 件 SR 和 8 件 SSR。
- Manga Page 和 Snow Friends（SR）使用圖畫，不用花紋。每張圖畫是一個最多 150 KB 的 webp，由 `tools/prints` 繪製，只在穿上該服裝時載入。每張圖畫都是原創。

**價格。** 以真實模擬測量，自動駕駛兩分鐘大約賺到 ¥2,600 到 ¥14,000，平均 ¥7,000，而專心收集金幣的玩家賺得更多。最初抽取的價格是 ¥1,500 和 ¥13,500，隨意滑一次就能抽四次。Arief 把價格提高到 ¥30,000 和 ¥300,000，所以現在隨意滑四、五次才能抽一次，十連抽則是長期目標。

**什麼會讓玩家回來。** 滑行本身：結算畫面會顯示距離下一抽還差多少，而重複的服裝會返還金幣。

**我們堅守的界限。** 沒有新的決策之前，現在和以後都不使用真實貨幣：付費的隨機獎勵在好幾個國家受到管制。機率和 SSR 計數器始終可見。沒有倒數計時、沒有限時服裝、沒有每日登入壓力、沒有假裝差一點就中的效果。玩這款遊戲的可能有兒童。

**未採納的方案。** 以高價販售 SR 和 SSR：Arief 希望它們只能從轉蛋取得。把更好的滑雪板放進獎池：這樣排行榜就由運氣決定了。

**代價。** 存檔在瀏覽器裡，所以玩家可以修改自己的金幣。對一款沒有伺服器也不涉及金錢的遊戲來說沒問題。
