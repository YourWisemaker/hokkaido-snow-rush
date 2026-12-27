# 游戏：编程代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | **简体中文** | [繁體中文](AGENTS.zh-Hant.md)

前端。根目录的 `AGENTS.md` 记录图形、坐标轴和性能的规则，本文件记录与网络有关的部分。后端有自己的指南，见 `apps/server/AGENTS.md`。

- 只有 `src/net/` 与服务器通信：`room.ts` 好友比赛，`trail.ts` 平滑好友的位置，`online.ts` 排行榜、好友和已绑定的进度，`chat.ts` 世界和地区聊天，`google.ts` Google 登录，`notify.ts` 系统通知，`server.ts` 服务器的地址和唤醒。通信内容只在一处描述，即 `packages/sim/src/wire.ts`。
- 单人游戏必须在没有服务器时也能运行，并且绝不等待服务器。在玩家打开 Multiplayer 或在线排行榜之前，不会建立任何连接；已绑定账号的除外：这时 `/chat` 会保持打开，以接收邀请。
- 进度以 localStorage 为准，服务器持有副本。个人资料中的新字段会自动在线保存，但 `parseProfile` 必须接受没有该字段的存档。副本最多可以有 60,000 个字符。
- 发送之前，先说明哪些内容会公开。
- 好友是 `sim.npcs` 中带有 `rival.friend` 的一项。由 `follow()` 移动它，模拟不会动它。
- `src/game/engine.ts` 中的 `setup.friends` 用来区分好友比赛和其他比赛：不能暂停，不能重新开始，以服务器的时钟为准。
- 大厅就是静止的菜单场景：`engine.ts` 中的 `api.lobby()`，位置和镜头在 `src/game/lobby.ts`，画面在 `src/ui/Lobby.tsx`。
- 新画面要在 1280x720、844x390 和 390x844 下检查。面向好友的新功能要有自己的位置，不能挤占 Start run（开始滑行）。
