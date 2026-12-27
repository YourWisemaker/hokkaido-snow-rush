# ADR 18: One repository for game and race server

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Arief wants friends to race each other later. That needs a server, and the server has to know the same hill as the game.

**Decision.**
- Turborepo with npm workspaces: `apps/web`, `apps/server`, `packages/sim`. The simulation already ran without a screen (ADR 2), so it moved as it was. It is used as TypeScript source, with no build step of its own.
- The server is Elysia 2 on Bun. Version 2 is still a release candidate, so its version is pinned exactly.
- Everybody skis on their own machine. A room passes positions on, picks the seed, and keeps the time with its own clock. Rooms live in memory and disappear with the last player.
- Hosting: the game stays on Vercel, the server is on Render in Singapore. `render.yaml` holds its settings; the running service was made by hand with the same ones, so a change there has to be made in the dashboard too. It is replaced only when its own code or the simulation changes, after CI has passed.

**Rejected.** Cloudflare Workers: Elysia calls its support for them experimental and its sockets rely on Bun. The full simulation on the server: honest results, but every turn would wait for the network, and there is nothing to win yet. A database: nothing needs to be kept. When accounts or an online leaderboard come, it will be Supabase.

**Cost.** The server believes the positions it is sent, so results are for fun until it checks them. A deploy ends the races that are on. One instance only, because rooms are in its memory. The free plan sleeps after 15 quiet minutes and takes about a minute to wake.

---

<a id="ja"></a>

# ADR 18: ゲームとレースサーバーを1つのリポジトリに置く

**背景：** Ariefは、いずれ友達同士で競走できるようにしたいと考えている。それにはサーバーが必要で、サーバーはゲームと同じ斜面を知っていなければならない。

**決定：**
- npm workspacesを使ったTurborepoとし、`apps/web`、`apps/server`、`packages/sim` に分ける。シミュレーションはもともと画面なしで動いていたので（ADR 2）、そのまま移した。TypeScriptのソースのまま使い、専用のビルド工程は持たない。
- サーバーはBunで動くElysia 2とする。バージョン2はまだリリース候補なので、バージョンを厳密に固定する。
- 滑りの処理は各自のマシンで行う。ルームは位置を中継し、シード値を選び、自分の時計で計時する。ルームはメモリ上にあり、最後のプレイヤーが抜けると消える。
- ホスティング：ゲームは引き続きVercelに、サーバーはシンガポールのRenderに置く。設定は `render.yaml` にある。稼働中のサービスは同じ設定で手作業で作ったものなので、このファイルを変えたらダッシュボードでも変更する必要がある。サーバーが入れ替わるのは、サーバー自身のコードかシミュレーションが変わったときだけで、CIの成功後に行う。

**見送った案：** Cloudflare Workers。Elysiaは対応を実験的としており、ソケットはBunに依存している。サーバーでシミュレーション全体を動かす案。結果は確かになるが、ターンのたびに通信を待つことになり、まだ勝って得るものもない。データベース。残すべきものがない。アカウントやオンラインランキングを入れるときは、Supabaseを使う。

**代償：** サーバーは送られてきた位置をそのまま信じるので、サーバーが検証するようになるまで、結果はお楽しみにすぎない。デプロイすると、進行中のレースは終わってしまう。ルームがメモリにあるため、インスタンスは1つに限られる。無料プランはアクセスのない状態が15分続くと休止し、起きるまで約1分かかる。

---

<a id="zh-cn"></a>

# ADR 18：游戏和比赛服务器使用同一个仓库

**背景：** Arief 希望以后好友之间可以比赛。这需要一台服务器，而服务器必须和游戏使用同一片山坡。

**决策：**
- 使用 npm workspaces 的 Turborepo：`apps/web`、`apps/server`、`packages/sim`。模拟原本就可以在没有画面的情况下运行（ADR 2），因此原样搬了过去。它直接以 TypeScript 源码的形式使用，没有自己的构建步骤。
- 服务器是运行在 Bun 上的 Elysia 2。版本 2 仍是候选发布版，因此锁定到确切的版本号。
- 每个人都在自己的设备上滑雪。房间负责转发位置、选择种子值，并用自己的时钟计时。房间保存在内存中，最后一名玩家离开后就消失。
- 托管：游戏继续放在 Vercel，服务器在 Render 的新加坡机房。`render.yaml` 保存它的设置；正在运行的服务是用相同设置手动创建的，因此改动也必须在控制台里再做一遍。只有在它自己的代码或模拟有改动、并且 CI 通过后，服务器才会更新。

**未采纳的方案：** Cloudflare Workers：Elysia 称对它的支持仍是实验性的，而且 Elysia 的 WebSocket 依赖 Bun。在服务器上运行完整模拟：结果可信，但每次转向都要等待网络，而且目前还没有什么可赢的。数据库：没有需要保存的东西。等到加入账号或在线排行榜时，将使用 Supabase。

**代价：** 服务器相信收到的位置，因此在它能够检查之前，成绩只供娱乐。部署会中断正在进行的比赛。只能运行一个实例，因为房间在它的内存里。免费方案在 15 分钟没有活动后会休眠，唤醒大约需要一分钟。

---

<a id="zh-hant"></a>

# ADR 18：遊戲與比賽伺服器放在同一個儲存庫

**背景。** Arief 希望之後好友可以互相比賽。這需要伺服器，而伺服器必須認得和遊戲相同的山坡。

**決策。**
- 使用 Turborepo 搭配 npm workspaces：`apps/web`、`apps/server`、`packages/sim`。模擬原本就能在沒有畫面的情況下執行（ADR 2），所以原封不動地搬過去。它直接以 TypeScript 原始碼的形式使用，沒有自己的建置步驟。
- 伺服器是執行在 Bun 上的 Elysia 2。第 2 版仍是候選版，所以版本號完全固定。
- 每個人都在自己的機器上滑雪。房間負責轉送位置、選擇種子值，並用自己的時鐘計時。房間存在記憶體裡，最後一名玩家離開時就消失。
- 代管：遊戲留在 Vercel，伺服器在新加坡的 Render。`render.yaml` 記錄它的設定；執行中的服務是用同樣的設定手動建立的，所以那裡的改動也必須在控制台裡再做一次。只有當它自己的程式碼或模擬有改動，而且 CI 通過後，才會更新伺服器。

**未採納的方案。** Cloudflare Workers：Elysia 稱對它的支援仍屬實驗性質，而它的 socket 依賴 Bun。在伺服器上執行完整模擬：成績會很可靠，但每次轉向都要等待網路，而且目前還沒有什麼可以贏的。資料庫：沒有東西需要保存。等到有帳號或線上排行榜時，會使用 Supabase。

**代價。** 伺服器相信它收到的位置，所以在它開始檢查之前，成績只供娛樂。每次部署都會中斷進行中的比賽。只能有一個執行個體，因為房間在它的記憶體裡。免費方案在 15 分鐘沒有活動後會休眠，喚醒大約需要一分鐘。
