# Hokkaido Snow Rush：代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | **繁體中文**

3D 瀏覽器滑雪遊戲。React + TypeScript + Vite + Three.js `WebGPURenderer`，並使用其 WebGL2 備援。使用 npm workspaces 的 Turborepo：`apps/web` 是遊戲，`apps/server` 是比賽伺服器，`packages/sim` 是兩者共用的規則。單人遊戲絕不等待伺服器。與好友的比賽、線上排行榜和已連結的帳號會使用它。範圍請讀 `docs/PRD.md`，動到任何看得見的東西之前請讀 `docs/ART.md`，事情為什麼是這樣請讀 `docs/adr/`。

| 處理的部分 | 另外要讀 |
|---|---|
| 遊戲、前端 | `apps/web/AGENTS.md` |
| 比賽伺服器、資料庫、任何玩家可能用來作弊的東西 | `apps/server/AGENTS.md` |
| 同時涉及兩者（新訊息、新的儲存欄位） | 兩份都讀，並先讀 `packages/sim/src/wire.ts` |

## 指令
在根目錄執行：`npm test`、`npm run typecheck`、`npm run build` 會透過 Turborepo 執行所有 workspace，並跳過沒有改動的部分。其他指令，以及本檔案和 `docs/` 中的所有 `src/`、`tests/`、`scripts/` 和 `tools/` 路徑，都相對於 `apps/web`。
- `npx vite --port <port> --strictPort` 開發伺服器。在背景執行，完成後用它自己的 pid 停止。連接埠 5173 屬於整合者。
- `npx tsc --noEmit` 類型檢查（約 1 s）。`npx vitest run` 測試（約 5 s，檔案平行執行）。
- `npm run build` 類型檢查加上正式版打包。
- `npm run dev -w server` 在連接埠 3000 執行比賽伺服器，`npm test -w server` 執行它的測試。兩者都需要 Bun，版本見 `.bun-version`。
- `node scripts/shot.mjs --port <port> --out shots/x.png --loc hirafu --sec 8` 在真實 GPU 上產生結果固定的螢幕截圖（約 5 s）。參數列在該檔案的開頭：`--cam yaw,pitch,dist,fov`、`--eval`、`--after`、`--menu`、`--ui`、`--mobile`、`--seed`。
- 需要多張截圖？用 `&` 和 `wait` 一次執行兩到三個，不要更多：這台機器是 8 核心的 M3，有 16 GB，與其他代理共用。
- 用於烘焙素材的無介面 Blender：`/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/<x>.py`。絕不使用即時的 Blender MCP 連線：那個場景屬於使用者。

## 地圖
| 路徑 | 內容 | 
|---|---|
| `packages/sim/src/` | 不含 Three 也不含 DOM 的遊戲本體：地形、世界產生、滑雪物理、布娃娃、計分、各雪場及其類型。120 Hz 固定步長。以 `@snow/sim/<file>` 匯入。 |
| `packages/sim/src/wire.ts` | 遊戲與伺服器之間的訊息。 |
| `apps/server/src/` | Elysia 2 比賽伺服器，見它自己的指南。 |
| `supabase/migrations/` | 資料庫（SQL）。 |
| `src/net/` | 好友比賽、線上排行榜和帳號在遊戲端的部分。 |
| `api/` | 一個 Vercel 函式：訪客所在的國家或地區。 |
| `src/contracts.ts` | 所有共用類型，包括模擬的類型。僅限整合者。 |
| `src/render/<area>/index.ts` | 各有一個 `VisualFactory`：snow、sky、forest、props、skier、fx。另有 `camera.ts`、`post.ts`、`atmosphere.ts`。 |
| `src/game/engine.ts` | 迴圈、畫面、模組串接、`window.__game` 測試掛鉤。僅限整合者。 |
| `src/state/` | `profile.ts`（localStorage）、`game.ts`（HUD store）。`src/config/` 存放裝備、轉蛋、挑戰。 |
| `src/audio/`、`src/ui/` | 錄製的歌曲和音效、React 介面。 |

## 容易踩雷的規則
- 座標軸：+y 向上，下坡方向是 **-z**，+x 是滑雪者的右側，`s = -z` 是沿山坡往下的公尺數。`yaw` 的 + 是向右，`lean` 的 + 是向右。
- `terrain.height(x, z)` 是地面高度的唯一依據。絕不另外發明第二個高度函式。
- `packages/sim` 不得匯入 Three、React 或 DOM。它的 `tsconfig.json` 不認得 DOM，所以大多數疏失都會讓類型檢查失敗。
- 任何每幀更新的東西都不經過 React 狀態。HUD 讀取 `src/state/game.ts`，它每秒大約寫入 12 次。
- 不要在 `update()` 中配置記憶體：重複使用向量、使用物件池、使用 `InstancedMesh`。在 `dispose()` 中釋放一切：每次滑行都會重建模組。
- 暫停或拍照模式時，`ctx.dt` 為 0。`ctx.skier` 是內插後的值；`ctx.sim.skier` 是原始值。
- 著色器**只用 TSL**（`three/webgpu`、`three/tsl`）。`ShaderMaterial`、GLSL 和 `onBeforeCompile` 在 WebGPU 上無法使用。請閱讀 `node_modules/three/src/nodes` 和 `examples/jsm/tsl` 中已安裝的原始碼，不要憑記憶。
- `ctx.atmos` 存放 TSL uniform 節點：在節點材質中直接使用，從 JS 則寫入 `.value`。大氣霧來自 `scene.fogNode`，會影響每個材質。用 `material.fog = false` 可以排除，或自行呼叫 `applyAtmosphere`。
- 一切都必須能在兩種後端上執行：用 `shot.mjs` 檢查，再加上 `--webgl` 檢查一次。運算著色器沒有備援的地方，請保留 CPU 或頂點路徑。
- 山坡是無盡的，而且從不重設原點（ADR 3）。頂點資料要保持在區塊群組的局部座標中，送進著色器雜訊的任何世界座標都要做循環包覆。
- 障礙物和地標的位置來自 `sim.chunks`。那裡有什麼就畫什麼：畫出來卻沒有碰撞體的樹，或有碰撞體卻沒有畫出任何東西，都是錯誤。
- 每次滑行必定需要的烘焙模型列在 `src/render/baked.ts` 中，並在遊戲開始前擷取。絕不把它們內嵌在程式碼裡：否則每次更新都會讓玩家重新下載。
- 除了透過 `src/net/` 連到比賽伺服器之外，絕不從其他主機載入任何東西。請打包進來或用程式產生。不新增相依套件。
- 在 M3 上以 1280x720 高畫質執行時的效能預算：60 FPS，少於 250 次繪製呼叫，含陰影少於 1.5 M 個三角形。

## 風格
簡單、短小的程式碼。沒有用不到的選項。註解用一行說明原因。任何地方都不使用長破折號。新增帶有分支的邏輯時，在 `tests/` 中加一個小測試。

文件有英文、日文、簡體中文和繁體中文（台灣用語）四種語言，修改時四種要一起改：`docs/` 中接在英文下方，README、`CONTRIBUTING.md` 和各個 `AGENTS.md` 則使用單獨的檔案。以英文版為準。

## 平行工作
只編輯你負責的路徑。在自己的 worktree 中工作（在其中執行 `npm ci`：用連結的 `node_modules` 會帶入另一個工作目錄的 `@snow/sim`），在那裡提交，需要別人負責的區域有所改動時就回報，不要自行編輯。
