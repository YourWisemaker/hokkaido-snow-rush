# ADR 17: Races, dangers and Sapporo Teine

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** The first game had one mode and one danger, the avalanche. Arief wanted rivals, a finish line, more dangers and a hardest map to unlock.

**Decision.**
- Two separate choices before a run: Unlimited or Finish line, and 0 to 5 computer rivals.
- Rivals have three hearts like the player. They catch an edge now and then, the weaker ones more often, get up twice, and are out after the third fall. While skiing they never leave the piste.
- Rivals take coins, hearts, shields and boosts, first come first served. They reach half as far for coins and leave most finds alone, or nothing is left for the player. The bear, oni, avalanche and snowmen are shared: his charges at a rival come on top of the three at the player, so a reward is never won by somebody else's dodge. The Yeti and Yuki-onna race one person at a time, because one figure on screen is what the triangle budget allows.
- Unlimited pays coins and counts for the records. A race has no coins and stays off the score board; its times have a board of their own. It pays by rivals beaten: ¥3,000, 6,000, 12,000, 20,000, 32,000, 50,000, so a full win buys one gacha pull. Giving up, or running out of falls, pays nothing.
- Dangers come one at a time and take turns, so each is as likely as the next: avalanche, Yeti, snowmen and bear on every map, the Yuki-onna on Teine, and Huri in races alone. She shares the bear's state and count of three, but flies: she aims while she hangs above her shadow and not after. Every 1,500 to 2,500 m in Unlimited, every 450 to 600 m in a race, none in the last 350 m.
- Sounkyo Kurodake alone adds the snow storm. It is the avalanche's chase without the snow slide: no boulders, but hardly any view and gusts that push sideways. A shield keeps the wind off.
- In a race boost fills by itself in 25 seconds and earned boost counts double, because there are no coins to fill it.
- A heart, shield or boost lies on the usual line about every 300 m. A shield lasts 15 seconds and ends off the piste.
- A blue oni from Japanese folklore comes every 5,000 m of an Unlimited run, on every map and never in a race. He uses the bear's rules, three charges to dodge, so there is one set of rules to learn and test. Nothing else turns up in the 600 m before him.
- The Yuki-onna races by the Yeti's rules, so there is nothing new to learn or balance. The first win gives sakura skis that nobody can buy or pull.
- Santa's sleigh crosses the sky every 10,000 m of an Unlimited run, for 40 seconds and always about as far away, so there is time to pause and take his photo. He waits until the oni of the same mark has left. The photo counts when the sleigh is inside the frame; a tree in front of it is not noticed.
- A race is won by crossing first. An Unlimited run is won by being the farthest down when it ends, from 1,000 m on. The records count the two apart.
- The leaderboard is open from the start and folds away with Tab or a tap.
- Sapporo Teine opens after Hirafu, Furano, Rusutsu and Midnight, and one run there opens Sounkyo Kurodake. No moon: the aurora lights it, and thundersnow passes under it. Lightning is at most two soft pulses, seconds apart. It alone has the Yuki-onna, ghosts, the shrine and rare torii on hidden trails.
- Over 100 km/h the skier leaves the snow on any bump. The brake stays a brake there and only flips after a real jump.

**Rejected.** Online rivals: they need a server. Random dangers: the same one could come three times in a row.

**Cost.** Dangers are part of the headless sim, so each needs a survival test on every map it appears on.

---

<a id="ja"></a>

# ADR 17: レース、危険、サッポロテイネ

**背景：** 最初のゲームには、モードが1つと、危険が1つ（雪崩）しかなかった。Ariefは、ライバル、ゴールライン、さらなる危険、そして解放して遊ぶ最難関のコースを求めた。

**決定：**
- 滑走前に選ぶものは2つで、互いに独立している。「無限」か「ゴール」か、そしてコンピューターのライバルを0〜5人のうち何人にするか。
- ライバルもプレイヤーと同じくハートを3つ持つ。ときどきエッジを引っかけて転び、弱いライバルほどよく転ぶ。2回までは起き上がり、3回目の転倒で脱落する。滑っている間は、決して圧雪コースから外れない。
- ライバルもコイン、ハート、シールド、ブーストを取り、早い者勝ちとする。ただしコインに手が届く範囲はプレイヤーの半分で、落ちているアイテムもほとんどは見送る。そうしないとプレイヤーの分が残らない。クマ、青鬼、雪崩、雪だるまは全員共通の敵である。クマがライバルに突進する分は、プレイヤーへの3回とは別に加わるので、他人がかわしたおかげで報酬が手に入ることはない。イエティと雪女は1人ずつ勝負する。三角形数の予算では、画面に1体しか出せないためだ。
- 「無限」ではコインが手に入り、記録の対象になる。レースにはコインがなく、得点のランキングには載らない。タイムには専用のランキングがある。賞金は抜いたライバルの数で決まり、¥3,000、6,000、12,000、20,000、32,000、50,000となる。つまり全員に勝てばガチャを1回引ける。途中でやめるか、転倒できる回数を使い切ると、賞金は出ない。
- 危険は一度に1つずつ、交代で現れるので、どれも同じ頻度になる。雪崩、イエティ、雪だるま、クマはすべてのコース、雪女はテイネだけ、フリはレースだけに出る。フリは内部の状態と3回という回数をクマと共用するが、空を飛ぶ。自分の影の上に浮かんでいる間に狙いを定め、その後は狙いを変えない。危険の間隔は「無限」で1,500〜2,500 mごと、レースで450〜600 mごととし、最後の350 mには何も出ない。
- 層雲峡 黒岳だけに、猛吹雪が加わる。雪崩と同じ追いかけ方だが、雪の流れも岩もない。代わりに視界がほとんどなくなり、突風が横から押す。シールドがあれば風を防げる。
- レースにはブーストをためるコインがないので、ブーストは25秒で自然に満タンになり、自分で稼いだブーストは2倍に数える。
- いつもの滑走ライン上に、約300 mごとにハート、シールド、ブーストのどれかが落ちている。シールドは15秒続き、圧雪コースから外れると切れる。
- 「無限」では5,000 mごとに、日本の民間伝承に登場する青鬼が現れる。コースは問わず、レースには決して出ない。かわすべき突進が3回というクマのルールをそのまま使うので、覚えるルールもテストするルールも1組で済む。青鬼の手前600 mには、ほかに何も現れない。
- 雪女はイエティのルールで競走するので、新しく覚えることも調整することもない。初めて勝つと、買うこともガチャで引くこともできない桜の板がもらえる。
- 「無限」では10,000 mごとに、サンタのソリが空を横切る。40秒間、常にほぼ同じ距離を飛ぶので、一時停止して写真を撮る時間がある。同じ距離の地点で出る青鬼がいなくなるまで、サンタは待つ。ソリが画面の枠内に入っていれば撮影成功とし、手前に木があっても判定には影響しない。
- レースは最初にゴールした人の勝ちとする。「無限」は1,000 m以上滑り、終了時に最も先まで進んでいれば勝ちとする。記録では、この2つを分けて数える。
- 順位表は最初から開いており、Tabキーかタップで折りたためる。
- サッポロテイネは、ヒラフ、富良野、ルスツ、ミッドナイトを滑り終えると開く。テイネを一度滑ると、層雲峡 黒岳が開く。月はなく、オーロラが照らし、その下を雷雪が通り過ぎる。稲光は多くても、数秒の間を置いた2回の柔らかい明滅にとどめる。雪女、幽霊、神社、隠しコースにまれに立つ鳥居があるのは、このコースだけである。
- 100 km/hを超えると、どんなこぶでも体が雪面から浮く。そのときもブレーキはブレーキのままで、フリップになるのは本当にジャンプした後だけとする。

**見送った案：** オンラインのライバル。サーバーが必要になる。危険をランダムに出す案。同じものが3回続くことがありうる。

**代償：** 危険は画面なしで動くシミュレーションの一部なので、それぞれについて、出現するすべてのコースで生き残れるかを確かめるテストが必要になる。

---

<a id="zh-cn"></a>

# ADR 17：比赛、危险和札幌手稻

**背景：** 最初的游戏只有一种模式和一种危险，即雪崩。Arief 想要对手、终点线、更多危险，以及一个需要解锁的最难雪场。

**决策：**
- 滑行前有两个独立的选择：Unlimited（无限）或 Finish line（终点），以及 0 到 5 名电脑对手。
- 对手和玩家一样有三颗心。他们偶尔会卡刃摔倒，实力较弱的摔得更多，可以爬起来两次，第三次摔倒后出局。滑行时他们从不离开雪道。
- 对手会拿走金币、心、护盾和冲刺，先到先得。他们拾取金币的距离只有玩家的一半，并且会放过大部分道具，否则玩家什么都得不到。棕熊、蓝鬼、雪崩和雪人由大家共同面对：棕熊向对手发起的冲锋，是在向玩家冲三次之外额外进行的，因此奖励绝不会靠别人的躲避赢得。雪怪和雪女一次只和一个人比赛，因为三角形预算只允许画面上有一个这样的角色。
- 无限模式发放金币，并计入记录。比赛没有金币，也不进入分数榜，时间有单独的榜。奖金按战胜的对手人数发放：¥3,000、6,000、12,000、20,000、32,000、50,000，因此全胜一次可以抽一次扭蛋。放弃或摔倒次数用完则没有奖金。
- 危险一次只来一种，轮流出现，因此每种的机会相同：所有雪场都有雪崩、雪怪、雪人和棕熊，手稻还有雪女，Huri 只在比赛中出现。Huri 与棕熊共用状态和三次的计数，但她会飞：她悬停在自己影子上方时瞄准，之后不再调整。各种危险在无限模式中每 1,500 到 2,500 m 出现一次，比赛中每 450 到 600 m 一次，最后 350 m 内不会出现。
- 只有层云峡黑岳还有暴风雪。它像雪崩一样追赶，但没有雪流和巨石，而是几乎遮住视野，并有阵风把人推向两侧。护盾可以挡风。
- 比赛中，冲刺能量会在 25 秒内自动充满，靠动作赚取的冲刺能量加倍，因为没有金币可以补充它。
- 在常走的路线上，大约每 300 m 会有一颗心、一个护盾或一个冲刺。护盾持续 15 秒，离开雪道就会失效。
- 日本民间传说中的蓝鬼在无限模式中每 5,000 m 出现一次，所有雪场都有，但从不出现在比赛中。他沿用棕熊的规则，冲三次，需要一一躲开，因此只有一套规则需要学习和测试。在他出现之前的 600 m 内不会有其他危险。
- 雪女按雪怪的规则比赛，因此没有新的东西需要学习或平衡。首次获胜会得到樱花滑雪板，买不到也抽不到。
- 在无限模式中，圣诞老人的雪橇每 10,000 m 飞过天空一次，持续 40 秒，距离始终差不多，因此有时间暂停并拍下照片。他会等到同一里程出现的蓝鬼离开后再来。只要雪橇在画面内，照片就算数；系统不会检测前面是否有树挡住。
- 比赛中先冲线的人获胜。无限模式中，从 1,000 m 起，结束时滑得最远的人获胜。记录分别统计这两种胜场。
- 排名从一开始就展开，按 Tab 或点击可以收起。
- 滑过 Hirafu、富良野、留寿都和午夜后，札幌手稻才会开放。在手稻滑过一次后，层云峡黑岳开放。那里没有月亮：极光照亮雪场，雷雪从极光下方经过。闪电最多是两次柔和的闪光，间隔数秒。只有这里有雪女、幽灵、神社，以及隐藏小径上罕见的鸟居。
- 超过 100 km/h 时，滑雪者遇到任何起伏都会离开雪面。这时刹车仍然是刹车，只有真正起跳后才会变成空翻。

**未采纳的方案：** 在线对手：需要服务器。随机出现危险：同一种可能连续出现三次。

**代价：** 危险属于无界面模拟的一部分，因此每一种都需要在它出现的每个雪场上通过生存测试。

---

<a id="zh-hant"></a>

# ADR 17：比賽、危險與札幌手稻

**背景。** 最初的遊戲只有一種模式和一種危險，就是雪崩。Arief 想要對手、終點線、更多危險，以及一個需要解鎖的最難雪場。

**決策。**
- 滑行前有兩個獨立的選擇：無限或終點，以及 0 到 5 名電腦對手。
- 對手和玩家一樣有三顆心。他們偶爾會卡刃摔倒，較弱的更常發生，可以爬起來兩次，第三次摔倒就出局。滑行時他們絕不離開雪道。
- 對手會撿金幣、心、護盾和衝刺，先到先得。他們撿金幣的範圍只有玩家的一半，大多數道具也會放著不撿，否則玩家什麼都拿不到。棕熊、藍鬼、雪崩和雪人是大家共同面對的：棕熊或藍鬼對對手的衝撞，是在對玩家的三次之外另加的，因此絕不會靠別人的閃躲贏得獎勵。雪怪和雪女一次只和一個人比賽，因為三角形預算只容許畫面上有一個這樣的角色。
- 無限模式會給金幣並計入紀錄。比賽沒有金幣，也不列入分數榜；比賽時間有自己的榜。獎金按贏過的對手人數計算：¥3,000、6,000、12,000、20,000、32,000、50,000，所以全勝一次剛好可以抽一次轉蛋。放棄或用完摔倒次數則沒有獎金。
- 危險一次出現一種並輪流登場，所以每種的機率相同：雪崩、雪怪、雪人和棕熊在每個雪場都有，雪女在手稻，Huri 只在比賽中出現。Huri 和棕熊共用狀態與三次的計數，但她會飛：她在自己的影子上方盤旋時瞄準，之後就不再瞄準。無限模式每 1,500 到 2,500 m 出現一次，比賽每 450 到 600 m 一次，最後 350 m 不出現。
- 只有層雲峽黑岳還有暴風雪。它像雪崩一樣追趕，但沒有雪流和巨石，而是幾乎遮住視野，並有陣風把人推向兩側。護盾可以擋風。
- 比賽中衝刺能量會在 25 秒內自動充滿，賺到的衝刺能量加倍計算，因為沒有金幣可以補充它。
- 心、護盾或衝刺大約每 300 m 會有一個，放在一般的滑行路線上。護盾持續 15 秒，離開雪道就失效。
- 在無限模式中，每滑 5,000 m，日本民間傳說中的藍鬼就會出現，每個雪場都有，比賽中則絕不出現。他採用棕熊的規則，有三次衝撞要閃躲，所以只有一套規則需要學習和測試。在他出現前的 600 m 內，不會有其他東西出現。
- 雪女按照雪怪的規則比賽，因此沒有新東西要學習或平衡。首次獲勝可得到櫻花滑雪板，無法用買的，也無法抽到。
- 在無限模式中，每滑 10,000 m，聖誕老人的雪橇就會橫越天空，持續 40 秒，而且始終保持差不多的距離，因此有時間暫停並替他拍照。如果同一個里程點也有藍鬼，他會等藍鬼離開後才出現。只要雪橇在畫面內，照片就算數；前面有樹擋住也不會被察覺。
- 比賽由最先衝線的人獲勝。無限模式則是滑行 1,000 m 以上，結束時滑得最遠的人獲勝。紀錄會分別統計這兩種勝場。
- 排名從一開始就展開，按 Tab 或點一下即可收起。
- 札幌手稻在滑過 Hirafu、富良野、留壽都和午夜後開放。在手稻滑過一次後，層雲峽黑岳開放。沒有月亮：極光照亮它，雷雪在極光下方經過。閃電最多是兩次柔和的閃動，間隔數秒。只有這裡有雪女、幽靈、神社，以及隱藏小徑上罕見的鳥居。
- 時速超過 100 km/h 時，滑雪者在任何凸起處都會離開雪面。這時煞車仍然是煞車，只有真正起跳後才會變成翻轉。

**未採納的方案。** 線上對手：需要伺服器。隨機的危險：同一種可能連續出現三次。

**代價。** 危險是無畫面模擬的一部分，因此每種危險在它會出現的每個雪場都需要一個存活測試。
