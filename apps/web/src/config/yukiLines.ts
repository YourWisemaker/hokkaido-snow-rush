import { CHALLENGES } from './challenges';
import { PITY, PULL_COST, RATES, REFUND } from './gacha';
import { gearById } from './gear';
import { MAX_RIVALS, PRIZE } from '@snow/sim/race';
import { YETI_TIME } from '@snow/sim/yeti';

/** Everything Yuki says. She is warm and playful, never pushes anyone to pull or to stay, and is never cross. */
export type Mood = 'hello' | 'happy' | 'excited' | 'surprised' | 'worried' | 'proud' | 'sleepy';
export interface Line { en: string; jp: string; mood: Mood; only?: 'keys' | 'touch' | 'online' }

const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;
const gear = (id: string) => gearById(id)!;
const prize = (id: string) => CHALLENGES.find((c) => c.id === id)!.coins;
const l = (mood: Mood, en: string, jp: string, only?: Line['only']): Line => ({ en, jp, mood, only });

export const LINES = {
  first: [
    l('hello', 'A new face! I am Yuki, the snow spirit of this mountain.', 'はじめまして！この山の雪の精、ユキです。'),
    l('hello', 'I am Yuki, welcome! Press Start run when you are ready.', 'ようこそ、ユキです！準備ができたら滑走開始をどうぞ。'),
  ],
  back: [
    l('happy', 'You came back! I kept the snow soft for you.', 'おかえりなさい！雪、ふかふかにしておきました。'),
    l('hello', 'Welcome back! Same mountain, brand new tracks.', 'おかえりなさい！今日も新しい跡をつけましょう。'),
    l('hello', 'Welcome back! Cold air, warm gloves. Perfect.', 'おかえりなさい！手袋は忘れずに。'),
    l('happy', 'Hello again! Had lunch? Skiing is hungry work.', 'また会えましたね！スキーはお腹がすきますよ。'),
    l('proud', 'There you are! I drew frost on all the windows.', 'お待ちしてました！窓に霜の模様を描いておきました。'),
    l('happy', 'There you are! Shall we ski, or just look at the view?', '来てくれた！滑ります？それとも景色を見ます？'),
  ],
  morning: [
    l('happy', 'Good morning! The first tracks are still free.', 'おはようございます！まだ誰も滑っていませんよ。'),
    l('hello', 'Good morning! Did you have breakfast?', 'おはようございます！朝ごはん、食べました？'),
    l('sleepy', 'Morning already? My hair is still frozen.', 'もう朝ですか？髪がまだ凍ってます。'),
  ],
  day: [
    l('hello', 'Good afternoon! The snow is just right.', 'こんにちは！雪の具合、ちょうどいいですよ。'),
    l('happy', 'Good afternoon! A little break on the slopes?', 'こんにちは！ちょっと息抜きに滑りますか？'),
    l('happy', 'Hello! The sun is up, so do mind the glare.', 'こんにちは！日差しがまぶしいので気をつけて。'),
  ],
  evening: [
    l('happy', 'Good evening! How was your day?', 'こんばんは！今日はどんな一日でした？'),
    l('hello', 'Good evening! One run and then dinner?', 'こんばんは！一本滑って、それから晩ごはん？'),
    l('proud', 'Good evening! You worked hard today.', 'こんばんは！今日もお疲れさまでした。'),
  ],
  late: [
    l('surprised', 'Oh, still awake? It is really late!', 'あれ、まだ起きてたんですか？もう遅いですよ！'),
    l('sleepy', 'It is late. The snow will be here tomorrow.', 'もう夜中です。雪は明日もちゃんとありますよ。'),
    l('sleepy', 'Good night... oh, you are still up?', 'おやすみなさい…あれ、まだ起きてます？'),
    l('worried', 'So late! Rest your eyes soon, all right?', 'こんな時間！そろそろ目を休めてくださいね。'),
  ],
  hirafu: [
    l('happy', 'Fresh corduroy, clear sky, and Mount Yōtei ahead!', '朝のヒラフ！きれいな圧雪と羊蹄山が目の前です。'),
    l('proud', 'Hirafu is wide and groomed. A lovely first run.', 'ヒラフは広くて整った斜面。最初の一本におすすめです。'),
  ],
  furano: [
    l('excited', 'Deep powder in the birches, and more is falling!', '富良野！白樺の間の深雪、今も降っています。'),
    l('happy', 'Furano is all powder. Skis that float really help.', '富良野はぜんぶ深雪。浮く板だとぐっと楽になりますよ。'),
  ],
  rusutsu: [
    l('excited', 'Steep and golden, so hold on to your hat!', '夕暮れのルスツ。急ですよ。帽子に気をつけて！'),
    l('happy', 'Windy today! And look at the light on Lake Tōya.', 'ルスツは風が強め。洞爺湖の光、見てください！'),
  ],
  midnight: [
    l('happy', 'My favourite. Please do not tell the others.', '実は一番好きなコースです。ほかのコースには内緒ですよ。'),
    l('hello', 'The moon is out. Follow the lanterns down.', '夜のコースに月が出ています。灯籠をたどれば大丈夫。'),
  ],
  tomamu: [
    l('excited', 'Tomamu! See the towers? They look like stacked sweets.', 'トマムです！あのタワー、積み重ねたお菓子みたい。'),
    l('happy', 'The birches are white with frost this morning.', '今朝の白樺は、霜でまっ白ですよ。'),
  ],
  kurodake: [
    l('worried', 'Kurodake. Crags, gullies, and hardly a soul. Stay sharp!', '黒岳です。岩と沢ばかりで、人もいません。気をつけて！'),
    l('hello', 'If the wind gets up, lean into it. It pushes!', '風が強くなったら、風上へ。押されますよ！'),
  ],
  teine: [
    l('worried', 'Sapporo Teine. Even I hold on to a tree here.', '札幌テイネです。私でも木につかまります。'),
    l('hello', '36 degrees, moguls and no light. Pick a line early.', '斜度36度、コブだらけの夜。早めにラインを決めて。'),
  ],
  idle: [
    l('happy', 'No two snowflakes are the same. I have checked.', '同じ雪の結晶はないんです。けっこう確かめました。'),
    l('hello', 'Take your time. Snow is very patient.', 'ごゆっくり。雪は気が長いんです。'),
    l('happy', 'Hear that? Neither do I. Snow is good at quiet.', '聞こえます？私もです。雪は静かにするのが得意。'),
    l('proud', 'I made that drift over there. The left one. Thank you.', 'あの吹きだまり、私の作品です。左のほう。'),
    l('happy', 'If you like the view, the Photo button is right there.', '景色が気に入ったら、写真ボタンもありますよ。'),
    l('surprised', 'Was that a fox? It was! Or a very confident hat.', '今のキツネ？キツネでした！それか自信満々の帽子。'),
  ],
  doze: [
    l('sleepy', 'Just resting my eyes... five more snowflakes...', 'ちょっと目を閉じるだけ…あと五粒…'),
    l('sleepy', 'Zzz... fresh powder... zzz...', 'すぅ…新雪…すぅ…'),
  ],
  wake: [
    l('surprised', 'Wah! I was awake! I was counting snowflakes!', 'わっ！起きてました！雪を数えてただけです！'),
    l('surprised', 'Oh! You are back! Do I have snow on my face?', 'あっ、おかえりなさい！顔に雪ついてます？'),
  ],
  tap: [
    l('happy', 'Hi hi! Yes, I am listening.', 'はいはい！ちゃんと聞いてますよ。'),
    l('hello', 'Need something? Ask Yuki has answers. I am Yuki. It is me.', '困りごと？「ユキに聞く」へどうぞ。ユキは私です。'),
    l('excited', 'Tap, tap! Is that Morse code for more snow?', 'トントン！「もっと雪を」の合図ですか？'),
    l('happy', 'That tickles a bit. Snow spirits are mostly giggles.', 'くすぐったい！雪の精はほとんど笑い声でできています。'),
    l('proud', 'I have looked after this mountain for a very long time. It is quite well behaved.', 'この山をずっと見守ってきました。いい子ですよ。'),
    l('surprised', 'Again? All right, one more fact: I do not own a coat.', 'もう一回？じゃあ豆知識。私、コートを持ってません。'),
    l('happy', 'You and me, a good team. You ski, I cheer.', '私たち、いいチームですね。滑る係と応援する係。'),
  ],
  tapHead: [
    l('happy', 'Ehehe. Careful, your hand will get cold.', 'えへへ。手が冷たくなっちゃいますよ。'),
    l('surprised', 'Is my hair full of snow again? It is? Good.', 'また髪に雪が？ついてる？よかった。'),
    l('proud', 'A pat on the head! I will grow a better cornice for that.', 'なでなで！お礼に立派な雪庇を作ります。'),
  ],
  tapScarf: [
    l('happy', 'You like my scarf? I knitted it from the first cloud of winter.', 'マフラー、気に入りました？冬最初の雲で編みました。'),
    l('surprised', 'Not the scarf! It is holding all my warm thoughts.', 'マフラーはだめ！あったかい気持ちが入ってるんです。'),
    l('happy', 'Soft, right? Cold on the outside, cosy on the inside. Like me.', 'ふわふわでしょう？外は冷たく中はぽかぽか。私みたい。'),
  ],
  tapFlake: [
    l('excited', 'You caught one! Make a wish before it melts.', 'つかまえた！とける前にお願いごとを。'),
    l('happy', 'That one is called Haruka. She is shy.', 'その子は「はるか」。恥ずかしがり屋なんです。'),
    l('proud', 'Six arms, every time. I am strict about that.', '腕は必ず六本。そこは譲れません。'),
  ],
  shop: [
    l('hello', 'Welcome to the shop! Pick anything and your skier tries it on.', 'お店へようこそ！選ぶとすぐ試着できますよ。'),
    l('happy', 'Skis change how you ride. Everything else is for looking wonderful.', '滑りが変わるのは板だけ。ほかは見た目のお楽しみです。'),
    l('happy', 'Looking is free. Looking is also half the fun.', '見るだけでも大歓迎。それも楽しみの半分です。'),
  ],
  'ski-rental': [l('happy', 'The rental skis: balanced at everything. Plenty of good runs start on these.', 'レンタル板はバランス型。まずはこれで十分楽しめます。')],
  'ski-kitakaze': [l('happy', 'North Wind: a touch faster than the rentals, a touch looser in the turns.', '北風はレンタルより少し速い板。曲がるときは少し滑ります。')],
  'ski-shirakaba': [l('happy', 'Shirakaba, like our white birches. A little more grip than the rentals.', '白樺の板です。レンタルより少し曲がりやすいですよ。')],
  'ski-himawari': [l('excited', 'Himawari! Sunflower yellow, and it floats a little better in powder.', '向日葵の黄色！深雪でも少し浮きますよ。')],
  'ski-carver': [l('proud', `${gear('ski-carver').nameEn}: more grip for clean, tight turns on groomed snow. Less float in powder, though.`, '風カーバーは圧雪で曲がりやすい板。深雪は少し苦手です。')],
  'ski-powder': [l('excited', `${gear('ski-powder').nameEn}: wide and floaty! My pick for Furano.`, '深雪ファットは幅広でよく浮きます！富良野におすすめ。')],
  'ski-park': [l('excited', `${gear('ski-park').nameEn}: the most pop of all the skis. Jumps love them.`, '飛びツインは一番跳ねる板。ジャンプ好きに！')],
  'ski-race': [l('proud', `${gear('ski-race').nameEn}: the fastest skis on the mountain. You earn these by reaching 120 km/h.`, '隼GSは山で一番速い板。時速120kmでもらえます。')],
  bought: [
    l('excited', 'Good choice! It suits you already.', 'いい選択です！もう似合ってます。'),
    l('happy', 'Yours now! I would wrap it, but I only have snow.', 'あなたのものです！包装は…雪しかなくて。'),
  ],
  'ski-sakura': [
    l('proud', 'Yozakura! Night blossoms, won from the Yuki-onna herself.', '夜桜！雪女から勝ち取る、夜に咲く桜です。'),
    l('happy', 'Pink petals on dark snow. I could look all night.', '暗い雪に桜色。一晩中ながめていられます。'),
  ],
  'ski-oni': [
    l('proud', 'Oni Kanabo! "An iron club for an oni": strong, and now even stronger. Made for long runs.', '鬼に金棒！強い人がもっと強くなる板です。長い滑走に向いていますよ。'),
    l('excited', 'Collect ¥60,000 in one run and they are yours. Go far on Unlimited!', '一滑走で60,000円集めたら、もらえます。無制限で遠くまで！'),
  ],
  'ski-reindeer': [
    l('excited', 'Red Nose! Take a photo of the sleigh and these are yours.', '赤鼻のトナカイ！ソリの写真が撮れたら、もらえますよ。'),
    l('happy', 'The nose glows, look! Nobody gets lost behind you.', '見て、鼻が光ってます！これなら誰も迷いません。'),
  ],
  equipped: [
    l('proud', 'Look at you! Ready for the front of a magazine.', 'すてき！雑誌の表紙みたい。'),
    l('happy', 'That looks great on the snow. I checked from three angles.', '雪に映えますね。三方向から確認しました。'),
    l('excited', 'Ooh, new look! The trees are going to stare.', 'おお、新しい装い！木も見とれますよ。'),
  ],
  notYet: [
    l('hello', `One pull is ${yen(PULL_COST[1])}. Coins are all over the hill, so just ski and they add up.`, `一回${yen(PULL_COST[1])}です。滑っていれば自然に貯まりますよ。`),
    l('happy', 'Have a look around! You can try on every outfit here, no coins needed.', '見ていってください！試着はぜんぶ無料です。'),
  ],
  canPull: [
    l('happy', 'You have enough for a pull. Or keep saving, both are fine with me.', '一回引けますよ。貯めておくのもいいですね。'),
    l('hello', 'The chances are written right there. I like things clear, like ice.', '確率はそこに書いてあります。氷みたいに透明が好き。'),
  ],
  canTen: [
    l('excited', 'Enough for ten pulls! At least one will be SR or better. Only if you feel like it.', '10回引けます！SR以上が必ず一つ。気が向いたらどうぞ。'),
    l('proud', 'Look at all those yen! You must have skied a lot.', 'こんなに貯めて！たくさん滑りましたね。'),
  ],
  beforePull: [
    l('happy', 'I blow on the snow for luck. It does nothing, but it is cute.', '雪にふーっとおまじない。効果はないけど、かわいいので。'),
    l('hello', `An SSR comes up ${RATES.ssr} times in a hundred. Lovely when it happens, fine when it does not.`, `SSRは${RATES.ssr}%。出たらうれしい、出なくても大丈夫。`),
    l('happy', 'Whatever falls, a duplicate always gives some coins back.', '何が出ても、かぶったらコインが少し戻ります。'),
  ],
  gotR: [
    l('happy', 'A new one! Simple, warm, easy to wear.', '新しい一着！あたたかくて着やすいですよ。'),
    l('proud', 'New for your wardrobe! R outfits go with everything.', 'ワードローブに仲間入り！Rは何にでも合います。'),
  ],
  gotSR: [
    l('excited', 'An SR! Look at that pattern!', 'SRです！この柄、見てください！'),
    l('surprised', 'Ooh, purple light! That is an SR, and it is new!', 'わあ、紫の光！新しいSRですよ！'),
  ],
  gotSSR: [
    l('excited', 'SSR! SSR! I am jumping! Are you jumping?', 'SSR！SSR！跳ねちゃいます！'),
    l('surprised', 'The whole sky lit up! That is one of the rarest outfits on the mountain!', '空が光った！山で一番めずらしい衣装の一つです！'),
  ],
  dupe: [
    l('happy', 'You have that one already, so some coins came back to you.', 'もう持っている衣装なので、コインが戻りました。'),
    l('hello', 'A twin! The coins back go straight to your purse.', 'ふたごちゃん！戻ったコインはお財布へ。'),
  ],
  pityNear: [
    l('hello', 'Your SSR guarantee is not far off. The count is saved, so there is no hurry at all.', 'SSR確定まであと少し。回数は保存されるので急がなくて大丈夫。'),
    l('happy', 'The counter remembers where you are. Today, next week, whenever.', '回数はちゃんと覚えています。今日でも来週でも。'),
  ],
  streak: [
    l('worried', 'Nothing new for a while, hm? Let us go for a run instead. Fresh air helps.', 'しばらく新しいのが出ませんね。気分転換に滑りましょう。'),
    l('hello', 'How about a break from pulling? The slopes are free and I will cheer.', 'ガチャはひと休みしませんか？山は無料、応援つきです。'),
  ],
  complete: [
    l('proud', 'Every single outfit! I have never seen a wardrobe like it.', '全部そろいました！こんなクローゼット初めてです。'),
  ],
  firstChallenge: [
    l('proud', 'Your first challenge done! I put a little flag on the summit for you.', '初めての挑戦達成！山頂に小さな旗を立てました。'),
  ],
  record: [
    l('excited', 'A new record! Did you see that? I saw that!', '新記録！見ました？私は見てました！'),
    l('proud', 'New record on this mountain! That was beautiful skiing.', 'この山の新記録です！きれいな滑りでした。'),
  ],
  avalanche: [
    l('surprised', 'You outran the avalanche! My heart is made of snow and it still jumped.', '雪崩から逃げ切った！雪の心臓でもドキドキしました。'),
    l('proud', 'Faster than an avalanche. I am telling everyone.', '雪崩より速いなんて。みんなに自慢します。'),
  ],
  paused: [
    l('hello', 'Break time! The mountain will wait. I asked it.', 'ひと休み！山は待っててくれます。お願いしておきました。'),
    l('happy', 'Warm up your hands. I will keep the snow cold.', '手を温めてね。雪は私が冷やしておきます。'),
    l('proud', 'You are doing well out there. Drink some water!', 'いい調子ですよ。お水も飲んでね！'),
    l('hello', 'Ready when you are. No hurry at all.', '準備ができたらどうぞ。急がなくて大丈夫。'),
  ],
  // Read while skiing, so these are only a few words long.
  runStart: [
    l('excited', 'Off we go!', 'しゅっぱーつ！'),
    l('happy', 'Fresh snow, just for you!', '新雪、どうぞ！'),
    l('happy', 'I am right behind you!', 'すぐ後ろにいますよ！'),
    l('excited', 'Goggles down. Ready, go!', 'ゴーグルよし。それっ！'),
    l('hello', 'Bend your knees and breathe!', 'ひざを曲げて、深呼吸！'),
    l('happy', 'I packed hot cocoa for later!', 'あとでココア、飲みましょうね！'),
  ],
  runResume: [
    l('happy', 'Welcome back! Let us ski.', 'おかえり！滑ろう。'),
    l('excited', 'And we are off again!', 'さあ、再開！'),
  ],
  runQuiet: [
    l('happy', 'Lovely turns!', 'きれいなターン！'),
    l('hello', 'Look for two signs by the forest.', '森のそばの看板二つが目印。'),
    l('hello', 'Brush past a tree for points!', '木のそばを通ると得点！'),
    l('happy', 'This is my favourite part.', 'ここ、お気に入りです。'),
    l('hello', 'Long hold, high jump!', '長くためて、高くジャンプ！'),
    l('happy', 'Swish, swish! I love that sound.', 'シュッ、シュッ。この音、大好き。'),
    l('happy', 'You ski like the wind!', '風みたいな滑り！'),
    l('hello', 'Tuck in to go faster!', '低くかがむと速いですよ！'),
    l('hello', 'Hearts sit on the piste. Keep an eye out!', 'ハートはコースの上。見のがさないで！'),
    l('hello', 'Chain tricks and near misses for a combo!', 'トリックとニアミスをつないでコンボ！'),
    l('happy', 'My nose is cold, but I am happy.', '鼻は冷たいけど、しあわせ。'),
    l('happy', 'I named that snowflake Mochi.', '今の雪、もちって名前にしました。'),
    l('proud', 'Your edges are getting sharp!', 'エッジ、上手になりましたね！'),
    l('happy', 'Ramen after this? Extra corn!', '終わったらラーメン？コーン多めで！'),
    l('hello', 'Boost in the air makes a grab!', '空中でブーストするとグラブ！'),
    l('happy', 'Look at our tracks behind us!', '後ろ、二人の跡がきれい！'),
    l('hello', 'Braking is fine. I do it too!', 'ブレーキしていいんですよ。私もします！'),
    l('happy', 'La la la, down the hill we go!', 'ららら、どんどん下ろう！'),
    l('surprised', 'Did you see that? Oh, just a stump.', '今の見た？あ、切り株でした。'),
  ],
  runTrick: [
    l('excited', 'Wow! Do that again!', 'わあ！もう一回！'),
    l('proud', 'So stylish!', 'かっこいい！'),
    l('excited', 'You flew!', '飛んだー！'),
    l('surprised', 'How did you do that?!', '今の、どうやったの？！'),
    l('excited', 'Ten out of ten from me!', 'ユキの採点は、十点満点！'),
    l('proud', 'I saw all of it. Perfect!', 'ぜんぶ見てました。完璧！'),
  ],
  runTrail: [
    l('excited', 'You found a hidden trail!', '隠しコース発見！'),
    l('proud', 'That trail was our secret!', '二人だけの秘密の道！'),
    l('surprised', 'Where does this one go?', 'この道、どこに出るの？'),
  ],
  runFast: [
    l('excited', 'So fast! My scarf!', '速い！マフラーが！'),
    l('surprised', 'Over 100! Hold on!', '100キロ超え！つかまって！'),
    l('excited', 'Wheee! Faster than a fox!', 'きゃー！キツネより速い！'),
    l('surprised', 'My hair is flying straight back!', '髪がまっすぐ後ろに！'),
  ],
  runBoost: [
    l('happy', 'Boost is full!', 'ブースト満タン！'),
    l('excited', 'Full boost! Use it!', '満タン！使っちゃおう！'),
    l('hello', 'Boost ready when you are!', 'ブースト、いつでもどうぞ！'),
  ],
  runCombo: [
    l('excited', 'Combo! Keep it going!', 'コンボ！つないで！'),
    l('happy', 'One more, one more!', 'もう一回、もう一回！'),
    l('excited', 'You are on a roll!', 'のってきましたね！'),
    l('happy', 'I am counting on my mittens!', 'ミトンの指で数えてます！'),
    l('proud', 'Nice link!', 'いいつなぎ！'),
  ],
  runComboBig: [
    l('excited', 'What a combo! Do not stop!', 'すごいコンボ！止まらないで！'),
    l('surprised', 'I am out of fingers to count!', 'もう指が足りません！'),
    l('excited', 'Sparks! I can see sparks!', 'キラキラしてる！'),
    l('proud', 'The whole mountain is watching!', '山のみんなが見てますよ！'),
  ],
  runComboMax: [
    l('excited', 'Times eight! The very top!', '8倍！最高です！'),
    l('proud', 'Full combo! You are a legend!', '最大コンボ！伝説です！'),
    l('excited', 'Eight! Hold it, hold it!', '8倍！そのまま、そのまま！'),
  ],
  runComboLost: [
    l('worried', 'Aww, the combo melted.', 'あーん、コンボがとけちゃった。'),
    l('happy', 'Good one! Let us build another.', 'よかったです！また作りましょう。'),
    l('hello', 'Combo over. Deep breath, again!', 'コンボ終了。深呼吸して、もう一度！'),
  ],
  runFar: [
    l('proud', 'Another thousand metres done!', 'また1,000メートル達成！'),
    l('excited', 'Look how far we have come!', 'こんなに遠くまで来ましたよ！'),
    l('happy', 'My legs are fine. How are yours?', '私の足は元気。そちらは？'),
    l('proud', 'One more kilometre in the book!', '日記にもう1キロ、書いておきます！'),
  ],
  runGain: [
    l('excited', 'You passed one! Next!', '一人抜いた！次！'),
    l('proud', 'Up a place! Lovely line.', '順位アップ！いいライン。'),
  ],
  runPassed: [
    l('surprised', 'Hey! They got past us!', 'あっ、抜かれちゃった！'),
    l('hello', 'Stay calm. We can catch them!', '落ち着いて。追いつけます！'),
  ],
  runHirafu: [
    l('happy', 'Mount Yotei looks like a cream puff!', '羊蹄山、シュークリームみたい！'),
    l('hello', 'Groomed snow! Big, round turns.', '圧雪バーン！大きく丸くターン。'),
    l('happy', 'Hello, chairlift people!', 'リフトのみなさん、こんにちは！'),
  ],
  runFurano: [
    l('happy', 'So deep! Like skiing on a pillow.', 'ふかふか！まくらの上みたい。'),
    l('hello', 'Birches ahead. Pick your gap early!', '白樺です。早めにすき間を選んで！'),
    l('happy', 'In summer this smells of lavender.', '夏はラベンダーの香りがします。'),
  ],
  runRusutsu: [
    l('surprised', 'It is steep here! I like it!', '急ですね！好きです！'),
    l('happy', 'Everything is gold at this hour.', 'この時間は、ぜんぶ金色。'),
    l('hello', 'Speed builds fast. Turn to slow down.', 'すぐ速くなります。ターンで調整を。'),
  ],
  runMidnight: [
    l('happy', 'Shh. The mountain is asleep.', 'しーっ。山が寝ています。'),
    l('happy', 'The lanterns look like little moons.', '灯籠、小さな月みたい。'),
    l('sleepy', 'A bit past my bedtime. Worth it!', '寝る時間すぎちゃった。でも最高！'),
  ],
  runTomamu: [
    l('happy', 'Good morning, towers!', 'タワーさん、おはようございます！'),
    l('happy', 'So wide! Go on, big turns.', '広い！のびのびターンしましょう。'),
    l('hello', 'Families about. Give them room!', '家族連れもいますよ。間をあけてね！'),
  ],
  runKurodake: [
    l('worried', 'Mind the crags at the edge!', 'はしの岩に気をつけて！'),
    l('happy', 'Listen. Nobody here but us.', 'ほら、静か。わたしたちだけ。'),
    l('hello', 'Steep and deep. Turn to slow down.', '急で深い雪。ターンで減速を。'),
  ],
  runTeine: [
    l('surprised', 'Was that a ghost? It waved!', '今の、幽霊？手をふってた！'),
    l('happy', 'The aurora is dancing for you.', 'オーロラが踊ってますよ。'),
    l('worried', 'Stay close to me, all right?', 'そばにいてくださいね？'),
  ],
  runChallenge: [
    l('proud', 'Challenge done! Hooray!', '挑戦達成！やったー！'),
    l('excited', 'You did it! I knew you would!', 'できた！信じてました！'),
  ],
  runFell: [
    l('worried', 'Are you all right? Up we get!', '大丈夫？さあ立って！'),
    l('worried', 'Oof! The snow says sorry.', 'いてて…雪がごめんねって。'),
    l('worried', 'Snow in your boots? Shake it off!', '靴に雪が？ぱっぱっと払って！'),
    l('hello', 'I fall too. Let us go again!', '私も転びます。もう一回！'),
  ],
  runLastFall: [
    l('worried', 'Careful, one more fall ends the run!', '気をつけて、次で終わり！'),
  ],
  runHeart: [
    l('excited', 'A heart! One more try for you!', 'ハート！もう一回転べます！'),
  ],
  runShield: [
    l('excited', 'A shield! Stay on the piste!', 'シールド！コースの中にいてね！'),
  ],
  runShieldGone: [
    l('surprised', 'The shield is gone. Careful!', 'シールドが消えちゃった。気をつけて！'),
  ],
  stormComing: [
    l('worried', 'Snow storm! Lean into the wind!', '猛吹雪！風上へ体を傾けて！'),
    l('surprised', 'I cannot see a thing! Stay on the piste!', '何も見えない！コースから出ないで！'),
  ],
  stormGone: [
    l('excited', 'Blue sky! We came through!', '青空だ！抜けましたよ！'),
    l('proud', 'Even the wind gave up on you.', '風のほうが先にあきらめました。'),
  ],
  slideComing: [
    l('worried', 'Boulders! Steer around them!', '岩だ！よけて！'),
    l('surprised', 'Avalanche! Tuck and go!', '雪崩！かがんで逃げて！'),
    l('worried', 'It is behind us! Straight down!', '後ろから来てる！まっすぐ下へ！'),
  ],
  slideGone: [
    l('excited', 'We made it! We made it!', '逃げ切ったー！'),
    l('proud', 'Faster than an avalanche!', '雪崩より速い！'),
  ],
  bearComing: [
    l('worried', 'A bear! When it rears up, turn!', '熊！立ち上がったら曲がって！'),
    l('surprised', 'Bear beside you! Do not go straight!', '横に熊！まっすぐはだめ！'),
  ],
  bearGone: [
    l('excited', 'It gave up! What a dodge!', 'あきらめた！見事なかわし！'),
  ],
  oniComing: [
    l('surprised', 'A blue oni! When he lifts his club, turn!', '青鬼！金棒を振り上げたら曲がって！'),
    l('worried', 'An oni came down the mountain! Do not go straight!', '山から鬼が！まっすぐはだめ！'),
  ],
  oniGone: [
    l('excited', 'Oni out, luck in! You did it!', '鬼は外、福は内！やったね！'),
  ],
  wolfComing: [
    l('surprised', 'A wolf... I can see right through it! When it gets low, turn!', '狼…体が透けてる！身を低くしたら曲がって！'),
    l('worried', 'The old stories are true! Do not go straight!', '言い伝えは本当だった！まっすぐはだめ！'),
  ],
  wolfGone: [
    l('excited', 'It bowed to you! And look, it left a hat!', '狼がおじぎした！見て、笠を置いていったよ！'),
  ],
  huriComing: [
    l('surprised', 'Huri! The great red bird! When her shadow stops, turn!', 'フリ！赤い巨鳥です！影が止まったら曲がって！'),
    l('worried', 'Look up! She dives! Get out of her shadow!', '上です！急降下してきます！影から出て！'),
  ],
  huriGone: [
    l('excited', 'She is flying home! And look, she left you her colours!', '飛んで帰ります！見て、赤い羽の色をくれましたよ！'),
  ],
  santaComing: [
    l('excited', "Sleigh bells! Santa! Pause and take his photo!", '鈴の音！サンタさん！一時停止して写真を！'),
    l('surprised', "Look up! Santa's sleigh! Quick, a photo!", '空を見て！サンタのソリ！早く写真を！'),
  ],
  onnaComing: [
    l('surprised', 'A Yuki-onna! No relation to me! Overtake her!', '雪女！私の親戚じゃないです！抜いて！'),
    l('worried', 'It got so cold. She is here. Get past her!', '急に寒く……来ました。追い抜いて！'),
  ],
  onnaGone: [
    l('excited', 'You beat the Yuki-onna! I have goosebumps!', '雪女に勝った！鳥肌です！'),
  ],
  yetiComing: [
    l('surprised', 'A Yeti on skis! Overtake him!', 'スキーをはいたイエティ！抜いて！'),
    l('worried', 'He hates to lose. Get past him!', '負けず嫌いなんです。追い抜いて！'),
  ],
  yetiGone: [
    l('excited', 'You beat a Yeti! A Yeti!', 'イエティに勝った！イエティに！'),
    l('proud', 'He is sulking behind us now.', '後ろですねてますよ。'),
  ],
  raceStart: [
    l('excited', 'Ready? First to the finish line!', '準備はいい？ゴールまで競争！'),
    l('happy', 'No coins today, just speed!', '今日はコインなし、速さ勝負！'),
  ],
  runLead: [
    l('excited', 'You are in the lead!', 'トップです！'),
    l('proud', 'First place! Keep going!', '一位！そのまま！'),
  ],
  raceWon: [
    l('excited', 'First place! I shouted so loud an icicle fell.', '一位！大声でつららが落ちちゃいました。'),
    l('proud', 'A win! I knew it at the start line.', '優勝！スタートの時から分かってました。'),
  ],
  racePodium: [
    l('happy', 'On the podium! The top step is close.', '表彰台です！一番上まであと少し。'),
    l('proud', 'A strong race. They will remember you.', 'いいレース！みんな覚えましたよ。'),
  ],
  raceLow: [
    l('happy', 'You crossed the line, and that counts. Tuck more and save boost for the end.', '完走しました！前かがみを長めに、ブーストは最後に。'),
  ],
  raceSolo: [
    l('proud', 'Down to the line! Bring rivals next time for a bigger prize.', '完走！次はライバルと滑ると賞金が増えますよ。'),
  ],
  raceOut: [
    l('worried', 'No finish, no prize. A calm line beats a fast fall.', '完走できず賞金なし。転ばないのが一番速いんです。'),
  ],
  goodRun: [
    l('happy', 'Nice run! Your turns are getting smoother.', 'いい滑り！ターンがなめらかになってます。'),
    l('proud', 'That was fun to watch. Again some time?', '見ていて楽しかったです。またいつでも。'),
  ],
  badRun: [
    l('worried', 'Are you all right? Snow is soft, and so am I. Good try.', '大丈夫？雪はやわらかいです。よくがんばりました。'),
    l('hello', 'Everyone falls. I fall every winter, that is how snow works.', '誰でも転びます。私なんて毎冬降ってます。'),
    l('happy', 'Short run, but the coins you picked up are all yours.', '短くても、拾ったコインはちゃんとあなたのものです。'),
  ],
  multiRace: [
    l('excited', 'Race day! Find a match, and I look for skiers for you.', 'レースですね！「対戦相手を探す」で、相手を見つけてきますよ。'),
    l('happy', 'Up to six people fit on my hill at once.', 'この斜面、六人までいっしょに滑れますよ。'),
    l('hello', 'Only friends? Choose Private and send them the code.', '友達だけなら「非公開」にして、コードを送ってね。'),
    l('proud', 'Give your room a name, so others know what to expect.', 'ルームに名前をつけると、みんなに伝わりますよ。'),
  ],
  multiChat: [
    l('happy', 'Say hello! Kind words travel far in the snow.', 'あいさつしてみましょう！やさしい言葉は雪山でもよく届きます。'),
    l('worried', 'Keep your real name, school and address to yourself, please.', '本名、学校、住所は書かないでくださいね。'),
  ],
  multiFriends: [
    l('hello', 'Swap UIDs with a friend, and you can call them to your room.', 'UIDを交換すると、友達をルームに呼べますよ。'),
    l('happy', 'Skiing together is warmer. I would know.', 'いっしょに滑るとあたたかいです。雪の精が言うんですから。'),
  ],
  multiMode: [
    l('hello', 'Casual is just for fun. Ranked earns you a badge. You can switch any time!', 'カジュアルは気軽に、ランク戦はバッジを目指して。いつでも切り替えられますよ！'),
    l('happy', 'First time? Try Casual. Your rank cannot fall there.', '初めてならカジュアルがおすすめ。ランクは下がりません。'),
  ],
  multiRanking: [
    l('proud', 'Finish a multiplayer race for Bitcoin. Beat all five and it is 500!', 'マルチプレイで完走するとビットコイン。5人に勝てば500枚です！'),
    l('excited', 'Look at those names! Yours would fit in nicely.', 'すごい名前がずらり！あなたの名前も似合いそう。'),
    l('happy', 'Snowflake, Hare, Fox, Crane, Eagle, Bear, Aurora. Which badge will you reach?', '雪の結晶からオーロラまで七つのランク。どこまで行けるかな？'),
  ],
  tips: [
    l('excited', 'Racing friends is fun! Look under Multiplayer.', '友達とのレースも楽しいですよ！「マルチプレイ」へどうぞ。', 'online'),
    l('hello', 'Hold Space, then let go to jump. Longer is higher.', 'スペースを長押しでため、離すとジャンプ。長いほど高く。', 'keys'),
    l('hello', 'Hold Jump, then let go. Longer is higher.', 'ジャンプを長押しでため、離すと跳びます。長いほど高く。', 'touch'),
    l('happy', 'Hold W to tuck. Less wind, more speed.', 'Wで前かがみ。風が減って速くなります。', 'keys'),
    l('happy', 'Hold Tuck to get low. Less wind, more speed.', '「滑降」長押しで前かがみ。風が減って速くなります。', 'touch'),
    l('happy', 'Two signs by the forest? A hidden trail starts there.', '森の端に看板が二つ？それが隠しコースの入口です。'),
    l('excited', 'Ride a hidden trail and your boost fills right up.', '隠しコースをしっかり滑るとブーストが満タンに！'),
    l('proud', 'Points for brushing past trees! Do not tell them.', '木をぎりぎりでよけると得点に。木には内緒で。'),
    l('hello', 'Jump near coins and they fly to you.', '空中では近くのコインが寄ってきます。大ジャンプでまとめ取り！'),
    l('happy', 'Tricks and near misses refill your boost.', 'トリックとニアミスでブーストが貯まります。どんどん使って。'),
    l('hello', 'Straighten your skis before you land, not after.', '着地の前に板をまっすぐ。横向きの着地は転びます。'),
  ],
} satisfies Record<string, Line[]>;
export type Topic = keyof typeof LINES;

/** "Ask Yuki". Prices, chances and rewards come from the config, so an answer cannot go stale. */
export const QUESTIONS: { ask: string; askJp: string; answers: Line[]; badges?: true; online?: true }[] = [
  { ask: 'How do I jump?', askJp: 'ジャンプのしかたは？', answers: [
    l('hello', 'Hold Space to load, then let go. In the air, A and D spin, W and S flip, Shift grabs. Come down with your skis pointing the way you are going.', 'スペースを長押しして離します。空中ではA・Dで回転、W・Sで宙返り、Shiftでグラブ。板を進む向きに戻して着地です。', 'keys'),
    l('hello', 'Hold Jump, then let go. In the air, drag to spin, Tuck and Brake flip, Boost grabs. Come down with your skis pointing the way you are going.', 'ジャンプを長押しして離します。空中ではドラッグで回転、滑降と制動で宙返り、加速でグラブ。板を進む向きに戻して着地です。', 'touch'),
  ] },
  { ask: 'How do I earn coins?', askJp: 'コインの集め方は？', answers: [
    l('happy', `Pick them up on the hill, and look for them off jumps and on hidden trails. Challenges pay too: ${yen(prize('first-1000'))} for your first 1,000 m run. Falling never costs you any.`, `コースやジャンプ、隠しコースで拾えます。挑戦でも報酬が。1,000m滑走で${yen(prize('first-1000'))}。転んでも減りません。`),
  ] },
  { ask: 'Can I ski as a woman?', askJp: '女性のスキーヤーにできますか？', answers: [
    l('happy', 'Yes! Open your profile at the top left and choose Male or Female. Every outfit except mine has both versions, and you only buy it once. It never changes your speed.', 'はい！左上のプロフィールで男性か女性を選べます。私の服以外は両方の版があり、買うのは一度だけ。速さは変わりません。'),
  ] },
  { ask: 'How does the gacha work?', askJp: 'ガチャのしくみは？', answers: [
    l('hello', `One pull is ${yen(PULL_COST[1])}, ten are ${yen(PULL_COST[10])} with at least one SR or better. Chances: SSR ${RATES.ssr}%, SR ${RATES.sr}%, R ${RATES.r}%. An SSR comes within ${PITY} pulls at the latest. Duplicates give back ${yen(REFUND.r)}, ${yen(REFUND.sr)} or ${yen(REFUND.ssr)}. It only takes coins from skiing, and outfits are just for looks.`, `1回${yen(PULL_COST[1])}、10回${yen(PULL_COST[10])}でSR以上が一つ確定。確率はSSR ${RATES.ssr}%、SR ${RATES.sr}%、R ${RATES.r}%。${PITY}回以内にSSRが必ず出ます。かぶると${yen(REFUND.r)}〜${yen(REFUND.ssr)}戻ります。使うのは滑って集めたコインだけです。`),
  ] },
  { ask: 'Which skis should I use?', askJp: 'どの板がいい？', answers: [
    l('proud', `${gear('ski-carver').nameEn} for grip on groomed snow, ${gear('ski-powder').nameEn} for powder in Furano, ${gear('ski-park').nameEn} for jumps. ${gear('ski-race').nameEn} is the fastest, and you win it by reaching 120 km/h. The rental skis are fine everywhere.`, '圧雪なら風カーバー、富良野の深雪なら深雪ファット、ジャンプなら飛びツイン。一番速い隼GSは時速120kmの挑戦でもらえます。レンタルもどこでも使えますよ。'),
  ] },
  { ask: 'What do I do in an avalanche?', askJp: '雪崩が来たら？', answers: [
    l('worried', `Point downhill, tuck, and use your boost. Do not brake, and steer round the boulders it throws. It gives up in under half a minute, and a clean run just beats it. If it catches you, that counts as one fall. Outrun one for the first time and you get ${yen(prize('avalanche-1'))}.`, `まっすぐ下へ、前かがみでブースト。止まらないで、飛んでくる岩はよけて。30秒たたずに収まります。つかまると転倒一回分。初めて逃げ切ると${yen(prize('avalanche-1'))}です。`),
  ] },
  { ask: 'What is the Yeti challenge?', askJp: 'イエティ勝負って？', answers: [
    l('surprised', `A Yeti on skis storms past, and you have ${YETI_TIME} seconds to overtake him. Tuck, boost, and go round him, not into him. If time runs out you take a fall. Beat him for the first time and you get ${yen(prize('yeti-1'))}.`, `スキーをはいたイエティが追い越していきます。${YETI_TIME}秒以内に抜き返して！ぶつからないように横から。間に合わないと転倒一回分。初めて勝つと${yen(prize('yeti-1'))}です。`),
  ] },
  { ask: 'How do I open Sapporo Teine?', askJp: '札幌テイネを開くには？', answers: [
    l('worried', 'Finish a run at Hirafu, Furano, Rusutsu and Midnight and it opens. It is one of the two hardest: steep, dark and full of moguls. A Yuki-onna, a snow ghost on skis, races you there and nowhere else. Overtake her and her sakura skis are yours.', 'ヒラフ、富良野、ルスツ、真夜中を一度ずつ滑り終えると開きます。急斜面にコブ、しかも夜。ここにだけ雪女が現れて勝負を挑んできます。追い抜けば桜のスキーがもらえますよ！'),
  ] },
  { ask: 'How do I open Sounkyo Kurodake?', askJp: '層雲峡 黒岳を開くには？', answers: [
    l('worried', 'Finish one run at Sapporo Teine and it opens. It is steep and lonely, with crags beside the piste and a snow storm that comes over the top.', '札幌テイネを一度滑り終えると開きます。急で人のいない山です。コースのわきは岩だらけ、上からは猛吹雪も来ますよ。'),
  ] },
  { ask: 'What is the snow storm?', askJp: '猛吹雪って？', answers: [
    l('worried', `It comes over the top of Sounkyo Kurodake and nowhere else. You can hardly see, and its gusts push you left and right. Keep your speed up, lean against the wind and stay on the piste. Its front follows you like an avalanche, and if it catches you that is one fall. Come through it for the first time and you get ${yen(prize('storm-1'))}.`, `層雲峡 黒岳だけに来る嵐です。前がほとんど見えず、突風が左右から押してきます。止まらずに、風上へ傾けて、コースの中に。追いつかれると転倒一回分。初めて抜けると${yen(prize('storm-1'))}です。`),
  ] },
  { ask: 'How do races work?', askJp: 'レースのしくみは？', answers: [
    l('excited', `Pick Finish line on the main screen, and up to ${MAX_RIVALS} computer skiers. There are no coins on the way. The prize at the end grows with every rival you beat, from ${yen(PRIZE[0])} to ${yen(PRIZE[MAX_RIVALS])}. Boost fills by itself there, but dangers come one after another. You have to reach the line to get it.`, `ホームで「ゴール」を選び、相手は最大${MAX_RIVALS}人。途中にコインはありません。抜いた人数が多いほど賞金が増え、${yen(PRIZE[0])}から${yen(PRIZE[MAX_RIVALS])}。ゴールしないともらえません。`),
  ] },
  { online: true, ask: 'How do I play with others?', askJp: 'みんなで遊ぶには？', answers: [
    l('excited', 'Link your account first, then open Multiplayer on the main screen. Pick Casual for fun or Ranked for your badge. Find a match puts you together with others. Or join a room from the public list, or create your own for up to six. A private room is not in the list: friends join with its code, the link or an invitation. The host picks the mountain and starts, and the first over the finish line wins.', 'まずアカウントを連携して、ホームの「マルチプレイ」へ。気軽なカジュアルか、バッジを目指すランク戦を選びます。公開ルームに入るか、六人までのルームを作れます。非公開ルームは一覧に出ず、コードかリンク、招待で入ります。ホストがコースを選んでスタート、最初にゴールした人の勝ちです。'),
  ] },
  { online: true, ask: 'How do I add friends?', askJp: 'フレンドを追加するには？', answers: [
    l('happy', 'Link your account first, then open Multiplayer, Friends and type in their UID, a number of nine digits. Once they accept you can write to each other, and they find your message even if they were away. In a room, tap Invite friends to call them. The green dot shows who is online, and for the others you see when they last were.', 'まずアカウントを連携。「マルチプレイ」の「フレンド」で相手のUID（9桁の数字）を入れます。承認されるとチャットができ、相手がいなくてもあとで届きます。ルームの「招待」で呼べます。緑の印がオンラインの人。ほかの人は、最後にいた時期が見えますよ。'),
  ] },
  { online: true, ask: 'How does matchmaking work?', askJp: 'マッチングのしくみは？', answers: [
    l('excited', 'Your room is your party! The host taps Find a match, and all of you go into the same race. Alone works too. It starts 20 seconds after two of you are there, or sooner when all six are. In Ranked I look for your level. Afterwards you are back in your own room.', 'ルームのみんながパーティーです！ホストが「対戦相手を探す」を押すと、全員が同じレースへ。ひとりでも大丈夫。2人そろって20秒後、6人ならすぐに始まります。ランク戦では近いレベルを探します。終わったら自分のルームに戻りますよ。'),
  ] },
  { online: true, ask: 'Casual or ranked?', askJp: 'カジュアルとランク戦の違いは？', answers: [
    l('happy', 'Casual is for fun: nothing happens to your rank, win or lose. In Ranked every race brings or takes EXP and counts as a win or a loss. Both pay Bitcoin. Each has its own rooms, and you switch at the top of Multiplayer.', 'カジュアルは気軽に遊ぶ部屋。勝っても負けてもランクは変わりません。ランク戦ではEXPが増減し、勝敗も記録されます。ビットコインはどちらでももらえます。部屋は別々で、「マルチプレイ」の上で切り替えられますよ。'),
  ] },
  { online: true, ask: 'What are all the ranks?', askJp: 'ランクを全部見せて！', badges: true, answers: [
    l('proud', 'Seven ranks, from Snowflake to Aurora! A ranked race brings 10 EXP for every player behind you and takes 10 for every one ahead. The winner gets 10 more. A rank you reach is yours to keep!', '雪の結晶からオーロラまで七つ！ランク戦で後ろの人数×10 EXPをもらい、前の人数×10を失います。1位はさらに+10。到達したランクは下がりません！'),
  ] },
  { online: true, ask: 'What is Bitcoin for?', askJp: 'ビットコインって？', answers: [
    l('proud', 'It is play money of this game and has no value outside. Finish a multiplayer race and you get 30. It grows with every player you beat, up to 500 for beating five. The shop does not sell anything for it yet, so keep them safe!', 'このゲームだけのお金で、外では価値がありません。マルチプレイで完走すると30枚、勝った人数が多いほど増えて、5人に勝つと500枚です。まだショップでは使えないので、大事にためておいてくださいね！'),
  ] },
  { ask: 'When does a run end?', askJp: 'いつ終わるの？', answers: [
    l('hello', 'The hill has no bottom, so you can go on as long as you like. The third fall ends the run, or pause and choose Finish run. A rare heart gives you one more fall, and a rare shield keeps you up for 15 seconds while you stay on the piste, and a rare bolt fills your boost. Your score and coins are saved either way.', 'コースに終わりはありません。三回転ぶか、一時停止から「滑走終了」で終わります。珍しいハートは転倒をもう一回分、シールドは15秒間コース内なら転ばず、稲妻はブースト満タン。得点とコインは必ず残ります。'),
  ] },
  { ask: 'What are hidden trails?', askJp: '隠しコースって？', answers: [
    l('excited', 'Narrow paths through the forest. Two signs mark the way in. Ride most of one for bonus points, a full boost bar and a line of coins. Three in one run wins you a fox hat!', '森の中の細い道です。入口に看板が二つ。しっかり滑ると得点とブースト満タン、コインの列も。一滑走で三つ見つけるとキツネの帽子がもらえます！'),
  ] },
  { ask: 'Tell me about Hokkaido', askJp: '北海道のことを教えて', answers: [
    l('proud', `It is the northernmost of Japan's main islands. Cold wind crosses the sea from the continent, picks up water and drops it here as light, dry snow. My places are modelled on Niseko, Furano, Rusutsu, Tomamu, Sapporo Teine and Kurodake in Daisetsuzan. This is a game version, so the real hills differ!`, '日本の主な島で一番北です。冷たい季節風が海で水分をもらい、軽く乾いた雪になって降ります。ゲームのコースは、本物とは少し違いますよ！'),
  ] },
  { ask: 'Who are you?', askJp: 'ユキってだれ？', answers: [
    l('happy', 'I am Yuki, a snow spirit. I look after this mountain, shape the drifts and cheer for skiers. If you prefer quiet, you can switch my comments off in Settings. I will not mind.', '雪の精のユキです。山を見守って、雪を整えて、みんなを応援しています。静かなほうがよければ設定でコメントを切れますよ。気にしません。'),
  ] },
];
