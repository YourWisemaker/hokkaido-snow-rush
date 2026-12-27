# 比賽伺服器：代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | **繁體中文**

Hokkaido Snow Rush 的後端。執行在 Bun 上的 Elysia 2，一個處理程序，房間在記憶體裡，成績和玩家在 Supabase 中。根目錄的 `AGENTS.md` 也適用。流程圖在 `docs/adr/` 中：`0019` 與好友比賽，`0020` 帳號，`0025` 配對，`0026` 誰在線上，`0027` 聊天。

## 指令
在根目錄執行。Bun 的版本在 `.bun-version` 中。
- `npm run dev -w server` 在連接埠 3000 執行。5173 上的遊戲開發伺服器會自動連線到它。使用其他連接埠時，以 `ORIGINS=http://localhost:<port>` 啟動。
- `npm test -w server`（約 4 s，其中一場比賽以真實時間進行）、`npm run typecheck -w server`。

## 地圖
| 路徑 | 內容 |
|---|---|
| `src/room.ts` | 一場比賽：大廳、載入、比賽中。沒有網路，也沒有真實時鐘，因此可由測試驅動。 |
| `src/app.ts` | 路由、代碼、限制、誰可以連線。沒有比賽規則。 |
| `src/players.ts` | 線上排行榜、儲存的進度、轉移碼、Google 連結。 |
| `src/chat.ts` | 世界和地區聊天、檢舉、邀請。僅限已連結帳號的玩家。訊息在任何人收到之前就先儲存。 |
| `src/words.ts` | 聊天訊息可以包含什麼。 |
| `src/flood.ts` | 單一位址和單一連線可以要求多少。 |
| `src/google.ts` | 檢查 Google 是否為本遊戲簽署了登入。 |
| `src/db.ts` | 呼叫資料庫函式，並找出權杖所屬的帳號。 |
| `src/save.ts` | 用 `fetch` 把完成的比賽存入 Supabase。 |
| `src/index.ts` | 讀取環境變數並啟動。其他檔案都不讀取環境變數。 |
| `packages/sim/src/wire.ts` | 遊戲與伺服器之間的每則訊息。兩邊要一起修改。 |
| `supabase/migrations/` | 資料庫（SQL）。 |
| `supabase/items.sql` | 寫入 `items` 資料表的遊戲物品，由 `gear.ts` 產生。 |

## 哪些東西屬於這裡
種子值、起跑訊號、時間、名次、儲存，以及任何玩家可能用來作弊的東西。繪製、輸入和物理留在瀏覽器裡：一次往返要 60 ms，而一幀只有 16。

## 容易踩雷的規則
- Elysia 固定在一個候選版。它的網站有一部分描述的是第 1 版。請閱讀 `node_modules/elysia/dist` 中的類型。
- `beforeHandle` 會在每則 WebSocket 訊息時再次執行，`upgrade` 只執行一次。對訪客的檢查放在 `upgrade`，對房間的檢查放在 `open`，並附上關閉代碼。
- 遊戲和伺服器分開部署，所以會有幾分鐘是舊版和新版互相通訊。可以新增訊息和選用欄位，不要更改既有的內容。
- 任何東西都不得等待資料庫。沒有 `SUPABASE_URL` 和 `SUPABASE_SECRET_KEY` 時，伺服器仍可遊玩，但不儲存任何東西。
- 祕密金鑰存放在 Render 的環境變數中，本機開發時則在 git 會忽略的 `apps/server/.env` 中。新設定也要寫進 `.env.example`，但不含它的值。絕不放在儲存庫、瀏覽器、記錄檔或聊天中。它放在 `apikey` 標頭裡，不放在 `Authorization` 裡。
- 每個新資料表：啟用資料列層級安全性，不授權給 `anon` 和 `authenticated`，明確授權給 `service_role`。
- Render 的代理伺服器不會轉送關閉代碼，瀏覽器只會在 20 s 後看到連線中斷。玩家必須知道的事，都要先以訊息送出。
- 代理伺服器也會晚十秒才轉達玩家離開，所以遊戲會先說 `bye`。
- 玩家寫的每段文字，在其他人看到之前都要經過 `clean()`。
- 對戰是帶有 `match` 的 `Room`：沒有房主，任何代碼都打不開它，只比一場。席位中的 `home` 是隊伍的房間，而 `app.ts` 中的 `done` 會把所有人帶回那裡。原因：`docs/adr/0025-matchmaking-and-parties.md`。
- 勝場、負場和 EXP 只由 `race_ranked` 寫入，比特幣由它寫入，休閒比賽後則由 `race_paid` 寫入。`players.save` 中的存檔來自瀏覽器，不能作為任何依據。
- IP 位址只寫入 `players.register_ip` 和 `ip_ban_list`，不寫到其他任何地方，絕不寫入記錄檔。`flood.ts` 在記憶體中按位址計數，之後就忘掉。位址來自 `address()`：`x-forwarded-for` 可以偽造。
- 要用 UID 封禁某人，在 SQL 編輯器中執行：`insert into ip_ban_list (ip, reason) select register_ip, 'why' from players where uid = 123456789;` 要解除時，刪除該資料列。同一個行動網路的手機常共用一個位址，所以先看看還有誰使用它：`select uid, name from players where register_ip = (select register_ip from players where uid = 123456789);`
- 權杖、轉移碼和 Google 帳號編號只以雜湊形式進入資料庫。
- 新的 SQL 是 `supabase/migrations/` 中的新檔案：先在本機 Postgres 上試過，再於部署需要它的伺服器之前，在 SQL 編輯器中執行。PostgREST 依引數名稱比對函式。
- 新增或修改物品後：在 `apps/web` 中執行 `npx vitest run tests/items.test.ts -u`，重新產生 `supabase/items.sql`，再於 SQL 編輯器中執行該檔案。查看誰擁有什麼：`select * from owned_items`。
- 在 Elysia 2 中，結構描述放在處理函式之前：`.get(path, schema, handler)`。
- 用戶端傳送的一切都要在路由的結構描述中驗證，並為文字設定最大長度，為數字設定範圍。
- 新的 WebSocket 路由要用 `flood.ts` 中的 `lines()` 計算連線數和訊息數，和 `/play`、`/chat` 一樣。為什麼設這些限制：`docs/adr/0028-security.md`。
- 只能有一個執行個體，因為房間在記憶體裡。規模不夠時怎麼做，以及為什麼沒有佇列：`docs/adr/0022-scaling-plan.md`。每次部署都會中斷進行中的比賽。
- `render.yaml` 描述這個服務，但執行中的服務是手動建立的：改動要在控制台裡再做一次。
