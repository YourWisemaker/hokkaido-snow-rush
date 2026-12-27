<p align="center"><img src="docs/images/logo.png" alt="北海道 Snow Rush 标志与雪之精灵 Yuki" width="640"></p>

# Hokkaido Snow Rush（北海道雪地狂飙）

[English](README.md) | [日本語](README.ja.md) | **简体中文** | [繁體中文](README.zh-Hant.md)

一款在浏览器里运行的 3D 滑雪游戏。从没有尽头的北海道雪山一路滑下，做出特技动作，收集日元，甩开雪崩、雪怪、棕熊、蓝鬼和踩着滑雪板的幽灵。无需安装，只有和好友比赛时才需要账号。

游戏界面目前为英语和日语，下文保留按钮的英文名称，并附上中文说明。

**[▶ 在浏览器中玩](https://hokkaido-snow-rush.biz.id)**，或用 [Docker](#用-docker-运行) 在自己的电脑上运行，然后打开 http://localhost:8080：

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

<p align="center">
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4"><img src="docs/images/trailer.webp" alt="播放宣传片" width="98%"></a><br>
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4">▶ 观看 49 秒宣传片（有声音）</a>
</p>

<p align="center">
  <img src="docs/images/menu.jpg" alt="有 Yuki 的主菜单" width="49%">
  <img src="docs/images/teine.jpg" alt="札幌手稻上空的极光" width="49%">
  <img src="docs/images/yeti.jpg" alt="与踩着滑雪板的雪怪比赛" width="49%">
  <img src="docs/images/avalanche.jpg" alt="雪崩抛出的巨石" width="49%">
  <img src="docs/images/tomamu.jpg" alt="雾凇森林中的 Tomamu 四座高塔" width="49%">
  <img src="docs/images/kurodake.jpg" alt="层云峡黑岳的陡坡" width="49%">
</p>

## 操作方法
| 按键 | 动作 |
|---|---|
| A / D 或 ← / → | 转向 |
| W 或 ↑ | 下蹲加速 |
| S 或 ↓ | 刹车 |
| 空格 | 按住蓄力，松开起跳 |
| Shift | 加速冲刺，在空中则为抓板 |
| Tab | 显示或隐藏排名（有对手时） |
| Esc | 暂停，可在 How to play（玩法说明）中查看操作 |

在空中，A 和 D 转体，W 和 S 翻腾。

### 手柄操作
<p align="center"><img src="docs/images/gamepad.jpg" alt="玩法说明中的手柄示意图" width="60%"></p>

| 按键 | 雪地上 | 空中 |
|---|---|---|
| 左摇杆或方向键 ← → | 转向 | 转体 |
| RT / R2 或方向键 ↑ | 下蹲加速 | 前空翻 |
| LT / L2 或方向键 ↓ | 刹车 | 后空翻 |
| A / ✕ | 按住后松开即可跳跃 |  |
| X / □ 或 RB / R1 | 加速冲刺 | 抓板 |
| Start / Options | 暂停 |  |
| Back / Create | 显示或隐藏排行榜 |  |

用数据线或蓝牙连接，然后按任意键。在菜单中用摇杆或方向键移动，A 确认，B 返回。

### 手机操作
<p align="center"><img src="docs/images/touch.jpg" alt="触屏操作：左侧是摇杆，右侧是跳跃键，周围是下蹲、冲刺和刹车键" width="80%"></p>

| 触屏 | 在雪面上 | 在空中 |
|---|---|---|
| 在屏幕左侧左右拖动 | 转向 | 转体 |
| **Jump**（跳跃） | 按住直到金色圆环充满，然后松开 | |
| **Tuck**（下蹲） | 按住加速 | 前空翻 |
| **Boost**（冲刺） | 按住使用，圆环显示剩余量 | 抓板 |
| **Brake**（刹车） | 按住减速 | 后空翻 |

起跳后，按钮图标会换成空中动作。菜单里的 How to play 也有同样的按钮，点一下就能看到它的作用。

## 与好友比赛
在主页选择 **Multiplayer（多人游戏）**。2 到 6 人各用自己的电脑或手机，比谁先到终点。进入房间需要用 Google 或转移码绑定账号，这样被举报或被移出的玩家就无法换个身份再进来。

- **休闲或排位：** 每次打开 Multiplayer 时选择，之后只会看到同类的房间和对局，点房间列表上方的 **Change（更改）** 可以重新选择。Casual（休闲）只为娱乐，不影响段位和胜负记录。Ranked（排位）会计入成绩。房间从创建到关闭只属于其中一类，两类各有自己的列表。两种都能获得比特币。
- **Find a match（寻找对局）** 会让你和其他正在寻找对局的玩家一起比赛。凑齐两人后 20 秒自动开始，凑满六人则 4 秒后开始。
- **队伍：** 房间里的人就是你的队伍。房主点击 **Find a match** 后，所有人进入同一场比赛，不会被拆开。比赛结束后，队伍回到自己的房间。
- **公开房间** 会出现在列表里，人人可以加入。新房间默认公开，不另外取名时以房主的名字命名。
- **私人房间** 不在列表里，只能通过房间码、链接或邀请进入。
- **大厅** 里所有人穿着自己的装备并排站立，名字旁有所在地区的旗帜。房间内只显示房间相关内容：聊天、邀请好友、选择雪场和开始比赛。由房主选择雪场并开始，比赛后房间保留，可以再来一局。
- **好友** 通过九位数的 UID 添加。无论对方在游戏的哪个画面，都能收到邀请。好友列表会显示谁在线，以及其他人上次在线的时间，例如“Recently online”（最近在线）、“Last online 3 days ago”（3 天前在线）。只有好友能看到。
- **在线人数：** Casual 和 Ranked 会分别显示在线人数，包括房间里、对局中和正在寻找对局的玩家。
- **比特币** 是本游戏的虚拟货币。完成房间比赛可获得 30、60、120、200、320 或 500 枚，取决于你赢了多少人，数额是对战电脑对手时日元奖金的百分之一。
- **聊天** 分为房间、地区、世界和好友四种。世界、地区和好友聊天会保存（各保留最新的 1,000 条），好友不在时发送的消息，对方回来后就能看到。房间聊天随房间一起消失。不能发送链接和电话号码。任何人都可以被屏蔽或举报，被三人举报的玩家一天内不能在任何聊天和房间中发言。房主可以把玩家移出房间。

想知道更多，可以在 **Ask Yuki（问问 Yuki）** 里问她。

如果比赛服务器处于休眠状态，第一个房间可能需要最多一分钟才能打开。已完成比赛的名字和时间会保存在服务器上。

### 比赛流程
1. 打开 **Multiplayer**，选择 **Casual** 或 **Ranked**，然后点击 **Find a match**、创建房间或加入房间。
2. 寻找到的对局会自动开始。在房间里则由房主选择雪场并点击 **Start race（开始比赛）**。两人即可开始，最多六人。
3. 所有人从同一片山坡滑向约两公里外的终点。每人三颗心，摔倒一次少一颗。
4. 最先冲线的人获胜。其他人还有一分钟时间完成比赛。
5. 结算画面显示名次和比特币，排位赛还会显示 EXP（经验值）。之后所有人回到房间，可以再来一局。

### 段位
<img src="apps/web/src/assets/ranks.webp" width="700" alt="七个段位徽章：雪花、雪兔、狐狸、丹顶鹤、海雕、棕熊、极光">

| 段位 | 雪花 | 雪兔 | 狐狸 | 丹顶鹤 | 海雕 | 棕熊 | 极光 |
|---|---|---|---|---|---|---|---|
| 所需 EXP | 0 | 300 | 600 | 900 | 1,200 | 1,500 | 1,800 |

极光之前的每个段位都分为 III、II、I 三级，每级 100 EXP。只有排位赛计入段位。每场比赛，**身后每有一名玩家得 10 EXP**，**身前每有一名玩家扣 10 EXP**，第一名**再加 10 EXP**：

| 人数 | 第 1 名 | 第 2 名 | 第 3 名 | 第 4 名 | 第 5 名 | 第 6 名 |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- 第一名算胜，其他名次都算负。中途退出或失去所有心，按最后一名计算。
- 已经达到的段位不会掉。输了只会在同一段位内降级。
- 如果没有人完成比赛，成绩不变。
- 徽章、EXP、胜负场数和胜率在个人资料的 **Multiplayer Status（多人战绩）** 中。在房间里点击玩家可以查看对方的战绩，**Ranking（排行）** 可查看世界和所在地区的排名。

这样设计的原因：[ADR 23](docs/adr/0023-ranked-multiplayer.md#zh-cn)

## 排行榜与账号
**Records（记录）** 显示世界和所在地区的最佳成绩。第一次打开游戏时，会根据你的网络地址推测地区，只保存国家或地区，可以在 **Settings（设置）** 中更改或隐藏。更改后，旗帜和排行榜上的成绩也会随之变化。

在 **Settings** 中用 Google 或转移码绑定账号之前，你获得的一切只保存在浏览器里。绑定后，物品、服装、日元、挑战和记录会在游戏过程中自动保存，也可以转移到其他设备。你的名字、地区、最佳成绩、多人段位和胜负场数会显示在排行榜上。Google 账号可以解绑并换成另一个，进度不受影响。**Delete my online copy** 会删除服务器上的全部数据。单人游戏不需要服务器。

没有显卡的电脑会自动切换到最低画质（**Very low**）。加载最多需要约两分钟，画面会有些卡顿。较慢的电脑也可以在 **Settings** 中选择。画面太暗或太亮时，可以在 **Settings** 中调节亮度（Brightness）。

## 雪场
| 雪场 | 特点 |
|---|---|
| 二世古 Grand Hirafu | 晴朗的早晨，压好的雪道，山谷里是小镇，正前方是羊蹄山 |
| 富良野粉雪森林 | 白桦林间的厚厚粉雪 |
| 留寿都大冒险 | 夕阳下又陡又快的山坡 |
| 北海道午夜 | 月光、灯笼和飘落的雪 |
| Tomamu トマム | 阳光下的宽阔雪道，雾凇森林中耸立着四座高塔 |
| 札幌手稻 | 滑过 Grand Hirafu、富良野、留寿都和北海道午夜后解锁。极光、雷雪、幽灵、雪女和森林里的神社 |
| 层云峡黑岳 | 在札幌手稻滑过一次后解锁。又陡又冷清：雪道旁是岩壁，只有一条缆椅，还有暴风雪 |

## 游戏方式
- **Unlimited（无限）：** 能滑多远就滑多远，沿途收集日元。
- **Finish line（终点）：** 全程两公里，没有金币。赢的对手越多，奖金越高，从 ¥3,000 到 ¥50,000。冲刺能量会自动恢复，危险也来得更频繁。
- **每个对手头上都有彩色箭头，** 分绿、蓝、黄、紫、青五色，排名上的名字也用同样的颜色，不会和其他滑雪者混淆。日本对手的名字用日文书写，例如弘樹和隼人，Michael 这样的外国名字仍用字母。偶尔（5% 的概率）其中一个会是 YETI。其他对手的服装是随机的，从普通衣服到 SSR 服装都有。
- **雪场照常开放：** 不管是不是比赛，山上都有男女老少在滑雪。他们没有箭头，对手会绕开他们。
- **对手和你规则相同：** 他们也会捡金币、心、护盾和冲刺，谁先到就是谁的。棕熊、蓝鬼、雪崩和雪人也会攻击他们，Huri 会撞倒任何挡路的人。雪怪和雪女一次只和一个人比赛。
- 两种方式都可以独自滑，也可以与最多五名电脑对手比赛。他们也会摔倒，摔三次就出局。

<p align="center"><img src="docs/images/race.jpg" alt="与五名对手比赛：速度表，以及列有弘樹、翼、圭太、Michael 和隼人的排名" width="80%"></p>

终点模式中最先冲线的人获胜。无限模式中滑行 1,000 m 以上，结束时滑得最远的人获胜。Records 会分别统计两种胜场，并记录最高分、最快时间和滑雪总时长。

雪道上的心、护盾和冲刺能帮到你。Yuki 会在画面角落陪你一起滑，随时和你说话。她也有语音：点击她、打招呼以及滑行中的重要时刻，会说简短的日语。音量随音效设置变化。

<p align="center"><img src="docs/images/yuki-tea.jpg" alt="窗外下着雪，Yuki 在温暖的小屋里捧着一杯热绿茶" width="320"><br><sub>你的向导 Yuki（ユキ），正在喝茶休息</sub></p>

## 敌人
除了只在札幌手稻出没的雪女、只属于层云峡黑岳的暴风雪和两位隐藏首领，其他敌人会在所有雪场出现，每次一种。成功逃脱可以获得额外分数，除雪崩和暴风雪外还会充满冲刺能量。被击中会失去一颗心，有护盾则可以抵挡。

| | 敌人 | 出现时机 | 获胜方法 | 首次获胜奖励 |
|---|---|---|---|---|
| <img src="docs/images/enemy-avalanche.jpg" alt="雪崩抛出的巨石" width="180"> | **雪崩** | 每 1,500 到 2,500 m 轮流出现 | 保持在雪浪前方，绕开巨石 | ¥2,000。一次滑行中两次：防弹护目镜（SR） |
| <img src="docs/images/enemy-storm.jpg" alt="暴风雪中的滑雪者" width="180"> | **暴风雪** 猛吹雪 | 轮流出现，仅限层云峡黑岳 | 几乎看不见前方，阵风会把你推向两侧。迎风倾身，保持速度 | ¥8,000 |
| <img src="docs/images/enemy-yeti.jpg" alt="踩着滑雪板的雪怪" width="180"> | **雪怪** イエティ | 轮流出现 | 30 秒内超过他 | ¥2,000 和 Snow Friends 服装 |
| <img src="docs/images/enemy-bear.jpg" alt="向你扑来的棕熊" width="180"> | **棕熊** 熊 | 轮流出现 | 他先直立起来，然后冲三次。每次都要转向躲开 | ¥4,000 和 Higuma 羆熊帽（SR） |
| <img src="docs/images/enemy-snowmen.jpg" alt="眼睛发光的雪人" width="180"> | **跳跳雪人** 雪だるま | 轮流出现 | 穿过雪人群，一个也不碰到 | ¥5,000 和夜视护目镜（SSR） |
| <img src="docs/images/enemy-oni.jpg" alt="拿着铁棒的蓝鬼" width="180"> | **蓝鬼** 青鬼 | 每 5,000 m，仅限无限模式 | 拿着铁棒冲三次，躲法和棕熊一样 | ¥5,000 和 Boss 眼镜（SR） |
| <img src="docs/images/enemy-onna.jpg" alt="身穿白色和服的幽灵雪女" width="180"> | **雪女** | 轮流出现，仅限札幌手稻 | 30 秒内超过她 | ¥5,000 和夜樱滑雪板 Yozakura（SSR） |
| <img src="docs/images/enemy-wolf.jpg" alt="半透明的狼灵" width="180"> | **狼灵** 狼の霊 | 隐藏首领，仅限北海道午夜 | 他先压低身体，然后扑三次。每次都要转向躲开 | ¥8,000 和竹笠“浪人笠”（SSR） |
| <img src="docs/images/enemy-huri.jpg" alt="伸出利爪俯冲的红色巨鸟 Huri" width="180"> | **Huri** フリ | 隐藏首领，仅限终点模式 | 阿伊努传说中的红色巨鸟会从空中俯冲三次。每次都要离开她的影子 | ¥8,000 和红色巨鸟外套（SSR） |

在终点模式中，它们每 450 到 600 m 出现一次。

## 圣诞老人的雪橇
<img src="docs/images/santa.jpg" alt="圣诞老人的雪橇和驯鹿飞过森林" width="180">

在无限模式中，每滑 10,000 m，圣诞老人就会飞过天空。他不是敌人。暂停并打开照片模式，把他的雪橇拍进画面：第一张照片可以获得 ¥5,000 和红鼻子驯鹿滑雪板（SSR）。

## 装备
日元可以用来购买滑雪板、护目镜、帽子和服装，也可以抽取服装扭蛋。游戏中没有任何真实货币消费。概率始终公开显示，抽到重复的会返还日元。抽取方式是掷骰子：摇动杯子后，每颗骰子会不断变色，最后停在蓝色（R）、紫色（SR）或金色（SSR）。

<p align="center"><img src="docs/images/gacha.jpg" alt="扭蛋：装着发光骰子的红色杯子、掷出的瞬间，以及光柱中的金色骰子" width="100%"></p>

<p align="center"><img src="docs/images/outfits.jpg" alt="在夜里发光的 Night Circuit 护甲和薄野霓虹、木枯浪人、雪之向导 Yuki、雪武士、红色巨鸟、丁髷浪人、学兰、阿伊努长袍 Ruunpe 和圣诞老人" width="100%"></p>
<p align="center"><img src="docs/images/gear.jpg" alt="帽子、护目镜和 Night Circuit 头盔，包括银喉长尾山雀、毛腿渔鸮、虾夷鹿、鲑鱼图案的针织帽，以及钻石星尘、夕阳、黑百合和 Neo Susukino 护目镜" width="100%"></p>

**男性或女性滑雪者：** 点击菜单左上角的个人资料即可选择。除 Yuki 的服装外，每套服装都有两种版本，只需购买一次。只改变外观，不影响速度，其他玩家也看得到。

<p align="center"><img src="docs/images/skiers.jpg" alt="男性和女性滑雪者穿着同样的服装：学兰、圣诞老人、雪武士和羽织" width="100%"></p>

最好的装备要靠自己赢得。一部分来自上面的敌人，其余来自这些挑战：

| 奖励 | 挑战 |
|---|---|
| **Snow Guide Yuki** 雪の案内人ユキ（SSR 服装，含发型和围巾） | 战胜全部八种敌人：雪崩、雪怪、棕熊、跳跳雪人、蓝鬼、雪女、狼灵和 Huri |
| **Night Circuit** 電脳夜行（SSR 全身护甲，从头盔到雪靴，在黑暗中发光） | 先于五名对手到达终点，共 3 次 |
| **Neo Susukino** ネオ・ススキノ（SSR 眼镜） | 先于五名对手到达终点 |
| **Oni Kanabo** 鬼に金棒（SSR 长距离滑雪板，在黑暗中发光） | 一次滑行中收集 ¥60,000 |
| **Chikarkarpe** チカㇻカㇻペ（SSR 服装） | 在 Hirafu、富良野、留寿都、午夜和手稻都到达终点，并在无限模式中各滑行 1,000 m |
| **Topknot Ronin** 丁髷浪人（SSR 服装） | 一次滑行完成 5 次空翻，在 5 次不同的滑行中达成 |
| **Gakuran** 学ラン（SSR 服装） | 累计甩开 5 只棕熊 |
| **Chonmage** 丁髷（帽子） | 一次滑行完成 5 次空翻 |
| **Shounen** 少年ゴーグル（SR 护目镜） | 达成 ×3 连击 |

Attus、Ruunpe、Kaparamip 和 Chikarkarpe 是北海道原住民阿伊努人的长袍。上面的纹样由我们参照传统风格重新绘制。

## 用 Docker 运行
整个游戏和比赛服务器都在一个镜像中，支持 Intel 和 ARM 电脑。安装 [Docker](https://www.docker.com) 后运行：

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

然后打开 http://localhost:8080。按 Ctrl+C 停止。进度保存在浏览器中。单人游戏和房间无需账号。镜像中没有数据库，因此没有在线排行榜、好友、世界聊天和账号关联，停止后房间也会消失。

如需使用其他端口，或在家中的其他设备上玩，请指明打开游戏的地址：`-p 9000:8080 -e ORIGINS=http://192.168.1.20:9000`。否则无法打开房间。如需自己从源代码构建镜像：

```bash
docker build -t hokkaido-snow-rush .
```

## 开发
需要 Node.js 24。比赛服务器及其测试还需要 [Bun](https://bun.sh) 1.4。

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # 输出到 apps/web/dist/
npm run dev -w server   # 比赛服务器 http://localhost:3000
```

比赛服务器无需任何设置即可运行。如需保存成绩，请把 `apps/server/.env.example` 复制为 `apps/server/.env`，并填写你的 Supabase 项目信息。Git 会忽略 `.env`，密钥只留在你的电脑上。游戏的端口在 `apps/web/.env.example` 中。

### 技术栈
| 部分 | 使用的技术 |
|---|---|
| 游戏 | TypeScript、React 19、Vite、Three.js（WebGPU，不支持时使用 WebGL2），着色器用 TSL 编写 |
| 规则与物理 | `packages/sim` 中的纯 TypeScript，由游戏和服务器共用 |
| 比赛服务器与聊天 | 运行在 Bun 上的 Elysia 2、WebSocket |
| 数据库 | Supabase（Postgres），只有服务器可以访问 |
| 登录 | Google OpenID Connect 或转移码 |
| 托管 | 游戏在 Vercel，服务器在 Render |
| Docker 镜像 | 游戏和服务器合为一个，发布在 [GitHub Packages](https://github.com/YourWisemaker/hokkaido-snow-rush/pkgs/container/hokkaido-snow-rush) |
| 仓库 | Turborepo、npm workspaces、GitHub Actions |
| 测试 | 游戏和规则用 Vitest，服务器用 `bun test` |
| 3D 模型 | Blender，由 `apps/web/tools/blender` 中的 Python 脚本生成 |

歌曲均为原创，使用真实录制的乐器音色渲染，大部分音效由代码生成。致谢名单见 `docs/CREDITS.md`。

### 文件夹
本仓库是使用 npm workspaces 的 Turborepo。`npm test` 和 `npm run build` 涵盖全部内容，并跳过没有改动的部分。

| 路径 | 内容 |
|---|---|
| `apps/web/` | 游戏本体：画面、声音、菜单及相关工具 |
| `apps/server/` | 比赛服务器：2 到 6 人的房间、聊天、实时位置、计时和成绩 |
| `packages/sim/` | 双方共用的规则：地形、赛道、滑雪物理和计分。它与渲染无关，因此不用浏览器也能测试 |
| `api/` | 一个 Vercel 函数，告诉游戏访问者所在的国家或地区 |
| `supabase/` | 数据库（SQL） |
| `docs/` | 范围、决策、美术方向和致谢 |

### 各部分如何通信
```mermaid
flowchart LR
  G[浏览器中的游戏] -->|"页面、音乐、模型"| V[Vercel]
  G -->|"/play：房间、匹配、房间聊天、比赛"| S[Render 上的比赛服务器]
  G -->|"/chat：世界、地区、好友、邀请"| S
  G -->|"/rooms：公开房间列表"| S
  G -->|"/here：休闲和排位的在线人数"| S
  G -->|"/online：排行榜、进度、好友"| S
  S -->|"成绩、玩家、段位"| D[(Supabase)]
```

已绑定账号的玩家打开游戏期间，`/chat` 会一直保持连接，以便收到邀请。服务器每次保存都只是一次简短的数据库调用，因此没有使用任务队列。

### 聊天消息的流程
```mermaid
flowchart TD
  W[你写下消息] --> C{可以发送吗？没有链接、不太快、没被禁言}
  C -->|"否"| T[告诉你原因]
  C -->|"是"| D[(保存到 Supabase)]
  D -->|"保存失败"| T
  D -->|"世界、地区"| E[在场的所有人都能看到]
  D -->|"好友在游戏中"| F[好友收到]
  D -->|"好友不在"| U[回来时显示未读标记]
```

### 玩家如何进入房间
```mermaid
flowchart TD
  M[多人游戏] --> Q{休闲或排位}
  Q --> F[寻找对局]
  Q --> L[公开列表]
  Q --> C[创建房间]
  Q --> K[输入房间码]
  C -->|"公开"| L
  C -->|"私人"| P[房间码、链接或邀请]
  F -->|"独自一人，同时保留自己的私人房间"| W
  L --> R[大厅：你的房间，你的队伍]
  K --> R
  P --> R
  R -->|"两人以上，房主开始"| X[比赛]
  R -->|"房主寻找对局，全队一起进入"| W[同类对局]
  W -->|"回到我的房间"| R
  W -->|"满两人后 20 秒，满六人后 4 秒"| X
  X -->|"成绩"| R
  R -->|"离开"| Q
```

### 好友比赛如何运行
```mermaid
sequenceDiagram
  participant H as 房主的游戏
  participant S as 比赛服务器
  participant F as 好友的游戏
  participant D as Supabase
  H->>S: 创建公开或私人房间
  S-->>H: 房间码
  F->>S: 通过列表、房间码或邀请加入
  S-->>H: 成员、服装和旗帜
  S-->>F: 成员、服装和旗帜
  alt 在这个房间比赛
    H->>S: 开始
  else 寻找对局
    H->>S: 寻找对局
    S-->>H: 对局成员和开始时间
    S-->>F: 对局成员和开始时间
  end
  S-->>H: 山坡的种子值
  S-->>F: 山坡的种子值
  H->>S: 山坡已就绪
  F->>S: 山坡已就绪
  S-->>H: 3 秒后出发
  S-->>F: 3 秒后出发
  loop 每秒 15 次
    H->>S: 我的位置
    F->>S: 我的位置
    S-->>H: 所有人的位置
    S-->>F: 所有人的位置
  end
  S-->>H: 名次和时间
  S-->>F: 名次和时间
  S->>D: 每名玩家一行，比特币，排位赛还有 EXP
  S-->>H: 回到队伍的房间
  S-->>F: 回到队伍的房间
```

滑雪操作都在各自的设备上处理，转向不需要等待网络。服务器负责选择山坡、发出起跑信号、计时和判定名次。只有服务器可以写入数据库。

### 文档
- 范围：`docs/PRD.md`
- 决策及原因：`docs/adr/`
- 面向开发者和编程代理的工作规则：`AGENTS.md`，游戏部分见 `apps/web/AGENTS.md`，服务器部分见 `apps/server/AGENTS.md`

## 参与贡献
欢迎所有人参与，请使用英语或日语。请先阅读 [贡献指南](CONTRIBUTING.zh-CN.md)。问题和想法请发到 [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions)，错误请提交到 [Issues](https://github.com/YourWisemaker/hokkaido-snow-rush/issues)。

## 部署
每次推送和拉取请求时，GitHub Actions 都会测试、检查类型并构建全部内容。

- **游戏（Vercel）：** 在 vercel.com/new 导入仓库。设置已包含在 `vercel.json` 中，不需要环境变量。之后每次推送到 `main` 都会上线，每个拉取请求都有预览。
- **比赛服务器（Render）：** 设置在 `render.yaml` 中。把 `ORIGINS` 设为你的游戏地址，只有来自该地址的页面可以连接。构建游戏时把 `VITE_SERVER` 设为你的服务器地址。当 `main` 上的服务器代码或共用规则有改动且 CI 通过后，服务器会更新。
- **成绩（Supabase，可选）：** 在项目的 SQL 编辑器中依次运行 `supabase/migrations/` 里的文件和 `supabase/items.sql`，然后为比赛服务器设置 `SUPABASE_URL` 和 `SUPABASE_SECRET_KEY`。不设置也可以比赛，但不会保存成绩，也没有排行榜和账号。如需 Google 登录，请在 `packages/sim/src/wire.ts` 中填写你自己的 OAuth 客户端 ID。

## 说明
这是一个独立的爱好者项目，与任何滑雪场都没有关联，也未获得其认可。游戏中的山坡均为虚构，并非真实雪道。

## 许可证
[MIT](LICENSE)（[中文参考译文](docs/LICENSE.zh-CN.md)）。随附的字体 Shippori Mincho 和 Zen Kaku Gothic New 适用各自的 SIL Open Font License。
