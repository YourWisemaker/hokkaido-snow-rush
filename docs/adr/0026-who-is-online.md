# ADR 26: Who is online

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27.

**Context.** Whoever wants to race needs to know whether anybody is there: which friends, and how many strangers in casual and ranked.

**Decision.**
- **A friend is online while their game is open.** The game of every linked player keeps the chat line open for invitations (ADR 21), so the server knows this already and saves nothing for it.
- **Last online** is the moment the last tab of a player was closed, written into `players.last_login`, which was only written on arrival before. The list says Online, Recently online (under an hour), hours, then days. Offline without a time means that the server does not know.
- **Friends only.** A request that waits for its answer shows no status, or anybody could watch a stranger by asking.
- **Numbers for casual and ranked** are players in the rooms and matches of that kind, and those with its list on screen. An account counts once, and the room counts before the list. `/here` gives two numbers and no names.
- **Asked for every ten seconds** by the screens that show it, and not while the tab is hidden.

```mermaid
sequenceDiagram
  participant A as Aki's game
  participant S as Race server
  participant D as Supabase
  participant B as Beni's game
  B->>S: /chat opens with the game
  S->>D: Beni is here
  B->>S: looks at ranked
  loop every 10 seconds, on screen
    A->>S: /here
    S-->>A: casual 0, ranked 1
    A->>S: /online/friends
    S->>D: friends, and when they were last there
    S-->>A: Beni is online
  end
  B-xS: closes the game
  S->>D: Beni left now
  A->>S: /online/friends
  S-->>A: Beni was there recently
```

**Rejected.**
- Sending every change to every friend at once: needs a list of who watches whom, for ten seconds of difference.
- Counting everybody who has the game open: it promises opponents who are skiing alone.

**Cost.** One short write to the database when somebody leaves. After a crash of the server the time is that of their arrival. A player cannot hide from a friend except by removing them.

---

<a id="ja"></a>

# ADR 26: だれがオンラインか

2026-12-27に決定。

**背景：** 競走したい人は、相手がいるかどうかを知る必要がある。どのフレンドがいるのか、カジュアルとランク戦に知らない人が何人いるのか。

**決定：**
- **ゲームを開いている間、フレンドはオンラインになる：** 連携したプレイヤーのゲームは、招待のためにチャットの接続を開いたままにしている（ADR 21）。サーバーはすでにこれを把握しているので、このために保存するものは何もない。
- **最後にオンラインだった時刻**は、プレイヤーの最後のタブが閉じた瞬間とし、`players.last_login` に書き込む。以前は、来たときにだけ書いていた列である。一覧には「オンライン」、「最近オンライン」（1時間未満）、時間、日数の順に表示する。時刻のないオフラインは、サーバーにもわからないという意味である。
- **フレンドだけに見せる：** 返事を待っている申請には、状態を表示しない。そうしないと、申請するだけで、知らない人の様子をだれでも見張れてしまう。
- **カジュアルとランク戦の人数**は、その種類のルームとマッチにいるプレイヤーと、その一覧を画面に出している人の合計である。1つのアカウントは1回だけ数え、一覧よりルームを優先する。`/here` が返すのは2つの数だけで、名前は含まない。
- **10秒ごとに問い合わせる：** 表示している画面が行い、タブが非表示の間は行わない。

```mermaid
sequenceDiagram
  participant A as Akiのゲーム
  participant S as レースサーバー
  participant D as Supabase
  participant B as Beniのゲーム
  B->>S: ゲームを開くと /chat に接続
  S->>D: Beniが来た
  B->>S: ランク戦を見る
  loop 画面に出ている間、10秒ごと
    A->>S: /here
    S-->>A: カジュアル0、ランク戦1
    A->>S: /online/friends
    S->>D: フレンドと、最後にいた時刻
    S-->>A: Beniはオンライン
  end
  B-xS: ゲームを閉じる
  S->>D: Beniが今抜けた
  A->>S: /online/friends
  S-->>A: Beniは最近までいた
```

**見送った案：**
- 変化があるたびに、すべてのフレンドへすぐに送る案。だれがだれを見ているかの一覧が必要になるが、10秒早くなるだけである。
- ゲームを開いている全員を数える案。ひとりで滑っている人まで、対戦相手として期待させてしまう。

**代償：** だれかが抜けるたびに、データベースへの短い書き込みが1回発生する。サーバーがクラッシュした場合、残る時刻は来たときのものになる。フレンドから隠れるには、その人をフレンドから外すしかない。

---

<a id="zh-cn"></a>

# ADR 26：谁在线

决定于 2026-12-27。

**背景：** 想比赛的人需要知道有没有人在：哪些好友在线，以及休闲和排位中各有多少陌生人。

**决策：**
- **好友的游戏开着就算在线：** 每名已绑定玩家的游戏都会为邀请保持聊天连接（ADR 21），因此服务器早已知道这一点，不必为此保存任何东西。
- **上次在线** 是玩家关闭最后一个标签页的时刻，写入 `players.last_login`，以前这一列只在玩家到来时写入。列表显示 Online（在线）、Recently online（最近在线，一小时以内）、几小时前，然后是几天前。离线但没有时间，表示服务器不知道。
- **只有好友可见：** 等待答复的好友申请不显示状态，否则任何人只要发出申请就能观察陌生人。
- **休闲和排位的人数** 是该类房间和对局中的玩家，加上屏幕上正显示该类列表的玩家。每个账号只算一次，并且房间优先于列表。`/here` 只给出两个数字，不给名字。
- **显示这些信息的画面每十秒查询一次，** 标签页隐藏时不查询。

```mermaid
sequenceDiagram
  participant A as Aki 的游戏
  participant S as 比赛服务器
  participant D as Supabase
  participant B as Beni 的游戏
  B->>S: 打开游戏时连接 /chat
  S->>D: Beni 来了
  B->>S: 查看排位
  loop 在屏幕上显示时，每 10 秒
    A->>S: /here
    S-->>A: 休闲 0，排位 1
    A->>S: /online/friends
    S->>D: 好友，以及他们上次在线的时间
    S-->>A: Beni 在线
  end
  B-xS: 关闭游戏
  S->>D: Beni 刚刚离开
  A->>S: /online/friends
  S-->>A: Beni 最近在线
```

**未采纳的方案：**
- 立即把每次变化发给所有好友：需要一份谁在关注谁的名单，而只换来十秒的差别。
- 统计所有打开游戏的人：会让人以为有对手，而他们其实在独自滑雪。

**代价：** 有人离开时，需要向数据库做一次简短的写入。服务器崩溃后，显示的时间是他们到来的时间。玩家除非删除好友，否则无法对其隐藏在线状态。

---

<a id="zh-hant"></a>

# ADR 26：誰在線上

決定於 2026-12-27。

**背景。** 想要比賽的人需要知道有沒有人在：哪些好友在，以及休閒和排名各有多少陌生人。

**決策。**
- **好友的遊戲開著，就算在線上。** 每名已連結帳號玩家的遊戲都會保持聊天連線，以便接收邀請（ADR 21），所以伺服器原本就知道這件事，不必為此儲存任何東西。
- **上次上線時間**是玩家關閉最後一個分頁的時刻，寫入 `players.last_login`；以前它只在進入時寫入。清單會顯示在線上、最近上線（不到一小時）、幾小時前，然後是幾天前。離線但沒有時間，表示伺服器不知道。
- **僅限好友。** 等待回覆的好友請求不顯示狀態，否則任何人只要送出請求就能監看陌生人。
- **休閒和排名的人數**包括在該類房間和對戰中的玩家，以及畫面上開著該類清單的玩家。一個帳號只算一次，房間優先於清單。`/here` 只提供兩個數字，不提供名字。
- **每十秒查詢一次**，由顯示它的畫面發出，分頁隱藏時不查詢。

```mermaid
sequenceDiagram
  participant A as Aki 的遊戲
  participant S as 比賽伺服器
  participant D as Supabase
  participant B as Beni 的遊戲
  B->>S: 遊戲開啟時一併開啟 /chat
  S->>D: Beni 在這裡
  B->>S: 檢視排名清單
  loop 顯示在畫面上時，每 10 秒
    A->>S: /here
    S-->>A: 休閒 0，排名 1
    A->>S: /online/friends
    S->>D: 好友，以及他們上次上線的時間
    S-->>A: Beni 在線上
  end
  B-xS: 關閉遊戲
  S->>D: Beni 剛剛離開
  A->>S: /online/friends
  S-->>A: Beni 最近在線上
```

**未採納的方案。**
- 每次變化都立即通知每位好友：需要一份誰在關注誰的清單，只為了十秒的差別。
- 計算所有開著遊戲的人：這會讓人期待有對手，但那些人其實在獨自滑雪。

**代價。** 有人離開時，要對資料庫做一次簡短的寫入。伺服器當機後，顯示的時間會是他們進入的時間。玩家無法對好友隱藏，除非移除該好友。
