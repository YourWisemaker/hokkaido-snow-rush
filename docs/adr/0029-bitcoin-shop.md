# ADR 29: The Bitcoin shop

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27. Not built yet.

**Context.** Multiplayer races pay Bitcoin ([ADR 21](0021-chat-friends-and-bitcoin.md)), and nothing can be bought with it. Arief wants exclusive things for it: a premium outfit and a spirit that follows the skier. Yen and everything bought with it live in the save, which a player can edit. That is fine for a game played alone. It is not for something others see and that takes many races to earn.

**Decision.**
- **Two items to start with,** on a Bitcoin shelf of their own in the shop:

| Item | First price | Races to earn it, at 500 to 30 a race |
|---|---|---|
| A premium outfit | 3,000 | 6 to 100 |
| A Guardian Spirit (守り神): a small glowing snow fox behind the shoulder. It leaps when the skier jumps and spins when a trick is landed | 10,000 | 20 to 334 |

- **Looks only.** No speed, no score, no extra heart. Everybody in the lobby and the race sees them.
- **Play money.** Bitcoin is only earned by racing, never sold for real money and never paid out. Prices are fixed and shown before buying. These items are never in the gacha and never cost yen, because children play this game.
- **The server owns the purchase.** A new table `inventory` holds player, item, price paid and date, and each player owns an item once. It holds Bitcoin items only: yen items stay in the save, so the game still works without the server.
- **One step to buy.** The database function `buy_item` locks the player's row, reads the price from `items`, checks the balance, takes the Bitcoin and adds the item, all or nothing. The browser sends which item it wants, never a price. Tapping twice or buying on two devices pays once.
- **Nobody wears what they do not own.** The game asks the server what is owned and never takes it from the save. The race server drops a Bitcoin item from a player's look unless `inventory` has it. While the database does not answer, nothing can be bought and a Bitcoin item is not shown to others.
- **The spirit is a slot of its own,** beside skis, outfit, goggles and hat, and may be empty. Old saves stay valid.
- **A stronger check on races comes first.** Today `move()` in `room.ts` checks only that the whole race was not faster than the best skis allow, so a faked run that takes long enough gets paid. It will also check the way there: how far somebody moved since the last position, and whether they are on the hill. The limits are measured on real runs first, with boost, jumps and a bad connection. An honest player on a slow phone must never be thrown out.

**Order of work.**
1. The check in `move()`, with tests.
2. The SQL, tried on a local Postgres, then run on the live database before the server that needs it.
3. The server: what is owned, buying, and the look of others.
4. The shelf in the shop, the outfit and the fox, on WebGPU and WebGL2 and inside the drawing budget with six foxes in one lobby.
5. Arief sees pictures of both items before anything goes live.
6. Yuki's answer about Bitcoin, the privacy page, the PRD and the four READMEs, in the same release.

**Rejected.**
- Bitcoin items in the save: whoever edits it owns everything.
- Moving yen items to the database too: playing alone would need the server.
- Items that make a skier faster: whoever races most would win most.
- Selling Bitcoin for real money, or a Bitcoin gacha.

**Open.** What the outfit looks like, and whether the prices are right. Both prices are first guesses. They sit in the item list and are easy to change, and whoever already bought keeps the item.

**Cost.** Buying needs a linked account and the server. A player who logs out sees the default look until they link again. One person with two accounts can still trade wins, so the check makes cheating harder and does not end it. There is no refund button: a mistake is put right by hand in the SQL editor.

---

<a id="ja"></a>

# ADR 29: ビットコインショップ

2026-12-27に決定。まだ作っていない。

**背景：** マルチプレイのレースではビットコインがもらえる（[ADR 21](0021-chat-friends-and-bitcoin.md)）が、それで買えるものがない。Ariefは、ビットコインでしか手に入らないものを求めている。特別なウェアと、スキーヤーについてくる精霊である。円と、円で買ったものはすべてセーブデータにあり、プレイヤーはそれを書き換えられる。ひとりで遊ぶ分には問題ない。しかし、ほかの人の目に入り、何度もレースをしてやっと手に入るものでは困る。

**決定：**
- **最初は2つのアイテム：** ショップにビットコイン専用の棚を設ける。

| アイテム | 最初の価格 | 必要なレース数（1レース500〜30枚） |
|---|---|---|
| 特別なウェア | 3,000 | 6〜100 |
| 守り神：肩の後ろに浮かぶ、小さな光る雪ギツネ。スキーヤーがジャンプすると跳び、技を決めるとくるりと回る | 10,000 | 20〜334 |

- **見た目だけ：** 速さもスコアもハートも増えない。ロビーとレースにいる全員に見える。
- **ゲーム内だけのお金：** ビットコインはレースでしか手に入らず、現実のお金で売ることも、現実のお金に換えることも決してない。価格は固定で、買う前に表示する。このゲームは子どもも遊ぶので、これらのアイテムはガチャには決して入れず、円でも売らない。
- **購入の記録はサーバーが持つ：** 新しいテーブル `inventory` に、プレイヤー、アイテム、支払った額、日付を入れる。同じアイテムは1人1つまで。入れるのはビットコインのアイテムだけで、円のアイテムはセーブデータに残す。だからゲームは今までどおりサーバーなしで動く。
- **購入は1つの処理で行う：** データベース関数 `buy_item` が、プレイヤーの行をロックし、`items` から価格を読み、残高を確かめ、ビットコインを引いてアイテムを加える。全部成功するか、何も起きないかのどちらかである。ブラウザが送るのは欲しいアイテムだけで、価格は送らない。2回押しても、2台の端末で買っても、支払いは1回である。
- **持っていないものは身につけられない：** 何を持っているかはサーバーにたずね、セーブデータからは決して読まない。レースサーバーは、`inventory` にないビットコインのアイテムをプレイヤーの見た目から外す。データベースが応答しない間は、購入できず、ビットコインのアイテムはほかの人に表示されない。
- **精霊には専用の枠を設ける：** 板、ウェア、ゴーグル、帽子と並ぶ枠で、空でもよい。古いセーブデータはそのまま使える。
- **先にレースの検査を強くする：** 今の `room.ts` の `move()` が確かめるのは、レース全体が最高の板で出せる速さを超えていないことだけである。そのため、十分に時間をかけた偽の滑走には支払いが行われる。今後は途中も確かめる。前の位置からどれだけ動いたか、コースの斜面の上にいるかである。限度は、ブースト、ジャンプ、悪い回線を含む実際の滑走で先に測って決める。遅いスマートフォンで正直に遊ぶ人を外すことは、決してあってはならない。

**作業の順番：**
1. `move()` の検査とそのテスト。
2. SQL。手元のPostgresで試し、それを必要とするサーバーより先に本番のデータベースで実行する。
3. サーバー：所有しているもの、購入、ほかの人の見た目。
4. ショップの棚、ウェア、キツネ。WebGPUとWebGL2の両方で、ロビーに6匹いても描画の予算に収める。
5. 公開の前に、両方のアイテムの画像をAriefが確認する。
6. ビットコインについてのYukiの答え、プライバシーのページ、PRD、4つのREADMEを、同じリリースで更新する。

**見送った案：**
- ビットコインのアイテムをセーブデータに置く案。書き換えた人がすべてを手に入れてしまう。
- 円のアイテムもデータベースに移す案。ひとりで遊ぶのにもサーバーが必要になる。
- 速くなるアイテム。一番多くレースをした人が一番勝つことになる。
- ビットコインを現実のお金で売る案と、ビットコインのガチャ。

**未定：** ウェアのデザインと、価格が適切かどうか。どちらの価格も最初の見当である。アイテムの一覧にあるので簡単に変えられ、すでに買った人のアイテムはそのまま残る。

**代償：** 購入には、連携したアカウントとサーバーが必要になる。ログアウトした人は、もう一度連携するまで標準の見た目になる。1人で2つのアカウントを使えば勝利を融通することは今もできるので、この検査は不正を難しくするが、なくしはしない。返金ボタンはなく、間違いはSQLエディターで手作業で直す。

---

<a id="zh-cn"></a>

# ADR 29：比特币商店

2026-12-27 决定。尚未开发。

**背景：** 多人比赛会发放比特币（[ADR 21](0021-chat-friends-and-bitcoin.md)），但目前什么也买不到。Arief 想要只能用比特币换取的东西：一套高级服装，以及一只跟随滑雪者的精灵。日元和用日元买到的一切都在存档里，而玩家可以修改存档。单人游戏这样没有问题，但对于别人看得到、又要跑很多场比赛才能得到的东西就不行了。

**决策：**
- **先推出两件物品，** 放在商店里专门的比特币货架上：

| 物品 | 初始价格 | 需要的比赛场数（每场 500 到 30 枚） |
|---|---|---|
| 一套高级服装 | 3,000 | 6 到 100 |
| 守护神（守り神）：漂浮在肩后的发光小雪狐。滑雪者跳跃时它会跃起，成功落地一个动作时它会转圈 | 10,000 | 20 到 334 |

- **只影响外观：** 不加速度，不加分数，也不多给生命。大厅和比赛中的每个人都能看到。
- **只是游戏币：** 比特币只能通过比赛获得，绝不以真钱出售，也绝不兑换成真钱。价格固定，并在购买前显示。因为有孩子玩这款游戏，这些物品绝不会进入扭蛋，也不能用日元购买。
- **购买记录归服务器管：** 新表 `inventory` 保存玩家、物品、支付的价格和日期，每位玩家每件物品只能拥有一次。它只保存比特币物品：日元物品仍留在存档里，因此游戏没有服务器也照样能玩。
- **一步完成购买：** 数据库函数 `buy_item` 锁定玩家所在的行，从 `items` 读取价格，检查余额，扣除比特币并加入物品，要么全部完成，要么什么都不发生。浏览器只发送想要哪件物品，从不发送价格。点两次，或在两台设备上购买，都只付一次。
- **没有拥有就不能穿戴：** 游戏向服务器询问玩家拥有什么，绝不从存档读取。如果 `inventory` 中没有某件比特币物品，比赛服务器就会把它从玩家的外观中去掉。数据库没有响应时无法购买，别人也看不到比特币物品。
- **精灵有自己的栏位，** 与滑雪板、服装、护目镜和帽子并列，可以为空。旧存档仍然有效。
- **先加强比赛检查：** 目前 `room.ts` 中的 `move()` 只检查整场比赛的用时没有超出最好的滑雪板所能达到的极限，因此只要耗时足够长，伪造的滑行也能拿到奖励。以后还会检查途中的情况：与上一个位置相比移动了多远，以及是否在雪坡上。界限要先根据真实滑行测定，包括加速、跳跃和糟糕的网络。使用慢速手机的诚实玩家绝不能被判出局。

**工作顺序：**
1. `move()` 中的检查及其测试。
2. SQL：先在本地 Postgres 上试验，再在需要它的服务器上线之前，在正式数据库中执行。
3. 服务器：拥有的物品、购买，以及其他玩家的外观。
4. 商店货架、服装和雪狐，在 WebGPU 和 WebGL2 上都能运行，即使大厅里有六只雪狐也不超出绘制预算。
5. 上线之前，先让 Arief 看到两件物品的图片。
6. Yuki 关于比特币的回答、隐私页面、PRD 和四份 README，在同一个版本中更新。

**未采纳的方案：**
- 把比特币物品放在存档里：谁修改存档，谁就拥有一切。
- 把日元物品也移到数据库：单人游戏也会需要服务器。
- 让滑雪者更快的物品：比赛最多的人就会赢得最多。
- 用真钱出售比特币，或比特币扭蛋。

**待定：** 服装的样子，以及价格是否合适。两个价格都是初步估计。它们写在物品列表中，很容易修改，已经购买的人会保留物品。

**代价：** 购买需要已绑定的账号和服务器。退出登录的玩家在重新绑定之前只会看到默认外观。一个人拥有两个账号仍然可以互相刷胜场，所以这项检查只会让作弊更难，不能杜绝作弊。没有退款按钮：出错时在 SQL 编辑器中手动更正。

---

<a id="zh-hant"></a>

# ADR 29：比特幣商店

2026-12-27 決定。尚未開發。

**背景。** 多人比賽會發放比特幣（[ADR 21](0021-chat-friends-and-bitcoin.md)），但目前什麼也買不到。Arief 想要只能用比特幣換取的東西：一套高級服裝，以及一隻跟隨滑雪者的精靈。日圓和用日圓買到的一切都在存檔裡，而玩家可以修改存檔。單人遊戲這樣沒有問題，但對於別人看得到、又要跑很多場比賽才能得到的東西就不行了。

**決策。**
- **先推出兩件物品，** 放在商店裡專屬的比特幣貨架上：

| 物品 | 初始價格 | 需要的比賽場數（每場 500 到 30 枚） |
|---|---|---|
| 一套高級服裝 | 3,000 | 6 到 100 |
| 守護神（守り神）：漂浮在肩後的發光小雪狐。滑雪者跳躍時牠會躍起，成功落地一個動作時牠會轉圈 | 10,000 | 20 到 334 |

- **只影響外觀。** 不加速度，不加分數，也不多給生命。大廳和比賽中的每個人都看得到。
- **只是遊戲幣。** 比特幣只能透過比賽獲得，絕不以真錢販售，也絕不兌換成真錢。價格固定，並在購買前顯示。因為有兒童玩這款遊戲，這些物品絕不會放進轉蛋，也不能用日圓購買。
- **購買紀錄由伺服器掌管。** 新資料表 `inventory` 存放玩家、物品、支付的價格和日期，每位玩家每件物品只能擁有一次。它只存放比特幣物品：日圓物品仍留在存檔裡，所以遊戲沒有伺服器也照樣能玩。
- **一步完成購買。** 資料庫函式 `buy_item` 鎖定玩家的資料列，從 `items` 讀取價格，檢查餘額，扣除比特幣並加入物品，要麼全部完成，要麼什麼都不發生。瀏覽器只傳送想要哪件物品，從不傳送價格。點兩次，或在兩台裝置上購買，都只付一次。
- **沒有擁有就不能穿戴。** 遊戲向伺服器詢問玩家擁有什麼，絕不從存檔讀取。如果 `inventory` 裡沒有某件比特幣物品，比賽伺服器就會把它從玩家的外觀中去掉。資料庫沒有回應時無法購買，別人也看不到比特幣物品。
- **精靈有自己的欄位，** 與滑雪板、服裝、護目鏡和帽子並列，可以是空的。舊存檔仍然有效。
- **先加強比賽檢查。** 目前 `room.ts` 裡的 `move()` 只檢查整場比賽沒有快過最好的滑雪板所能達到的極限，因此只要花的時間夠長，偽造的滑行也能拿到獎勵。以後還會檢查途中的情況：與上一個位置相比移動了多遠，以及是否在雪坡上。界限要先根據真實滑行測定，包括加速、跳躍和不良的網路。使用慢速手機的誠實玩家絕不能被判出局。

**工作順序。**
1. `move()` 裡的檢查及其測試。
2. SQL：先在本機 Postgres 上試驗，再於需要它的伺服器上線之前，在正式資料庫執行。
3. 伺服器：擁有的物品、購買，以及其他玩家的外觀。
4. 商店貨架、服裝和雪狐，在 WebGPU 和 WebGL2 上都能運作，即使大廳裡有六隻雪狐也不超出繪製預算。
5. 上線之前，先讓 Arief 看到兩件物品的圖片。
6. Yuki 關於比特幣的回答、隱私權頁面、PRD 和四份 README，在同一個版本中更新。

**未採納的方案。**
- 把比特幣物品放在存檔裡：誰修改存檔，誰就擁有一切。
- 把日圓物品也移到資料庫：單人遊戲也會需要伺服器。
- 讓滑雪者更快的物品：比賽最多的人就會贏得最多。
- 用真錢販售比特幣，或比特幣轉蛋。

**待定。** 服裝的樣子，以及價格是否合適。兩個價格都是初步估計。它們寫在物品清單裡，很容易修改，已經購買的人會保留物品。

**代價。** 購買需要已連結的帳號和伺服器。登出的玩家在重新連結之前只會看到預設外觀。一個人用兩個帳號仍然可以互相送勝場，所以這項檢查只會讓作弊更難，不能杜絕作弊。沒有退款按鈕：出錯時在 SQL 編輯器中手動更正。
