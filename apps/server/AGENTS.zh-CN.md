# 比赛服务器：编程代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | **简体中文** | [繁體中文](AGENTS.zh-Hant.md)

Hokkaido Snow Rush 的后端。运行在 Bun 上的 Elysia 2，一个进程，房间在内存中，成绩和玩家在 Supabase 中。根目录的 `AGENTS.md` 同样适用。流程图在 `docs/adr/` 中：`0019` 与好友比赛，`0020` 账号，`0025` 匹配，`0026` 谁在线，`0027` 聊天。

## 命令
在根目录运行。Bun 的版本见 `.bun-version`。
- `npm run dev -w server` 使用端口 3000。游戏在 5173 上的开发服务器会自动连接它。如果游戏使用其他端口，请用 `ORIGINS=http://localhost:<port>` 启动它。
- `npm test -w server`（约 4 s，其中一场比赛以真实时间运行），`npm run typecheck -w server`。

## 结构
| 路径 | 内容 |
|---|---|
| `src/room.ts` | 一场比赛：大厅、加载、比赛中。不含网络和真实时钟，因此可以由测试驱动。 |
| `src/app.ts` | 路由、房间码、限制、谁可以连接。不含比赛规则。 |
| `src/players.ts` | 在线排行榜、保存的进度、转移码、Google 绑定。 |
| `src/chat.ts` | 世界和地区聊天、举报、邀请。仅限已绑定的玩家。消息在任何人看到之前就已保存。 |
| `src/words.ts` | 一条聊天消息可以包含什么。 |
| `src/flood.ts` | 一个地址和一条连接可以请求多少。 |
| `src/google.ts` | 检查登录是否由 Google 为这款游戏签名。 |
| `src/db.ts` | 调用数据库函数，并查找令牌对应的账号。 |
| `src/save.ts` | 用 `fetch` 把已完成的比赛写入 Supabase。 |
| `src/index.ts` | 读取环境变量并启动。其他地方都不读取环境变量。 |
| `packages/sim/src/wire.ts` | 游戏与服务器之间的所有消息。两边要一起改。 |
| `supabase/migrations/` | 数据库，以 SQL 编写。 |
| `supabase/items.sql` | 写入 `items` 表的游戏物品，由 `gear.ts` 生成。 |

## 什么属于这里
种子值、起跑信号、时间、名次、保存，以及玩家可能用来作弊的任何东西。绘制、输入和物理留在浏览器中：一次往返要 60 ms，而一帧只有 16。

## 容易踩坑的规则
- Elysia 锁定在一个候选发布版。它的网站有一部分描述的是版本 1。请阅读 `node_modules/elysia/dist` 中的类型。
- `beforeHandle` 会在每条 WebSocket 消息时再次运行，`upgrade` 只运行一次。对访问者的检查放在 `upgrade` 中，对房间的检查放在 `open` 中，并使用关闭码。
- 游戏和服务器分别部署，因此有几分钟旧版本会与新版本通信。可以增加消息和可选字段，不要改动已有的内容。
- 任何东西都不得等待数据库。没有 `SUPABASE_URL` 和 `SUPABASE_SECRET_KEY` 时，服务器照常运行比赛，只是什么都不保存。
- 密钥存放在 Render 的环境变量中，本地开发时存放在 `apps/server/.env` 中，git 会忽略该文件。新的设置也要写入 `.env.example`，但不写值。密钥绝不能出现在仓库、浏览器、日志或聊天中。它放在 `apikey` 请求头中，而不是 `Authorization`。
- 每张新表：启用行级安全，不给 `anon` 和 `authenticated` 任何授权，明确授权给 `service_role`。
- Render 的代理不会转发关闭码，浏览器只会在 20 s 后看到连接断开。凡是玩家必须知道的事，都要先以消息的形式发出。
- 玩家离开的消息，代理也会迟十秒才转发，因此游戏会先发送 `bye`。
- 玩家写的所有文字，在其他人看到之前都要经过 `clean()`。
- 对局是带有 `match` 的 `Room`：没有房主，不能用房间码进入，只比一场。席位中的 `home` 是队伍的房间，`app.ts` 中的 `done` 会把所有人带回那里。原因：`docs/adr/0025-matchmaking-and-parties.md`。
- 胜、负和 EXP 只由 `race_ranked` 写入，比特币也由它写入，休闲赛后则由 `race_paid` 写入。`players.save` 中的存档来自浏览器，不能作为任何依据。
- IP 地址只进入 `players.register_ip` 和 `ip_ban_list`，不进入其他任何地方，绝不写入日志。`flood.ts` 在内存中按地址计数，之后就忘掉。地址来自 `address()`：`x-forwarded-for` 可以伪造。
- 要按 UID 封禁某人，在 SQL 编辑器中运行：`insert into ip_ban_list (ip, reason) select register_ip, 'why' from players where uid = 123456789;` 要解除封禁，删除该行即可。同一移动网络上的手机经常共用一个地址，因此请先查看还有谁使用它：`select uid, name from players where register_ip = (select register_ip from players where uid = 123456789);`
- 令牌、转移码和 Google 账号编号只以哈希值的形式进入数据库。
- 新的 SQL 要写成 `supabase/migrations/` 中的新文件：先在本地 Postgres 上试运行，然后在部署需要它的服务器之前，在 SQL 编辑器中运行。PostgREST 按参数名匹配函数。
- 新增或修改物品后：在 `apps/web` 中运行 `npx vitest run tests/items.test.ts -u`，重新生成 `supabase/items.sql`，再在 SQL 编辑器中运行该文件。查看谁拥有什么：`select * from owned_items`。
- 在 Elysia 2 中，schema 放在处理函数之前：`.get(path, schema, handler)`。
- 在路由的 schema 中校验客户端发送的一切，给文本设定最大长度，给数字设定范围。
- 新的 WebSocket 路由要用 `flood.ts` 中的 `lines()` 统计连接和消息，与 `/play` 和 `/chat` 一样。设置这些限制的原因：`docs/adr/0028-security.md`。
- 只能运行一个实例，因为房间在内存中。规模不够时怎么做，以及为什么没有队列：`docs/adr/0022-scaling-plan.md`。部署会中断正在进行的比赛。
- `render.yaml` 描述了这个服务，但正在运行的服务是手动创建的：改动要在控制台里再做一遍。
