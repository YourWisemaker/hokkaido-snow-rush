import { YETI_TIME } from '@snow/sim/yeti';
import { MAX_RIVALS } from '@snow/sim/race';
import { SHIELD_TIME } from '@snow/sim/sim';
import { PITY } from './gacha';

export interface Words { en: string; jp: string }
const w = (en: string, jp: string): Words => ({ en, jp });

/** What the mountain is supposedly busy with while the game loads. Half of it is not a word. */
export const DOING: Words[] = [
  w('Grooming the slope', 'ゲレンデ整備中'),
  w('Fluffling the powder', '粉雪もふもふ中'),
  w('Snowbooing', 'ゆきゆきぶー中'),
  w('Wobblesliding', 'ふらすべり中'),
  w('Yukifying', 'ユキ化中'),
  w('Waxifying the skis', '板をぬりぬり中'),
  w('Untangling the lift', 'リフトをほどき中'),
  w('Flurrymurring', 'ひらひらむにゃ中'),
  w('Counting snowflakes', '雪の結晶を数え中'),
  w('Powderdoodling', '粉雪らくがき中'),
  w('Warming the gloves', '手袋ぬくぬく中'),
  w('Frostlenoodling', '霜にょろにょろ中'),
  w('Bribing the snowmen', '雪だるまと交渉中'),
  w('Skiddlewhooshing', 'しゅるりんぱ中'),
  w('Waking the bear, gently', '熊をそっと起こし中'),
  w('Brrrewing green tea', '緑茶をぶるぶる抽出中'),
  w('Slaloodling', 'くねくね滑走中'),
  w('Polishing the aurora', 'オーロラ磨き中'),
];

/** True things: about the game, checked against its rules, and about Hokkaido. */
export const FACTS: Words[] = [
  w('Two signs by the forest mark a hidden trail. Ride it to the end for a full boost.', '森の端の二つの看板は隠しコースの入口。しっかり滑るとブーストが満タンに。'),
  w('Brushing past a tree without touching it scores points and fills your boost.', '木をぎりぎりでよけると、得点とブーストがもらえます。'),
  w('Straighten your skis before you land. A sideways landing ends in a fall.', '着地の前に板をまっすぐに。横向きの着地は転びます。'),
  w('Coins fly to you while you are in the air.', '空中では、近くのコインが寄ってきます。'),
  w(`Overtake the Yeti within ${YETI_TIME} seconds and he gives up.`, `イエティは${YETI_TIME}秒以内に追い抜けば勝ちです。`),
  w('The bear charges three times. Turn away each time.', '熊の突進は3回。そのたびに向きを変えてよけましょう。'),
  w('An avalanche throws boulders. Stay ahead of the snow and steer round them.', '雪崩は岩も飛ばします。雪より速く、岩をよけて。'),
  w(`A shield protects you for ${SHIELD_TIME} seconds, but only while you stay on the piste.`, `シールドの効果は${SHIELD_TIME}秒間。コースから外れると消えます。`),
  w('Rivals fall too. Three falls and they are out.', 'ライバルも転びます。3回転ぶと脱落です。'),
  w(`The more rivals you race, up to ${MAX_RIVALS}, the bigger the prize.`, `ライバルが多いほど賞金アップ。最大${MAX_RIVALS}人です。`),
  w('Santa crosses the sky every 10,000 m of an Unlimited run. Have the photo mode ready.', '無限モードでは10,000 mごとにサンタが空を横切ります。写真モードの準備を。'),
  w('Ski Hirafu, Furano, Rusutsu and Midnight once each, and Sapporo Teine opens.', 'ヒラフ、富良野、ルスツ、真夜中を滑ると、札幌テイネが開きます。'),
  w('One run at Sapporo Teine opens Sounkyo Kurodake.', '札幌テイネを一度滑ると、層雲峡 黒岳が開きます。'),
  w('The gusts of the snow storm on Kurodake shove you sideways. Lean against them.', '黒岳の猛吹雪は横から押してきます。風上へ体を傾けて。'),
  w('In summer the terrace at Tomamu often looks down on a sea of clouds.', '夏のトマムのテラスからは、雲海がよく見えます。'),
  w('Mount Kurodake stands in Daisetsuzan, the largest national park in Japan.', '黒岳がある大雪山は、日本最大の国立公園です。'),
  w(`The outfit gacha takes only yen from skiing, and pull ${PITY} without an SSR is always one.`, `衣装ガチャはゲーム内の円だけ。SSRなしが続いても、${PITY}回目は必ずSSRです。`),
  w('A rank you have reached is yours to keep. A loss only takes steps inside it.', '到達したランクは下がりません。負けで減るのは、そのランクの中だけです。'),
  w('Hokkaido snow is famously light and dry: cold wind from Siberia brings it over the sea.', '北海道の雪が軽くてさらさらなのは、シベリアの冷たい風が海を越えて運んでくるからです。'),
  w('Mount Yōtei, behind Hirafu, is also called Ezo Fuji for its shape.', 'ヒラフの向こうの羊蹄山は、その形から「蝦夷富士」とも呼ばれます。'),
  w('Sapporo held the Winter Olympics in 1972, with slalom races on Mount Teine.', '1972年の札幌冬季オリンピックでは、手稲山で回転競技が行われました。'),
  w('A Japanese snowman, a yukidaruma, has two balls of snow, not three.', '日本の雪だるまは、雪玉が三つではなく二つです。'),
  w('Fresh snow swallows sound. That is why the forest is so quiet after a snowfall.', '新雪は音を吸い込みます。雪のあとの森が静かなのはそのためです。'),
  w('In Japan, brown bears live only in Hokkaido. They are called higuma.', '日本でヒグマがいるのは北海道だけです。'),
];

/** Another place in a list of n than the one now. */
export const another = (n: number, now: number, rand = Math.random) => (now + 1 + Math.floor(rand() * (n - 1))) % n;
