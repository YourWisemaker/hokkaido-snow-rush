# ADR 11: Original songs played with recorded instruments

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

**Context.** The first music was synthesised in the browser and leaned on traditional Japan. Arief wanted upbeat rock and anime pop. Three rounds of better synthesis still sounded like DJ scratches and stutter, because short synthetic guitar notes and identical drum hits read that way.

**Decision.** Every song is an original score in `tools/music/`, rendered offline with CC0 recordings of real instruments (`docs/CREDITS.md`). Each ships as two AAC stems: the band always plays, the hype stem follows speed. The menu is lofi anime pop, the maps are upbeat rock with orchestra, Sapporo Teine adds pipe organ and bells, Tomamu is lofi electronic J-pop and the one song with synthesised chords, bass and kick (made in `render.mjs`, with real claps and guitar), Sounkyo Kurodake heavy rock and roll, and every danger (avalanche, Yeti, bear, snowmen) brings in the same metal song. In an avalanche its hype stem follows the distance. Wind, snow and rumble stay synthesised.

**Rejected.** More work on the synthesiser: three tries were enough. Loops or songs from a library: licences are hard to prove, and other games would share them. Recorded instruments played live in the browser: hundreds of files to load.

**Cost.** 13 MB of audio in the repository, loaded one song at a time. Decoded music needs an estimated 120 MB of memory during a run. No scratches, tape stops, vinyl noise, glitches or stutters, in songs or effects.

---

<a id="ja"></a>

# ADR 11: オリジナル曲を、録音した楽器の音で演奏する

**背景：** 最初の音楽はブラウザで合成し、伝統的な和風に寄せたものだった。Ariefが求めていたのは、アップテンポなロックとアニメ風のポップスである。合成を3回改良しても、DJのスクラッチや音飛びのように聞こえた。短い合成ギターの音と、毎回まったく同じドラムの音がそう聞こえさせるためだ。

**決定：** すべての曲は `tools/music/` にあるオリジナルの楽譜で、CC0の本物の楽器の録音（`docs/CREDITS.md`）を使ってオフラインでレンダリングする。各曲は2つのAACステムとして配信する。バンドのステムは常に鳴り、盛り上げ用のステムは速度に連動する。メニューはローファイなアニメ風ポップス、各コースはオーケストラ入りのアップテンポなロックで、サッポロテイネではパイプオルガンと鐘が加わる。トマムはローファイなエレクトロニックJ-POPで、和音、ベース、キックを合成する唯一の曲とし（`render.mjs` で作り、手拍子とギターは本物）、層雲峡 黒岳はヘビーなロックンロールにする。どの危険（雪崩、イエティ、クマ、雪だるま）が現れても、同じメタルの曲に切り替わる。雪崩のときは、盛り上げ用のステムが雪崩との距離に連動する。風、雪、地鳴りの音は、引き続き合成する。

**見送った案：** シンセサイザーのさらなる改良。3回試せば十分である。ライブラリのループや曲。ライセンスの証明が難しく、ほかのゲームと同じ曲になってしまう。録音した楽器をブラウザでリアルタイムに演奏する案。数百のファイルを読み込むことになる。

**代償：** リポジトリに13 MBの音声が入り、1曲ずつ読み込む。デコードした音楽は、滑走中に推定120 MBのメモリを使う。曲にも効果音にも、スクラッチ、テープストップ、レコードのノイズ、グリッチ、音飛びの効果は使わない。

---

<a id="zh-cn"></a>

# ADR 11：用录制的真实乐器演奏原创歌曲

**背景：** 最初的音乐在浏览器中合成，偏向日本传统风格。Arief 想要欢快的摇滚和动漫流行乐。我们改进了三轮合成，听起来仍像 DJ 搓盘和卡顿，因为短促的合成吉他音和完全相同的鼓点就会给人这种感觉。

**决策：** 每首歌都是 `tools/music/` 中的原创乐谱，使用 CC0 授权的真实乐器录音离线渲染（`docs/CREDITS.md`）。每首歌以两条 AAC 分轨发布：乐队分轨始终播放，激昂分轨随速度变化。菜单是 lofi 动漫流行乐，各雪场是配有管弦乐的欢快摇滚，札幌手稻还加入管风琴和钟声，Tomamu 是 lofi 电子 J-pop，也是唯一使用合成和弦、贝斯和底鼓的歌曲（由 `render.mjs` 生成，拍手和吉他是真实录音），层云峡黑岳是重型摇滚，所有危险（雪崩、雪怪、棕熊、雪人）都会切入同一首金属乐。雪崩时，激昂分轨随距离变化。风声、雪声和轰鸣声仍为合成。

**未采纳的方案：** 继续改进合成器：试三次已经够了。使用素材库中的循环乐段或歌曲：许可证很难证明，而且其他游戏也会用同样的内容。在浏览器中实时演奏录制的乐器：需要加载数百个文件。

**代价：** 仓库中有 13 MB 音频，每次只加载一首歌。滑行时，解码后的音乐估计需要 120 MB 内存。歌曲和音效中都不得出现搓盘、磁带骤停、黑胶噪声、故障音或卡顿效果。

---

<a id="zh-hant"></a>

# ADR 11：以真實錄音樂器演奏的原創歌曲

**背景。** 最初的音樂是在瀏覽器裡合成的，偏向日本傳統風格。Arief 想要輕快的搖滾和動漫流行樂。合成方式改良了三輪，聽起來仍像 DJ 刷碟和卡頓，因為短促的合成吉他音和一模一樣的鼓聲聽起來就是那樣。

**決策。** 每首歌都是 `tools/music/` 中的原創樂譜，以真實樂器的 CC0 錄音（`docs/CREDITS.md`）離線算繪。每首歌以兩條 AAC 分軌發布：樂團軌一直播放，激昂軌隨速度變化。選單是 lofi 動漫流行樂，各雪場是輕快的搖滾加管弦樂，札幌手稻另外加入管風琴和鐘聲，Tomamu 是 lofi 電子 J-pop，也是唯一使用合成和弦、貝斯和大鼓的歌曲（由 `render.mjs` 產生，拍手和吉他是真實錄音），層雲峽黑岳是重型搖滾，而每種危險（雪崩、雪怪、棕熊、雪人）都會帶出同一首金屬樂。雪崩時，它的激昂軌隨距離變化。風聲、雪聲和轟鳴聲仍以合成產生。

**未採納的方案。** 繼續改良合成器：試三次已經夠了。使用素材庫的循環樂段或歌曲：授權難以證明，而且其他遊戲也會用到同樣的內容。在瀏覽器裡即時演奏錄音樂器：要載入數百個檔案。

**代價。** 儲存庫中有 13 MB 的音訊，一次只載入一首歌。解碼後的音樂在滑行期間估計需要 120 MB 記憶體。歌曲和音效裡都不使用刷碟、磁帶停轉、黑膠雜音、故障音效或卡頓效果。
