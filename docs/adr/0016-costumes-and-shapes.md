# ADR 16: Equipment changes the 3D model

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** Every item only recoloured one shared model. Arief wants what you equip to change the skier's model.

**Decision.** Skis, hats and goggles each have their own shape, named in `src/config/gear.ts`. Four costumes replace the clothes on the same skeleton: Santa, Reindeer Mascot, Snow Haori and Snow Samurai. All four are SSR and come only from the gacha. A costume may hide the equipped hat, and the shop says so. The pumpkin head is built in code, `src/render/skier/pumpkin.ts`. Only what is worn is loaded.

**Rejected.** A different shape for every outfit: seventeen garments to rig and check for clipping, for differences nobody sees from behind.

**Cost.** Every costume must pass the layer check in `tests/skier.test.ts` in every pose. Shapes do not change handling: only the ski's `stats` do.

---

<a id="ja"></a>

# ADR 16: 装備で3Dモデルが変わる

**背景：** どのアイテムも、1つの共通モデルの色を変えるだけだった。Ariefは、装備したものでスキーヤーのモデルが変わることを求めている。

**決定：** 板、帽子、ゴーグルにはそれぞれ専用の形があり、`src/config/gear.ts` で名前を指定する。4つのコスチュームは、同じ骨格のまま服を置き換える。「サンタ」「トナカイ」「雪羽織」「雪武者」である。4つともSSRで、ガチャでしか手に入らない。コスチュームによっては装備中の帽子が隠れることがあり、ショップにその旨を表示する。「かぼちゃ頭」はコード `src/render/skier/pumpkin.ts` で作る。読み込むのは身につけているものだけとする。

**見送った案：** ウェアごとに違う形を作る案。17着分のリギングとめり込みの確認が必要になるが、後ろからではだれも違いに気づかない。

**代償：** どのコスチュームも、すべてのポーズで `tests/skier.test.ts` のレイヤー検査に通らなければならない。形は操作性を変えない。変えるのは板の `stats` だけである。

---

<a id="zh-cn"></a>

# ADR 16：装备会改变 3D 模型

**背景：** 以前每件物品都只是给同一个共用模型换颜色。Arief 希望装备的东西能改变滑雪者的模型。

**决策：** 滑雪板、帽子和护目镜各有自己的造型，名称写在 `src/config/gear.ts` 中。四套特殊装扮在同一副骨架上替换衣服：圣诞老人、驯鹿玩偶装、雪羽织和雪武士。四套都是 SSR，只能从扭蛋获得。特殊装扮可能会遮住已装备的帽子，商店里会说明。南瓜头由代码 `src/render/skier/pumpkin.ts` 生成。只加载穿在身上的东西。

**未采纳的方案：** 每件服装都做不同的造型：需要为十七件衣服绑定骨骼并检查穿模，而这些差别从背后根本看不出来。

**代价：** 每套特殊装扮都必须在所有姿势下通过 `tests/skier.test.ts` 中的衣物层次检查。造型不影响操控：只有滑雪板的 `stats` 会影响。

---

<a id="zh-hant"></a>

# ADR 16：裝備會改變 3D 模型

**背景。** 所有物品都只是替同一個共用模型換顏色。Arief 希望裝備的東西會改變滑雪者的模型。

**決策。** 滑雪板、帽子和護目鏡各有自己的形狀，名稱定義在 `src/config/gear.ts`。四套變裝服在同一副骨架上取代原本的衣服：Santa、Reindeer Mascot、Snow Haori 和 Snow Samurai。四套都是 SSR，只能從轉蛋取得。變裝服可能會遮住已裝備的帽子，商店會說明這一點。南瓜頭由程式碼 `src/render/skier/pumpkin.ts` 建立。只載入穿戴中的東西。

**未採納的方案。** 每件服裝都做不同的形狀：要綁定十七件衣服並檢查穿模，而那些差異從背後根本看不出來。

**代價。** 每套變裝服在每個姿勢下都必須通過 `tests/skier.test.ts` 中的圖層檢查。形狀不影響操控：只有滑雪板的 `stats` 會。
