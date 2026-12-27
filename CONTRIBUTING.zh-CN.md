# 贡献指南

[English](CONTRIBUTING.md) | [日本語](CONTRIBUTING.ja.md) | **简体中文** | [繁體中文](CONTRIBUTING.zh-Hant.md)

感谢你愿意帮忙。讨论、问题和拉取请求请使用英语或日语。

## 去哪里
- **问题或想法：** [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions)。
- **错误：** 创建一个 [Issue](https://github.com/YourWisemaker/hokkaido-snow-rush/issues)，写明雪场、浏览器和显卡。附上截图会很有帮助。
- **小修正：** 直接提交拉取请求即可。
- **新功能、敌人、雪场或服装：** 请先发起讨论，以免做出来的东西不适合这款游戏。

## 准备
需要 Node.js 24。运行比赛服务器的测试还需要 [Bun](https://bun.sh) 1.4。

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

写代码之前请先阅读 [`AGENTS.zh-CN.md`](AGENTS.zh-CN.md)，里面有项目的结构和容易踩坑的规则。`docs/PRD.md` 说明范围，`docs/ART.md` 说明画面风格，`docs/adr/` 记录重大决策的原因（英语下方均有中文译文）。

## 拉取请求
1. 复刻（fork）仓库，并从 `main` 创建分支。
2. 每个拉取请求只做一件事，并尽量保持小巧。
3. 运行 `npm test` 和 `npm run build`。CI 也会运行这两项，必须全部通过。
4. 如果改动影响画面，请附上修改前后的图片，并在 WebGPU 和 WebGL2 上都检查一遍（在游戏地址末尾加上 `?webgl` 即可使用 WebGL2）。
5. 新的游戏规则需要添加测试。规则放在 `packages/sim/` 中，那里不能导入 Three.js、React 或 DOM。
6. 在说明中写清楚改了什么，以及为什么。

维护者会进行审查，可能会请你修改，合并时会把提交压缩为一个（squash）。如果不适合这款游戏，拉取请求可能会被谢绝，但这不是对你工作的评价。

## 代码
- 简单短小胜过花哨。不要加入用不到的选项。
- 未经事先询问，不要添加新的依赖。
- 不从其他主机加载任何内容：请打包进来，或用代码生成。
- 着色器只用 TSL。GLSL 无法在 WebGPU 上运行。
- 保持 60 FPS。不要在每帧循环中分配内存。
- 每件物品、每个挑战和每条消息都要有英语和日语名称。

## 美术、声音和文字
- 只提交你自己制作的内容，或许可证允许在此使用的内容。请在 `docs/CREDITS.md` 中注明来源和许可证。
- 不要使用其他游戏、电影或品牌的角色、标志、音乐或设计。
- 如果是用工具生成的，请在拉取请求中说明。
- 这款游戏适合所有年龄段。Yuki 是一名青少年，画她时必须衣着整齐、形象亲切。
- 请尊重阿伊努文化和日本民间传说，添加之前先核实事实。
- 不加入真实货币、广告或跟踪。

## 友善待人
讨论作品，不要针对个人。不接受骚扰、侮辱和歧视，维护者可以因此删除评论或封锁账号。

## 许可证
你贡献的内容将以本项目的 [MIT 许可证](LICENSE)（[中文参考译文](docs/LICENSE.zh-CN.md)）发布。
