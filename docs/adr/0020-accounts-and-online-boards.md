# ADR 20: Linking an account, and boards by region

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants a leaderboard by region, with the region taken from the address the first time and changeable, and progress that is saved online through Google or a code. Playing alone must not depend on any of it.

**Decision.**
- **The browser stays in charge.** Progress lives in localStorage as before. A linked player's copy is sent after five quiet seconds, never during a run, at once when the page is left with something unsent, and again when the game opens. The call can be repeated safely, so nothing queues up: whatever did not arrive goes along the next time.
- **Nobody is linked by surprise.** Joining the board, linking Google or asking for a transfer code creates the player on the server, and the game says first what becomes public.
- **What is saved.** Everything in the profile: items, costumes, yen, challenges, gacha count, records. Next to it the best score and the best time of each mountain, which the boards are made of.
- **Region.** A small function next to the game on Vercel returns the country it sees behind the address. The race server is no good for this, it may be asleep. Only the country is kept, never the address. Without an answer the language decides. The player can change it or hide it.
- **One device at a time.** The device holds a random token, the database its hash. Taking the progress over with a code or with Google gives the new device a new token, and the old one is told that its progress has moved.
- **Transfer code.** Twelve random letters, stored as a hash, good for one use. The game shows both saves before it replaces one.
- **One race at a time.** A linked player shows the token to the race server in the first message, not in the address, which ends up in logs. The server asks the database whose it is and gives an account one seat. A second device is refused, the same device replaces its own seat, because its line may have broken. When the database does not answer, the player gets in as a guest. Somebody who logs out can race as a guest next to their account: a guest has nothing to tell them by.
- **Google.** The game asks for nothing but the account number (`openid`), no name and no email, and the server stores only its hash. The login comes back in the address of the page, is accepted only with the state this browser made up (kept in localStorage, because phones may come back in a new tab; without it the game says what to do), and the server checks Google's signature.

```
Game                         Race server                    Supabase
 |-- join: name, region ------>|-- new player, hash(token) -->|
 |<-- token -------------------|                              |
 |-- progress, best results -->|-- only better ones count --->|
 |-- give me a code ---------->|-- hash(code) --------------->|
 other device
 |-- code, or Google login --->|-- whose is it? ------------->|
 |<-- both saves side by side -|<-- name, region, progress ---|
 |-- take it ----------------->|-- new token, old one ends -->|
```

**Rejected.** Supabase Auth: it brings a client library and sessions for one button. Replaying runs on the server to check them: the arithmetic differs between browsers, so honest runs would fail.

**Cost.** The boards believe the game within limits (nobody is faster than 60 m/s), so a determined cheater can get on. Two devices cannot play the same progress side by side. Google login works only on the live address, the one its client is registered for. On PlayerTwo the game runs in a frame, which Google refuses, so the login opens in a window of its own and `login.html` on the live address hands it back to the game. An empty `GOOGLE_CLIENT` in `packages/sim/src/wire.ts` hides it.

---

<a id="ja"></a>

# ADR 20: アカウント連携と地域別のランキング

**背景：** Ariefは、地域別のランキングと、Googleまたはコードを使った進行状況のオンライン保存を求めている。地域は初回に接続元のアドレスから判断し、後で変更できるようにする。ひとりで遊ぶときは、このどれにも依存してはならない。

**決定：**
- **主導権はブラウザに残す：** 進行状況は、これまでどおりlocalStorageにある。連携したプレイヤーの写しは、変化のない状態が5秒続いた後に送り、滑走中には決して送らない。未送信のものを残してページを離れるときはすぐに送り、次にゲームを開いたときにも送る。この呼び出しは繰り返しても安全なので、待ち行列は要らない。届かなかったものは、次の送信に含まれる。
- **知らないうちに連携されることはない：** ランキングへの参加、Googleとの連携、引き継ぎコードの発行のいずれかで、サーバー上にプレイヤーが作られる。何が公開されるかは、その前にゲームが知らせる。
- **保存するもの：** プロフィールの内容すべて。アイテム、コスチューム、円、チャレンジ、ガチャの回数、記録が含まれる。これとは別に、コースごとの最高得点と最速タイムを保存し、ランキングはこれらから作る。
- **地域：** Vercelでゲームと並んで動く小さな関数が、アドレスから判断した国を返す。レースサーバーは休止している場合があるので、この用途には向かない。残すのは国だけで、アドレスは決して残さない。答えが得られなければ、言語から決める。プレイヤーは地域を変更することも、非表示にすることもできる。
- **一度に1台の端末：** 端末はランダムなトークンを持ち、データベースはそのハッシュを持つ。コードかGoogleで進行状況を引き継ぐと、新しい端末に新しいトークンが渡り、古い端末には進行状況が移ったことが知らされる。
- **引き継ぎコード：** ランダムな英字12文字で、ハッシュとして保存し、一度だけ使える。どちらかのセーブデータを置き換える前に、ゲームは両方を表示する。
- **一度に1つのレース：** 連携したプレイヤーは、最初のメッセージでレースサーバーにトークンを示す。アドレスはログに残るので、そこには入れない。サーバーは、だれのトークンかをデータベースに問い合わせ、1つのアカウントに1つの席を与える。2台目の端末は断る。同じ端末なら、接続が切れただけかもしれないので、自分の席を置き換える。データベースが応答しないときは、ゲストとして入れる。ログアウトした人は、自分のアカウントとは別にゲストとして競走できる。ゲストには、見分ける手がかりが何もないからだ。
- **Google：** ゲームが求めるのはアカウント番号（`openid`）だけで、名前もメールアドレスも求めず、サーバーが保存するのはそのハッシュだけである。ログインの結果はページのアドレスに載って戻り、このブラウザが作ったstateと一致する場合だけ受け入れる。stateをlocalStorageに置くのは、スマートフォンでは新しいタブに戻ることがあるためで、見つからないときはどうすればよいかをゲームが伝える。Googleの署名はサーバーが確認する。

```
ゲーム                            レースサーバー                           Supabase
 |-- 参加：名前、地域 ----------------->|-- 新しいプレイヤー、hash(トークン) ->|
 |<-- トークン -------------------------|                                      |
 |-- 進行状況、自己ベスト ------------->|-- 上回った記録だけを反映 ----------->|
 |-- コードを発行してほしい ----------->|-- hash(コード) --------------------->|
 別の端末
 |-- コード、またはGoogleログイン ----->|-- だれのもの？ --------------------->|
 |<-- 両方のセーブデータを並べて表示 ---|<-- 名前、地域、進行状況 -------------|
 |-- 引き継ぐ ------------------------->|-- 新しいトークン、古いものは無効 --->|
```

**見送った案：** Supabase Auth。ボタン1つのために、クライアントライブラリとセッションを持ち込むことになる。サーバーで滑走を再生して検証する案。ブラウザによって計算結果が異なるので、正直な滑走まで不合格になる。

**代償：** ランキングは、一定の範囲内（60 m/sより速い人はいない）でゲームの申告を信じるので、本気で不正をする人は載ることができる。2台の端末で、同じ進行状況を同時に遊ぶことはできない。Googleログインが動くのは、クライアントを登録した公開中のアドレスだけである。PlayerTwoではゲームがフレームの中で動き、Googleはフレーム内の表示を拒むので、ログインは別のウィンドウで開き、公開中のアドレスの `login.html` がゲームに渡す。`packages/sim/src/wire.ts` の `GOOGLE_CLIENT` を空にすると、非表示になる。

---

<a id="zh-cn"></a>

# ADR 20：绑定账号，以及按地区划分的排行榜

**背景：** Arief 想要按地区划分的排行榜，地区第一次根据网络地址得出，之后可以更改；还希望通过 Google 或转移码在线保存进度。单人游戏不能依赖其中任何一项。

**决策：**
- **仍以浏览器为准：** 进度和以前一样保存在 localStorage 中。已绑定玩家的副本在安静五秒后发送，滑行中绝不发送；离开页面时如果还有未发送的内容会立即发送，再次打开游戏时也会发送。这个调用可以安全地重复，因此不需要排队：没送达的内容下次会一起送去。
- **不会在不知情时绑定：** 加入排行榜、绑定 Google 或申请转移码，都会在服务器上创建玩家，而游戏会先说明哪些内容将会公开。
- **保存什么：** 个人资料中的一切：物品、服装、日元、挑战、扭蛋计数、记录。另外还有每个雪场的最高分和最快时间，排行榜由它们组成。
- **地区：** 与游戏一同部署在 Vercel 上的一个小函数，返回它根据网络地址看到的国家或地区。比赛服务器不适合做这件事，因为它可能处于休眠状态。只保存国家或地区，绝不保存地址。如果没有得到结果，就由语言决定。玩家可以更改或隐藏它。
- **一次只能用一台设备：** 设备持有一个随机令牌，数据库保存它的哈希值。用转移码或 Google 接管进度后，新设备会得到新令牌，旧设备会被告知进度已经转移。
- **转移码：** 十二个随机字母，以哈希值保存，只能使用一次。游戏会先显示两份存档，再替换其中一份。
- **一次只能参加一场比赛：** 已绑定的玩家在第一条消息中向比赛服务器出示令牌，而不是放在网址里，因为网址会进入日志。服务器向数据库查询令牌属于谁，并只给每个账号一个席位。第二台设备会被拒绝，同一台设备则替换自己的席位，因为它的连接可能断过。数据库没有响应时，玩家以访客身份进入。退出登录的人可以在自己的账号之外再以访客身份比赛：没有办法辨认访客是谁。
- **Google：** 游戏只请求账号编号（`openid`），不要名字，也不要邮箱，服务器只保存它的哈希值。登录结果通过页面地址返回，只有带着这个浏览器生成的 state 才会被接受（state 保存在 localStorage 中，因为手机可能会在新标签页中返回；如果没有它，游戏会说明该怎么做），服务器还会检查 Google 的签名。

```
游戏                         比赛服务器                     Supabase
 |-- 加入：名字、地区 -------->|-- 新玩家，哈希（令牌） ----->|
 |<-- 令牌 --------------------|                              |
 |-- 进度、最佳成绩 ---------->|-- 只有更好的才算 ----------->|
 |-- 给我一个转移码 ---------->|-- 哈希（转移码） ----------->|
 另一台设备
 |-- 转移码或 Google 登录 ---->|-- 这是谁的？ --------------->|
 |<-- 两份存档并排显示 --------|<-- 名字、地区、进度 ---------|
 |-- 接管 -------------------->|-- 新令牌，旧令牌失效 ------->|
```

**未采纳的方案：** Supabase Auth：为了一个按钮，要引入客户端库和会话。在服务器上重放滑行来核实：不同浏览器的算术结果有差异，诚实的滑行也会通不过。

**代价：** 排行榜在一定限度内相信游戏（没有人能快过 60 m/s），因此执意作弊的人仍能上榜。两台设备不能同时用同一份进度玩。Google 登录只在正式地址上有效，因为它的客户端是为那个地址注册的。在 PlayerTwo 上，游戏在框架里运行，而 Google 拒绝在框架中显示，所以登录在单独的窗口中打开，再由正式地址上的 `login.html` 交还给游戏。把 `packages/sim/src/wire.ts` 中的 `GOOGLE_CLIENT` 留空，就会隐藏 Google 登录。

---

<a id="zh-hant"></a>

# ADR 20：連結帳號，以及按地區劃分的排行榜

**背景。** Arief 想要按地區劃分的排行榜，地區第一次由位址推測，之後可以更改，並且透過 Google 或代碼在線上儲存進度。獨自遊玩絕不能依賴其中任何一項。

**決策。**
- **仍由瀏覽器作主。** 進度和以前一樣存在 localStorage 中。已連結帳號玩家的副本會在五秒沒有變動後傳送，絕不在滑行期間傳送；離開頁面時如果還有未傳送的內容就立即傳送，遊戲開啟時會再傳送一次。這個呼叫可以安全地重複，所以不會有東西排隊堆積：沒送達的內容下次一併送出。
- **不會有人在不知情的情況下被連結。** 加入排行榜、連結 Google 或要求轉移碼，才會在伺服器上建立玩家，而遊戲會先說明哪些內容會公開。
- **儲存什麼。** 個人資料裡的一切：物品、變裝服、日圓、挑戰、轉蛋計數、紀錄。另外還有每個雪場的最佳分數和最佳時間，排行榜就由這些組成。
- **地區。** 在 Vercel 上與遊戲放在一起的一個小函式，會傳回它從位址看到的國家或地區。比賽伺服器不適合做這件事，因為它可能在休眠。只保留國家或地區，絕不保留位址。沒有得到回應時，依語言決定。玩家可以更改或隱藏它。
- **一次一台裝置。** 裝置持有一個隨機權杖，資料庫存放它的雜湊。用代碼或 Google 接手進度時，新裝置會得到新的權杖，舊裝置則會收到進度已轉移的通知。
- **轉移碼。** 十二個隨機字母，以雜湊形式儲存，只能使用一次。遊戲在取代其中一份存檔之前，會先顯示兩份存檔。
- **一次一場比賽。** 已連結帳號的玩家在第一則訊息中向比賽伺服器出示權杖，不放在網址裡，因為網址會留在記錄檔中。伺服器向資料庫查詢權杖屬於誰，並為每個帳號分配一個席位。第二台裝置會被拒絕，同一台裝置則會取代自己的席位，因為它的連線可能已中斷。資料庫沒有回應時，玩家以訪客身分進入。登出的人可以在自己的帳號之外另以訪客身分比賽：訪客沒有任何可供辨識的東西。
- **Google。** 遊戲只要求帳號編號（`openid`），不要求名字或電子郵件，而伺服器只儲存它的雜湊。登入結果透過頁面網址傳回，只有帶著這個瀏覽器自己產生的 state 才會被接受（存在 localStorage 中，因為手機可能在新分頁中返回；沒有它時，遊戲會告知該怎麼做），並由伺服器檢查 Google 的簽章。

```
遊戲                             比賽伺服器                         Supabase
 |-- 加入：名字、地區 ----------->|-- 新玩家、hash（權杖） --------->|
 |<-- 權杖 -----------------------|                                  |
 |-- 進度、最佳成績 ------------->|-- 只有更好的才算數 ------------->|
 |-- 給我一個轉移碼 ------------->|-- hash（轉移碼） --------------->|
 另一台裝置
 |-- 轉移碼，或 Google 登入 ----->|-- 這是誰的？ ------------------->|
 |<-- 兩份存檔並列 ---------------|<-- 名字、地區、進度 -------------|
 |-- 採用它 --------------------->|-- 新權杖，舊的失效 ------------->|
```

**未採納的方案。** Supabase Auth：為了一個按鈕就帶來一個用戶端函式庫和工作階段。在伺服器上重播滑行過程來檢查：不同瀏覽器的運算結果有差異，所以誠實的成績也會通不過。

**代價。** 排行榜在一定限度內相信遊戲（沒有人比 60 m/s 更快），所以執意作弊的人還是能上榜。兩台裝置不能同時玩同一份進度。Google 登入只在正式網址上有效，也就是用戶端註冊的那個網址。在 PlayerTwo 上，遊戲在框架裡執行，而 Google 拒絕在框架中顯示，所以登入在獨立的視窗中開啟，再由正式網址上的 `login.html` 交還給遊戲。`packages/sim/src/wire.ts` 中的 `GOOGLE_CLIENT` 留空就會隱藏它。
