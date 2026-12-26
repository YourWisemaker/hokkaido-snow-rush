# Hokkaido Snow Rush：编程代理指南

[English](AGENTS.md) | [日本語](AGENTS.ja.md) | **简体中文** | [繁體中文](AGENTS.zh-TW.md)

3D 浏览器滑雪游戏。React + TypeScript + Vite + Three.js `WebGPURenderer`，带有 WebGL2 后备。使用 npm workspaces 的 Turborepo：`apps/web` 是游戏，`apps/server` 是比赛服务器，`packages/sim` 是双方共用的规则。单人游戏从不等待服务器。与好友比赛、在线排行榜和绑定账号会用到服务器。范围见 `docs/PRD.md`，改动任何看得见的东西之前先读 `docs/ART.md`，想知道为什么是现在这样则看 `docs/adr/`。

| 要处理的部分 | 还需阅读 |
|---|---|
| 游戏，前端 | `apps/web/AGENTS.md` |
| 比赛服务器、数据库、玩家可能用来作弊的任何东西 | `apps/server/AGENTS.md` |
| 同时涉及两者（新消息、新的保存字段） | 两份都读，并先读 `packages/sim/src/wire.ts` |

## 命令
在根目录下，`npm test`、`npm run typecheck`、`npm run build` 会通过 Turborepo 运行所有工作区，并跳过没有改动的部分。其他命令，以及本文件和 `docs/` 中的所有 `src/`、`tests/`、`scripts/` 和 `tools/` 路径，都相对于 `apps/web`。
- `npx vite --port <port> --strictPort` 开发服务器。在后台运行，用完后按它自己的 pid 停止。端口 5173 属于集成负责人。
- `npx tsc --noEmit` 类型检查（约 1 s）。`npx vitest run` 测试（约 5 s，各文件并行运行）。
- `npm run build` 类型检查并打包生产版本。
- `npm run dev -w server` 在端口 3000 运行比赛服务器，`npm test -w server` 运行它的测试。两者都需要 Bun，版本见 `.bun-version`。
- `node scripts/shot.mjs --port <port> --out shots/x.png --loc hirafu --sec 8` 在真实 GPU 上生成确定性的截图（约 5 s）。参数列在该文件开头：`--cam yaw,pitch,dist,fov`、`--eval`、`--after`、`--menu`、`--ui`、`--mobile`、`--seed`。
- 需要多张截图？用 `&` 和 `wait` 同时运行两到三个，不要更多：这台机器是 8 核 M3、16 GB 内存，与其他代理共用。
- 用无界面的 Blender 制作烘焙素材：`/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/<x>.py`。绝不要使用正在运行的 Blender MCP 连接：那个场景属于用户。

## 结构
| 路径 | 内容 | 
|---|---|
| `packages/sim/src/` | 不含 Three 和 DOM 的游戏本体：地形、世界生成、滑雪物理、布娃娃、计分、雪场及其类型。固定步进 120 Hz。以 `@snow/sim/<file>` 导入。 |
| `packages/sim/src/wire.ts` | 游戏与服务器之间的消息。 |
| `apps/server/src/` | Elysia 2 比赛服务器，见它自己的指南。 |
| `supabase/migrations/` | 数据库，以 SQL 编写。 |
| `src/net/` | 好友比赛、在线排行榜和账号在游戏一侧的部分。 |
| `api/` | 一个 Vercel 函数：访问者所在的国家或地区。 |
| `src/contracts.ts` | 所有共用类型，包括模拟的类型。仅限集成负责人。 |
| `src/render/<area>/index.ts` | 每个部分一个 `VisualFactory`：雪、天空、森林、场景物件、滑雪者、特效。另有 `camera.ts`、`post.ts`、`atmosphere.ts`。 |
| `src/game/engine.ts` | 循环、画面、模块组装、`window.__game` 测试钩子。仅限集成负责人。 |
| `src/state/` | `profile.ts`（localStorage）、`game.ts`（HUD store）。`src/config/` 存放装备、扭蛋和挑战。 |
| `src/audio/`, `src/ui/` | 录制的歌曲和音效，React UI。 |

## 容易踩坑的规则
- 坐标轴：+y 向上，下坡方向是 **-z**，+x 是滑雪者的右侧，`s = -z` 是沿山坡向下的米数。`yaw` + 表示向右，`lean` + 表示向右。
- `terrain.height(x, z)` 是地面高度的唯一依据。绝不要再造第二个高度函数。
- `packages/sim` 不得导入 Three、React 或 DOM。它的 `tsconfig.json` 不认识 DOM，因此大多数疏忽都无法通过类型检查。
- 任何每帧更新的东西都不经过 React state。HUD 读取 `src/state/game.ts`，它每秒写入约 12 次。
- 不要在 `update()` 中分配内存：重复使用向量，对象放进对象池，使用 `InstancedMesh`。在 `dispose()` 中释放一切：每次滑行都会重建模块。
- 暂停或照片模式中 `ctx.dt` 为 0。`ctx.skier` 是插值后的；`ctx.sim.skier` 是原始的。
- 着色器 **只用 TSL**（`three/webgpu`、`three/tsl`）。`ShaderMaterial`、GLSL 和 `onBeforeCompile` 在 WebGPU 上无法工作。请阅读 `node_modules/three/src/nodes` 和 `examples/jsm/tsl` 中已安装的源码，不要凭记忆。
- `ctx.atmos` 存放 TSL uniform 节点：在节点材质中直接使用，在 JS 中写入 `.value`。大气雾来自 `scene.fogNode`，会作用于所有材质。用 `material.fog = false` 可以排除，也可以自己调用 `applyAtmosphere`。
- 一切都必须能在两种后端上运行：先用 `shot.mjs` 检查，再加上 `--webgl` 检查一次。计算着色器没有后备时，要保留 CPU 或顶点路径。
- 山坡没有尽头，也从不重置原点（ADR 3）。顶点数据要保持在区块组的局部坐标中，传给着色器噪声的世界坐标都要做循环处理。
- 障碍物和地标的位置来自 `sim.chunks`。严格按那里的内容绘制：画了树却没有碰撞体，或有碰撞体却什么都没画，都是错误。
- 每次滑行都必需的烘焙模型列在 `src/render/baked.ts` 中，并在游戏开始前获取。绝不要把它们内联到代码里：否则每次更新都会让玩家重新下载。
- 除了通过 `src/net/` 访问比赛服务器，绝不从其他主机加载任何内容。请打包进来，或用代码生成。不添加新的依赖。
- 在 M3 上以 1280x720 高画质运行时的性能预算：60 FPS，绘制调用少于 250 次，包括阴影在内的三角形少于 1.5 M。

## 风格
简单短小的代码。没有用不到的选项。注释只用一行说明为什么。任何地方都不使用长破折号（em dash）。新加入的带分支的逻辑，要在 `tests/` 中写一个小测试。

文档有英语、日语、简体中文和繁体中文（台湾用语）四种语言，修改时四种要一起改：`docs/` 中接在英语下面，README、`CONTRIBUTING.md` 和各个 `AGENTS.md` 则使用单独的文件。以英语版为准。

## 并行工作
只编辑归你负责的路径。在自己的工作树中工作（在其中运行 `npm ci`：链接过来的 `node_modules` 会带入另一份检出的 `@snow/sim`），在那里提交；如果需要别人负责的部分有改动，请报告，不要自行编辑。
