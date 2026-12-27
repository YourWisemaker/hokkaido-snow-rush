# ADR 23: Ranks for multiplayer

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27. Since [ADR 24](0024-casual-and-ranked.md), the same day, only ranked rooms count.

**Context.** Arief wants every win and loss saved, ranks with badges like the big competitive games have, EXP that lifts a player from one rank to the next, and a tab in the player profile that shows it all. Races are for two to six players, many of them children, and the ranking so far only counted wins.

**Decision.**
- **Win and loss.** First over the line is a win, everybody else has lost. A race counts when at least two linked players were at the start and somebody finished. Whoever leaves or falls out has lost to everybody who finished and to the rest, so leaving never saves EXP.
- **EXP by place.** 10 for every linked player behind you, minus 10 for every one ahead, 10 more for the winner:

| Players | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- **Seven ranks.** Snowflake, Hare, Fox, Crane, Eagle, Bear, Aurora, 300 EXP each, in three steps of 100. Aurora starts at 1,800 and has no end, so the best still have something to race for. From the bottom that is 30 wins against five others, or 90 duels.
- **A rank stays.** A loss takes steps but never a rank. A child who had a bad evening keeps the badge.
- **The server decides.** `race_ranked` writes Bitcoin, EXP, win and loss in one statement, only the server may call it, and the game shows what comes back. Rules and names are in `packages/sim/src/rank.ts`, which both sides read. The 300 is in the SQL as well: change both.
- **Only totals are stored**, `wins`, `losses` and `exp` on the player. The ranking sorts by EXP, then wins.
- **Everybody sees it.** Badge and rank in the lobby, the numbers after a tap on a player, in the ranking and in the profile under Multiplayer Status. The privacy page and the link screens say so.
- **Badges** are our own drawings, generated as one sheet, cut and packed into one strip of 89 KB (`ranks.webp`).

**Rejected.**
- A skill rating such as Elo or TrueSkill: fairer when strangers are matched, but we match nobody, and a number that goes up and down for hidden reasons is hard to explain to a child.
- Stars, one for a win and minus one for a loss: with six in a race five would lose one, and second place would be worth as much as last.
- Seasons with a reset: needs a job that closes them exactly once, see ADR 22. Later, if the ranking gets stale.
- Yen, skis or anything else for a rank.

**Cost.** Private rooms count too, so friends can lose to each other on purpose and one person with two accounts can climb alone. It costs a full race each time and buys nothing but a place in the ranking. Before a rank or Bitcoin is worth something, only public rooms should count, or repeated pairs should bring less. A lost connection is a loss, because the server cannot tell it from leaving. Wins from before have no EXP.

---

<a id="ja"></a>

# ADR 23: マルチプレイのランク

2026-12-27に決定。同じ日の[ADR 24](0024-casual-and-ranked.md)以降、対象になるのはランク戦のルームだけである。

**背景：** Ariefは、勝敗をすべて保存すること、大きな対戦ゲームのようなバッジ付きのランク、ランクを1つずつ上げていくEXP、そしてそれらをまとめて見せるプロフィールのタブを求めている。レースは2〜6人で、子どもも多い。これまでのランキングは勝利数だけを数えていた。

**決定：**
- **勝ちと負け：** 最初にゴールした人が勝ちで、ほかは全員負けとする。対象になるのは、スタート時に連携プレイヤーが2人以上いて、だれかが完走したレースである。途中で抜けたり脱落したりした人は、完走した全員と残りの人に負けた扱いになるので、抜けてもEXPを守ることは決してできない。
- **順位ごとのEXP：** 後ろにいる連携プレイヤー1人につき10を足し、前にいる1人につき10を引き、1位にはさらに10を足す。

| 人数 | 1位 | 2位 | 3位 | 4位 | 5位 | 6位 |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- **7つのランク：** 雪の結晶、ユキウサギ、キタキツネ、タンチョウ、オオワシ、ヒグマ、オーロラ。それぞれ300 EXPで、100ずつの3段階に分かれる。オーロラは1,800から始まり、上限がないので、トップの人にも競う目標が残る。一番下からオーロラまでは、5人を相手にした勝利なら30回、1対1なら90回かかる。
- **ランクは下がらない：** 負けると段階は下がるが、ランクは決して下がらない。調子の悪い晩を過ごした子どもも、バッジは失わない。
- **決めるのはサーバー：** `race_ranked` は、ビットコイン、EXP、勝ち、負けを1つの文で書き込む。呼び出せるのはサーバーだけで、ゲームは返ってきた値を表示する。ルールと名前は、双方が読む `packages/sim/src/rank.ts` にある。300という値はSQLにもあるので、変えるときは両方を変える。
- **保存するのは合計だけ：** プレイヤーの `wins`、`losses`、`exp`。ランキングはEXP、次に勝利数の順に並べる。
- **だれでも見られる：** バッジとランクはロビーに出る。数字は、プレイヤーをタップしたとき、ランキング、プロフィールの「対戦成績」で見られる。プライバシーのページと連携画面にそう書いてある。
- **バッジ**は自分たちのオリジナルの絵で、1枚のシートとして生成し、切り分けて89 KBの1本の帯（`ranks.webp`）にまとめた。

**見送った案：**
- EloやTrueSkillのような実力レーティング。知らない人同士を組み合わせるなら公平だが、ここでは組み合わせをしていないし、見えない理由で上下する数字は子どもに説明しにくい。
- 勝てば星が1つ増え、負ければ1つ減る方式。6人のレースでは5人が星を失い、2位と最下位の価値が同じになってしまう。
- リセットのあるシーズン。ちょうど1回だけ締め切るジョブが必要になる（ADR 22を参照）。ランキングに動きがなくなったら、そのときに考える。
- ランクに応じて円、板、その他のものを与える案。

**代償：** 非公開ルームも対象なので、友達同士でわざと負け合うことができ、1人で2つのアカウントを使って上がることもできる。ただし、毎回1レースを最後まで滑る必要があり、得られるのはランキングの順位だけである。ランクやビットコインに価値を持たせる前に、公開ルームだけを対象にするか、同じ組み合わせの繰り返しで得られる量を減らすべきである。サーバーには途中退出と見分けがつかないため、接続が切れると負けになる。以前の勝利にはEXPが付かない。

---

<a id="zh-cn"></a>

# ADR 23：多人游戏的段位

决定于 2026-12-27。根据同一天的 [ADR 24](0024-casual-and-ranked.md)，只有排位房间计入成绩。

**背景：** Arief 希望保存每一次胜负，像大型竞技游戏那样有带徽章的段位，用 EXP 让玩家从一个段位升到下一个，并在玩家个人资料中用一个标签页显示全部内容。比赛有两到六名玩家，其中许多是孩子，而到目前为止排行只统计胜场。

**决策：**
- **胜与负：** 第一个冲线的人算胜，其他人都算负。起跑时至少有两名已绑定的玩家，并且有人完成，比赛才会计入。离开或出局的人输给所有完成的人，也输给其余的人，因此离开绝不会保住 EXP。
- **按名次计算 EXP：** 身后每有一名已绑定的玩家得 10，身前每有一名扣 10，第一名再加 10：

| 人数 | 第 1 名 | 第 2 名 | 第 3 名 | 第 4 名 | 第 5 名 | 第 6 名 |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- **七个段位：** 雪花、雪兔、狐狸、丹顶鹤、海雕、棕熊、极光，每个段位 300 EXP，分为三级，每级 100。极光从 1,800 开始，没有上限，因此最强的玩家仍有目标可以争取。从最低处算起，需要战胜五名对手 30 次，或赢 90 场一对一。
- **段位不会掉：** 输了会降级，但绝不会失去段位。孩子哪怕一晚上都不顺，也能保住徽章。
- **由服务器决定：** `race_ranked` 用一条语句写入比特币、EXP 和胜负，只有服务器可以调用它，游戏显示返回的结果。规则和名称在 `packages/sim/src/rank.ts` 中，双方都读取它。300 这个数值在 SQL 中也有：两处要一起改。
- **只保存总数**，即玩家数据中的 `wins`、`losses` 和 `exp`。排行先按 EXP 排序，再按胜场。
- **所有人都能看到：** 徽章和段位显示在大厅里，点击玩家、在排行中以及在个人资料的 Multiplayer Status（多人战绩）中可以看到具体数字。隐私页面和绑定画面都有说明。
- **徽章** 是我们自己的图画，先生成在一张图上，再裁切并打包成一条 89 KB 的图片（`ranks.webp`）。

**未采纳的方案：**
- Elo 或 TrueSkill 之类的技术评分：在匹配陌生人时更公平，但我们不做匹配，而且一个因看不见的原因升降的数字，很难向孩子解释。
- 星星，赢了加一颗，输了减一颗：六人比赛会有五人失去星星，而且第二名和最后一名没有区别。
- 带重置的赛季：需要一个恰好执行一次的结束任务，见 ADR 22。如果排行变得缺乏新意，以后再考虑。
- 用日元、滑雪板或其他任何东西奖励段位。

**代价：** 私人房间也计入，因此好友可以故意输给对方，一个人用两个账号也能独自上分。每次都要花一整场比赛的时间，而得到的只是排行中的位置。在段位或比特币真正有价值之前，应该改为只计入公开房间，或让反复相遇的同一组玩家获得更少。连接断开算负，因为服务器无法区分断线和离开。以前的胜场没有 EXP。

---

<a id="zh-hant"></a>

# ADR 23：多人遊戲的段位

決定於 2026-12-27。自同一天的 [ADR 24](0024-casual-and-ranked.md) 起，只有排名房間計入。

**背景。** Arief 希望儲存每一次勝負、像大型競技遊戲那樣有帶徽章的段位、能讓玩家升上下一個段位的 EXP，以及在玩家個人資料中有一個顯示這一切的分頁。比賽是二到六人，其中許多是兒童，而排行到目前為止只計算勝場。

**決策。**
- **勝與負。** 最先衝線的算勝，其他人都算負。至少有兩名已連結帳號的玩家在起跑時在場，而且有人完成比賽，這場比賽才算數。離開或出局的人，視為輸給所有完成的人和其餘的人，所以離開絕對保不住 EXP。
- **依名次計算 EXP。** 身後每有一名已連結帳號的玩家得 10，身前每有一名扣 10，獲勝者再加 10：

| 人數 | 第 1 名 | 第 2 名 | 第 3 名 | 第 4 名 | 第 5 名 | 第 6 名 |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- **七個段位。** 雪花、雪兔、狐狸、丹頂鶴、海雕、棕熊、極光，每個 300 EXP，分為三級，每級 100。極光從 1,800 開始，沒有上限，所以最強的玩家仍有目標可以追求。從最底層算起，等於在六人比賽中贏 30 場，或贏 90 場雙人對決。
- **段位不會掉。** 輸了會降級，但絕不會掉段位。某個晚上運氣不好的孩子仍能保住徽章。
- **由伺服器決定。** `race_ranked` 在一個陳述式中寫入比特幣、EXP、勝與負，只有伺服器可以呼叫它，遊戲則顯示傳回的結果。規則和名稱在 `packages/sim/src/rank.ts` 中，由兩邊共同讀取。300 這個數字在 SQL 裡也有一份：兩處都要改。
- **只儲存總計**，也就是玩家資料上的 `wins`、`losses` 和 `exp`。排行先依 EXP 排序，再依勝場。
- **每個人都看得到。** 徽章和段位顯示在大廳，點選玩家後可看到數字，排行以及個人資料的 Multiplayer Status 中也有。隱私權頁面和連結帳號的畫面都有說明。
- **徽章**是我們自己的圖畫，以一整張圖產生，再切割並打包成一條 89 KB 的長圖（`ranks.webp`）。

**未採納的方案。**
- Elo 或 TrueSkill 之類的技術評分：配對陌生人時比較公平，但我們不做配對，而且一個因隱藏原因上下變動的數字很難向孩子解釋。
- 星星制，勝一場加一顆、負一場減一顆：六人比賽時會有五人各失去一顆，第二名也和最後一名一樣不值錢。
- 會重置的賽季：需要一個剛好只結算一次的工作，見 ADR 22。如果排行變得死氣沉沉，以後再說。
- 用段位換取日圓、滑雪板或任何其他東西。

**代價。** 私人房間也計入，所以好友可以故意互相輸給對方，一個人用兩個帳號也能獨自往上爬。每次都要花一整場比賽的時間，而且除了排行上的名次什麼也換不到。在段位或比特幣變得有價值之前，應該只計入公開房間，或讓重複的對手組合得到較少。斷線算負，因為伺服器無法區分斷線和離開。以前的勝場沒有 EXP。
