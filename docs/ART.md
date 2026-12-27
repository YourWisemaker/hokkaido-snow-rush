# Art brief

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

One sentence: **a bluebird Hokkaido powder morning, as a PS4-era sports game would render it.**
Everything below describes real winter light and snow. Judge the game against how a clear powder day looks.

**Style decision (2026-12-25): realism at the level of a good PS3/PS4 game.** Believable materials, physical light, real reflections, camera effects. The forest keeps its layout, species, sizes and speed, but its surfaces have to reach the same realism as everything else. See ADR 8.

## Two pictures to aim for
- **Powder:** a skier hidden in their own plume, sun low and ahead with a starburst, long blue shadows from every trunk, parallel tracks catching side light, frosted birches glowing at the edges.
- **Carve:** crisp corduroy, saturated cyan jacket and orange trousers against white, deep blue sky, tall narrow snow-loaded firs, powder smoke hanging behind the skier.

## Rules
1. **Snow is never grey.** Lit snow is warm white, shadowed snow is clear blue (cobalt to periwinkle). The jump between the two carries the picture.
2. The sky is deep and saturated overhead, pale at the horizon. Not a flat light blue.
3. The sun sits low and in front or front-side, so shadows run towards the camera and spray is backlit.
4. Trees are **tall, narrow and loaded with snow**, dark blue-green only where the snow has fallen off. Birches are thin, white, branching, frosted.
5. Colour accents are few: the skier, lantern amber, village windows. Everything else is white and blue.
6. Depth in three layers: crisp near, blue-hazed middle forest, pale Mount Yōtei (a clean, symmetric Fuji-like cone with ridged gullies and a flat summit).
7. Realistic surfaces with fine detail at every distance. No cartoon outlines, painted cloud shapes, star-shaped sun drawings or visible facets.
8. The horizon line sits in the upper 40% of the frame while skiing. The slope must read as steep.

## Moods
| Location | Light | Palette | Feel |
|---|---|---|---|
| Hirafu | 08:40, morning sun ahead, clear | cobalt sky, warm white, long blue shadows | crisp, open, corduroy |
| Furano | 13:30, bright overcast with sun breaking through | pearl, pale jade, soft blue | hushed, deep, close trees, falling snow |
| Rusutsu | 16:05, golden hour | amber and rose light, violet shadows | fast, dramatic, windblown |
| Midnight | 22:30, moon and lanterns | indigo, moonlit blue snow, amber pools of light | calm, glowing, big soft flakes |
| Tomamu | 10:10, fresh morning, high thin cloud | pale blue, white frost, two mosaic towers, white runs on a dark mountain | wide, friendly, sparkling |
| Kurodake | 14:10, alpine sun, wind | deep blue, hard white, black crag | steep, bare, lonely, until the storm takes the view |

## UI
The world is realistic, the interface is the stylish layer on top: the polished, animated, collectible look of a modern Japanese action RPG menu. Gear costs the yen earned on the hill. The outfit gacha follows ADR 14: no real money, nothing timed, chances always on screen.

1. **Shapes.** Crisp plates with two cut corners, or slanted bars. No rounded cards, no glass blur. Tokens (`--cut`, `--slant`, `--hex`, `--gem`) live in `src/ui/css/base.css`.
2. **Colour.** Deep navy, clean white, ice blue `#8fdcff` and gold `#f5cf73` line work, one hot accent `#e3174c`. Each screen has one hot button. Rarity adds blue (R), violet (SR) and gold with a pale rainbow edge (SSR) to gear and pulls, nowhere else.
3. **Type.** Zen Kaku Gothic New: 900 slanted for names and numbers, 700 and 400 for text. English leads, Japanese sits beside it. 11 px is the smallest size on phones.
4. **Motifs.** Snow crystal, four-point star, halftone dots, diagonal bands. Icons and gear drawings are our own SVGs in `icons.tsx`.
5. **Motion.** Fast out, soft landing, staggered entrances, transform and opacity only. Diagonal bands cover the moment a world is built. The resting style is always the finished state, so `Calm menus` in Settings and the system's reduced motion setting can drop every animation.
6. **HUD.** Readable first: ivory type on dark navy glass that fades out towards the course, with pale gold hairlines and four-point stars. The glass stays dark behind the words, and is checked on bright snow and at night. The speed dial's arc runs from ice blue to orange. Places on the leaderboard sit in gems: gold, silver and bronze for the first three. Readouts and call-outs keep to the edges and corners, never over the skier or the line ahead.
7. **Derived, not saved.** Player level, gear stars, difficulty and rank come from existing data (`meta.ts`). The interface keeps only what has been seen and the calm switch, under its own storage key.
8. **Gacha.** Prices, chances, guarantee and refunds are read from `src/config/gacha.ts`, never typed into the screen. A pull is paid and saved before it plays: a cup throws dice, one for each outfit, that flicker and stop on the colour of the rarity, the best last, then one card at a time. No fake near misses, no flashing, Skip at every step.
9. **Trying on.** Any outfit can be seen on the real skier before it is owned. Only a button that says so equips it.
10. **Yuki.** She stands in the bottom left corner on every screen (bottom right on pause), on the bottom edge or behind the solid top edge of a panel, never cut off in mid-air. Without room she is a framed portrait. Her words start beside her hair and never reach the skier. Never over a button, a price, a chance or the outfit being tried on. No canvas of hers runs during a ski run or behind another layer. Lines are data in `src/config/yukiLines.ts`, topics are chosen in `yukiTalk.ts`, movement in `yukiMotion.ts`. A new feature players may ask about gets a line and, if needed, a question.
11. **Grid.** One margin (`--pad`, 24 px, 14 px on phones), 8 px inside a group, 24 px or more between groups, coins always at the top right. Home is one column on the right that ends in Start run; the middle belongs to the mountain and the skier. Small things (records, photo, help, settings) have no plate. Shade only behind words, so a morning stays a morning.
12. Text contrast is at least 4.5:1. Every screen works by keyboard, with visible focus, and by touch at 844x390 and 390x844.

**Location card pictures** are the game itself. After a visible change to the world, start the dev server and run `node src/ui/art/capture.mjs <port>`. It rewrites `src/ui/art/*.jpg` with the same framing, about 50 to 90 KB each. Never edit them by hand.

## Skier detail bar
The skier is on screen all game, so they get the most detail. Target: clothes that behave as cloth over a body.

1. **Folds follow the pose.** Creases bunch at the inner elbow, waist, hip and behind the knee as joints bend. The back pulls tight in a tuck.
2. **Wind shows on the clothes.** Hem, sleeves and trousers ripple more with speed and boost. Pom, goggle strap, zip pull and pole straps lag and flutter.
3. **Materials differ.** Glossy puffy nylon, matte woven trousers, ribbed wool, hard plastic boots with buckles, mirrored lens that reflects sky and sun, stitched gloves with separate fingers. Seams, pocket zips, a lift pass. Snow builds up on boots, knees and hem in powder and after a fall.
4. **Skis are real skis.** Readable top-sheet graphic, metal edges, detailed bindings and brakes.
5. **Nothing hollow or bare.** Hair under the beanie, neck inside the collar, an inside to the hat, hem closed around the hips, cuffs over the boots.
6. **Falls end in a plausible sprawl.** Spine and hips have limits, the torso never folds over the legs.

Judge from the chase camera first (directly behind, in a tuck), then at 2 m. Budget: 60k triangles and 1.5 MB for the player, a lighter version for other skiers.

## Moon detail bar
The moon is the hero of Hokkaido Midnight. It has to hold up as a close-up in photo mode.

1. **Recognisable surface.** The real layout of dark maria, bright highlands, and ray craters such as Tycho. Not a plain disc, not random blotches.
2. **It is a sphere.** Slightly gibbous, soft terminator, craters picking up relief near the shadow edge, a hint of earthshine on the dark side.
3. **It lights the air.** Layered halo, faint 22 degree ring when the weather is thin, silver rims on clouds that pass in front of it.
4. **It lights the scene.** Moonlight direction matches the disc. Cool glints on the snow below it, soft rim light on Mount Yōtei and the treetops.
5. Crisp at normal field of view, larger than life as in an anime film but smaller than Yōtei. Bloom never washes out the surface.

## Light and reflection bar
1. **Sun path on snow.** A bright, broken band of glare runs from under the sun towards the camera, strongest on groomed and icy snow, weak in fresh powder. It moves with the camera.
2. **Sparkle.** Thousands of tiny glints inside and around that path that twinkle as the view moves, stable when it does not.
3. **Sheen.** Corduroy ridges and scraped snow catch a soft specular edge. Shadows stay clear blue.
4. **Exposure like a camera.** The sun may burn out, the snow around it glows, everything else keeps detail. Lit snow is white, never yellow or grey, except at golden hour.
5. **Lake Tōya, Rusutsu.** The lake fills the valley below the run with Nakajima island in the middle. It never freezes. Water is dark and calm with a long golden sun path, broken by ripples, and the far shore is hazed.
6. **Moon path, Midnight.** The same effect, cool and dimmer, on the snow under the moon.
7. **Camera.** Motion blur at speed, gentle bloom, very light grain. The skier stays sharp.

## Forest detail bar
1. Same trees in the same places, same LOD scheme and budget. This is a surface and shading upgrade, not a rebuild.
2. Needles read as needles: alpha-tested or fine-cut sprays at the snow edges, not smooth green sheets. Snow on boughs has soft irregular edges, crumbs and thickness, not egg-shaped lumps.
3. Bark has relief and colour variation. Birch bark peels, with dark knots.
4. Sunlight shines through frosted twigs and thin snow. Shaded snow is blue, contact shadow sits under every bough and around every trunk.
5. Rocks are layered basalt with cracks, frost and wind-packed snow.
6. No dot pattern in fades: temporal anti-aliasing smooths the dither.

---

<a id="ja"></a>

# アートの方針

ひとことで言えば、**PS4時代のスポーツゲームが描くような、快晴の北海道のパウダーの朝。**
以下はすべて、実際の冬の光と雪の様子を述べている。晴れたパウダー日和が実際にどう見えるかを基準に、ゲームを評価する。

**スタイルの決定（2026-12-25）：良質なPS3/PS4ゲームと同じレベルのリアルさ。** 説得力のあるマテリアル、物理的な光、本物らしい反射、カメラの効果。森は配置、樹種、大きさ、描画速度をそのまま保つが、表面はほかのすべてと同じリアルさに達しなければならない。ADR 8を参照。

## 目指す2枚の絵
- **パウダー：** 自分の上げた雪煙に隠れたスキーヤー。低い太陽が正面で光芒を放ち、すべての幹から長く青い影が伸び、並んだシュプールが横からの光を受け、霜の付いた樺の縁が輝く。
- **カービング：** くっきりした圧雪の縞。白を背に映える鮮やかなシアンのジャケットとオレンジのパンツ、深く青い空、雪をまとった背の高い細いモミ、スキーヤーの後ろに漂うパウダーの雪煙。

## ルール
1. **雪は決して灰色にしない。** 光の当たる雪は暖かい白、影の雪は澄んだ青（コバルトからペリウィンクル）。この2つの落差が絵を支える。
2. 空は、頭上では深く鮮やかに、地平線では淡くする。のっぺりした水色にしない。
3. 太陽は低く、正面または斜め前に置く。影はカメラに向かって伸び、雪しぶきは逆光になる。
4. 木は**背が高く、細く、雪をまとっている**。暗い青緑が見えるのは、雪が落ちたところだけにする。樺は細く、白く、枝分かれし、霜が付いている。
5. 差し色は少なくする：スキーヤー、灯籠の琥珀色、村の窓。それ以外はすべて白と青にする。
6. 奥行きは3層にする：くっきりした手前、青くかすむ中ほどの森、淡い羊蹄山（尾根と谷筋が刻まれ、頂上が平らな、富士山に似た端正な左右対称の円錐）。
7. どの距離でも細かなディテールのある、リアルな表面にする。漫画のような輪郭線、描いたような雲の形、星形の太陽の絵、目に見える角ばった面は使わない。
8. 滑走中、地平線は画面の上から40%以内に置く。斜面が急に見えなければならない。

## 雰囲気
| コース | 光 | 色調 | 印象 |
|---|---|---|---|
| ヒラフ | 08:40、正面に朝日、快晴 | コバルトの空、暖かい白、長く青い影 | 爽やか、開放的、圧雪バーン |
| 富良野 | 13:30、日の差し込む明るい曇り空 | 真珠色、淡い翡翠色、柔らかい青 | 静けさ、深い雪、間近の木々、降る雪 |
| ルスツ | 16:05、ゴールデンアワー | 琥珀色と薔薇色の光、紫の影 | 速い、劇的、吹きつける風 |
| ミッドナイト | 22:30、月と灯籠 | 藍色、月明かりの青い雪、琥珀色の光だまり | 穏やか、ほのかな輝き、大きく柔らかい雪片 |
| トマム | 10:10、さわやかな朝、高い薄雲 | 淡い青、白い霧氷、モザイク柄の2本のタワー、暗い山に白いゲレンデ | 広々、親しみやすい、きらめき |
| 黒岳 | 14:10、高山の日差し、風 | 深い青、硬い白、黒い岩 | 急、むき出し、孤独。やがて猛吹雪が視界を奪う |

## UI
世界はリアルに、インターフェースはその上に重なるスタイリッシュな層にする。現代の日本のアクションRPGのメニューのように、磨き上げられ、動きがあり、集めたくなる見た目を目指す。装備は斜面で稼いだ円で買う。ウェアのガチャはADR 14に従う：現実のお金は使わず、時間制限を設けず、確率は常に画面に出す。

1. **形：** 2つの角を切り落とした端正なプレート、または斜めのバー。角丸のカードも、すりガラスのぼかしも使わない。トークン（`--cut`、`--slant`、`--hex`、`--gem`）は `src/ui/css/base.css` にある。
2. **色：** 深い紺、澄んだ白、氷の青 `#8fdcff` と金 `#f5cf73` の線、強い差し色は `#e3174c` の1色だけ。強い色のボタンは各画面に1つとする。レア度の色は、青（R）、紫（SR）、淡い虹色の縁が付いた金（SSR）で、装備とガチャにだけ使う。
3. **文字：** Zen Kaku Gothic New。名前と数字は斜体の900、文章は700と400。英語を主とし、日本語を横に添える。スマートフォンでの最小サイズは11 px。
4. **モチーフ：** 雪の結晶、四芒星、網点、斜めの帯。アイコンと装備の絵は、`icons.tsx` にある自作のSVGを使う。
5. **動き：** 素早く出て柔らかく止まり、時間差で現れる。動かすのはtransformとopacityだけとする。ワールドを構築する間は、斜めの帯で覆う。静止時のスタイルは常に完成した状態にしておき、設定の `Calm menus` やシステムの「視差効果を減らす」設定で、すべてのアニメーションを省けるようにする。
6. **HUD：** 読みやすさを最優先する。コースに向かって薄れていく濃紺のガラスにアイボリーの文字を載せ、淡い金の細い線と四つの角の星を添える。文字の後ろのガラスは必ず濃くし、明るい雪の上と夜の両方で確認する。速度計の弧は氷の青からオレンジへ変わる。順位表の順位は宝石に入れ、上位3人は金、銀、銅にする。数値や通知は画面の端と隅に置き、スキーヤーや進む先のラインには決して重ねない。
7. **保存せず、導き出す：** プレイヤーレベル、装備の星、難易度、評価は既存のデータから求める（`meta.ts`）。インターフェースが自分のストレージキーに保存するのは、何を見たかと、演出を減らすスイッチだけとする。
8. **ガチャ：** 価格、確率、保証、払い戻しは `src/config/gacha.ts` から読み、画面に直接書かない。ガチャは再生の前に支払いと保存を済ませる。カップからウェア1着につき1つのサイコロが投げられ、色を変えながら転がってレア度の色で止まる。最も良いものが最後に止まり、その後カードを1枚ずつ見せる。偽の「惜しい」演出も点滅も使わず、どの段階でもスキップできるようにする。
9. **試着：** どのウェアも、手に入れる前に実際のスキーヤーに着せて見られる。装備するのは、そう書かれたボタンを押したときだけとする。
10. **ユキ：** どの画面でも左下の隅（一時停止中は右下）で、画面の下端か、パネルの不透明な上端の後ろに立つ。宙で途切れて見えることは決してない。場所がないときは、額縁入りの肖像にする。セリフは髪の横から始まり、スキーヤーには決してかからない。ボタン、価格、確率、試着中のウェアには決して重ねない。滑走中や別のレイヤーの後ろにいるときは、ユキのキャンバスを動かさない。セリフは `src/config/yukiLines.ts` のデータで、話題は `yukiTalk.ts`、動きは `yukiMotion.ts` で決める。プレイヤーが質問しそうな新機能にはセリフを1つ、必要なら質問も加える。
11. **グリッド：** 余白は1種類（`--pad`、24 px、スマートフォンでは14 px）。グループ内は8 px、グループ間は24 px以上とし、コインは常に右上に置く。ホームは右側の1列で、一番下が「滑走開始」になる。中央は山とスキーヤーのために空ける。小さな項目（記録、写真、ヘルプ、設定）にはプレートを付けない。影を敷くのは文字の後ろだけにし、朝の景色を朝のまま見せる。
12. 文字のコントラストは4.5:1以上にする。どの画面も、フォーカスが見える状態でキーボードから操作でき、844x390と390x844のタッチでも操作できるようにする。

**コースのカード画像**は、ゲームそのものの画面である。ワールドの見た目を変えたら、開発サーバーを起動して `node src/ui/art/capture.mjs <port>` を実行する。`src/ui/art/*.jpg` が同じ構図で書き直され、1枚は約50〜90 KBになる。手作業では決して編集しない。

## スキーヤーのディテールの基準
スキーヤーはゲーム中ずっと画面にいるので、最も細かく作り込む。目標は、体を覆う布として振る舞う服である。

1. **しわは姿勢に従う。** 関節が曲がると、肘の内側、腰、股関節、膝の裏にしわが寄る。クラウチング姿勢では背中がぴんと張る。
2. **風が服に現れる。** 速度やブーストが上がるほど、裾、袖、パンツが強く波打つ。ポンポン、ゴーグルのストラップ、ジッパーの引き手、ストックのストラップは、遅れて動き、はためく。
3. **素材が見分けられる。** つやのある中綿入りナイロン、つや消しの織物のパンツ、リブ編みのウール、バックル付きの硬いプラスチックのブーツ、空と太陽を映すミラーレンズ、指が分かれた縫い目のある手袋。縫い目、ポケットのジッパー、リフト券。パウダーの中や転倒の後は、ブーツ、膝、裾に雪が付く。
4. **板は本物のスキー板にする。** はっきり読み取れるトップシートの絵柄、金属のエッジ、作り込んだビンディングとブレーキ。
5. **空洞やむき出しの部分を作らない。** ニット帽の下には髪、襟の中には首、帽子には内側があり、裾は腰の周りで閉じ、パンツの裾はブーツにかぶさる。
6. **転倒は、ありえる姿勢で終わる。** 背骨と股関節には可動範囲があり、上半身が脚の上に折り重なることは決してない。

まず追従カメラ（真後ろ、クラウチング姿勢）で、次に2 mの距離で評価する。予算：プレイヤーは三角形60kと1.5 MB、ほかのスキーヤーには軽い版を使う。

## 月のディテールの基準
月は、北海道ミッドナイトの主役である。写真モードのアップにも耐えなければならない。

1. **見覚えのある表面。** 暗い海、明るい高地、ティコのような光条クレーターを、実際の配置どおりに描く。のっぺりした円盤にも、でたらめな染みにもしない。
2. **球体である。** わずかに欠け、明暗の境目は柔らかく、影の縁に近いクレーターほど起伏が際立ち、暗い側にはかすかな地球照がある。
3. **空気を照らす。** 何層にもなった光の暈、薄曇りのときのかすかな22度の輪、前を横切る雲の銀色の縁。
4. **シーンを照らす。** 月光の向きは月の位置と一致させる。月の下の雪には冷たいきらめき、羊蹄山と木々の梢には柔らかい縁の光を入れる。
5. 通常の画角でくっきり見えるようにする。アニメ映画のように実際より大きく、ただし羊蹄山よりは小さくする。ブルームで表面を決して白く飛ばさない。

## 光と反射の基準
1. **雪に伸びる太陽の光の道。** 太陽の真下からカメラに向かって、途切れ途切れの明るい輝きの帯が伸びる。圧雪や凍った雪で最も強く、新雪のパウダーでは弱い。カメラと一緒に動く。
2. **きらめき。** 光の道の中と周りで、何千もの小さな輝きが、視点の動きに合わせて瞬く。視点が止まっているときは安定している。
3. **つや。** 圧雪の縞の山と削れた雪が、柔らかい反射の縁を帯びる。影は澄んだ青のまま保つ。
4. **カメラのような露出。** 太陽は白く飛んでもよく、その周りの雪は輝くが、ほかはすべてディテールを保つ。光の当たる雪は白で、ゴールデンアワーを除き、決して黄色や灰色にしない。
5. **ルスツの洞爺湖。** コースの眼下の谷を湖が満たし、中央に中島がある。湖は決して凍らない。水は暗く穏やかで、金色の太陽の光の道が長く伸び、さざ波で途切れ、対岸はかすんでいる。
6. **ミッドナイトの月の光の道。** 月の下の雪に、同じ効果を、より冷たく、より暗く入れる。
7. **カメラ。** 高速時のモーションブラー、控えめなブルーム、ごく薄い粒子。スキーヤーは常に鮮明に保つ。

## 森のディテールの基準
1. 同じ場所に同じ木を置き、LODの方式と予算も同じにする。これは表面と陰影の改良であり、作り直しではない。
2. 針葉は針葉に見えるようにする。雪の縁では、つるりとした緑の板ではなく、アルファテストか細かく切り抜いた枝葉を使う。枝の雪は、縁が柔らかく不規則で、崩れた粒と厚みがあり、卵形の塊にはしない。
3. 樹皮には起伏と色のむらを付ける。樺の樹皮はめくれ、暗い節がある。
4. 霜の付いた小枝と薄い雪を、日光が透ける。日陰の雪は青く、すべての枝の下とすべての幹の周りに接触影が落ちる。
5. 岩は、ひび、霜、風で締まった雪を伴う、層状の玄武岩にする。
6. フェードに点の模様を出さない。ディザはテンポラルアンチエイリアスで滑らかにする。

---

<a id="zh-cn"></a>

# 美术说明

一句话概括：**北海道粉雪天的湛蓝早晨，如同 PS4 时代的体育游戏所呈现的那样。**
下文描述的都是真实的冬日光线和雪。请以晴朗粉雪天的真实样子来评判这款游戏。

**风格决策（2026-12-25）：达到优秀 PS3/PS4 游戏水准的写实。** 可信的材质、符合物理的光照、真实的反射、镜头效果。森林保留原有的布局、树种、尺寸和速度，但表面必须达到与其他部分相同的写实程度。见 ADR 8。

## 要追求的两幅画面
- **粉雪：** 滑雪者藏在自己扬起的雪雾中，前方低垂的太阳带着星芒，每根树干都投下长长的蓝色影子，平行的雪痕映着侧光，结霜的白桦边缘发亮。
- **刻滑：** 清晰的压雪纹，鲜艳的青色外套和橙色裤子映衬着白雪，深蓝的天空，又高又窄、披着积雪的冷杉，粉雪如烟般悬在滑雪者身后。

## 规则
1. **雪永远不是灰色的。** 受光的雪是暖白色，阴影中的雪是清澈的蓝色（从钴蓝到长春花蓝）。整幅画面靠这两者之间的反差支撑。
2. 天空在头顶深而饱和，在地平线处浅淡。不是平涂的浅蓝色。
3. 太阳低垂，位于前方或侧前方，因此影子朝镜头延伸，飞溅的雪处于逆光中。
4. 树木 **又高又窄，积满了雪**，只有积雪掉落的地方才露出深蓝绿色。白桦纤细、洁白、枝杈分明、结着霜。
5. 点缀色很少：滑雪者、灯笼的琥珀色、村庄的窗户。其他一切都是白色和蓝色。
6. 三层景深：清晰的近景，蒙着蓝色雾气的中景森林，浅淡的羊蹄山（轮廓干净对称的锥形，类似富士山，有带棱脊的沟壑和平坦的山顶）。
7. 写实的表面，在任何距离都有精细的细节。没有卡通描边、手绘的云朵形状、星形的太阳图案或看得见的多边形棱面。
8. 滑行时，地平线位于画面上方 40% 的范围内。山坡必须看起来很陡。

## 氛围
| 雪场 | 光线 | 色调 | 感觉 |
|---|---|---|---|
| Grand Hirafu | 08:40，前方是早晨的太阳，晴朗 | 钴蓝天空、暖白、长长的蓝色影子 | 清爽、开阔、压雪纹 |
| 富良野 | 13:30，明亮的阴天，阳光穿透云层 | 珍珠色、浅玉色、柔和的蓝 | 寂静、幽深、树木贴近、飘雪 |
| 留寿都 | 16:05，黄金时刻 | 琥珀色和玫瑰色的光，紫色影子 | 快速、壮观、风吹雪 |
| 午夜 | 22:30，月亮和灯笼 | 靛蓝、月光下的蓝雪、一片片琥珀色的光 | 宁静、发光、柔软的大片雪花 |
| Tomamu | 10:10，清新的早晨，高空薄云 | 淡蓝、白色雾凇、两座马赛克高塔、深色山上的白色雪道 | 宽阔、亲切、闪亮 |
| 黑岳 | 14:10，高山阳光，有风 | 深蓝、硬朗的白、黑色岩壁 | 陡峭、裸露、孤寂，直到暴风雪吞没视野 |

## UI
世界是写实的，界面则是覆盖其上的时尚层：像现代日式动作 RPG 的菜单那样精致、有动感，让人想收集。装备用在山坡上赚到的日元购买。服装扭蛋遵循 ADR 14：没有真实货币，没有限时内容，概率始终显示在屏幕上。

1. **形状：** 轮廓清晰、切去两角的面板，或倾斜的长条。没有圆角卡片，没有毛玻璃模糊。相关变量（`--cut`、`--slant`、`--hex`、`--gem`）在 `src/ui/css/base.css` 中。
2. **颜色：** 深海军蓝、纯净的白，冰蓝 `#8fdcff` 和金色 `#f5cf73` 的线条，以及一种醒目的强调色 `#e3174c`。每个画面只有一个醒目按钮。稀有度为装备和扭蛋加上蓝色（R）、紫色（SR）以及带浅彩虹边缘的金色（SSR），不用于其他地方。
3. **字体：** Zen Kaku Gothic New：名字和数字用倾斜的 900，正文用 700 和 400。以英语为主，日语放在旁边。手机上最小字号为 11 px。
4. **图案元素：** 雪晶、四角星、网点、斜条纹。图标和装备图画都是我们自己的 SVG，位于 `icons.tsx` 中。
5. **动效：** 快速启动，柔和落定，依次错开进入，只使用 transform 和 opacity。生成世界的那一刻用斜条纹遮住。静止样式始终就是最终状态，因此设置中的 `Calm menus`（平静菜单）和系统的减少动态效果设置可以去掉所有动画。
6. **HUD：** 可读性第一：象牙白的字放在深蓝玻璃上，玻璃朝雪道方向渐隐，配淡金细线和四角星。文字后面的玻璃始终保持深色，并在明亮的雪地和夜晚检查过。速度表的弧线从冰蓝过渡到橙色。排名的名次放在宝石里，前三名为金、银、铜。读数和提示都放在边缘和角落，绝不遮住滑雪者或前方路线。
7. **推导而来，不另行保存：** 玩家等级、装备星级、难度和评级都由现有数据得出（`meta.ts`）。界面只保存哪些内容已经看过以及平静菜单的开关，使用自己的存储键。
8. **扭蛋：** 价格、概率、保底和返还都从 `src/config/gacha.ts` 读取，绝不直接写在画面里。抽取在播放之前就已付款并保存：杯子掷出骰子，每件服装一颗，骰子不断变色，最后停在稀有度的颜色上，最好的最后停下，然后逐张翻开卡片。没有“差一点就中”的假象，没有闪烁，每一步都可以跳过。
9. **试穿：** 任何服装在拥有之前，都可以在真实的滑雪者身上看到效果。只有明确写着装备的按钮才会装备它。
10. **Yuki：** 她在每个画面都站在左下角（暂停时在右下角），站在底边上，或站在面板清晰的上边缘后面，绝不会在半空中被截断。没有空间时，她会变成带边框的肖像。她的话从头发旁边开始，绝不延伸到滑雪者身上。绝不遮住按钮、价格、概率或正在试穿的服装。滑行时或被其他图层遮住时，她的 canvas 都不运行。台词是 `src/config/yukiLines.ts` 中的数据，话题由 `yukiTalk.ts` 选择，动作在 `yukiMotion.ts` 中。玩家可能会问到的新功能要有一句台词，必要时再加一个问题。
11. **网格：** 统一的边距（`--pad`，24 px，手机上 14 px），组内 8 px，组间 24 px 或更多，金币始终在右上角。主页右侧是一列，以 Start run（开始滑行）结尾；中间留给山和滑雪者。小项目（记录、照片、帮助、设置）没有面板。只在文字后面加暗，让早晨仍然像早晨。
12. 文字对比度至少为 4.5:1。每个画面都能用键盘操作，并有可见的焦点，也能在 844x390 和 390x844 下触控操作。

**雪场卡片的图片** 就是游戏本身。世界有可见的改动后，启动开发服务器并运行 `node src/ui/art/capture.mjs <port>`。它会用相同的构图重写 `src/ui/art/*.jpg`，每张约 50 到 90 KB。绝不要手动编辑这些图片。

## 滑雪者细节标准
滑雪者在整个游戏中都在画面上，因此细节最多。目标：衣服像真正的布料一样覆盖在身体上。

1. **褶皱随姿势变化。** 关节弯曲时，肘内侧、腰部、髋部和膝后会聚起褶皱。下蹲时背部绷紧。
2. **衣服能表现出风。** 速度越快、冲刺时，下摆、袖子和裤子飘动得越厉害。绒球、护目镜带、拉链头和雪杖腕带会滞后并飘动。
3. **材质各不相同。** 有光泽的蓬松尼龙、哑光的梭织裤子、罗纹羊毛、带扣的硬塑料雪靴、反射天空和太阳的镜面镜片、分指的缝制手套。接缝、口袋拉链、一张缆车票。在粉雪中和摔倒之后，雪会积在雪靴、膝盖和下摆上。
4. **滑雪板就是真正的滑雪板。** 清晰可辨的板面图案、金属边刃、精细的固定器和止滑器。
5. **没有空洞或裸露的地方。** 针织帽下有头发，脖子在衣领里，帽子有内侧，下摆围住髋部，裤脚盖住雪靴。
6. **摔倒最后的姿势合理。** 脊柱和髋部有活动限度，躯干绝不会折叠到腿上。

先从追踪镜头判断（正后方，下蹲姿势），再从 2 m 处判断。预算：玩家为 60k 个三角形和 1.5 MB，其他滑雪者使用较轻的版本。

## 月亮细节标准
月亮是北海道午夜的主角。在照片模式的特写中也必须经得起看。

1. **能认出的表面。** 真实分布的暗色月海、明亮的高地，以及第谷等辐射纹环形山。不是一个素面圆盘，也不是随机的斑块。
2. **它是球体。** 略呈凸月，明暗交界线柔和，环形山在阴影边缘附近显出起伏，暗面有一点地球反照。
3. **它照亮空气。** 分层的月晕，云层较薄时有淡淡的 22 度光环，从它前面飘过的云有银色边缘。
4. **它照亮场景。** 月光方向与月面位置一致。下方雪面有清冷的闪光，羊蹄山和树梢有柔和的轮廓光。
5. 在正常视场角下清晰，像动漫电影中那样比真实的更大，但比羊蹄山小。泛光绝不能让表面细节消失。

## 光照与反射标准
1. **雪上的太阳光路。** 一条明亮而断续的眩光带从太阳下方朝镜头延伸，在压好的雪和结冰的雪上最强，在新鲜粉雪上较弱。它随镜头移动。
2. **闪烁。** 光路内外有成千上万个细小光点，视角移动时闪动，静止时保持稳定。
3. **光泽。** 压雪纹的棱线和被刮过的雪面边缘有柔和的高光。阴影保持清澈的蓝色。
4. **像相机一样曝光。** 太阳可以过曝，周围的雪发亮，其他一切都保留细节。除黄金时刻外，受光的雪是白色，绝不发黄或发灰。
5. **洞爷湖，留寿都。** 湖水填满雪道下方的山谷，中间是中岛。它从不结冰。水面深暗而平静，有一条长长的金色太阳光路，被涟漪打断，远处的湖岸笼罩在雾气中。
6. **月亮光路，午夜。** 相同的效果，更冷、更暗，出现在月亮下方的雪上。
7. **镜头。** 高速时有动态模糊，柔和的泛光，非常轻的颗粒。滑雪者保持清晰。

## 森林细节标准
1. 同样的树在同样的位置，LOD 方案和预算不变。这是表面和着色的升级，不是重建。
2. 针叶看起来就是针叶：雪的边缘处是经过 alpha 测试或精细裁切的枝簇，而不是光滑的绿色薄片。枝上的雪有柔和不规则的边缘、碎屑和厚度，不是鸡蛋形的团块。
3. 树皮有起伏和颜色变化。白桦树皮会剥落，带有深色的结疤。
4. 阳光透过结霜的细枝和薄雪。阴影中的雪是蓝色，每根枝条下面和每根树干周围都有接触阴影。
5. 岩石是分层的玄武岩，有裂缝、霜和风压实的雪。
6. 淡入淡出时没有点状图案：时间性抗锯齿会把抖动图案抹平。

---

<a id="zh-hant"></a>

# 美術指引

一句話：**北海道雪後放晴的粉雪早晨，如同 PS4 時代的運動遊戲所呈現的樣子。**
以下全都描述真實的冬日光線和雪。請以晴朗粉雪日的實際樣貌來評判這款遊戲。

**風格決策（2026-12-25）：優秀 PS3/PS4 遊戲等級的寫實感。** 可信的材質、物理光照、真實的反射、鏡頭效果。森林保留配置、樹種、尺寸和執行速度，但它的表面必須達到和其他一切相同的寫實程度。見 ADR 8。

## 要追求的兩個畫面
- **粉雪：** 滑雪者隱沒在自己揚起的雪煙裡，低垂的太陽在前方散出星芒，每根樹幹都拖著長長的藍色影子，平行的滑行痕跡映著側光，結霜的白樺邊緣發亮。
- **刻滑：** 清晰的壓雪紋路，飽和的青色外套和橘色長褲襯著白雪，深藍的天空，高瘦而積滿雪的冷杉，粉雪煙霧懸在滑雪者身後。

## 規則
1. **雪絕不是灰色的。** 受光的雪是暖白色，陰影中的雪是清澈的藍色（從鈷藍到長春花藍）。兩者之間的落差撐起整個畫面。
2. 天空在頭頂處深邃而飽和，在地平線處淺淡。不是一片平板的淺藍。
3. 太陽低垂，位於正前方或側前方，使影子朝鏡頭延伸，飛濺的雪花有逆光。
4. 樹木**高、窄，而且積滿雪**，只有雪掉落的地方才露出深藍綠色。白樺纖細、潔白、多枝、結霜。
5. 點綴色很少：滑雪者、燈籠的琥珀色、村莊的窗戶。其他一切都是白色和藍色。
6. 景深分三層：清晰的近景、蒙著藍色薄霧的中景森林、淺淡的羊蹄山（乾淨對稱、類似富士山的錐形，有帶稜線的溝壑和平坦的山頂）。
7. 在任何距離都有細緻紋理的寫實表面。沒有卡通輪廓線、手繪的雲形、星形的太陽圖案或看得見的多邊形面。
8. 滑雪時，地平線位於畫面上方的 40%。山坡必須看起來很陡。

## 氛圍
| 雪場 | 光線 | 配色 | 感覺 |
|---|---|---|---|
| Hirafu | 08:40，早晨的太陽在前方，晴朗 | 鈷藍天空、暖白、長長的藍色影子 | 清爽、開闊、壓雪紋路 |
| 富良野 | 13:30，明亮的陰天，陽光破雲而出 | 珍珠白、淺玉綠、柔和的藍 | 靜謐、深厚、樹木緊密、飄雪 |
| 留壽都 | 16:05，黃金時刻 | 琥珀色和玫瑰色的光、紫羅蘭色的影子 | 快速、戲劇性、狂風吹拂 |
| 午夜 | 22:30，月光和燈籠 | 靛藍、月光下的藍色雪地、一片片琥珀色燈光 | 平靜、發光、大而柔軟的雪花 |
| Tomamu | 10:10，清新的早晨，高空薄雲 | 淡藍、白色霧淞、兩座馬賽克高塔、深色山上的白色雪道 | 寬闊、親切、閃亮 |
| 黑岳 | 14:10，高山陽光，有風 | 深藍、硬朗的白、黑色岩壁 | 陡峭、裸露、孤寂，直到暴風雪吞沒視野 |

## 介面
世界是寫實的，介面則是疊在上面的時尚圖層：現代日式動作角色扮演遊戲選單那種精緻、有動態、讓人想收集的外觀。裝備要花在山上賺到的日圓。服裝轉蛋遵循 ADR 14：沒有真實貨幣，沒有限時內容，機率始終顯示在畫面上。

1. **形狀。** 切去兩個角的俐落面板，或傾斜的長條。沒有圓角卡片，沒有玻璃模糊。設計變數（`--cut`、`--slant`、`--hex`、`--gem`）在 `src/ui/css/base.css` 中。
2. **顏色。** 深海軍藍、乾淨的白、冰藍 `#8fdcff` 和金色 `#f5cf73` 的線條，一種熱烈的強調色 `#e3174c`。每個畫面只有一個強調色按鈕。稀有度為裝備和抽取結果加上藍色（R）、紫色（SR）以及帶淡彩虹邊緣的金色（SSR），其他地方都不使用。
3. **字體。** Zen Kaku Gothic New：名稱和數字用傾斜的 900，內文用 700 和 400。英文為主，日文在旁。手機上最小的字級是 11 px。
4. **圖案元素。** 雪花結晶、四角星、半色調網點、斜向條帶。圖示和裝備圖是我們自己的 SVG，位於 `icons.tsx`。
5. **動態。** 快速出發、柔和落定、依序進場，只使用 transform 和 opacity。建立世界的那段時間由斜向條帶遮住。靜止時的樣式永遠是完成狀態，因此設定中的 `Calm menus` 和系統的減少動態效果設定可以取消所有動畫。
6. **HUD。** 可讀性優先：象牙白的文字放在深藍玻璃上，玻璃朝雪道方向漸隱，搭配淡金細線和四角星。文字後面的玻璃始終保持深色，在明亮的雪地和夜間都檢查過。速度表的弧線從冰藍漸變為橙色。排名的名次放在寶石裡，前三名為金、銀、銅。讀數和提示留在邊緣和角落，絕不蓋住滑雪者或前方的路線。
7. **推算而來，不儲存。** 玩家等級、裝備星級、難度和評價都來自現有資料（`meta.ts`）。介面只在自己的儲存鍵下保留看過的內容和平靜選單的開關。
8. **轉蛋。** 價格、機率、保底和返還都從 `src/config/gacha.ts` 讀取，絕不直接寫死在畫面裡。每次抽取都在播放前付款並儲存：杯子擲出骰子，每件服裝一顆，骰子不斷變色，最後停在稀有度的顏色上，最好的最後停下，然後一次翻開一張卡片。沒有假裝差一點就中的效果，沒有閃爍，每一步都有 Skip。
9. **試穿。** 任何服裝在擁有之前都可以在真正的滑雪者身上看到。只有標明會裝備的按鈕才會裝備它。
10. **Yuki。** 她在每個畫面都站在左下角（暫停時在右下角），站在畫面底緣上，或面板實心上緣的後面，絕不在半空中被切斷。空間不足時，她是帶框的肖像。她的話從頭髮旁開始，絕不延伸到滑雪者身上。絕不蓋住按鈕、價格、機率或正在試穿的服裝。滑行期間或位於其他圖層後方時，她的畫布都不執行。台詞是 `src/config/yukiLines.ts` 中的資料，話題在 `yukiTalk.ts` 中選擇，動作在 `yukiMotion.ts` 中。玩家可能會問到的新功能要有一句台詞，必要時再加一個問題。
11. **格線。** 統一的邊距（`--pad`，24 px，手機上 14 px），群組內間距 8 px，群組之間 24 px 以上，金幣始終在右上角。主畫面是右側的一欄，最後是 Start run；中間屬於山和滑雪者。小東西（紀錄、照片、說明、設定）沒有面板。只在文字後方加陰影，讓早晨仍然像早晨。
12. 文字對比度至少 4.5:1。每個畫面都能用鍵盤操作並有可見的焦點，在 844x390 和 390x844 下也能用觸控操作。

**雪場卡片圖片**就是遊戲本身。世界的外觀有改動後，啟動開發伺服器並執行 `node src/ui/art/capture.mjs <port>`。它會以相同的構圖重寫 `src/ui/art/*.jpg`，每張約 50 到 90 KB。絕不手動編輯它們。

## 滑雪者細節標準
滑雪者在整個遊戲中都在畫面上，因此得到最多的細節。目標：衣服表現得像穿在身體上的布料。

1. **皺褶隨姿勢變化。** 關節彎曲時，皺褶會聚集在手肘內側、腰、髖部和膝蓋後方。蹲低時背部會繃緊。
2. **衣服看得出風。** 下襬、袖子和褲子隨速度和衝刺飄動得更厲害。毛球、護目鏡帶、拉鍊頭和雪杖腕帶會延遲跟隨並顫動。
3. **材質各不相同。** 有光澤的蓬鬆尼龍、霧面的梭織長褲、羅紋羊毛、帶扣具的硬塑膠雪靴、反射天空和太陽的鏡面鏡片、手指分明的縫線手套。接縫、口袋拉鍊、一張纜車票。在粉雪中和摔倒後，雪會積在雪靴、膝蓋和下襬上。
4. **滑雪板是真正的滑雪板。** 清楚可辨的板面圖案、金屬板刃、精細的固定器和煞車器。
5. **沒有空洞或裸露的地方。** 毛帽下有頭髮，衣領裡有脖子，帽子有內側，下襬收攏在髖部周圍，褲腳蓋住雪靴。
6. **摔倒以合理的癱倒姿勢結束。** 脊椎和髖部有角度限制，軀幹絕不折疊到腿上。

先從追尾鏡頭（正後方、蹲低姿勢）評判，再從 2 m 處評判。預算：玩家 60k 三角形和 1.5 MB，其他滑雪者用較輕量的版本。

## 月亮細節標準
月亮是北海道午夜的主角。在拍照模式中拍特寫也必須經得起檢視。

1. **可辨認的表面。** 深色月海、明亮高地和第谷坑等輻射紋隕石坑的真實分布。不是平淡的圓盤，也不是隨機的斑點。
2. **它是球體。** 略呈凸月，明暗交界線柔和，陰影邊緣附近的隕石坑顯出立體感，暗面有一絲地球反照。
3. **它照亮空氣。** 分層的光暈，天氣稀薄時有淡淡的 22 度月暈，經過它前方的雲帶有銀邊。
4. **它照亮場景。** 月光的方向與月盤一致。下方雪地上有冷冷的閃光，羊蹄山和樹梢有柔和的輪廓光。
5. 在正常視角下清晰，像動畫電影那樣比實際更大，但比羊蹄山小。泛光絕不能沖淡表面。

## 光線與反射標準
1. **雪上的陽光路徑。** 一條明亮而斷續的眩光帶，從太陽下方延伸到鏡頭，在壓過的雪和結冰的雪上最強，在新鮮粉雪上較弱。它會隨鏡頭移動。
2. **閃爍。** 在那條路徑內和周圍有數千個微小的閃光，視角移動時會閃爍，不動時則保持穩定。
3. **光澤。** 壓雪紋路的稜線和被刮過的雪帶有柔和的鏡面高光邊緣。陰影保持清澈的藍色。
4. **像相機一樣曝光。** 太陽可以過曝，周圍的雪會發亮，其他一切保留細節。受光的雪是白色，絕不是黃色或灰色，黃金時刻除外。
5. **洞爺湖，留壽都。** 湖水填滿滑道下方的山谷，中島在中央。它從不結冰。水面深暗而平靜，有一條長長的金色陽光路徑，被漣漪打斷，遠岸蒙著薄霧。
6. **月光路徑，午夜。** 同樣的效果，較冷也較暗，在月亮下方的雪上。
7. **鏡頭。** 高速時有動態模糊，柔和的泛光，非常輕微的顆粒。滑雪者保持清晰。

## 森林細節標準
1. 同樣的樹在同樣的位置，同樣的 LOD 方案和預算。這是表面和著色的升級，不是重建。
2. 針葉看起來要像針葉：在積雪邊緣使用 alpha 測試或精細切割的枝葉，不是平滑的綠色薄片。樹枝上的雪有柔和而不規則的邊緣、碎屑和厚度，不是蛋形的雪塊。
3. 樹皮有凹凸和顏色變化。白樺樹皮會剝落，並有深色樹節。
4. 陽光穿透結霜的細枝和薄雪。陰影中的雪是藍色，每根大樹枝下方和每根樹幹周圍都有接觸陰影。
5. 岩石是有裂縫、霜和風壓雪的層狀玄武岩。
6. 淡入淡出時沒有網點圖案：時間性抗鋸齒會把抖動處理平滑。
