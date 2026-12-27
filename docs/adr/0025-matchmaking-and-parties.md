# ADR 25: Matchmaking and parties

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27.

**Context.** To race somebody, a player had to pick a room from a list or know a code, and then wait for its host. Arief wants one button that finds a race, and friends who stay together when they use it.

**Decision.**
- **The room is the party.** There is no second kind of group. Friends meet in a room as before, public or private, and its host taps Find a match. Somebody alone is a party of one, in a private room of their own.
- **A match is a room without a host.** The server opens it, no list shows it and no code opens it. It takes six and starts by itself: 20 seconds after the second player, or 4 seconds after the sixth. Whoever is there then races, also when that is only one party.
- **A party is never split.** It goes into a match that has a place for all of it, or a new one is opened.
- **Which match.** Casual: the fullest, so that races start with many. Ranked: the one whose average EXP is closest to the party's. The gap has no limit, because with few players a far opponent is better than none.
- **The mountain** is the one of the party that came first.
- **One match is one race.** Then everybody is back in the room of their party, with the same host and code, and can look again with one tap. While a party is away its room stays reserved and nobody can join.
- **Rank and Bitcoin** as in any other room, see ADR 23 and 24. Leaving a ranked match after its start is a loss.

```mermaid
flowchart TD
  F[Find a match, alone] -->|"a private room is opened for them"| P[Party: everybody in the room]
  R[Host of a room taps Find a match] --> P
  P --> Q{A waiting match of the same kind with room for all?}
  Q -->|"casual: the fullest, ranked: the closest level"| M[Match]
  Q -->|"none"| N[New match] --> M
  M -->|"somebody taps Back to my room"| H[The party in its own room]
  M -->|"20 s after two, 4 s after six"| X[Race]
  X -->|"over"| H
  H --> R
```

**No worker and no queue.** Every room lives in the memory of one race server, so looking for a match is one pass over at most a few hundred rooms when somebody taps the button, and the clock that already runs 15 times a second starts it. A queue outside, in Redis or Postgres, and a worker that empties it are needed once there is more than one race server (step 4 in [ADR 22](0022-scaling-plan.md)): then two players can be on different machines.

**Rejected.**
- A party as a thing of its own beside rooms: two lists of people, two chats, two invitations.
- Staying together with strangers after the race: a party would have to choose between them and its room.
- Filling up with computer rivals: they would have to ski on every device in the same way, and in ranked they would give away EXP.

**Cost.** With few players somebody alone may wait for a long time. They see that they are still looking and can go back. What strangers wrote before the start cannot be reported after the race, because the match is gone by then.

---

<a id="ja"></a>

# ADR 25: マッチングとパーティー

2026-12-27に決定。

**背景：** だれかと競走するには、一覧からルームを選ぶかコードを知っている必要があり、その後もホストを待たなければならなかった。Ariefは、ボタン1つでレースが見つかり、それを使っても友達が離れないことを求めている。

**決定：**
- **ルームがそのままパーティーになる：** 2種類目のグループは作らない。友達はこれまでどおり公開または非公開のルームに集まり、ホストが「対戦相手を探す」をタップする。ひとりの人は、自分専用の非公開ルームにいる1人のパーティーとして扱う。
- **マッチはホストのいないルーム：** サーバーが開き、一覧には載らず、コードで入ることもできない。定員は6人で、自動的に始まる。2人目が入ってから20秒後、または6人目が入ってから4秒後である。そのときにいる人で競走し、パーティーが1つだけの場合も同じとする。
- **パーティーは決して分けない：** 全員が入れるマッチに入るか、新しいマッチを開く。
- **どのマッチに入るか：** カジュアルでは、大人数で始まるように、最も人の多いマッチを選ぶ。ランク戦では、平均EXPがパーティーの平均に最も近いマッチを選ぶ。プレイヤーが少ないうちは、差の大きい相手でもいないよりはよいので、差に上限は設けない。
- **コース**は、最初に入ったパーティーのものを使う。
- **1マッチは1レース：** 終わると全員が自分のパーティーのルームに戻る。ホストもコードも変わらず、ワンタップでまた探せる。パーティーが出ている間、ルームは確保されたままで、だれも入れない。
- **ランクとビットコイン**は、ほかのルームと同じである。ADR 23と24を参照。ランク戦のマッチでスタート後に抜けると、負けになる。

```mermaid
flowchart TD
  F[ひとりで対戦相手を探す] -->|"本人用の非公開ルームが開く"| P[パーティー：ルームの全員]
  R[ルームのホストが「対戦相手を探す」をタップ] --> P
  P --> Q{全員が入れる、同じ種類の待機中のマッチはあるか}
  Q -->|"カジュアル：最も人が多い、ランク戦：最もレベルが近い"| M[マッチ]
  Q -->|"ない"| N[新しいマッチ] --> M
  M -->|"だれかが「自分のルームへ」をタップ"| H[パーティーは自分たちのルームに]
  M -->|"2人で20秒後、6人で4秒後"| X[レース]
  X -->|"終了"| H
  H --> R
```

**ワーカーもキューも使わない：** すべてのルームが1台のレースサーバーのメモリ上にあるので、マッチ探しは、だれかがボタンをタップしたときに多くても数百のルームを1回見るだけで済む。スタートさせるのは、すでに1秒に15回動いている時計である。RedisやPostgresに置く外部のキューと、それを処理するワーカーが必要になるのは、レースサーバーが2台以上になったとき（[ADR 22](0022-scaling-plan.md)の段階4）である。そのときは、2人のプレイヤーが別々のマシンにいることがありうる。

**見送った案：**
- パーティーをルームとは別のものとして作る案。人の一覧もチャットも招待も2つずつになる。
- レース後も知らない人と一緒に残る案。パーティーは、その人たちと自分のルームのどちらかを選ばなければならなくなる。
- コンピューターのライバルで埋める案。どの端末でも同じように滑らせる必要があり、ランク戦ではEXPを配ることになってしまう。

**代償：** プレイヤーが少ないと、ひとりの人は長く待つことがある。探している最中であることは表示され、いつでも戻れる。スタート前に知らない人が書いたことは、レース後には通報できない。そのときにはマッチがもう存在しないからだ。

---

<a id="zh-cn"></a>

# ADR 25：匹配和队伍

决定于 2026-12-27。

**背景：** 想和别人比赛，玩家必须从列表中挑选房间或知道房间码，然后等待房主。Arief 想要一个按钮就能找到比赛，并且好友一起使用时不会被拆开。

**决策：**
- **房间就是队伍：** 没有第二种群体。好友像以前一样在公开或私人房间里集合，由房主点击 Find a match（寻找对局）。独自一人就是只有一人的队伍，待在自己的私人房间里。
- **对局是没有房主的房间：** 由服务器创建，不出现在任何列表中，也不能用房间码进入。它可容纳六人，并会自动开始：第二名玩家加入 20 秒后，或第六名玩家加入 4 秒后。届时在场的人就参加比赛，即使只有一支队伍也一样。
- **队伍绝不会被拆开：** 队伍会进入一个能容纳全员的对局，没有的话就新开一个。
- **选择哪个对局：** 休闲：人数最多的，让比赛开始时人尽量多。排位：平均 EXP 与队伍最接近的。差距没有上限，因为玩家少的时候，有一个实力悬殊的对手也比没有对手好。
- **雪场** 由最先到达的队伍决定。
- **一次对局就是一场比赛：** 之后所有人回到自己队伍的房间，房主和房间码都不变，点一下就能再次寻找。队伍离开期间，房间会为他们保留，别人无法加入。
- **段位和比特币** 与其他房间相同，见 ADR 23 和 24。排位对局开始后离开算负。

```mermaid
flowchart TD
  F[独自寻找对局] -->|"为玩家创建一个私人房间"| P[队伍：房间里的所有人]
  R[房主点击 Find a match] --> P
  P --> Q{有没有同类、能容纳全队、正在等人的对局？}
  Q -->|"休闲：人数最多，排位：水平最接近"| M[对局]
  Q -->|"没有"| N[新对局] --> M
  M -->|"有人点击 Back to my room"| H[队伍回到自己的房间]
  M -->|"满两人后 20 秒，满六人后 4 秒"| X[比赛]
  X -->|"结束"| H
  H --> R
```

**没有 worker，也没有队列：** 所有房间都在一台比赛服务器的内存中，因此寻找对局只是在有人点击按钮时，把最多几百个房间遍历一次，再由本来就每秒运行 15 次的时钟启动比赛。只有当比赛服务器超过一台时（[ADR 22](0022-scaling-plan.md) 的第 4 步），才需要放在外部的 Redis 或 Postgres 队列，以及处理队列的 worker：那时两名玩家可能在不同的机器上。

**未采纳的方案：**
- 在房间之外单独设立队伍：会有两份成员名单、两个聊天、两种邀请。
- 比赛后继续和陌生人待在一起：队伍将不得不在陌生人和自己的房间之间选择。
- 用电脑对手补满人数：他们必须在每台设备上滑得完全一样，而且在排位中会白送 EXP。

**代价：** 玩家少的时候，独自一人可能要等很久。他们会看到仍在寻找，并且可以返回。陌生人在开始前写的内容，比赛后无法举报，因为那时对局已经消失了。

---

<a id="zh-hant"></a>

# ADR 25：配對與隊伍

決定於 2026-12-27。

**背景。** 要和別人比賽，玩家必須從清單中挑一個房間或知道代碼，然後等待房主。Arief 想要一個能找到比賽的按鈕，而且好友一起使用時不會被拆散。

**決策。**
- **房間就是隊伍。** 沒有第二種群組。好友和以前一樣在公開或私人房間裡會合，由房主點選 Find a match。獨自一人就是一人隊伍，待在自己的私人房間裡。
- **對戰是沒有房主的房間。** 由伺服器開啟，任何清單都不顯示它，任何代碼都打不開它。它最多容納六人並自動開始：第二名玩家加入後 20 秒，或第六名加入後 4 秒。屆時在場的人就開始比賽，即使只有一支隊伍也一樣。
- **隊伍絕不拆散。** 隊伍會進入容得下全隊的對戰，沒有的話就開啟新的對戰。
- **進入哪一場對戰。** 休閒：人數最多的，讓比賽開始時有較多人。排名：平均 EXP 與該隊伍最接近的。差距沒有上限，因為玩家不多時，有個實力懸殊的對手也比沒有好。
- **雪場**採用最先加入的隊伍所選的。
- **一場對戰就是一場比賽。** 之後所有人回到自己隊伍的房間，房主和代碼不變，點一下就能再次尋找。隊伍不在時，房間會保留，沒有人可以加入。
- **段位和比特幣**與其他房間相同，見 ADR 23 和 24。排名對戰開始後離開算負。

```mermaid
flowchart TD
  F[獨自尋找對戰] -->|"為他開啟私人房間"| P[隊伍：房間裡的所有人]
  R[房主點選「尋找對戰」] --> P
  P --> Q{有沒有同類、等待中且容得下全隊的對戰？}
  Q -->|"休閒：人數最多，排名：實力最接近"| M[對戰]
  Q -->|"沒有"| N[新的對戰] --> M
  M -->|"有人點選「回到我的房間」"| H[隊伍回到自己的房間]
  M -->|"滿兩人後 20 秒，滿六人後 4 秒"| X[比賽]
  X -->|"結束"| H
  H --> R
```

**沒有 worker，也沒有佇列。** 每個房間都在同一台比賽伺服器的記憶體裡，所以有人點選按鈕時，尋找對戰只需要掃過最多幾百個房間一遍，而開始則由原本就每秒執行 15 次的時鐘觸發。等到比賽伺服器不只一台時（[ADR 22](0022-scaling-plan.md) 的步驟 4），才需要 Redis 或 Postgres 中的外部佇列，以及清空它的 worker：那時兩名玩家可能在不同的機器上。

**未採納的方案。**
- 讓隊伍成為房間以外的獨立概念：會有兩份成員名單、兩個聊天、兩種邀請。
- 比賽後和陌生人繼續待在一起：隊伍就得在他們和自己的房間之間做選擇。
- 用電腦對手補滿：他們在每台裝置上都必須滑得一模一樣，而且在排名中等於白送 EXP。

**代價。** 玩家不多時，獨自一人可能要等很久。他們看得到仍在尋找中，也可以返回。陌生人在開始前寫的內容，比賽後就無法檢舉，因為那時對戰已經不存在了。
