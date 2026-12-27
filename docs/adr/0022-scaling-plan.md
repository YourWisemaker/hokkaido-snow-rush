# ADR 22: What we do when more people play

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27. A plan, not work in progress: a step is taken when its sign shows, not before.

**Context.** Arief wants to know how the game grows, and when it needs a worker, a queue or more servers. Today everything online is one Bun process on Render's free plan (0.1 CPU, 512 MB, 5 GB of traffic a month, asleep after 15 quiet minutes) and one free Supabase project. The game itself comes from Vercel's network and playing alone never touches our server, so only multiplayer has to grow.

**What a race costs.** Measured on one core of an M3 with rooms of six who all ski:

| Racing at once | CPU | Memory | To each player | Positions arrive every |
|---|---|---|---|---|
| 6 | 1.9 % | 25 MB | 5.6 KB/s | 67 ms |
| 60 | 6.9 % | 26 MB | 5.6 KB/s | 67 ms |
| 180 | 12.7 % | 29 MB | 5.6 KB/s | 67 ms |
| 360 | 16.2 % | 31 MB | 5.6 KB/s | 67 ms |

A cloud core is slower and we have a tenth of one, so we count on about 30 racing at once on the free plan. That is an estimate, the table is not. A race of two minutes sends about 0.7 MB to each player, so 5 GB last for about 7,000 seats in races a month, or 240 a day. **Traffic runs out first, then CPU. Memory never does.**

**Decision.** In this order:

| Step | Sign that it is time | What we do |
|---|---|---|
| 0. Now | | One process, rooms in memory, no queue |
| 1. Smaller messages | Half of the monthly traffic used by the 15th, or about 100 seats a day | Send positions as binary instead of JSON, and leave out the player's own. Costs nothing and should cut traffic to about a fifth |
| 2. A bigger machine | Regularly over 20 racing at once, positions later than 150 ms, or players complain about the minute of waking up | Render's smallest paid plan: no sleep and about five times the CPU. No code changes |
| 3. A job queue | The first job that must survive a restart or be tried again, see below | A `jobs` table in Postgres, emptied by `pg_cron` or a small worker |
| 4. Several race servers | One full core busy, or over 1,000 connections | Split by room, see below |
| 5. More database | Over 400 MB stored, or calls slower than 200 ms | Supabase's paid plan first. Then delete `race_results` older than 90 days, and keep the boards in memory for a minute |

**Worker and queue.** Nothing we do today needs one. Every save is one short call, a chat line is saved before anybody hears it ([ADR 27](0027-saved-chat.md)), and an invitation is only worth something while both are online. These would need one:
- Messages to somebody whose game is closed (web push): many receivers, slow services, second tries.
- Seasons: closing a ranking and paying prizes, exactly once.
- Paying Bitcoin again after the database was down. Today that race is not paid.
- Cleaning up old rows at night. `pg_cron` alone does this.

The queue starts as a table in the Postgres we have (`for update skip locked`, a number of tries, a unique key so that nobody is paid twice). Redis or a hosted queue comes only if that table cannot keep up, which is far beyond this plan. Positions of skiers never go through a queue: late ones are worthless.

**Several servers.** A room lives in one process, and that stays so: everybody in it must reach the same one. So the first letter of the code says which server has the room, and the game connects there. Four things are shared by all rooms today and have to move:
- Matchmaking ([ADR 25](0025-matchmaking-and-parties.md)): one server puts the parties together and says where the match is.
- The list of public rooms: every server writes its own into one table every few seconds.
- One seat for each account: a row with an expiry time instead of the map in memory.
- World chat, invitations, silencing: one server stays the chat server, the race servers only race.

Servers can then also stand near the players, one for Asia and one for Europe. Cloudflare Durable Objects, one for each room, are the alternative. They fit well and need no fleet, but Elysia and the 15 ticks a second would have to be written anew, and each tick is billed time. We compare the two when step 4 comes near.

**Limits that are already in the code.** 200 rooms, 500 in the chat, 60 new accounts a minute, 40 messages a second from one player. They turn people away politely instead of letting the server fall over. Raise them with step 2, not before.

**How we notice.** `/health` says how many rooms and players there are right now, Render's dashboard shows CPU and traffic, Supabase's shows size and slow calls. Look once a week. An alarm comes with step 2.

**Rejected.** Kubernetes, microservices, Redis and several regions from the start: each has to be watched and paid for, and none of them helps thirty players.

**Cost.** Until step 4 a deploy or a crash ends every race that is on. Until step 2 the server would sleep after 15 quiet minutes, so since 27 December 2026 a `pg_cron` job in our Supabase project (`keep-race-server-awake`) calls `/health` every ten minutes. One service awake all month uses about 744 of the 750 free hours in the Render workspace, so a second free service there does not fit. To stop it: `select cron.unschedule('keep-race-server-awake');`. It is no migration, because it belongs to our server and not to the game.

---

<a id="ja"></a>

# ADR 22: 遊ぶ人が増えたときにすること

2026-12-27に決定。これは計画であり、進行中の作業ではない。各段階は、その兆候が現れてから実行し、前倒しはしない。

**背景：** Ariefは、ゲームをどう拡大していくのか、いつワーカーやキュー、追加のサーバーが必要になるのかを知りたがっている。今、オンラインの処理はすべて、Renderの無料プラン（0.1 CPU、512 MB、通信量は月5 GB、アクセスのない状態が15分続くと休止）で動く1つのBunプロセスと、1つの無料のSupabaseプロジェクトで賄っている。ゲーム本体はVercelのネットワークから配信され、ひとりで遊ぶ分にはこちらのサーバーに一切触れない。だから、拡大が必要なのはマルチプレイだけである。

**レースにかかる負荷：** M3の1コアで、全員が滑っている6人ルームを使って測定した。

| 同時にレース中の人数 | CPU | メモリ | 各プレイヤーへの送信量 | 位置が届く間隔 |
|---|---|---|---|---|
| 6 | 1.9 % | 25 MB | 5.6 KB/s | 67 ms |
| 60 | 6.9 % | 26 MB | 5.6 KB/s | 67 ms |
| 180 | 12.7 % | 29 MB | 5.6 KB/s | 67 ms |
| 360 | 16.2 % | 31 MB | 5.6 KB/s | 67 ms |

クラウドのコアはこれより遅く、使えるのはその10分の1なので、無料プランでは同時に約30人と見込んでいる。これは推定値だが、表は実測値である。2分のレースでは各プレイヤーに約0.7 MBを送るので、5 GBで月に延べ約7,000人、1日に延べ240人がレースに参加できる。**先に尽きるのは通信量で、次がCPU。メモリが尽きることはない。**

**決定：** 次の順に進める。

| 段階 | 実行する時期の兆候 | すること |
|---|---|---|
| 0. 現在 | | 1プロセス、ルームはメモリ上、キューなし |
| 1. メッセージを小さくする | 15日までに月間通信量の半分を使う、または1日に延べ約100人が参加する | 位置をJSONではなくバイナリで送り、本人の位置は省く。費用はかからず、通信量は約5分の1に減るはずである |
| 2. マシンを大きくする | レース中の人数が同時に20人を超えることが常態化する、位置の到着が150 msより遅れる、または起動に1分かかることへの不満が出る | Renderの最小の有料プラン。休止がなくなり、CPUは約5倍になる。コードの変更は不要 |
| 3. ジョブキュー | 再起動しても失われてはならない、または再試行が必要なジョブが初めて出てくる（後述） | Postgresに `jobs` テーブルを置き、`pg_cron` か小さなワーカーで処理する |
| 4. 複数のレースサーバー | 1コアを使い切る、または接続が1,000を超える | ルーム単位で分ける（後述） |
| 5. データベースの増強 | 保存量が400 MBを超える、または呼び出しが200 msより遅くなる | まずSupabaseの有料プランにする。次に、90日より古い `race_results` を削除し、ランキングを1分間メモリに置く |

**ワーカーとキュー：** 今行っている処理に、これらが必要なものはない。保存はどれも短い呼び出し1回で済み、チャットのメッセージはだれかに届く前に保存され（[ADR 27](0027-saved-chat.md)）、招待は双方がオンラインの間しか意味がない。必要になるのは次の処理である。
- ゲームを閉じている人へのメッセージ（Webプッシュ）。受信者が多く、相手のサービスは遅く、再試行も要る。
- シーズン。ランキングを締め切り、賞品をちょうど1回だけ配る。
- データベースが落ちた後の、ビットコインの再支払い。今は、そのレースの分は支払われない。
- 夜間の古い行の掃除。これは `pg_cron` だけでできる。

キューは、すでにあるPostgresのテーブルから始める（`for update skip locked`、試行回数、二重払いを防ぐ一意キー）。Redisや外部のキューサービスを使うのは、そのテーブルで追いつかなくなった場合だけで、それはこの計画のはるか先の話である。スキーヤーの位置は、決してキューに通さない。遅れて届いた位置に価値はない。

**複数のサーバー：** ルームは1つのプロセスの中にあり、これは変えない。ルームの全員が同じプロセスに接続する必要がある。そこで、コードの最初の文字でルームのあるサーバーを示し、ゲームはそこに接続する。今、すべてのルームで共有している次の4つは、移す必要がある。
- マッチング（[ADR 25](0025-matchmaking-and-parties.md)）：1台のサーバーがパーティーを組み合わせ、マッチの場所を知らせる。
- 公開ルームの一覧：各サーバーが自分の分を、数秒ごとに1つのテーブルへ書き込む。
- 1アカウント1席：メモリ上のマップの代わりに、有効期限付きの行を使う。
- 世界チャット、招待、書き込み停止：1台がチャットサーバーの役割を続け、レースサーバーはレースだけを扱う。

そうなれば、アジアに1台、ヨーロッパに1台というように、サーバーをプレイヤーの近くに置くこともできる。別の案として、ルームごとに1つのCloudflare Durable Objectsがある。用途によく合い、サーバー群の管理も要らないが、Elysiaと1秒15回のティックを書き直すことになり、ティックのたびに課金時間が発生する。段階4が近づいたら、両者を比較する。

**すでにコードにある上限：** ルームは200、チャットは500人、新規アカウントは1分に60、1人のプレイヤーからのメッセージは1秒に40まで。サーバーが倒れる前に、理由を伝えて丁寧に断るためのものである。引き上げるのは段階2に進むときで、その前には行わない。

**気づく方法：** `/health` で現在のルーム数とプレイヤー数、RenderのダッシュボードでCPUと通信量、Supabaseのダッシュボードで容量と遅い呼び出しがわかる。週に1回見る。アラームは段階2で入れる。

**見送った案：** Kubernetes、マイクロサービス、Redis、複数リージョンを最初から使う案。どれも監視と費用が必要で、30人のプレイヤーには何の役にも立たない。

**代償：** 段階4までは、デプロイやクラッシュが起きると、進行中のレースはすべて終わってしまう。段階2までは、アクセスのない状態が15分続くとサーバーが休止してしまうので、2026年12月27日から、自分たちのSupabaseプロジェクトの `pg_cron` ジョブ（`keep-race-server-awake`）が10分ごとに `/health` を呼んでいる。1つのサービスを1か月起こし続けると、Renderのワークスペースの無料枠750時間のうち約744時間を使うので、そこに2つ目の無料サービスは入らない。止めるには `select cron.unschedule('keep-race-server-awake');` を実行する。これはゲームではなく自分たちのサーバーに属するものなので、マイグレーションにはしていない。

---

<a id="zh-cn"></a>

# ADR 22：玩家变多时我们怎么做

决定于 2026-12-27。这是计划，不是正在进行的工作：某一步的信号出现时才执行，不会提前。

**背景：** Arief 想知道游戏如何扩展，以及什么时候需要 worker、队列或更多服务器。目前所有在线功能都由 Render 免费方案上的一个 Bun 进程（0.1 CPU、512 MB、每月 5 GB 流量，15 分钟没有活动就休眠）和一个免费的 Supabase 项目承担。游戏本身由 Vercel 的网络提供，单人游戏从不接触我们的服务器，因此只有多人游戏需要扩展。

**一场比赛的开销：** 在 M3 的一个核心上测量，每个房间六人，全部都在滑行：

| 同时比赛人数 | CPU | 内存 | 发给每名玩家 | 位置到达间隔 |
|---|---|---|---|---|
| 6 | 1.9% | 25 MB | 5.6 KB/s | 67 ms |
| 60 | 6.9% | 26 MB | 5.6 KB/s | 67 ms |
| 180 | 12.7% | 29 MB | 5.6 KB/s | 67 ms |
| 360 | 16.2% | 31 MB | 5.6 KB/s | 67 ms |

云端的核心更慢，而我们只有十分之一个，因此估计免费方案能支持约 30 人同时比赛。这是估算，表中的数据则是实测。一场两分钟的比赛大约向每名玩家发送 0.7 MB，因此 5 GB 每月够约 7,000 人次参赛，即每天 240 人次。**最先用完的是流量，然后是 CPU。内存永远不会用完。**

**决策：** 按以下顺序进行：

| 步骤 | 该执行的信号 | 我们做什么 |
|---|---|---|
| 0. 现在 | | 一个进程，房间在内存中，没有队列 |
| 1. 更小的消息 | 每月 15 日前已用掉一半流量，或每天约 100 人次参赛 | 用二进制代替 JSON 发送位置，并省略玩家自己的位置。不花钱，预计能把流量减少到约五分之一 |
| 2. 更大的机器 | 经常有超过 20 人同时比赛，位置延迟超过 150 ms，或有玩家抱怨需要等一分钟唤醒 | Render 最小的付费方案：不休眠，CPU 约为五倍。无需改动代码 |
| 3. 任务队列 | 出现第一个必须在重启后保留或需要重试的任务，见下文 | 在 Postgres 中建一张 `jobs` 表，由 `pg_cron` 或小型 worker 处理 |
| 4. 多台比赛服务器 | 一个完整核心已满载，或连接数超过 1,000 | 按房间拆分，见下文 |
| 5. 更强的数据库 | 存储超过 400 MB，或调用慢于 200 ms | 先使用 Supabase 的付费方案。然后删除超过 90 天的 `race_results`，并把排行榜在内存中保留一分钟 |

**worker 和队列：** 我们目前做的事都不需要它们。每次保存都只是一次简短的调用，聊天消息在任何人看到之前就已保存（[ADR 27](0027-saved-chat.md)），而邀请只有双方都在线时才有意义。以下情况才需要：
- 给已经关闭游戏的人发消息（web push）：接收者多，服务慢，需要重试。
- 赛季：结束排行并发放奖励，必须恰好执行一次。
- 数据库恢复后补发比特币。目前那样的比赛不会发放。
- 夜间清理旧数据。只用 `pg_cron` 就能做到。

队列最初只是现有 Postgres 中的一张表（`for update skip locked`、重试次数，以及一个唯一键，确保没有人被重复支付）。只有当这张表跟不上时，才会引入 Redis 或托管队列，而那远远超出本计划。滑雪者的位置绝不进入队列：迟到的位置毫无价值。

**多台服务器：** 一个房间只存在于一个进程中，这一点不会改变：房间里的所有人都必须连到同一个进程。因此房间码的第一个字母表示房间在哪台服务器上，游戏就连接到那里。目前有四样东西由所有房间共用，必须移出来：
- 匹配（[ADR 25](0025-matchmaking-and-parties.md)）：由一台服务器组合各支队伍，并告知对局在哪里。
- 公开房间列表：每台服务器每隔几秒把自己的列表写入同一张表。
- 每个账号一个席位：用带过期时间的一行数据代替内存中的映射表。
- 世界聊天、邀请、禁言：由一台服务器继续担任聊天服务器，比赛服务器只处理比赛。

这样服务器还可以放在离玩家更近的地方，一台在亚洲，一台在欧洲。另一种选择是 Cloudflare Durable Objects，每个房间一个。它们很合适，也不需要管理一批服务器，但 Elysia 部分和每秒 15 次的 tick 都要重写，而且每次 tick 都按时间计费。接近第 4 步时，我们再比较这两种方案。

**代码中已有的限制：** 200 个房间，聊天 500 人，每分钟 60 个新账号，每名玩家每秒 40 条消息。它们会礼貌地拒绝玩家，而不是让服务器崩溃。到第 2 步时再提高这些限制，不要提前。

**我们如何发现：** `/health` 显示当前有多少房间和玩家，Render 的控制台显示 CPU 和流量，Supabase 的控制台显示容量和慢调用。每周查看一次。第 2 步时再加入告警。

**未采纳的方案：** 从一开始就使用 Kubernetes、微服务、Redis 和多个区域：每一样都需要有人看管和付费，而对三十名玩家来说没有一样有帮助。

**代价：** 在第 4 步之前，部署或崩溃会中断所有正在进行的比赛。在第 2 步之前，服务器本来会在 15 分钟没有活动后休眠，因此从 2026 年 12 月 27 日起，我们的 Supabase 项目中有一个 `pg_cron` 任务（`keep-race-server-awake`）每十分钟调用一次 `/health`。一个服务整月保持唤醒，大约会用掉 Render 工作区 750 个免费小时中的 744 个，因此那里容不下第二个免费服务。要停止它：`select cron.unschedule('keep-race-server-awake');`。它不是数据库迁移，因为它属于我们的服务器，而不属于游戏。

---

<a id="zh-hant"></a>

# ADR 22：玩家變多時我們怎麼做

決定於 2026-12-27。這是計畫，不是進行中的工作：出現對應的徵兆時才採取該步驟，不會提前。

**背景。** Arief 想知道遊戲如何成長，以及什麼時候需要 worker、佇列或更多伺服器。目前所有線上功能都在 Render 免費方案上的一個 Bun 處理程序裡（0.1 CPU、512 MB、每月 5 GB 流量、15 分鐘沒有活動後休眠），外加一個免費的 Supabase 專案。遊戲本身來自 Vercel 的網路，獨自遊玩完全不會碰到我們的伺服器，所以只有多人遊戲需要擴充。

**一場比賽的成本。** 在 M3 的一個核心上測量，每個房間六人，全員都在滑行：

| 同時比賽人數 | CPU | 記憶體 | 傳給每名玩家 | 位置送達間隔 |
|---|---|---|---|---|
| 6 | 1.9 % | 25 MB | 5.6 KB/s | 67 ms |
| 60 | 6.9 % | 26 MB | 5.6 KB/s | 67 ms |
| 180 | 12.7 % | 29 MB | 5.6 KB/s | 67 ms |
| 360 | 16.2 % | 31 MB | 5.6 KB/s | 67 ms |

雲端核心比較慢，而我們只有十分之一個，所以我們預計免費方案大約能支援 30 人同時比賽。這是估計值，表格則是實測值。一場兩分鐘的比賽會傳送約 0.7 MB 給每名玩家，因此 5 GB 每月大約夠 7,000 人次比賽，也就是每天 240 人次。**最先用完的是流量，其次是 CPU。記憶體永遠不會用完。**

**決策。** 依照這個順序：

| 步驟 | 時機已到的徵兆 | 我們做什麼 |
|---|---|---|
| 0. 現在 | | 一個處理程序，房間在記憶體裡，沒有佇列 |
| 1. 縮小訊息 | 15 日前就用掉每月流量的一半，或每天約 100 人次 | 以二進位取代 JSON 傳送位置，並省略玩家自己的位置。不用花錢，流量應該會降到約五分之一 |
| 2. 更大的機器 | 經常有超過 20 人同時比賽、位置延遲超過 150 ms，或玩家抱怨喚醒要等一分鐘 | Render 最小的付費方案：不休眠，CPU 約為五倍。程式碼不用改 |
| 3. 工作佇列 | 出現第一個必須在重新啟動後保留或需要重試的工作，見下文 | 在 Postgres 中建立 `jobs` 資料表，由 `pg_cron` 或小型 worker 清空 |
| 4. 多台比賽伺服器 | 一個完整核心滿載，或超過 1,000 個連線 | 按房間拆分，見下文 |
| 5. 更大的資料庫 | 儲存量超過 400 MB，或呼叫慢於 200 ms | 先用 Supabase 的付費方案。接著刪除超過 90 天的 `race_results`，並把排行榜在記憶體中保留一分鐘 |

**Worker 與佇列。** 我們目前做的事都不需要。每次儲存都是一次簡短的呼叫，聊天訊息在任何人看到之前就已儲存（[ADR 27](0027-saved-chat.md)），而邀請只有在雙方都在線上時才有意義。以下情況才會需要：
- 傳訊息給已關閉遊戲的人（Web 推播）：收件者眾多、服務緩慢、需要重試。
- 賽季：結算排行並發放獎勵，而且只能剛好執行一次。
- 資料庫故障恢復後補發比特幣。目前那場比賽不會發放。
- 在夜間清理舊資料列。這件事單靠 `pg_cron` 就能做到。

佇列一開始就是我們現有 Postgres 裡的一個資料表（`for update skip locked`、重試次數、一個唯一鍵，確保沒有人領兩次）。只有在那個資料表跟不上時才會用 Redis 或代管的佇列，而那遠遠超出這份計畫的範圍。滑雪者的位置絕不經過佇列：遲到的位置毫無價值。

**多台伺服器。** 一個房間存在於一個處理程序中，這點不變：房間裡的每個人都必須連到同一個處理程序。因此由房間代碼的第一個字母表示房間在哪台伺服器上，遊戲就連到那裡。目前有四樣東西由所有房間共用，必須搬移：
- 配對（[ADR 25](0025-matchmaking-and-parties.md)）：由一台伺服器把隊伍湊在一起，並告知對戰在哪裡。
- 公開房間清單：每台伺服器每隔幾秒把自己的清單寫入同一個資料表。
- 每個帳號一個席位：用一筆帶有到期時間的資料列，取代記憶體中的對應表。
- 世界聊天、邀請、禁言：由一台伺服器繼續擔任聊天伺服器，比賽伺服器只負責比賽。

這樣伺服器也能設在離玩家較近的地方，一台在亞洲，一台在歐洲。另一個選擇是 Cloudflare Durable Objects，每個房間一個。它們很適合，也不需要管理一群伺服器，但 Elysia 的部分和每秒 15 次的更新都得重寫，而且每次更新都是計費時間。等到接近步驟 4 時，我們再比較這兩種做法。

**程式碼中已有的限制。** 200 個房間、聊天 500 人、每分鐘 60 個新帳號、每名玩家每秒 40 則訊息。達到上限時會禮貌地拒絕連線，不會讓伺服器垮掉。這些限制在步驟 2 時才提高，不要更早。

**我們如何察覺。** `/health` 會顯示目前有多少房間和玩家，Render 的控制台顯示 CPU 和流量，Supabase 的控制台顯示大小和緩慢的呼叫。每週看一次。步驟 2 時再加上警報。

**未採納的方案。** 一開始就用 Kubernetes、微服務、Redis 和多個區域：每一樣都要照看和付費，而且對三十名玩家毫無幫助。

**代價。** 在步驟 4 之前，每次部署或當機都會中斷所有進行中的比賽。在步驟 2 之前，伺服器在 15 分鐘沒有活動後就會休眠，因此自 2026 年 12 月 27 日起，我們 Supabase 專案中的一個 `pg_cron` 工作（`keep-race-server-awake`）每十分鐘呼叫一次 `/health`。一個服務整個月保持喚醒，會用掉 Render 工作區 750 個免費小時中的約 744 個，因此那裡容不下第二個免費服務。要停止它：`select cron.unschedule('keep-race-server-awake');`。它不是遷移檔，因為它屬於我們的伺服器，不屬於遊戲。
