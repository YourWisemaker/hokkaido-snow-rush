# ADR 27: The chat is saved

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27. Replaces "Lines live in memory" and "both must be in the game" in ADR 21.

**Context.** Lines were kept in the memory of the race server: 50 for each hall, gone with every restart, and every release restarts it. A friend who was not in the game could not be written to at all. Arief wants the history kept.

**Decision.**
- **One table, `chat_lines`, in the Postgres we have.** World, region and private lines, told apart by `talk`.
- **Saved first, heard after.** A line that cannot be saved is heard by nobody, and its sender is told. What one player saw is what everybody finds later.
- **Friends can be away.** The line waits, and the game shows a mark on Multiplayer, on Friends and on the friend. What somebody has read is a number in `friends`, so the mark is right on every device and after a restart.
- **The database says who is a friend**, in the same step that saves the line. After removing a friend neither can write to or see the other's lines, and they are back if both say yes again.
- **On opening** the game gets the last 50 lines of World and of the region, and the last 20 with every friend. "Show earlier messages" brings 50 more each time.
- **The newest 1,000 lines of each talk stay.** Without a limit one script could fill the free database.
- **Room chat is not saved.** It belongs to a room, and the room is gone when everybody has left.
- **Deleting the online copy deletes the lines** of that player, everywhere.

```mermaid
sequenceDiagram
  participant A as Aki's game
  participant S as Race server
  participant D as Supabase
  participant B as Beni's game
  A->>S: a line for Beni
  S->>S: too fast, silenced, a link, swear words
  S->>D: chat_save
  D->>D: are they friends? save, keep the newest 1,000
  D-->>S: the number of the line
  S-->>A: the line
  alt Beni is in the game
    S-->>B: the line
  else Beni comes back later
    B->>S: opens the game
    S->>D: the last lines, and which are not read
    S-->>B: lines and unread marks
  end
  B->>S: opens the chat with Aki
  S->>D: chat_read
```

**No queue.** The line is in the table before anybody hears it, so there is nothing to try again later: the table is the queue. A queue comes with messages to a closed game (ADR 22).

**No NoSQL.** It would be a second service to pay for, watch and delete from, and it could not check the friendship or remove the lines of a deleted player in the same step. A chat of this size is a few short rows with one index.

**Cost.** A line waits for the database, a fraction of a second. While the database is down there is no chat. Children's private lines are now stored, so the privacy page and the chat itself say so.

---

<a id="ja"></a>

# ADR 27: チャットを保存する

2026-12-27に決定。ADR 21の「メッセージはメモリ上にある」と「双方がゲームを開いている必要がある」を置き換える。

**背景：** メッセージはレースサーバーのメモリに、チャットごとに50件だけ置かれていた。再起動のたびに消え、リリースのたびに再起動する。ゲームを開いていないフレンドには、まったく書き込めなかった。Ariefは、履歴を残すことを求めている。

**決定：**
- **すでにあるPostgresに、`chat_lines` テーブルを1つ置く：** 世界、地域、個人のメッセージを入れ、`talk` で区別する。
- **先に保存し、後で届ける：** 保存できなかったメッセージはだれにも届かず、送信者にそれを知らせる。だれか1人が見たものは、後で全員が見られるものと同じになる。
- **フレンドは不在でもよい：** メッセージは待っていて、ゲームは「マルチプレイ」、「フレンド」、その相手に印を付ける。だれがどこまで読んだかは `friends` の数値で持つので、どの端末でも、再起動の後でも、印は正しく表示される。
- **だれがフレンドかはデータベースが判断する：** メッセージを保存するのと同じ処理の中で行う。フレンドから外すと、互いに書き込むことも、相手のメッセージを見ることもできなくなる。双方が改めて承認すれば、元に戻る。
- **ゲームを開いたとき**に届くのは、世界と地域の最新50件ずつと、フレンドごとの最新20件である。「以前のメッセージを表示」を押すと、1回につき50件ずつさかのぼる。
- **会話ごとに、新しい1,000件を残す：** 上限がないと、1つのスクリプトが無料のデータベースを埋め尽くせてしまう。
- **ルームチャットは保存しない：** ルームに属するもので、全員が抜ければルームも消える。
- **オンラインの写しを削除すると、そのプレイヤーのメッセージも**すべての場所から削除される。

```mermaid
sequenceDiagram
  participant A as Akiのゲーム
  participant S as レースサーバー
  participant D as Supabase
  participant B as Beniのゲーム
  A->>S: Beniへのメッセージ
  S->>S: 連投、書き込み停止、リンク、汚い言葉を確認
  S->>D: chat_save
  D->>D: フレンドか確認して保存し、新しい1,000件を残す
  D-->>S: メッセージの番号
  S-->>A: メッセージ
  alt Beniがゲーム中
    S-->>B: メッセージ
  else Beniが後で戻る
    B->>S: ゲームを開く
    S->>D: 最新のメッセージと、未読のもの
    S-->>B: メッセージと未読の印
  end
  B->>S: Akiとのチャットを開く
  S->>D: chat_read
```

**キューは使わない：** メッセージはだれかに届く前にテーブルに入っているので、後で再試行するものがない。テーブルがそのままキューの役割を果たす。キューが必要になるのは、閉じているゲームへメッセージを送るようになったときである（ADR 22）。

**NoSQLは使わない：** 費用を払い、監視し、削除もしなければならないサービスが2つになる。しかも、フレンドかどうかの確認や、削除したプレイヤーのメッセージの消去を、同じ処理の中で行えない。この規模のチャットは、短い行とインデックス1つで足りる。

**代償：** メッセージは、データベースを待つ間、1秒の何分の1か遅れる。データベースが落ちている間、チャットは使えない。子どもの個人メッセージも保存されるようになったので、プライバシーのページとチャット自体にそう書いてある。

---

<a id="zh-cn"></a>

# ADR 27：保存聊天

决定于 2026-12-27。取代 ADR 21 中的“消息只存在于内存中”和“双方都必须在游戏中”。

**背景：** 消息原本保存在比赛服务器的内存中：每个聊天厅 50 条，每次重启都会消失，而每次发布都会重启。好友不在游戏中时，根本无法给他写消息。Arief 希望保留历史记录。

**决策：**
- **在现有的 Postgres 中使用一张表 `chat_lines`：** 世界、地区和私聊消息，用 `talk` 区分。
- **先保存，后送达：** 无法保存的消息不会有任何人看到，发送者会收到提示。一名玩家看到过的内容，所有人以后都能找到。
- **好友可以不在：** 消息会等着他，游戏会在 Multiplayer、Friends 和该好友上显示标记。每个人读到哪里，是 `friends` 中的一个数字，因此标记在每台设备上以及重启后都是正确的。
- **由数据库判断谁是好友，** 并且与保存消息在同一步完成。删除好友后，双方都不能给对方写消息，也看不到对方的消息；如果双方重新同意，消息就会恢复。
- **打开时，** 游戏会获取世界和所在地区各最近 50 条消息，以及与每位好友的最近 20 条。“Show earlier messages”（显示更早的消息）每次再加载 50 条。
- **每个对话保留最新的 1,000 条消息：** 如果没有限制，一个脚本就能塞满免费数据库。
- **房间聊天不保存：** 它属于房间，所有人离开后房间就消失了。
- **删除在线副本，会同时删除该玩家的消息，** 所有地方都删。

```mermaid
sequenceDiagram
  participant A as Aki 的游戏
  participant S as 比赛服务器
  participant D as Supabase
  participant B as Beni 的游戏
  A->>S: 给 Beni 的消息
  S->>S: 太快、被禁言、有链接、脏话
  S->>D: chat_save
  D->>D: 他们是好友吗？保存，保留最新的 1,000 条
  D-->>S: 消息编号
  S-->>A: 该消息
  alt Beni 在游戏中
    S-->>B: 该消息
  else Beni 稍后回来
    B->>S: 打开游戏
    S->>D: 最近的消息，以及哪些未读
    S-->>B: 消息和未读标记
  end
  B->>S: 打开与 Aki 的聊天
  S->>D: chat_read
```

**没有队列：** 消息在任何人看到之前就已写入表中，因此以后没有需要重试的东西：这张表就是队列。等到要给已关闭的游戏发消息时，才会引入队列（ADR 22）。

**不用 NoSQL：** 那会是第二个需要付费、看管和删除数据的服务，而且无法在同一步中检查好友关系，或删除被删玩家的消息。这种规模的聊天只是一些带一个索引的短行。

**代价：** 每条消息都要等数据库，时间不到一秒。数据库不可用时就没有聊天。现在会保存孩子们的私聊消息，因此隐私页面和聊天界面本身都有说明。

---

<a id="zh-hant"></a>

# ADR 27：儲存聊天

決定於 2026-12-27。取代 ADR 21 中的「訊息只存在記憶體裡」和「雙方必須都在遊戲中」。

**背景。** 訊息原本保存在比賽伺服器的記憶體裡：每個頻道 50 則，每次重新啟動就消失，而每次發布新版本都會重新啟動。好友如果不在遊戲中，根本無法傳訊息給他。Arief 希望保留歷史紀錄。

**決策。**
- **在我們現有的 Postgres 中使用一個資料表 `chat_lines`。** 存放世界、地區和私人訊息，以 `talk` 區分。
- **先儲存，再送出。** 無法儲存的訊息沒有人會收到，並會告知傳送者。一名玩家看到的內容，就是大家之後能找到的內容。
- **好友可以不在。** 訊息會等著，遊戲會在 Multiplayer、Friends 和該好友上顯示標記。某人讀到哪裡，是 `friends` 中的一個數字，所以標記在每台裝置上以及重新啟動後都正確。
- **由資料庫判斷誰是好友**，和儲存訊息在同一個步驟完成。移除好友後，雙方都不能傳訊息給對方，也看不到對方的訊息；如果雙方再次同意，訊息就會回來。
- **開啟時**，遊戲會取得世界和所在地區的最後 50 則訊息，以及和每位好友的最後 20 則。「Show earlier messages」每次再載入 50 則。
- **每個對話保留最新的 1,000 則訊息。** 沒有限制的話，一支指令稿就能塞滿免費的資料庫。
- **房間聊天不儲存。** 它屬於房間，所有人離開後房間就消失。
- **刪除線上副本時**，會刪除該玩家在所有地方的訊息。

```mermaid
sequenceDiagram
  participant A as Aki 的遊戲
  participant S as 比賽伺服器
  participant D as Supabase
  participant B as Beni 的遊戲
  A->>S: 給 Beni 的訊息
  S->>S: 是否太快、被禁言、含連結、含髒話
  S->>D: chat_save
  D->>D: 他們是好友嗎？儲存，保留最新的 1,000 則
  D-->>S: 訊息編號
  S-->>A: 訊息
  alt Beni 在遊戲中
    S-->>B: 訊息
  else Beni 之後才回來
    B->>S: 開啟遊戲
    S->>D: 最後的訊息，以及哪些尚未讀取
    S-->>B: 訊息和未讀標記
  end
  B->>S: 開啟和 Aki 的聊天
  S->>D: chat_read
```

**沒有佇列。** 訊息在任何人收到之前就已經在資料表裡，所以之後沒有需要重試的東西：資料表就是佇列。等到要傳訊息給已關閉的遊戲時，才會有佇列（ADR 22）。

**不用 NoSQL。** 那會是第二個需要付費、照看、還要從中刪除資料的服務，而且無法在同一個步驟裡檢查好友關係，或移除已刪除玩家的訊息。這種規模的聊天，只是幾筆短短的資料列加上一個索引。

**代價。** 訊息要等待資料庫，不到一秒。資料庫故障期間沒有聊天。兒童的私人訊息現在會被儲存，因此隱私權頁面和聊天畫面本身都有說明。
