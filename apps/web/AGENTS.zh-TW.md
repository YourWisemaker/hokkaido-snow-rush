# 遊戲：代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | **繁體中文**

前端。根目錄的 `AGENTS.md` 記載圖形、座標軸和效能的規則，這一份則記載與網路有關的部分。後端有自己的指南，在 `apps/server/AGENTS.md`。

- 只有 `src/net/` 會和伺服器通訊：`room.ts` 處理好友比賽，`trail.ts` 讓他們的位置變得平順，`online.ts` 處理排行榜、好友和已連結的進度，`chat.ts` 處理世界和地區聊天，`google.ts` 處理 Google 登入，`notify.ts` 處理系統通知，`server.ts` 處理伺服器位址和喚醒。通訊內容只在 `packages/sim/src/wire.ts` 中描述一次。
- 單人遊戲必須在沒有伺服器時也能運作，絕不等待它。在玩家開啟 Multiplayer 或線上排行榜，或已連結帳號之前，不會有任何連線：連結帳號後，`/chat` 會保持連線以接收邀請。
- localStorage 就是進度本身，伺服器有一份副本。個人資料中的新欄位會自動在線上儲存，但 `parseProfile` 必須接受沒有該欄位的存檔。副本最多可有 60,000 個字元。
- 傳送之前，先說明哪些內容會公開。
- 好友是 `sim.npcs` 中帶有 `rival.friend` 的項目。由 `follow()` 移動它，模擬不會動它。
- `src/game/engine.ts` 中的 `setup.friends` 用來區分與好友的比賽和其他比賽：沒有暫停，沒有重新開始，以伺服器的時鐘為準。
- 大廳是靜止不動的選單場景：`engine.ts` 中的 `api.lobby()`，位置和鏡頭在 `src/game/lobby.ts`，畫面在 `src/ui/Lobby.tsx`。
- 新畫面要在 1280x720、844x390 和 390x844 下檢查。給好友的新功能要有自己的位置，不要擠壓 Start run。
