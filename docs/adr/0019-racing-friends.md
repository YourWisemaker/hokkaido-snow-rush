# ADR 19: Racing friends, and saving the results

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants friends to race each other from the menu, results kept in a database, and single player left as it is.

**Decision.**
- **A door of its own.** One tile, Friends, on the home screen. Nothing talks to the server before a room is opened or joined there, so a run alone works offline as before.
- **The same race.** A friend is a rival whose place comes from the network, so the hill, the arrows, the leaderboard and the results are the ones players know. The game shows friends 120 ms in the past on their own race clock, which hides uneven arrival. Friends pass through each other: at 20 m/s they are metres off by the time they are drawn.
- **Each machine has its own dangers.** Avalanche, Yeti and finds are worked out locally, friends only show their own falls.
- **No pause.** Friends do not wait. Escape asks whether to leave while the skiing goes on, and losing the window's focus stops nothing.
- **Money.** The prize is that of a race alone, whoever else came down. Wins and challenges against rivals do not count friends.
- **Who decides what.** The server picks the seed, gives the start signal, keeps the time, orders the places and saves. The game draws, steers and sends its position.

```
Host              Race server (Elysia, Render)        Friend            Supabase
 |-- open a room ------>|                               |                  |
 |<-- code -------------|                               |                  |
 |   sends the link . . . . . . . . . . . . . . . . . ->|                  |
 |                      |<-------------- join by code --|                  |
 |-- start ------------>|                               |                  |
 |<-- seed -------------|------------------- seed ----->|                  |
 |-- ready (hill built)>|<------- ready (hill built) ---|                  |
 |<-- go, 3 seconds ----|------------- go, 3 seconds -->|                  |
 |<== positions, 15 times a second, both ways =========>|                  |
 |                      |<------------- over the line --|                  |
 |<-- place and time ---|------------ place and time -->|                  |
 |-- over the line ---->|                               |                  |
 |<-- results ----------|------------------ results --->|                  |
 |                      |-- one row a player ----------------------------->|
 |   back to the room: the host can start again         |                  |
```

- **Nobody holds up a race.** The start waits 20 seconds for a slow machine. A race ends when everybody is down or out, a minute after the winner, or after ten minutes.
- **A code outlives a dropped line.** Phones cut the connection while the link is sent in another app. An empty room waits five minutes and the game goes back in by itself.
- **Refusals come as close codes** (4003 busy, 4004 no such room, 4009 full or racing), because a browser hides the HTTP status of a refused WebSocket.

**What is saved.** Table `race_results`: race, mountain, seed, name, place, time. All rows of a race go in one request, after the players have their results, so a slow or missing database delays nobody. Only the server has the key. The table has row level security without policies and no grants for public keys. A race faster than 60 m/s is not saved.

**Rejected.** Browsers writing to Supabase themselves: anybody could write anything. Supabase Realtime for positions: the room needs a referee anyway. A database driver: one `fetch` does it.

**Cost.** The server still believes the positions it gets. If the database is down at the end of a race, that race is not saved. Supabase pauses a free project after a quiet week, and it then has to be resumed by hand.

---

<a id="ja"></a>

# ADR 19: 友達とのレースと、結果の保存

**背景：** Ariefは、メニューから友達同士で競走でき、結果がデータベースに残り、ひとり用のモードは今のまま変わらないことを求めている。

**決定：**
- **専用の入口：** ホーム画面に「フレンド」のタイルを1つ置く。そこでルームを作るか入るかするまで、サーバーとは一切通信しない。ひとりで滑る分には、これまでどおりオフラインで動く。
- **同じレース：** 友達は、位置がネットワークから届くライバルとして扱う。だから斜面、矢印、順位表、結果画面は、プレイヤーが知っているものと同じになる。友達は、友達自身のレース時計で120 ms前の位置に表示する。これで、データの届く間隔のばらつきが目立たなくなる。友達同士はすり抜ける。20 m/sでは、描画された時点で実際の位置と数メートルずれているからだ。
- **危険はマシンごとに別々：** 雪崩、イエティ、落ちているアイテムは各自の端末で計算し、友達について表示するのは本人の転倒だけとする。
- **一時停止なし：** 友達は待ってくれない。Escapeを押すと、滑走を続けたまま、抜けるかどうかを確認する。ウィンドウのフォーカスが外れても、何も止まらない。
- **賞金：** ほかにだれがゴールしていても、ひとりのレースと同じ賞金とする。ライバルを相手にした勝利数やチャレンジには、友達を数えない。
- **だれが何を決めるか：** サーバーはシード値を選び、スタートの合図を出し、計時し、順位を決め、保存する。ゲームは描画し、操作を処理し、自分の位置を送る。

```
ホスト          レースサーバー（Elysia、Render）                 友達              Supabase
 |-- ルームを作る ------------->|                                |                    |
 |<-- コード -------------------|                                |                    |
 |   リンクを送る  . . . . . . . . . . . . . . . . . . . . . . ->|                    |
 |                              |<-- コードで参加 ---------------|                    |
 |-- スタート ----------------->|                                |                    |
 |<-- シード値 -----------------|-- シード値 ------------------->|                    |
 |-- 準備完了（斜面完成） ----->|<-- 準備完了（斜面完成） -------|                    |
 |<-- 合図、3秒後に開始 --------|-- 合図、3秒後に開始 ---------->|                    |
 |<== 位置を1秒に15回、双方向に中継 ============================>|                    |
 |                              |<-- ゴール ---------------------|                    |
 |<-- 順位とタイム -------------|-- 順位とタイム --------------->|                    |
 |-- ゴール ------------------->|                                |                    |
 |<-- 結果 ---------------------|-- 結果 ----------------------->|                    |
 |                              |-- プレイヤーごとに1行 ----------------------------->|
 |   ルームに戻り、ホストは再びスタートできる                    |                    |
```

- **レースを遅らせる人はいない：** 遅いマシンを待つのは、スタート前の20秒までとする。レースは、全員がゴールするか脱落したとき、1位のゴールから1分後、または開始から10分後に終わる。
- **接続が切れてもコードは残る：** スマートフォンでは、別のアプリでリンクを送っている間に接続が切れる。空のルームは5分間待ち、ゲームは自動で戻る。
- **拒否はクローズコードで伝える**（4003 は混雑、4004 は該当するルームなし、4009 は満員またはレース中）。ブラウザは、拒否されたWebSocketのHTTPステータスを見せてくれないからだ。

**保存するもの：** `race_results` テーブルに、レース、コース、シード値、名前、順位、タイムを保存する。1レース分の行は、プレイヤーに結果が届いた後、1回のリクエストでまとめて送る。データベースが遅くても、なくても、だれも待たされない。鍵を持つのはサーバーだけである。テーブルは行レベルセキュリティを有効にし、ポリシーは置かず、公開キーには権限を与えない。60 m/sより速いレースは保存しない。

**見送った案：** ブラウザが直接Supabaseに書き込む案。だれでも何でも書けてしまう。位置の中継にSupabase Realtimeを使う案。どのみちルームには審判が必要になる。データベースドライバー。`fetch` 1回で足りる。

**代償：** サーバーは、届いた位置を今も信じている。レースの終了時にデータベースが落ちていると、そのレースは保存されない。Supabaseは、1週間使われなかった無料プロジェクトを停止するので、その場合は手作業で再開しなければならない。

---

<a id="zh-cn"></a>

# ADR 19：与好友比赛，并保存成绩

**背景：** Arief 希望好友可以从菜单进入比赛，成绩保存在数据库中，而单人游戏保持原样。

**决策：**
- **独立的入口：** 主页上有一个 Friends（好友）方块。在那里创建或加入房间之前，游戏不会与服务器通信，因此单人滑行和以前一样可以离线进行。
- **同样的比赛：** 好友就是位置来自网络的对手，因此山坡、箭头、排名和结算画面都是玩家熟悉的样子。游戏按照好友自己的比赛时钟，显示他们 120 ms 之前的位置，以掩盖数据到达时间的不均匀。好友之间可以互相穿过：以 20 m/s 滑行时，画出来的位置已经和实际位置相差数米。
- **每台设备有自己的危险：** 雪崩、雪怪和道具在本地计算，在你的画面上，好友只会显示他们自己的摔倒。
- **不能暂停：** 好友不会等你。按 Escape 会询问是否离开，同时滑行继续，窗口失去焦点也不会让任何东西停下。
- **奖金：** 无论还有谁一起滑，奖金都与独自比赛相同。战胜对手的胜场和挑战不计入好友。
- **谁决定什么：** 服务器选择种子值、发出起跑信号、计时、排定名次并保存。游戏负责绘制、转向和发送自己的位置。

```
房主                比赛服务器（Elysia，Render）        好友             Supabase
 |-- 创建房间 --------->|                               |                  |
 |<-- 房间码 -----------|                               |                  |
 |   发送链接 . . . . . . . . . . . . . . . . . . . . ->|                  |
 |                      |<-------------- 用房间码加入 --|                  |
 |-- 开始 ------------->|                               |                  |
 |<-- 种子值 -----------|------------------- 种子值 --->|                  |
 |-- 就绪（山坡已生成）>|<------- 就绪（山坡已生成） ---|                  |
 |<-- 3 秒后出发 -------|------------- 3 秒后出发 ----->|                  |
 |<== 位置，每秒 15 次，双向 ==========================>|                  |
 |                      |<------------------- 冲线 -----|                  |
 |<-- 名次和时间 -------|------------ 名次和时间 ------>|                  |
 |-- 冲线 ------------->|                               |                  |
 |<-- 成绩 -------------|---------------------- 成绩 -->|                  |
 |                      |-- 每名玩家一行 --------------------------------->|
 |   回到房间：房主可以再次开始                         |                  |
```

- **谁都不能拖住比赛：** 起跑最多为较慢的设备等待 20 秒。所有人都到达终点或出局后比赛结束，或者在第一名冲线一分钟后，或在十分钟后结束。
- **断线后房间码仍然有效：** 在其他应用中发送链接时，手机会切断连接。空房间会保留五分钟，游戏会自动重新进入。
- **拒绝以关闭码的形式返回**（4003 繁忙、4004 没有这个房间、4009 已满或正在比赛），因为 WebSocket 被拒绝时，浏览器不会给出 HTTP 状态码。

**保存什么：** 表 `race_results`：比赛、雪场、种子值、名字、名次、时间。一场比赛的所有行在玩家收到成绩之后通过一次请求写入，因此数据库变慢或缺失都不会耽误任何人。只有服务器持有密钥。该表启用了行级安全，没有任何策略，也没有给公开密钥任何授权。平均速度超过 60 m/s 的比赛不会保存。

**未采纳的方案：** 浏览器直接写入 Supabase：任何人都能写入任何内容。用 Supabase Realtime 传送位置：房间反正需要裁判。数据库驱动：一次 `fetch` 就够了。

**代价：** 服务器仍然相信收到的位置。如果比赛结束时数据库不可用，那场比赛就不会保存。免费的 Supabase 项目一周没有活动就会暂停，之后必须手动恢复。

---

<a id="zh-hant"></a>

# ADR 19：與好友比賽，並儲存成績

**背景。** Arief 希望好友可以從選單互相比賽、成績存入資料庫，而單人遊戲維持原樣。

**決策。**
- **有自己的入口。** 主畫面上有一個 Friends 方塊。在那裡開啟或加入房間之前，不會和伺服器有任何通訊，所以獨自滑行和以前一樣可以離線進行。
- **同樣的比賽。** 好友就是位置來自網路的對手，所以山坡、箭頭、排名和結算都是玩家熟悉的樣子。遊戲依照好友自己的比賽時鐘，顯示他們 120 ms 之前的狀態，藉此掩蓋不均勻的到達時間。好友之間可以互相穿過：以 20 m/s 的速度，畫出來的時候他們早已在好幾公尺之外。
- **每台機器有自己的危險。** 雪崩、雪怪和道具都在本機計算，好友只會顯示他們自己的摔倒。
- **沒有暫停。** 好友不會等你。按 Esc 會詢問是否離開，但滑行仍在繼續，而視窗失去焦點也不會停止任何東西。
- **獎金。** 獎金和獨自比賽時相同，不管還有誰一起滑下來。針對對手的勝場和挑戰不計入好友。
- **誰決定什麼。** 伺服器選擇種子值、發出起跑訊號、計時、排定名次並儲存。遊戲負責繪製、轉向並傳送自己的位置。

```
房主                     比賽伺服器（Elysia，Render）   好友               Supabase
 |-- 建立房間 ----------->|                              |                  |
 |<-- 房間代碼 -----------|                              |                  |
 |.. 傳送連結 ..........................................>|                  |
 |                        |<-- 用代碼加入 ---------------|                  |
 |-- 開始 --------------->|                              |                  |
 |<-- 種子值 -------------|-- 種子值 ------------------->|                  |
 |-- 就緒（山坡已建好） ->|<-- 就緒（山坡已建好） -------|                  |
 |<-- 出發，3 秒 ---------|-- 出發，3 秒 --------------->|                  |
 |<== 位置，每秒 15 次，雙向 ===========================>|                  |
 |                        |<-- 衝線 ---------------------|                  |
 |<-- 名次和時間 ---------|-- 名次和時間 --------------->|                  |
 |-- 衝線 --------------->|                              |                  |
 |<-- 成績 ---------------|-- 成績 --------------------->|                  |
 |                        |-- 每名玩家一行 -------------------------------->|
 |   回到房間：房主可以再次開始                          |                  |
```

- **沒有人能拖住比賽。** 起跑最多為緩慢的機器等待 20 秒。所有人都到達終點或出局時、獲勝者到達一分鐘後，或比賽滿十分鐘後，比賽就結束。
- **斷線後代碼仍然有效。** 在另一個應用程式裡傳送連結時，手機會切斷連線。空房間會保留五分鐘，遊戲會自動回到房間。
- **拒絕以關閉代碼表示**（4003 忙碌、4004 沒有這個房間、4009 已滿或比賽中），因為瀏覽器會隱藏被拒絕的 WebSocket 的 HTTP 狀態。

**儲存什麼。** 資料表 `race_results`：比賽、雪場、種子值、名字、名次、時間。一場比賽的所有資料列在玩家拿到成績之後以一個請求送出，所以資料庫緩慢或無法使用時，不會耽誤任何人。只有伺服器擁有金鑰。該資料表啟用了資料列層級安全性但沒有政策，也沒有授權給公開金鑰。速度超過 60 m/s 的比賽不儲存。

**未採納的方案。** 讓瀏覽器自己寫入 Supabase：任何人都可以寫入任何東西。用 Supabase Realtime 傳送位置：房間反正需要裁判。資料庫驅動程式：一次 `fetch` 就能做到。

**代價。** 伺服器仍然相信它收到的位置。如果比賽結束時資料庫故障，那場比賽就不會儲存。免費專案安靜一週後會被 Supabase 暫停，之後必須手動恢復。
