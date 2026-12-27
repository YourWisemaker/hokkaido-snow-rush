<p align="center"><img src="docs/images/logo.png" alt="北海道 Snow Rush 標誌與雪之精靈 Yuki" width="640"></p>

# Hokkaido Snow Rush（北海道雪地狂飆）

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | **繁體中文**

一款在瀏覽器裡執行的 3D 滑雪遊戲。從沒有盡頭的北海道雪山一路滑下，做出特技動作，收集日圓，甩開雪崩、雪怪、棕熊、藍鬼和踩著滑雪板的幽靈。無需安裝，只有和好友比賽時才需要帳號。

遊戲介面目前為英文和日文，下文保留按鈕的英文名稱，並附上中文說明。

**[▶ 在瀏覽器中玩](https://hokkaido-snow-rush.biz.id)**，或用 [Docker](#用-docker-執行) 在自己的電腦上執行，然後開啟 http://localhost:8080：

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

<p align="center">
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4"><img src="docs/images/trailer.webp" alt="播放預告片" width="98%"></a><br>
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4">▶ 觀看 49 秒預告片（有聲音）</a>
</p>

<p align="center">
  <img src="docs/images/menu.jpg" alt="有 Yuki 的主選單" width="49%">
  <img src="docs/images/teine.jpg" alt="札幌手稻上空的極光" width="49%">
  <img src="docs/images/yeti.jpg" alt="與踩著滑雪板的雪怪比賽" width="49%">
  <img src="docs/images/avalanche.jpg" alt="雪崩拋出的巨石" width="49%">
  <img src="docs/images/tomamu.jpg" alt="霧淞森林中的 Tomamu 四座高塔" width="49%">
  <img src="docs/images/kurodake.jpg" alt="層雲峽黑岳的陡坡" width="49%">
</p>

## 操作方法
| 按鍵 | 動作 |
|---|---|
| A / D 或 ← / → | 轉向 |
| W 或 ↑ | 蹲低加速 |
| S 或 ↓ | 煞車 |
| 空白鍵 | 按住蓄力，放開起跳 |
| Shift | 加速衝刺，在空中則為抓板 |
| Tab | 顯示或隱藏排名（有對手時） |
| Esc | 暫停，可在 How to play（玩法說明）中查看操作 |

在空中，A 和 D 轉體，W 和 S 翻轉。

### 手把操作
<p align="center"><img src="docs/images/gamepad.jpg" alt="玩法說明中的手把示意圖" width="60%"></p>

| 按鍵 | 雪地上 | 空中 |
|---|---|---|
| 左搖桿或方向鍵 ← → | 轉向 | 轉體 |
| RT / R2 或方向鍵 ↑ | 蹲低加速 | 前空翻 |
| LT / L2 或方向鍵 ↓ | 煞車 | 後空翻 |
| A / ✕ | 按住後放開即可跳躍 |  |
| X / □ 或 RB / R1 | 加速衝刺 | 抓板 |
| Start / Options | 暫停 |  |
| Back / Create | 顯示或隱藏排行榜 |  |

用傳輸線或藍牙連接，然後按任意鍵。在選單中用搖桿或方向鍵移動，A 確認，B 返回。

### 手機操作
<p align="center"><img src="docs/images/touch.jpg" alt="觸控操作：左側是搖桿，右側是跳躍鍵，周圍是蹲低、衝刺和煞車鍵" width="80%"></p>

| 觸控 | 在雪面上 | 在空中 |
|---|---|---|
| 在螢幕左側左右拖動 | 轉向 | 轉體 |
| **Jump**（跳躍） | 按住直到金色圓環充滿，然後放開 | |
| **Tuck**（蹲低） | 按住加速 | 前空翻 |
| **Boost**（衝刺） | 按住使用，圓環顯示剩餘量 | 抓板 |
| **Brake**（煞車） | 按住減速 | 後空翻 |

起跳後，按鈕圖示會換成空中動作。選單裡的 How to play 也有同樣的按鈕，點一下就能看到它的作用。

## 與好友比賽
在主畫面選擇 **Multiplayer（多人遊戲）**。2 到 6 人各用自己的電腦或手機，比誰先到終點。進入房間需要用 Google 或轉移碼連結帳號，這樣被檢舉或被移出的玩家就無法換個身分再進來。

- **休閒或排名：** 每次開啟 Multiplayer 時選擇，之後只會看到同類的房間和對戰，點房間清單上方的 **Change（變更）** 可以重新選擇。Casual（休閒）只為娛樂，不影響段位和勝負紀錄。Ranked（排名）會計入成績。房間從建立到關閉只屬於其中一類，兩類各有自己的清單。兩種都能獲得比特幣。
- **Find a match（尋找對戰）** 會讓你和其他正在尋找對戰的玩家一起比賽。湊齊兩人後 20 秒自動開始，湊滿六人則 4 秒後開始。
- **隊伍：** 房間裡的人就是你的隊伍。房主點選 **Find a match** 後，所有人進入同一場比賽，不會被拆開。比賽結束後，隊伍回到自己的房間。
- **公開房間** 會出現在清單裡，人人可以加入。新房間預設公開，不另外取名時以房主的名字命名。
- **私人房間** 不在清單裡，只能透過房間代碼、連結或邀請進入。
- **大廳** 裡所有人穿著自己的裝備並排站立，名字旁有所在地區的旗幟。房間內只顯示房間相關內容：聊天、邀請好友、選擇雪場和開始比賽。由房主選擇雪場並開始，比賽後房間保留，可以再來一局。
- **好友** 透過九位數的 UID 加入。無論對方在遊戲的哪個畫面，都能收到邀請。好友清單會顯示誰在線上，以及其他人上次上線的時間，例如「Recently online」（最近上線）、「Last online 3 days ago」（3 天前上線）。只有好友能看到。
- **上線人數：** Casual 和 Ranked 會分別顯示上線人數，包括房間裡、對戰中和正在尋找對戰的玩家。
- **比特幣** 是本遊戲的虛擬貨幣。完成房間比賽可獲得 30、60、120、200、320 或 500 枚，取決於你贏了多少人，數額是對戰電腦對手時日圓獎金的百分之一。
- **聊天** 分為房間、地區、世界和好友四種。世界、地區和好友聊天會儲存（各保留最新的 1,000 條），好友不在時傳送的訊息，對方回來後就能看到。房間聊天隨房間一起消失。不能傳送連結和電話號碼。任何人都可以被封鎖或檢舉，被三人檢舉的玩家一天內不能在任何聊天和房間中發言。房主可以把玩家移出房間。

想知道更多，可以在 **Ask Yuki（問問 Yuki）** 裡問她。

如果比賽伺服器處於休眠狀態，第一個房間可能需要最多一分鐘才能開啟。已完成比賽的名字和時間會儲存在伺服器上。

### 比賽流程
1. 開啟 **Multiplayer**，選擇 **Casual** 或 **Ranked**，然後點選 **Find a match**、建立房間或加入房間。
2. 尋找到的對戰會自動開始。在房間裡則由房主選擇雪場並點選 **Start race（開始比賽）**。兩人即可開始，最多六人。
3. 所有人從同一片山坡滑向約兩公里外的終點。每人三顆心，摔倒一次少一顆。
4. 最先衝線的人獲勝。其他人還有一分鐘時間完成比賽。
5. 結算畫面顯示名次和比特幣，排名賽還會顯示 EXP（經驗值）。之後所有人回到房間，可以再來一局。

### 段位
<img src="apps/web/src/assets/ranks.webp" width="700" alt="七個段位徽章：雪花、雪兔、狐狸、丹頂鶴、海雕、棕熊、極光">

| 段位 | 雪花 | 雪兔 | 狐狸 | 丹頂鶴 | 海雕 | 棕熊 | 極光 |
|---|---|---|---|---|---|---|---|
| 所需 EXP | 0 | 300 | 600 | 900 | 1,200 | 1,500 | 1,800 |

極光之前的每個段位都分為 III、II、I 三級，每級 100 EXP。只有排名賽計入段位。每場比賽，**身後每有一名玩家得 10 EXP**，**身前每有一名玩家扣 10 EXP**，第一名**再加 10 EXP**：

| 人數 | 第 1 名 | 第 2 名 | 第 3 名 | 第 4 名 | 第 5 名 | 第 6 名 |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- 第一名算勝，其他名次都算負。中途退出或失去所有心，按最後一名計算。
- 已經達到的段位不會掉。輸了只會在同一段位內降級。
- 如果沒有人完成比賽，成績不變。
- 徽章、EXP、勝負場數和勝率在個人資料的 **Multiplayer Status（多人戰績）** 中。在房間裡點選玩家可以查看對方的戰績，**Ranking（排行）** 可查看世界和所在地區的排名。

這樣設計的原因：[ADR 23](docs/adr/0023-ranked-multiplayer.md#zh-hant)

## 排行榜與帳號
**Records（紀錄）** 顯示世界和所在地區的最佳成績。第一次開啟遊戲時，會根據你的網路位址推測地區，只儲存國家或地區，可以在 **Settings（設定）** 中更改或隱藏。更改後，旗幟和排行榜上的成績也會隨之變化。

在 **Settings** 中用 Google 或轉移碼連結帳號之前，你獲得的一切只儲存在瀏覽器裡。連結後，物品、服裝、日圓、挑戰和紀錄會在遊戲過程中自動儲存，也可以轉移到其他裝置。你的名字、地區、最佳成績、多人段位和勝負場數會顯示在排行榜上。Google 帳號可以解除連結並換成另一個，進度不受影響。**Delete my online copy** 會刪除伺服器上的全部資料。單人遊戲不需要伺服器。

沒有顯示卡的電腦會自動切換到最低畫質（**Very low**）。載入最多需要約兩分鐘，畫面會有些卡頓。較慢的電腦也可以在 **Settings** 中選擇。畫面太暗或太亮時，可以在 **Settings** 中調整亮度（Brightness）。

## 雪場
| 雪場 | 特點 |
|---|---|
| 二世谷 Grand Hirafu | 晴朗的早晨，壓好的雪道，山谷裡是小鎮，正前方是羊蹄山 |
| 富良野粉雪森林 | 白樺林間的厚厚粉雪 |
| Tomamu トマム | 陽光下的寬闊雪道，霧淞森林中聳立著四座高塔 |
| 留壽都大冒險 | 夕陽下又陡又快的山坡 |
| 北海道午夜 | 月光、燈籠和飄落的雪 |
| 札幌手稻 | 滑過 Grand Hirafu、富良野、留壽都和北海道午夜後解鎖。極光、雷雪、幽靈、雪女和森林裡的神社 |
| 層雲峽黑岳 | 在札幌手稻滑過一次後解鎖。又陡又冷清：雪道旁是岩壁，只有一條纜椅，還有暴風雪 |

## 遊戲方式
- **Unlimited（無限）：** 能滑多遠就滑多遠，沿途收集日圓。
- **Finish line（終點）：** 全程兩公里，沒有金幣。贏的對手越多，獎金越高，從 ¥3,000 到 ¥50,000。衝刺能量會自動恢復，危險也來得更頻繁。
- **每個對手頭上都有彩色箭頭，** 分綠、藍、黃、紫、青五色，排名上的名字也用同樣的顏色，不會和其他滑雪者混淆。日本對手的名字用日文書寫，例如弘樹和隼人，Michael 這樣的外國名字仍用字母。偶爾（5% 的機率）其中一個會是 YETI。其他對手的服裝是隨機的，從普通衣服到 SSR 服裝都有。
- **雪場照常開放：** 不管是不是比賽，山上都有男女老少在滑雪。他們沒有箭頭，對手會繞開他們。
- **對手和你規則相同：** 他們也會撿金幣、心、護盾和衝刺，誰先到就是誰的。棕熊、藍鬼、雪崩和雪人也會攻擊他們，Huri 會撞倒任何擋路的人。雪怪和雪女一次只和一個人比賽。
- 兩種方式都可以獨自滑，也可以與最多五名電腦對手比賽。他們也會摔倒，摔三次就出局。

<p align="center"><img src="docs/images/race.jpg" alt="與五名對手比賽：速度表，以及列有弘樹、翼、圭太、Michael 和隼人的排名" width="80%"></p>

終點模式中最先衝線的人獲勝。無限模式中滑行 1,000 m 以上，結束時滑得最遠的人獲勝。Records 會分別統計兩種勝場，並紀錄最高分、最快時間和滑雪總時長。

雪道上的心、護盾和衝刺能幫到你。Yuki 會在畫面角落陪你一起滑，隨時和你說話。她也有語音：點選她、打招呼以及滑行中的重要時刻，會說簡短的日文。音量隨音效設定變化。

<p align="center"><img src="docs/images/yuki-tea.jpg" alt="窗外下著雪，Yuki 在溫暖的小屋裡捧著一杯熱綠茶" width="320"><br><sub>你的嚮導 Yuki（ユキ），正在喝茶休息</sub></p>

## 敵人
除了只在札幌手稻出沒的雪女、只屬於層雲峽黑岳的暴風雪和兩位隱藏頭目，其他敵人會在所有雪場出現，每次一種。成功逃脫可以獲得額外分數，除雪崩和暴風雪外還會充滿衝刺能量。被擊中會失去一顆心，有護盾則可以抵擋。

| | 敵人 | 出現時機 | 獲勝方法 | 首次獲勝獎勵 |
|---|---|---|---|---|
| <img src="docs/images/enemy-avalanche.jpg" alt="雪崩拋出的巨石" width="180"> | **雪崩** | 每 1,500 到 2,500 m 輪流出現 | 保持在雪浪前方，繞開巨石 | ¥2,000。一次滑行中兩次：防彈護目鏡（SR） |
| <img src="docs/images/enemy-storm.jpg" alt="暴風雪中的滑雪者" width="180"> | **暴風雪** 猛吹雪 | 輪流出現，僅限層雲峽黑岳 | 幾乎看不見前方，陣風會把你推向兩側。迎風傾身，保持速度 | ¥8,000 |
| <img src="docs/images/enemy-yeti.jpg" alt="踩著滑雪板的雪怪" width="180"> | **雪怪** イエティ | 輪流出現 | 30 秒內超過他 | ¥2,000 和 Snow Friends 服裝 |
| <img src="docs/images/enemy-bear.jpg" alt="向你撲來的棕熊" width="180"> | **棕熊** 熊 | 輪流出現 | 他先直立起來，然後衝三次。每次都要轉向躲開 | ¥4,000 和 Higuma 羆熊帽（SR） |
| <img src="docs/images/enemy-snowmen.jpg" alt="眼睛發光的雪人" width="180"> | **跳跳雪人** 雪だるま | 輪流出現 | 穿過雪人群，一個也不碰到 | ¥5,000 和夜視護目鏡（SSR） |
| <img src="docs/images/enemy-oni.jpg" alt="拿著鐵棒的藍鬼" width="180"> | **藍鬼** 青鬼 | 每 5,000 m，僅限無限模式 | 拿著鐵棒衝三次，躲法和棕熊一樣 | ¥5,000 和 Boss 眼鏡（SR） |
| <img src="docs/images/enemy-onna.jpg" alt="身穿白色和服的幽靈雪女" width="180"> | **雪女** | 輪流出現，僅限札幌手稻 | 30 秒內超過她 | ¥5,000 和夜櫻滑雪板 Yozakura（SSR） |
| <img src="docs/images/enemy-wolf.jpg" alt="半透明的狼靈" width="180"> | **狼靈** 狼の霊 | 隱藏頭目，僅限北海道午夜 | 他先壓低身體，然後撲三次。每次都要轉向躲開 | ¥8,000 和竹笠「浪人笠」（SSR） |
| <img src="docs/images/enemy-huri.jpg" alt="伸出利爪俯衝的紅色巨鳥 Huri" width="180"> | **Huri** フリ | 隱藏頭目，僅限終點模式 | 愛努傳說中的紅色巨鳥會從空中俯衝三次。每次都要離開她的影子 | ¥8,000 和紅色巨鳥外套（SSR） |

在終點模式中，它們每 450 到 600 m 出現一次。

## 聖誕老人的雪橇
<img src="docs/images/santa.jpg" alt="聖誕老人的雪橇和馴鹿飛過森林" width="180">

在無限模式中，每滑 10,000 m，聖誕老人就會飛過天空。他不是敵人。暫停並開啟拍照模式，把他的雪橇拍進畫面：第一張照片可以獲得 ¥5,000 和紅鼻子馴鹿滑雪板（SSR）。

## 裝備
日圓可以用來購買滑雪板、護目鏡、帽子和服裝，也可以抽取服裝轉蛋。遊戲中沒有任何真實貨幣消費。機率始終公開顯示，抽到重複的會返還日圓。抽取方式是擲骰子：搖動杯子後，每顆骰子會不斷變色，最後停在藍色（R）、紫色（SR）或金色（SSR）。

<p align="center"><img src="docs/images/gacha.jpg" alt="轉蛋：裝著發光骰子的紅色杯子、擲出的瞬間，以及光柱中的金色骰子" width="100%"></p>

<p align="center"><img src="docs/images/outfits.jpg" alt="在夜裡發光的 Night Circuit 護甲和薄野霓虹、木枯浪人、雪之嚮導 Yuki、雪武士、紅色巨鳥、丁髷浪人、學蘭、愛努長袍 Ruunpe 和聖誕老人" width="100%"></p>
<p align="center"><img src="docs/images/gear.jpg" alt="帽子、護目鏡和 Night Circuit 頭盔，包括銀喉長尾山雀、毛腿漁鴞、蝦夷鹿、鮭魚圖案的針織帽，以及鑽石星塵、夕陽、黑百合和 Neo Susukino 護目鏡" width="100%"></p>

**男性或女性滑雪者：** 點選選單左上角的個人資料即可選擇。除了 Yuki 的服裝，每套服裝都有兩種版本，只需購買一次。只改變外觀，不影響速度，其他玩家也看得到。

<p align="center"><img src="docs/images/skiers.jpg" alt="男性和女性滑雪者穿著同樣的服裝：學蘭、聖誕老人、雪武士和羽織" width="100%"></p>

最好的裝備要靠自己贏得。一部分來自上面的敵人，其餘來自這些挑戰：

| 獎勵 | 挑戰 |
|---|---|
| **Snow Guide Yuki** 雪の案内人ユキ（SSR 服裝，含髮型和圍巾） | 戰勝全部八種敵人：雪崩、雪怪、棕熊、跳跳雪人、藍鬼、雪女、狼靈和 Huri |
| **Night Circuit** 電脳夜行（SSR 全身護甲，從頭盔到雪靴，在黑暗中發光） | 先於五名對手到達終點，共 3 次 |
| **Neo Susukino** ネオ・ススキノ（SSR 眼鏡） | 先於五名對手到達終點 |
| **Oni Kanabo** 鬼に金棒（SSR 長距離滑雪板，在黑暗中發光） | 一次滑行中收集 ¥60,000 |
| **Chikarkarpe** チカㇻカㇻペ（SSR 服裝） | 在 Hirafu、富良野、留壽都、午夜和手稻都到達終點，並在無限模式中各滑行 1,000 m |
| **Topknot Ronin** 丁髷浪人（SSR 服裝） | 一次滑行完成 5 次空翻，在 5 次不同的滑行中達成 |
| **Gakuran** 学ラン（SSR 服裝） | 累計甩開 5 隻棕熊 |
| **Chonmage** 丁髷（帽子） | 一次滑行完成 5 次空翻 |
| **Shounen** 少年ゴーグル（SR 護目鏡） | 達成 ×3 連擊 |

Attus、Ruunpe、Kaparamip 和 Chikarkarpe 是北海道原住民愛努人的長袍。上面的紋樣由我們參照傳統風格重新繪製。

## 用 Docker 執行
整個遊戲和比賽伺服器都在一個映像檔中，支援 Intel 和 ARM 電腦。安裝 [Docker](https://www.docker.com) 後執行：

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

然後開啟 http://localhost:8080。按 Ctrl+C 停止。進度保存在瀏覽器中。單人遊戲和房間不需要帳號。映像檔中沒有資料庫，因此沒有線上排行榜、好友、世界聊天和帳號連結，停止後房間也會消失。

如需使用其他連接埠，或在家中的其他裝置上玩，請指明開啟遊戲的位址：`-p 9000:8080 -e ORIGINS=http://192.168.1.20:9000`。否則無法開啟房間。如需自己從原始碼建置映像檔：

```bash
docker build -t hokkaido-snow-rush .
```

## 開發
需要 Node.js 24。比賽伺服器及其測試還需要 [Bun](https://bun.sh) 1.4。

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # 輸出到 apps/web/dist/
npm run dev -w server   # 比賽伺服器 http://localhost:3000
```

比賽伺服器無需任何設定即可執行。如需儲存成績，請把 `apps/server/.env.example` 複製為 `apps/server/.env`，並填寫你的 Supabase 專案資訊。Git 會忽略 `.env`，金鑰只留在你的電腦上。遊戲的連接埠在 `apps/web/.env.example` 中。

### 技術組合
| 部分 | 使用的技術 |
|---|---|
| 遊戲 | TypeScript、React 19、Vite、Three.js（WebGPU，不支援時使用 WebGL2），著色器用 TSL 編寫 |
| 規則與物理 | `packages/sim` 中的純 TypeScript，由遊戲和伺服器共用 |
| 比賽伺服器與聊天 | 執行在 Bun 上的 Elysia 2、WebSocket |
| 資料庫 | Supabase（Postgres），只有伺服器可以存取 |
| 登入 | Google OpenID Connect 或轉移碼 |
| 代管 | 遊戲在 Vercel，伺服器在 Render |
| Docker 映像檔 | 遊戲和伺服器合為一個，發布在 [GitHub Packages](https://github.com/YourWisemaker/hokkaido-snow-rush/pkgs/container/hokkaido-snow-rush) |
| 儲存庫 | Turborepo、npm workspaces、GitHub Actions |
| 測試 | 遊戲和規則用 Vitest，伺服器用 `bun test` |
| 3D 模型 | Blender，由 `apps/web/tools/blender` 中的 Python 指令稿產生 |

歌曲均為原創，使用真實錄製的樂器音色算繪，大部分音效由程式碼產生。致謝名單見 `docs/CREDITS.md`。

### 資料夾
本儲存庫是使用 npm workspaces 的 Turborepo。`npm test` 和 `npm run build` 涵蓋全部內容，並跳過沒有改動的部分。

| 路徑 | 內容 |
|---|---|
| `apps/web/` | 遊戲本體：畫面、聲音、選單及相關工具 |
| `apps/server/` | 比賽伺服器：2 到 6 人的房間、聊天、即時位置、計時和成績 |
| `packages/sim/` | 雙方共用的規則：地形、賽道、滑雪物理和計分。它與算繪無關，因此不用瀏覽器也能測試 |
| `api/` | 一個 Vercel 函式，告訴遊戲訪客所在的國家或地區 |
| `supabase/` | 資料庫（SQL） |
| `docs/` | 範圍、決策、美術方向和致謝 |

### 各部分如何通訊
```mermaid
flowchart LR
  G[瀏覽器中的遊戲] -->|"頁面、音樂、模型"| V[Vercel]
  G -->|"/play：房間、配對、房間聊天、比賽"| S[Render 上的比賽伺服器]
  G -->|"/chat：世界、地區、好友、邀請"| S
  G -->|"/rooms：公開房間清單"| S
  G -->|"/here：休閒和排名的上線人數"| S
  G -->|"/online：排行榜、進度、好友"| S
  S -->|"成績、玩家、段位"| D[(Supabase)]
```

已連結帳號的玩家開啟遊戲期間，`/chat` 會一直保持連線，以便收到邀請。伺服器每次儲存都只是一次簡短的資料庫呼叫，因此沒有使用任務佇列。

### 聊天訊息的流程
```mermaid
flowchart TD
  W[你寫下訊息] --> C{可以傳送嗎？沒有連結、不太快、沒被禁言}
  C -->|"否"| T[告訴你原因]
  C -->|"是"| D[(儲存到 Supabase)]
  D -->|"儲存失敗"| T
  D -->|"世界、地區"| E[在場的所有人都能看到]
  D -->|"好友在遊戲中"| F[好友收到]
  D -->|"好友不在"| U[回來時顯示未讀標記]
```

### 玩家如何進入房間
```mermaid
flowchart TD
  M[多人遊戲] --> Q{休閒或排名}
  Q --> F[尋找對戰]
  Q --> L[公開清單]
  Q --> C[建立房間]
  Q --> K[輸入房間代碼]
  C -->|"公開"| L
  C -->|"私人"| P[房間代碼、連結或邀請]
  F -->|"獨自一人，同時保留自己的私人房間"| W
  L --> R[大廳：你的房間，你的隊伍]
  K --> R
  P --> R
  R -->|"兩人以上，房主開始"| X[比賽]
  R -->|"房主尋找對戰，全隊一起進入"| W[同類對戰]
  W -->|"回到我的房間"| R
  W -->|"滿兩人後 20 秒，滿六人後 4 秒"| X
  X -->|"成績"| R
  R -->|"離開"| Q
```

### 好友比賽如何進行
```mermaid
sequenceDiagram
  participant H as 房主的遊戲
  participant S as 比賽伺服器
  participant F as 好友的遊戲
  participant D as Supabase
  H->>S: 建立公開或私人房間
  S-->>H: 房間代碼
  F->>S: 透過清單、房間代碼或邀請加入
  S-->>H: 成員、服裝和旗幟
  S-->>F: 成員、服裝和旗幟
  alt 在這個房間比賽
    H->>S: 開始
  else 尋找對戰
    H->>S: 尋找對戰
    S-->>H: 對戰成員和開始時間
    S-->>F: 對戰成員和開始時間
  end
  S-->>H: 山坡的種子值
  S-->>F: 山坡的種子值
  H->>S: 山坡已就緒
  F->>S: 山坡已就緒
  S-->>H: 3 秒後出發
  S-->>F: 3 秒後出發
  loop 每秒 15 次
    H->>S: 我的位置
    F->>S: 我的位置
    S-->>H: 所有人的位置
    S-->>F: 所有人的位置
  end
  S-->>H: 名次和時間
  S-->>F: 名次和時間
  S->>D: 每名玩家一行，比特幣，排名賽還有 EXP
  S-->>H: 回到隊伍的房間
  S-->>F: 回到隊伍的房間
```

滑雪操作都在各自的裝置上處理，轉向不需要等待網路。伺服器負責選擇山坡、發出起跑訊號、計時和判定名次。只有伺服器可以寫入資料庫。

### 文件
- 範圍：`docs/PRD.md`
- 決策及原因：`docs/adr/`
- 面向開發者和程式代理的工作規則：`AGENTS.md`，遊戲部分見 `apps/web/AGENTS.md`，伺服器部分見 `apps/server/AGENTS.md`

## 參與貢獻
歡迎所有人參與，請使用英文或日文。請先閱讀 [貢獻指南](CONTRIBUTING.zh-Hant.md)。問題和想法請發到 [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions)，錯誤請提交到 [Issues](https://github.com/YourWisemaker/hokkaido-snow-rush/issues)。

## 部署
每次推送和拉取請求時，GitHub Actions 都會測試、檢查類型並建置全部內容。

- **遊戲（Vercel）：** 在 vercel.com/new 匯入儲存庫。設定已包含在 `vercel.json` 中，不需要環境變數。之後每次推送到 `main` 都會上線，每個拉取請求都有預覽。
- **比賽伺服器（Render）：** 設定在 `render.yaml` 中。把 `ORIGINS` 設為你的遊戲網址，只有來自該網址的頁面可以連線。建置遊戲時把 `VITE_SERVER` 設為你的伺服器網址。當 `main` 上的伺服器程式碼或共用規則有改動且 CI 通過後，伺服器會更新。
- **成績（Supabase，選用）：** 在專案的 SQL 編輯器中依序執行 `supabase/migrations/` 裡的檔案和 `supabase/items.sql`，然後為比賽伺服器設定 `SUPABASE_URL` 和 `SUPABASE_SECRET_KEY`。不設定也可以比賽，但不會儲存成績，也沒有排行榜和帳號。如需 Google 登入，請在 `packages/sim/src/wire.ts` 中填寫你自己的 OAuth 用戶端 ID。

## 說明
這是一個獨立的同好專案，與任何滑雪場都沒有關聯，也未獲得其認可。遊戲中的山坡均為虛構，並非真實雪道。

## 授權條款
[MIT](LICENSE)（[中文參考譯文](docs/LICENSE.zh-Hant.md)）。隨附的字型 Shippori Mincho 和 Zen Kaku Gothic New 適用各自的 SIL Open Font License。
