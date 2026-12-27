# ADR 7: Local save, validated on load

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** No backend. Players edit localStorage, and old saves outlive old code.

**Decision.** One versioned key, parsed field by field. Bad fields fall back to defaults instead of throwing.

**Cost.** Coins and scores can be edited by the player. It is a single-player game, so that is fine.

---

<a id="ja"></a>

# ADR 7: ローカルに保存し、読み込み時に検証する

**背景：** バックエンドはない。プレイヤーはlocalStorageを編集できるし、古いセーブデータは古いコードより長く残る。

**決定：** バージョン付きのキーを1つだけ使い、項目ごとに解析する。不正な項目は、例外を投げずに初期値へ戻す。

**代償：** コインとスコアはプレイヤーが書き換えられる。ひとり用のゲームなので問題ない。

---

<a id="zh-cn"></a>

# ADR 7：本地存档，加载时校验

**背景：** 没有后端。玩家会修改 localStorage，而旧存档会比旧代码活得更久。

**决策：** 只用一个带版本号的键，逐个字段解析。无效字段回退到默认值，而不是抛出错误。

**代价：** 玩家可以修改金币和分数。这是单人游戏，所以没有关系。

---

<a id="zh-hant"></a>

# ADR 7：本機存檔，載入時驗證

**背景。** 沒有後端。玩家會編輯 localStorage，舊存檔也會比舊程式碼活得更久。

**決策。** 使用一個帶版本的鍵，逐欄解析。有問題的欄位改用預設值，不拋出錯誤。

**代價。** 玩家可以自行修改金幣和分數。這是單人遊戲，所以沒關係。
