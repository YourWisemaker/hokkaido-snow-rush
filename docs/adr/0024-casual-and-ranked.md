# ADR 24: Casual and ranked rooms

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27.

**Context.** Since ADR 23 every multiplayer race moves the rank. Arief wants a way to race where the rank cannot fall, for playing with friends, for beginners and for a phone on a bad connection.

**Decision.**
- **The room has the kind, not the race.** It is chosen when the room is made and stays, so nobody joins for fun and finds EXP gone. The host cannot switch it. The lobby says "Casual" or "Ranked" beside the code.
- **Casual changes nothing that lasts except Bitcoin.** No EXP, no win, no loss, also for whoever leaves. Bitcoin is paid as in a ranked race, so that casual is not the poor choice.
- **Asked every time.** Opening Multiplayer shows both with one line each. After that there are only rooms and matches of that kind. Since v0.1.68 only the chosen kind is on the screen, and Change above the rooms goes back to the question (before that, tabs showed both), and whoever leaves a room sees rooms like it. In v0.1.46 it asked once and remembered: Arief wants the choice to stay visible.
- **Two lists.** Ranked shows only ranked rooms, casual only casual ones. The server filters (`/rooms?ranked=1`), because an answer holds 30 rooms and one kind could push the other out.
- **Codes and invitations open both kinds.** A friend with a code gets in whatever their tab says. An invitation also goes before the first question.
- **Without the word `ranked` a room is casual**, so a game from before can never cost anybody EXP by accident.
- **Saved results** have a column `ranked`, empty for races from before.

**Rejected.**
- A switch in the lobby: somebody could turn it on a second before the start.
- Separate casual ranks or hidden numbers: casual means nothing is counted.
- Only public rooms for ranked: it would stop friends from trading wins, but also from racing each other for real. Again when a rank buys something, see ADR 23.

**Cost.** Two lists split the few players there are, so either can look empty when the other is not. If that happens often, the empty list should say how many rooms wait on the other side.

---

<a id="ja"></a>

# ADR 24: カジュアルとランク戦のルーム

2026-12-27に決定。

**背景：** ADR 23以降、マルチプレイのレースはすべてランクに影響する。Ariefは、友達と遊ぶとき、初心者、接続の悪いスマートフォンのために、ランクが下がらない競走の仕方を求めている。

**決定：**
- **種類はレースではなくルームが持つ：** ルームを作るときに選び、その後は変わらない。気軽に遊ぶつもりで入ったのにEXPが減っていた、ということは起きない。ホストにも切り替えられない。ロビーでは、コードの横に「カジュアル」か「ランク戦」と表示する。
- **カジュアルで後に残る変化はビットコインだけ：** EXPも勝ちも負けも付かず、途中で抜けた人も同じである。カジュアルが損な選択にならないよう、ビットコインはランク戦と同じだけ支払う。
- **毎回たずねる：** マルチプレイを開くと、両方を1行ずつの説明付きで表示する。その後は、選んだ種類のルームとマッチしか出てこない。v0.1.68からは選んだ種類だけを画面に出し、ルームの上の「Change（変更）」で選び直せる（それまではタブで両方を表示していた）。ルームを出た人には同じ種類のルームが表示される。v0.1.46では一度だけたずねて記憶していたが、Ariefは選択肢がいつも見えていることを望んでいる。
- **2つの一覧：** ランク戦ではランク戦のルームだけ、カジュアルではカジュアルのルームだけを表示する。絞り込みはサーバーで行う（`/rooms?ranked=1`）。1回の応答に入るのは30ルームなので、片方の種類がもう片方を押し出すおそれがあるためだ。
- **コードと招待では、どちらの種類にも入れる：** コードを持つフレンドは、どちらのタブを開いていても入れる。招待は、最初の質問よりも優先する。
- **`ranked` という語がなければカジュアルのルームとする。** 以前のバージョンのゲームのせいで、だれかが誤ってEXPを失うことは決してない。
- **保存する結果**には `ranked` の列があり、それ以前のレースでは空になる。

**見送った案：**
- ロビーに切り替えボタンを置く案。スタートの1秒前にランク戦へ変えることができてしまう。
- カジュアル専用のランクや、隠れた数値。カジュアルとは、何も数えないという意味である。
- ランク戦を公開ルームに限る案。友達同士で勝ちを融通することは防げるが、本気で競うこともできなくなる。ランクで何かが買えるようになったら、改めて検討する（ADR 23を参照）。

**代償：** 一覧を2つに分けると、少ないプレイヤーがさらに分かれるので、片方に人がいても、もう片方が空に見えることがある。それが頻繁に起きるなら、空の一覧に、もう片方で待っているルームの数を出すべきである。

---

<a id="zh-cn"></a>

# ADR 24：休闲房间和排位房间

决定于 2026-12-27。

**背景：** 自 ADR 23 起，每场多人比赛都会影响段位。Arief 想要一种段位不会下降的比赛方式，适合和好友一起玩、适合新手，也适合网络不好的手机。

**决策：**
- **类别属于房间，而不是比赛：** 创建房间时选定，之后不变，因此不会有人为了娱乐加入，却发现 EXP 没了。房主无法切换。大厅在房间码旁显示“Casual”（休闲）或“Ranked”（排位）。
- **除了比特币，休闲不会留下任何改变：** 没有 EXP，没有胜，没有负，中途离开的人也一样。比特币的发放与排位赛相同，因此选休闲并不吃亏。
- **每次都询问：** 打开 Multiplayer 时会显示两种类别，各有一行说明。之后只会看到该类别的房间和对局。从 v0.1.68 起，画面上只显示所选的类别，点房间列表上方的 Change（更改）可以重新选择（之前用标签同时显示两类）。离开房间的人会看到同类房间。v0.1.46 只问一次并记住选择：Arief 希望这个选择始终可见。
- **两个列表：** 排位只显示排位房间，休闲只显示休闲房间。由服务器过滤（`/rooms?ranked=1`），因为一次响应最多包含 30 个房间，一类可能会把另一类挤掉。
- **房间码和邀请对两类都有效：** 有房间码的好友，无论当前标签是哪一类都能进入。邀请也会跳过最初的询问。
- **没有写明 `ranked` 的房间就是休闲房间，** 因此旧版本的游戏绝不会意外让任何人失去 EXP。
- **保存的成绩** 有一列 `ranked`，以前的比赛此列为空。

**未采纳的方案：**
- 在大厅里放一个开关：有人可能在开始前一秒把它打开。
- 单独的休闲段位或隐藏数值：休闲的意思就是什么都不计。
- 排位只限公开房间：可以防止好友互相刷胜场，但也会让他们无法认真比一场。等段位能换到东西时再重新考虑，见 ADR 23。

**代价：** 两个列表会把本来就不多的玩家分开，因此可能一个看起来是空的，而另一个并不空。如果经常发生，空列表应该说明另一边有多少房间在等人。

---

<a id="zh-hant"></a>

# ADR 24：休閒房間與排名房間

決定於 2026-12-27。

**背景。** 自 ADR 23 起，每場多人比賽都會影響段位。Arief 想要一種段位不會下降的比賽方式，適合和好友玩、適合新手，也適合網路不穩的手機。

**決策。**
- **類型屬於房間，不屬於比賽。** 它在建立房間時選定，之後不變，所以不會有人為了好玩而加入，卻發現 EXP 不見了。房主無法切換。大廳會在房間代碼旁顯示「Casual」或「Ranked」。
- **休閒除了比特幣之外，不改變任何會留存的東西。** 沒有 EXP、沒有勝、沒有負，離開的人也一樣。比特幣的發放和排名賽相同，讓休閒不會成為吃虧的選擇。
- **每次都詢問。** 開啟 Multiplayer 時會顯示兩種選項，各附一行說明。之後只會看到該類型的房間和對戰。從 v0.1.68 起，畫面上只顯示所選的類型，點房間清單上方的 Change（變更）可以重新選擇（之前用分頁標籤同時顯示兩種）。離開房間的人會看到同類的房間。在 v0.1.46 中，它只問一次並記住：Arief 希望這個選擇一直看得到。
- **兩份清單。** 排名只顯示排名房間，休閒只顯示休閒房間。由伺服器過濾（`/rooms?ranked=1`），因為一次回應最多 30 個房間，其中一種可能會把另一種擠掉。
- **房間代碼和邀請可以進入兩種房間。** 好友有代碼就能進入，不管他們選的是哪個分頁標籤。邀請也會優先於一開始的詢問。
- **沒有 `ranked` 這個字的房間就是休閒房間**，所以舊版遊戲絕不會意外讓任何人損失 EXP。
- **儲存的成績**有一個 `ranked` 欄位，以前的比賽該欄位為空。

**未採納的方案。**
- 在大廳放一個開關：有人可能在開始前一秒把它打開。
- 另設休閒段位或隱藏數值：休閒就是什麼都不計算。
- 排名只限公開房間：這能阻止好友互相送勝場，但也讓他們無法認真地互相比賽。等到段位能換取東西時再考慮，見 ADR 23。

**代價。** 兩份清單把原本就不多的玩家分成兩半，所以其中一份可能看起來是空的，另一份卻不是。如果經常發生，空的清單應該顯示另一邊有多少房間在等待。
