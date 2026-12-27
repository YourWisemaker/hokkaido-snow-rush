# ADR 21: Chat, friends and Bitcoin

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants chat for the world, a region and a room, friends by UID, a currency that only multiplayer wins pay, and a ranking. Children play this game, and nobody watches the chat all day.

**Decision.**
- **Two lines.** Room chat goes along the race connection, and shows in the lobby. World and region chat has a connection of its own (`/chat`), for linked players, open as long as the game is, so that an invitation finds them on any screen. Invitations to a hidden tab go through a small service worker, which caches nothing. With the game closed nothing arrives: that needs push keys and a stored address for every device.
- **Private lines between friends only.** Both must have said yes. Until v0.1.48 both also had to be in the game, see [ADR 27](0027-saved-chat.md). They can be reported like any other.
- **Lines lived in memory** until v0.1.48. Now they are saved, see [ADR 27](0027-saved-chat.md).
- **Safety without a moderator.** Links, addresses and phone numbers are refused, swear words starred out. A player can block somebody on their own device and report a line. Three different players reporting within a day silence somebody for a day. The server stores the line it remembers, not the one the report claims.
- **Public and private rooms.** A room is public unless its host says otherwise, and `/rooms` lists it with name, host, mountain and head count while it has a free place. A private one is never in the list. Strangers can meet in a public room, so names and room names go through the same filter as chat, and a player can hide or report what somebody in the room writes. The host can remove a player before a race, never during one, or a host about to lose would.
- **UID.** Nine random digits, public. It finds a player and proves nothing: the token does that.
- **Bitcoin and wins are the server's.** Yen live in the save, which the browser writes. Bitcoin is a column that only `race_ranked` and `race_paid` change, by 30 to 500 a race for whoever finishes, so things can be sold for it one day. Races pay and wins count when another linked player was at the start, or two tabs of one person would print money. Whoever is over the line faster than the best skis allow is out.
- **Items stay in the code** (v0.1.67). The game must work without the server, and an item needs its drawing anyway. The `items` table is a copy for looking things up, and the view `owned_items` reads who owns what from the saves. A player can edit a save, so it proves no purchase: things sold for Bitcoin will need a table of their own that only the server writes, see [ADR 29](0029-bitcoin-shop.md).
- **Bans go by address.** `ip_ban_list` holds addresses or whole networks, filled by hand in the SQL editor. The address comes from Cloudflare's header, since anybody can write `x-forwarded-for` themselves. It is compared with where a player comes from and where they registered. It is stored for linked players only, and the privacy page and the link screen say so. A phone network shares one address among many people, so a ban can hit a neighbour, and a VPN gets around the first half of it.

**Rejected.** Supabase Realtime: it needs a key in the browser and policies on every table. Private messages from strangers.

**Cost.** Racing friends needs a linked account since v0.1.42, or reports and removing somebody would not hold: guests cannot be told apart. That costs a step before the first race. Anybody can still make a new account with an empty profile. While the database does not answer, linked players race without their account and cannot be told apart. One person with two accounts can still trade wins. The word list is short and will miss things.

---

<a id="ja"></a>

# ADR 21: チャット、フレンド、ビットコイン

**背景：** Ariefは、世界、地域、ルームのチャット、UIDで追加するフレンド、マルチプレイの勝利でだけ手に入る通貨、そしてランキングを求めている。このゲームは子どもが遊び、チャットを一日中見張る人はいない。

**決定：**
- **2本の接続：** ルームチャットはレース用の接続を通り、ロビーに表示される。世界と地域のチャットには専用の接続（`/chat`）がある。これは連携したプレイヤー用で、ゲームを開いている間はつながったままなので、どの画面にいても招待が届く。非表示のタブへの招待は、小さなサービスワーカーを通して知らせる。このワーカーは何もキャッシュしない。ゲームを閉じていると何も届かない。届けるには、プッシュ用の鍵と、端末ごとの宛先の保存が必要になる。
- **個人メッセージはフレンド同士だけ：** 双方が承認している必要がある。v0.1.48までは双方がゲームを開いている必要もあった。[ADR 27](0027-saved-chat.md)を参照。ほかのメッセージと同じように通報できる。
- **メッセージがメモリ上にあった**のはv0.1.48まで。今は保存している。[ADR 27](0027-saved-chat.md)を参照。
- **モデレーターなしでの安全対策：** リンク、アドレス、電話番号は拒否し、汚い言葉は伏せ字にする。プレイヤーは、自分の端末で相手をブロックし、メッセージを通報できる。1日以内に別々の3人から通報されると、その人は1日書き込めなくなる。サーバーは、通報者が主張する文面ではなく、自分が覚えている文面を保存する。
- **公開ルームと非公開ルーム：** ホストが変えない限り、ルームは公開になる。空きがある間は、`/rooms` の一覧に名前、ホスト、コース、人数が載る。非公開ルームは決して一覧に載らない。公開ルームでは知らない人同士が出会いうるので、プレイヤー名とルーム名にはチャットと同じフィルターをかけ、ルーム内での書き込みを非表示にしたり通報したりできるようにする。ホストがプレイヤーを外せるのはレース前だけで、レース中は決して外せない。そうしないと、負けそうなホストが相手を外してしまう。
- **UID：** ランダムな9桁の数字で、公開される。プレイヤーを見つけるためのもので、本人の証明にはならない。証明するのはトークンである。
- **ビットコインと勝利数はサーバーが持つ：** 円はセーブデータにあり、それを書くのはブラウザである。ビットコインはデータベースの列で、変えられるのは `race_ranked` と `race_paid` だけとし、完走した人に1レースあたり30〜500を与える。だから、いつかこれで物を売ることもできる。レースで支払いがあり勝利が数えられるのは、スタート時に別の連携プレイヤーがいた場合だけである。そうしないと、1人が2つのタブを開くだけで通貨を増やせてしまう。最高の板で出せる速さより早くゴールした人は、対象から外す。
- **アイテムの元はコードに置く（v0.1.67）：** ゲームはサーバーなしでも動く必要があり、アイテムにはどのみち描画のコードが要る。`items` テーブルは調べるための写しで、ビュー `owned_items` は、だれが何を持っているかをセーブデータから読む。セーブデータはプレイヤーが書き換えられるので、購入の証明にはならない。ビットコインで物を売るときは、サーバーだけが書き込む専用のテーブルが必要になる。[ADR 29](0029-bitcoin-shop.md)を参照。
- **アドレス単位の利用禁止：** `ip_ban_list` には、アドレスまたはネットワーク全体を、SQLエディターから手作業で入れる。`x-forwarded-for` はだれでも自分で書けるので、アドレスはCloudflareのヘッダーから取る。これを、プレイヤーの現在の接続元と、登録時の接続元の両方と照合する。保存するのは連携したプレイヤーの分だけで、プライバシーのページと連携画面にそう書いてある。携帯電話の回線では多くの人が1つのアドレスを共有するので、禁止が無関係な人に及ぶこともあり、現在の接続元の照合はVPNで回避できる。

**見送った案：** Supabase Realtime。ブラウザに鍵を置き、すべてのテーブルにポリシーを設定する必要がある。知らない人からの個人メッセージ。

**代償：** v0.1.42から、友達とのレースには連携済みのアカウントが必要になった。ゲストは見分けがつかず、そうしないと通報やルームから外す操作が効かないためだ。その分、最初のレースまでの手順が1つ増える。それでも、空のプロフィールで新しいアカウントを作ることはだれにでもできる。データベースが応答しない間は、連携したプレイヤーもアカウントなしで競走し、見分けがつかない。1人で2つのアカウントを使えば、勝利を融通することは今もできる。禁止語のリストは短く、見落としもある。

---

<a id="zh-cn"></a>

# ADR 21：聊天、好友和比特币

**背景：** Arief 想要世界、地区和房间聊天，通过 UID 添加好友，一种只有赢得多人比赛才能获得的货币，以及排行。玩这款游戏的有孩子，而且没有人整天盯着聊天。

**决策：**
- **两条连接：** 房间聊天走比赛连接，显示在大厅里。世界和地区聊天有自己的连接（`/chat`），仅限已绑定的玩家，游戏打开期间一直保持，这样玩家在任何画面都能收到邀请。如果标签页被隐藏，邀请会经过一个小型 service worker，它不缓存任何内容。游戏关闭后什么都收不到：那需要推送密钥，并为每台设备保存一个地址。
- **私聊仅限好友之间：** 双方都必须同意。在 v0.1.48 之前，双方还必须都在游戏中，见 [ADR 27](0027-saved-chat.md)。私聊消息和其他消息一样可以被举报。
- **在 v0.1.48 之前，消息只存在于内存中。** 现在会保存，见 [ADR 27](0027-saved-chat.md)。
- **没有管理员也能保证安全：** 链接、地址和电话号码会被拒绝，脏话会用星号遮住。玩家可以在自己的设备上屏蔽某人，也可以举报一条消息。一天内有三名不同的玩家举报，被举报的人就会被禁言一天。服务器保存的是自己记住的那条消息，而不是举报中声称的内容。
- **公开房间和私人房间：** 除非房主另行选择，房间都是公开的。只要还有空位，`/rooms` 就会列出它的名字、房主、雪场和人数。私人房间从不出现在列表中。陌生人可能在公开房间相遇，因此玩家名和房间名也要经过与聊天相同的过滤，玩家可以隐藏或举报房间里某人写的内容。房主可以在比赛前移出玩家，但比赛中绝对不行，否则快要输的房主就会这么做。
- **UID：** 九位随机数字，公开。它用来找到玩家，但不能证明任何事：证明身份靠的是令牌。
- **比特币和胜场归服务器管：** 日元在存档中，由浏览器写入。比特币是数据库中的一列，只有 `race_ranked` 和 `race_paid` 可以改动，每场比赛给完成的人 30 到 500 枚，这样将来就可以用它来卖东西。只有起跑时还有另一名已绑定的玩家，比赛才会发放比特币并计入胜场，否则一个人开两个标签页就能印钱。冲线用时短于最好的滑雪板所能达到的极限，就会被判出局。
- **物品仍以代码为准（v0.1.67）：** 游戏必须在没有服务器时也能运行，而且每件物品本来就需要绘制代码。`items` 表是供查询用的副本，视图 `owned_items` 从存档中读取谁拥有什么。玩家可以修改存档，因此它不能证明购买：将来用比特币出售的物品需要一张只有服务器才能写入的专用表，见 [ADR 29](0029-bitcoin-shop.md)。
- **按地址封禁：** `ip_ban_list` 保存单个地址或整个网段，在 SQL 编辑器中手动填写。地址取自 Cloudflare 的请求头，因为任何人都可以自己写 `x-forwarded-for`。它会与玩家当前的来源地址和注册时的地址比较。只为已绑定的玩家保存地址，隐私页面和绑定画面都有说明。手机网络中许多人共用一个地址，因此封禁可能误伤旁人，而使用 VPN 就能绕过前一半检查。

**未采纳的方案：** Supabase Realtime：需要在浏览器中放置密钥，并为每张表设置策略。来自陌生人的私聊。

**代价：** 从 v0.1.42 起，与好友比赛需要绑定账号，否则举报和移出就起不了作用：访客之间无法区分。这让第一次比赛前多了一步。任何人仍然可以用空的个人资料创建新账号。数据库没有响应时，已绑定的玩家会在没有账号的状态下比赛，无法区分。一个人拥有两个账号仍然可以互相刷胜场。敏感词列表很短，会有遗漏。

---

<a id="zh-hant"></a>

# ADR 21：聊天、好友與比特幣

**背景。** Arief 想要世界、地區和房間的聊天、透過 UID 加好友、只有多人勝利才會發放的貨幣，以及排行。玩這款遊戲的有兒童，而且沒有人整天盯著聊天。

**決策。**
- **兩條連線。** 房間聊天走比賽連線，顯示在大廳裡。世界和地區聊天有自己的連線（`/chat`），供已連結帳號的玩家使用，遊戲開著時就一直保持連線，所以無論玩家在哪個畫面都能收到邀請。分頁隱藏時，邀請透過一個小型 service worker 送達，它不快取任何東西。遊戲關閉後什麼都收不到：那需要推播金鑰，並為每台裝置儲存位址。
- **私人訊息僅限好友之間。** 雙方都必須同意。在 v0.1.48 之前，雙方還必須都在遊戲中，見 [ADR 27](0027-saved-chat.md)。私人訊息和其他訊息一樣可以檢舉。
- **在 v0.1.48 之前，訊息只存在記憶體裡。** 現在會儲存，見 [ADR 27](0027-saved-chat.md)。
- **沒有管理員也要安全。** 拒絕連結、地址和電話號碼，髒話以星號遮蔽。玩家可以在自己的裝置上封鎖某人，也可以檢舉訊息。一天內有三名不同玩家檢舉，被檢舉者就會被禁言一天。伺服器儲存的是它自己記得的那則訊息，不是檢舉中聲稱的內容。
- **公開與私人房間。** 除非房主另外設定，否則房間是公開的；只要還有空位，`/rooms` 就會列出它的名稱、房主、雪場和人數。私人房間絕不出現在清單裡。陌生人可以在公開房間相遇，因此玩家名字和房間名稱都經過和聊天相同的過濾，玩家也可以隱藏或檢舉房間裡某人寫的內容。房主可以在比賽開始前移出玩家，但比賽中絕對不行，否則快要輸掉的房主就會這麼做。
- **UID。** 九位隨機數字，公開。它能找到玩家，但不證明任何事：證明身分的是權杖。
- **比特幣和勝場由伺服器掌管。** 日圓在存檔裡，由瀏覽器寫入。比特幣是一個只有 `race_ranked` 和 `race_paid` 會更改的欄位，每場比賽給完成者 30 到 500 枚，這樣將來就可以用它販售東西。只有起跑時還有另一名已連結帳號的玩家，比賽才會發放獎勵並計算勝場，否則同一個人開兩個分頁就能印鈔票。衝線速度超過最好的滑雪板所能達到的極限，就會出局。
- **物品仍以程式碼為準（v0.1.67）。** 遊戲必須在沒有伺服器時也能運作，而且每件物品本來就需要繪製的程式碼。`items` 資料表是供查詢用的副本，檢視 `owned_items` 從存檔中讀取誰擁有什麼。玩家可以修改存檔，因此它不能證明購買：將來用比特幣販售的物品需要一張只有伺服器能寫入的專用資料表，見 [ADR 29](0029-bitcoin-shop.md)。
- **封禁以位址為準。** `ip_ban_list` 存放單一位址或整個網路，在 SQL 編輯器中手動填寫。位址取自 Cloudflare 的標頭，因為任何人都可以自己寫 `x-forwarded-for`。它會和玩家目前的來源位址以及註冊時的位址比對。只儲存已連結帳號玩家的位址，隱私權頁面和連結帳號的畫面都有說明。行動網路會讓許多人共用一個位址，所以封禁可能波及旁人，而 VPN 可以繞過前半部分，也就是對目前來源位址的比對。

**未採納的方案。** Supabase Realtime：它需要在瀏覽器裡放金鑰，並為每個資料表設定政策。陌生人傳來的私人訊息。

**代價。** 自 v0.1.42 起，和好友比賽需要連結帳號，否則檢舉和移出玩家就不會有實際效果：訪客之間無法區分。這使得第一場比賽前多了一個步驟。任何人仍然可以用空白的個人資料建立新帳號。資料庫沒有回應時，已連結帳號的玩家會在不帶帳號的情況下比賽，也就無法區分。一個人用兩個帳號仍然可以互相送勝場。禁用詞清單很短，會有遺漏。
