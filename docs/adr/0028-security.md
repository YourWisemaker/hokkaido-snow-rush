# ADR 28: Attacks and floods

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27, after a review of the website, the race server and the database.

**Context.** The game is public, free and small: one race server with 512 MB and a free database. One script must not be able to stop it for everybody.

**Decision.**
- **The hosts take the big floods.** Vercel and Cloudflare (in front of Render) stop network attacks before they reach us. What we add is against one visitor who sends requests that look normal.
- **Limits for one address**, in `apps/server/src/flood.ts`: 600 requests a minute, 50 open lines each for races and chat, 10 new accounts a minute. They are high because phones of one mobile network share an address. Counted in memory, never stored.
- **Limits for one line:** 40 messages a second in a race, 20 in the chat, 512 bytes each. A line that does not say who it is within 10 seconds is closed. One account has at most 8 chat lines.
- **A request body** has at most 512 KB. Positions in a race have limits, since other games draw them.
- **Reports count by home, not by account.** Three accounts from one address could silence anybody for a day.
- **Names** go through `clean()` on the boards and in the friends list too, as they already did in chat and rooms.
- **The website cannot be put in a frame** on another site, runs only its own scripts and talks only to itself and the race server. The headers are in `vercel.json`. Whoever adds a new host, such as ads, adds it there.

**What was fine.** No SQL is put together from text: every value is an argument of a database function, and only the server's key may call them. The game never writes HTML from text, so there is nothing for XSS or DOM clobbering to hold on to. There are no cookies, so no other site can act for a player. WebSockets check the origin, and tokens are stored as hashes.

**What it costs.** Limits by address do not stop an attack from thousands of addresses. Then Vercel's Attack Challenge Mode helps the website, and a paid plan with Cloudflare rules the server. The best runs are still what the game says they are (see `players.ts`), so a cheater can invent one.

---

<a id="ja"></a>

# ADR 28: 攻撃と大量アクセス

ウェブサイト、レースサーバー、データベースを点検した後、2026-12-27に決定。

**背景：** このゲームは公開され、無料で、規模も小さい。512 MBのレースサーバー1台と無料のデータベースで動いている。1つのスクリプトのせいで、全員が遊べなくなるようなことがあってはならない。

**決定：**
- **大規模な攻撃はホスティング会社が受け止める：** ネットワーク攻撃は、VercelとCloudflare（Renderの前段）が、こちらに届く前に止める。こちらで加えるのは、普通に見えるリクエストを送ってくる個々の訪問者への対策である。
- **1つのアドレスに対する上限**は `apps/server/src/flood.ts` にある。リクエストは1分に600、開いている接続はレースとチャットでそれぞれ50、新規アカウントは1分に10まで。高めにしてあるのは、同じ携帯電話網のスマートフォンがアドレスを共有するためである。メモリ上で数え、決して保存しない。
- **1つの接続に対する上限：** メッセージはレースで1秒に40、チャットで1秒に20、それぞれ512バイトまで。10秒以内に名乗らない接続は閉じる。1つのアカウントが持てるチャットの接続は8本まで。
- **リクエストの本文**は512 KBまで。レース中の位置は、ほかのプレイヤーのゲームが描画するので、値の範囲を制限する。
- **通報はアカウントではなく接続元ごとに数える：** そうしないと、1つのアドレスにある3つのアカウントで、だれでも1日書き込めなくしてしまえる。
- **名前**は、チャットとルームですでにそうしているように、ランキングとフレンドの一覧でも `clean()` を通す。
- **ウェブサイトは、ほかのサイトのフレームに埋め込めない。** 自分自身のスクリプトだけを実行し、自分自身とレースサーバーだけと通信する。ヘッダーは `vercel.json` にある。広告など、新しい外部ホストを加える人は、そこに追加する。

**問題がなかった点：** SQLをテキストからつなぎ合わせて作る箇所はない。値はすべてデータベース関数の引数で、関数を呼べるのはサーバーの鍵だけである。ゲームはテキストからHTMLを書き出さないので、XSSやDOM clobberingの足がかりがない。Cookieを使わないので、ほかのサイトがプレイヤーになりすまして操作することはできない。WebSocketは接続元のオリジンを確認し、トークンはハッシュで保存する。

**代償：** アドレスごとの上限では、何千ものアドレスからの攻撃は止められない。その場合、ウェブサイトにはVercelのAttack Challenge Mode、サーバーには有料プランとCloudflareのルールが役に立つ。最高記録は、今もゲームの申告どおりなので（`players.ts` を参照）、不正をする人は記録をでっち上げられる。

---

<a id="zh-cn"></a>

# ADR 28：攻击和洪泛

决定于 2026-12-27，在审查网站、比赛服务器和数据库之后。

**背景：** 这款游戏公开、免费、规模很小：一台 512 MB 的比赛服务器和一个免费数据库。绝不能让一个脚本就使所有人都玩不了。

**决策：**
- **大规模洪泛由托管商应对：** Vercel 和 Cloudflare（位于 Render 前面）会在网络攻击到达我们之前将其拦下。我们增加的措施针对的是单个访问者，其发送的请求看起来很正常。
- **每个地址的限制** 在 `apps/server/src/flood.ts` 中：每分钟 600 次请求，比赛和聊天各 50 条打开的连接，每分钟 10 个新账号。数值设得较高，是因为同一移动网络的手机会共用一个地址。计数只在内存中，绝不保存。
- **每条连接的限制：** 比赛中每秒 40 条消息，聊天中每秒 20 条，每条 512 字节。10 秒内没有表明身份的连接会被关闭。一个账号最多有 8 条聊天连接。
- **请求正文** 最多 512 KB。比赛中的位置有数值限制，因为其他人的游戏会绘制它们。
- **举报按来源网络计算，而不是按账号：** 否则同一地址的三个账号就能让任何人被禁言一天。
- **名字** 在排行榜和好友列表中也要经过 `clean()`，与聊天和房间中一直以来的做法相同。
- **网站不能被放进其他网站的框架中，** 只运行自己的脚本，只与自身和比赛服务器通信。这些响应头在 `vercel.json` 中。如果要增加新的主机，例如广告，就在那里添加。

**本来就没有问题的地方：** 没有任何 SQL 是用文本拼接出来的：每个值都是数据库函数的参数，而且只有服务器的密钥可以调用这些函数。游戏从不用文本写入 HTML，因此 XSS 或 DOM clobbering 无从下手。没有 cookie，因此其他网站无法冒充玩家操作。WebSocket 会检查来源，令牌以哈希值保存。

**代价：** 按地址限制挡不住来自数千个地址的攻击。届时，Vercel 的 Attack Challenge Mode 可以保护网站，带有 Cloudflare 规则的付费方案可以保护服务器。最佳成绩仍然以游戏上报的为准（见 `players.ts`），因此作弊者可以凭空编造一个。

---

<a id="zh-hant"></a>

# ADR 28：攻擊與洪水流量

決定於 2026-12-27，在審查網站、比賽伺服器和資料庫之後。

**背景。** 這款遊戲公開、免費而且規模小：一台 512 MB 的比賽伺服器和一個免費的資料庫。絕不能讓一支指令稿就使所有人都無法遊玩。

**決策。**
- **大規模洪水流量由代管商承受。** Vercel 和 Cloudflare（位於 Render 前方）會在網路攻擊到達我們之前擋下。我們加上的措施，是針對單一訪客傳送看似正常的請求。
- **單一位址的限制**，在 `apps/server/src/flood.ts` 中：每分鐘 600 個請求，比賽和聊天各 50 條開啟的連線，每分鐘 10 個新帳號。數值設得高，是因為同一個行動網路的手機會共用一個位址。只在記憶體中計數，絕不儲存。
- **單一連線的限制：** 比賽中每秒 40 則訊息，聊天中 20 則，每則 512 位元組。10 秒內沒有表明身分的連線會被關閉。一個帳號最多有 8 條聊天連線。
- **請求主體**最多 512 KB。比賽中的位置有範圍限制，因為其他玩家的遊戲會繪製它們。
- **檢舉按住家網路計算，不按帳號計算。** 否則同一個位址的三個帳號就能讓任何人禁言一天。
- **名字**在排行榜和好友清單中也會經過 `clean()`，和原本在聊天與房間中一樣。
- **其他網站不能把本網站放進框架**，它只執行自己的指令碼，也只和自己以及比賽伺服器通訊。這些標頭在 `vercel.json` 中。要加入新主機（例如廣告）的人，就在那裡加上。

**原本就沒問題的部分。** 沒有任何 SQL 是用文字拼接的：每個值都是資料庫函式的引數，而且只有伺服器的金鑰可以呼叫它們。遊戲從不把文字寫成 HTML，因此 XSS 或 DOM clobbering 無從下手。沒有 Cookie，所以其他網站無法代替玩家操作。WebSocket 會檢查來源，權杖則以雜湊形式儲存。

**它的代價。** 按位址限制擋不住來自數千個位址的攻擊。那時 Vercel 的 Attack Challenge Mode 可以幫助網站，而設有 Cloudflare 規則的付費方案可以幫助伺服器。最佳成績仍然是遊戲說多少就是多少（見 `players.ts`），所以作弊者可以捏造。
