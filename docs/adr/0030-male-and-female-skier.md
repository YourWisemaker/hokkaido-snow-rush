# ADR 30: Male and female skier

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27.

**Context.** Everybody skied as the same man, whatever they wore. Players want to choose a male or a female skier, and the costumes should follow that choice.

**Decision.**
- **A switch on the profile,** Male or Female, each with its icon. The skier turns beside the panel while choosing. It is free and can be changed at any time outside a run.
- **It describes the skier, not the player.** The game never asks who somebody is. Everybody starts with the man they had before.
- **One item, two cuts.** An outfit is bought once and has both versions. There are no new items, prices or chances, and nobody loses anything by switching.
- **Looks only.** Skeleton, height, hitbox, speed and points stay the same.
- **The female version is made from the same clothes.** `fit()` in `render/skier/woman.ts` recuts the finished outfit by place and bone, and `trimmings()` sews on hair and the parts of each costume: a sailor suit for the Gakuran, a cape for Santa, a bow and long tied hair for the samurai, beads and shorter hair for the Ainu robes. No second model is loaded.
- **Yuki stays Yuki.** Her outfit is a character and looks the same for everybody.
- **Others see it.** The choice travels as one more word, `woman`, in the line that already lists the gear. The server needs no change, and an older game ignores the word.
- **The database reads it from the save.** `players.body` is a generated column, filled by `save_body(save)` with `man` or `woman`. It is there for every player at once and can never differ from the save. A save that is missing, old or broken counts as `man`.

**Rejected.**
- Separate female items in the shop: players would pay twice for one outfit.
- A second rigged model: twice the download, and every animation, collision and costume to maintain twice.
- A column written by the server: a second copy of the same fact that can go stale.
- A different height: loose skis and the camera are measured for one size.

**Cost.** A new costume needs a look at both cuts. The tests that keep clothes in layers run on both, so they take longer. The female skier has about 22,000 more triangles in the scene, which stays inside the budget of 1.5 million.

---

<a id="ja"></a>

# ADR 30: 男性と女性のスキーヤー

2026-12-27に決定。

**背景：** これまでは、何を着ていても全員が同じ男性のスキーヤーだった。プレイヤーは男性か女性かを選びたいと考えており、コスチュームもその選択に合わせるべきである。

**決定：**
- **プロフィールに切り替えを置く：** 男性と女性の2つで、それぞれにアイコンが付く。選んでいる間、パネルの横でスキーヤーが回って見える。無料で、滑走中以外はいつでも変えられる。
- **表すのはスキーヤーで、プレイヤー本人ではない：** ゲームが本人についてたずねることは決してない。最初は全員、これまでと同じ男性である。
- **1つのアイテムに2つの仕立て：** ウェアは一度買えば両方の版が使える。新しいアイテムも価格も確率も増えず、切り替えても何も失わない。
- **見た目だけ：** 骨格、身長、当たり判定、速さ、得点は変わらない。
- **女性版は同じ服から作る：** `render/skier/woman.ts` の `fit()` が、できあがったウェアを位置と骨に応じて仕立て直し、`trimmings()` が髪とコスチュームごとの部品を縫い付ける。学ランはセーラー服、サンタはケープ、侍はリボンと結んだ長い髪、アイヌの衣装は首飾りと短めの髪になる。2つ目のモデルは読み込まない。
- **YukiはYukiのまま：** 彼女のウェアは1人のキャラクターなので、誰が着ても同じ見た目である。
- **ほかの人にも見える：** 選択は、身につけているものを並べた既存の1行に `woman` という語を足して送る。サーバーの変更はいらず、古い版のゲームはこの語を無視する。
- **データベースはセーブデータから読む：** `players.body` は生成列で、`save_body(save)` が `man` か `woman` を入れる。全プレイヤーの分が一度にそろい、セーブデータと食い違うことがない。セーブデータがない、古い、壊れている場合は `man` になる。

**見送った案：**
- 女性用のアイテムをショップで別に売る案。1つのウェアに2回払うことになる。
- 骨組みの付いた2つ目のモデル。ダウンロードが2倍になり、動き、当たり判定、コスチュームもすべて二重に手入れすることになる。
- サーバーが書き込む列。同じ事実の写しが増え、古くなるおそれがある。
- 身長を変える案。外れた板とカメラは1つの大きさに合わせてある。

**代償：** 新しいコスチュームは、両方の仕立てを確かめる必要がある。服の重なりを確かめるテストは両方で走るので、時間が長くなる。女性のスキーヤーでは画面の三角形が約22,000増えるが、150万の予算には収まっている。

---

<a id="zh-cn"></a>

# ADR 30：男性与女性滑雪者

2026-12-27 决定。

**背景：** 以前无论穿什么，每个人都是同一个男性滑雪者。玩家希望选择男性或女性滑雪者，服装也应当随之改变。

**决策：**
- **在个人资料中切换：** 男性或女性，各有图标。选择时，滑雪者会在面板旁边转动展示。切换免费，除滑行途中外随时可以更改。
- **它描述的是滑雪者，不是玩家本人：** 游戏绝不会询问玩家的身份。所有人一开始都是原来的男性滑雪者。
- **一件物品，两种剪裁：** 服装只需购买一次，两种版本都包含在内。没有新增物品、价格或概率，切换也不会失去任何东西。
- **只影响外观：** 骨架、身高、碰撞范围、速度和得分都不变。
- **女性版本由同一套衣服制成：** `render/skier/woman.ts` 中的 `fit()` 按位置和骨骼重新剪裁做好的服装，`trimmings()` 再缝上头发和各套服装的部件：学兰变成水手服，圣诞老人有披肩，武士有蝴蝶结和束起的长发，阿伊努长袍配项链和较短的头发。不会加载第二个模型。
- **Yuki 还是 Yuki：** 她的服装是一个角色，谁穿上都一样。
- **其他人也看得到：** 这个选择以 `woman` 一词加在原本就列出装备的那一行里发送。服务器无需改动，旧版游戏会忽略这个词。
- **数据库从存档中读取：** `players.body` 是生成列，由 `save_body(save)` 填入 `man` 或 `woman`。所有玩家的数据立即就有，也绝不会与存档不一致。存档缺失、过旧或损坏时算作 `man`。

**未采纳的方案：**
- 在商店单独出售女性物品：玩家要为同一套服装付两次钱。
- 第二个带骨架的模型：下载量翻倍，所有动画、碰撞和服装都要维护两份。
- 由服务器写入的列：同一事实的第二份副本，可能会过时。
- 不同的身高：脱落的滑雪板和镜头都按一种尺寸设定。

**代价：** 每套新服装都要检查两种剪裁。检查衣服层次的测试对两种剪裁都运行，因此耗时更长。使用女性滑雪者时，画面约多 22,000 个三角形，仍在 150 万的预算之内。

---

<a id="zh-hant"></a>

# ADR 30：男性與女性滑雪者

2026-12-27 決定。

**背景。** 以前不管穿什麼，每個人都是同一個男性滑雪者。玩家希望選擇男性或女性滑雪者，服裝也應該跟著改變。

**決策。**
- **在個人資料中切換。** 男性或女性，各有圖示。選擇時，滑雪者會在面板旁邊轉動展示。切換免費，除了滑行途中，隨時可以更改。
- **它描述的是滑雪者，不是玩家本人。** 遊戲絕不會詢問玩家的身分。所有人一開始都是原本的男性滑雪者。
- **一件物品，兩種剪裁。** 服裝只需購買一次，兩種版本都包含在內。沒有新增物品、價格或機率，切換也不會失去任何東西。
- **只影響外觀。** 骨架、身高、碰撞範圍、速度和得分都不變。
- **女性版本由同一套衣服製成。** `render/skier/woman.ts` 裡的 `fit()` 依位置和骨骼重新剪裁做好的服裝，`trimmings()` 再縫上頭髮和各套服裝的部件：學蘭變成水手服，聖誕老人有披肩，武士有蝴蝶結和束起的長髮，愛努長袍配項鍊和較短的頭髮。不會載入第二個模型。
- **Yuki 還是 Yuki。** 她的服裝是一個角色，誰穿上都一樣。
- **其他人也看得到。** 這個選擇以 `woman` 一詞加在原本就列出裝備的那一行裡傳送。伺服器不需要改動，舊版遊戲會忽略這個詞。
- **資料庫從存檔讀取。** `players.body` 是產生的欄位，由 `save_body(save)` 填入 `man` 或 `woman`。所有玩家的資料立刻就有，也絕不會與存檔不一致。存檔遺失、過舊或損壞時算作 `man`。

**未採納的方案。**
- 在商店另外販售女性物品：玩家要為同一套服裝付兩次錢。
- 第二個有骨架的模型：下載量加倍，所有動畫、碰撞和服裝都要維護兩份。
- 由伺服器寫入的欄位：同一事實的第二份副本，可能會過時。
- 不同的身高：脫落的滑雪板和鏡頭都依一種尺寸設定。

**代價。** 每套新服裝都要檢查兩種剪裁。檢查衣服層次的測試對兩種剪裁都執行，因此花的時間更長。使用女性滑雪者時，畫面約多 22,000 個三角形，仍在 150 萬的預算之內。
