import type { Costume, GearShape, OutfitPattern } from '../contracts';
import type { SkiStats } from '@snow/sim/skier';

export type GearSlot = 'skis' | 'outfit' | 'goggles' | 'hat';
/** None is common. Common and rare are sold in the shop, SR and SSR come from the gacha (outfits) or a challenge alone. */
export type Rarity = 'r' | 'sr' | 'ssr';
export interface GearItem {
  id: string; slot: GearSlot; nameEn: string; nameJp: string; price: number;
  challenge?: string; // unlocked by finishing this challenge instead of buying
  colors: string[]; // skis: [base, accent] · outfit: [jacket, accent, pants] · goggles: [lens] · hat: [knit]
  stats?: SkiStats; // skis only
  shape?: GearShape; // skis, goggles and hats: the model that goes with it. An outfit's shape takes the place of the hat
  rarity?: Rarity; pattern?: OutfitPattern; // pattern: outfits only
  costume?: Costume; ownHat?: boolean; // full costume, and whether its headgear takes the place of the equipped hat
}
export const GEAR: GearItem[] = [
  { id: 'ski-rental', slot: 'skis', shape: 'allround', nameEn: 'Rental All-Mountain', nameJp: 'レンタル', price: 0, colors: ['#e8edf2', '#2c6fb5'], stats: { speed: 1, grip: 1, float: 1, pop: 1 } },
  { id: 'ski-kitakaze', slot: 'skis', shape: 'allround', nameEn: 'North Wind', nameJp: '北風', price: 2000, colors: ['#22365a', '#8fd8ea'], stats: { speed: 1.03, grip: 0.97, float: 1, pop: 1 } },
  { id: 'ski-shirakaba', slot: 'skis', shape: 'allround', nameEn: 'Shirakaba', nameJp: '白樺', price: 2000, colors: ['#efe4cb', '#5b4632'], stats: { speed: 1, grip: 1.06, float: 0.95, pop: 1 } },
  { id: 'ski-himawari', slot: 'skis', shape: 'allround', nameEn: 'Himawari', nameJp: '向日葵', price: 2500, colors: ['#f2bd2c', '#4a3320'], stats: { speed: 0.99, grip: 1, float: 1.12, pop: 1.04 } },
  { id: 'ski-carver', slot: 'skis', shape: 'carver', nameEn: 'Kaze Carver', nameJp: '風カーバー', price: 6000, rarity: 'r', colors: ['#d8342b', '#ffffff'], stats: { speed: 1.05, grip: 1.15, float: 0.9, pop: 1 } },
  { id: 'ski-powder', slot: 'skis', shape: 'powder', nameEn: 'Fukayuki Fat', nameJp: '深雪ファット', price: 9000, rarity: 'r', colors: ['#1d3f72', '#f3c14b'], stats: { speed: 1, grip: 0.95, float: 1.7, pop: 1.08 } },
  { id: 'ski-park', slot: 'skis', shape: 'park', nameEn: 'Tobi Twin', nameJp: '飛びツイン', price: 12000, rarity: 'r', colors: ['#f07fa8', '#26233a'], stats: { speed: 1.02, grip: 1, float: 1.1, pop: 1.25 } },
  { id: 'ski-race', slot: 'skis', shape: 'race', nameEn: 'Hayabusa GS', nameJp: '隼 GS', price: 0, challenge: 'speed-120', rarity: 'sr', colors: ['#14161c', '#ff5a1f'], stats: { speed: 1.13, grip: 1.12, float: 0.85, pop: 1 } },
  { id: 'ski-sakura', slot: 'skis', shape: 'sakura', nameEn: 'Yozakura', nameJp: '夜桜', price: 0, challenge: 'onna-1', rarity: 'ssr', colors: ['#2a1b45', '#ffb3cf'], stats: { speed: 1.11, grip: 1.25, float: 1.25, pop: 1.12 } },
  { id: 'ski-reindeer', slot: 'skis', shape: 'reindeer', nameEn: 'Red Nose', nameJp: '赤鼻のトナカイ', price: 0, challenge: 'santa-1', rarity: 'ssr', colors: ['#5b3219', '#f3e6cc'], stats: { speed: 1.09, grip: 1.05, float: 1.6, pop: 1.2 } },
  // For long runs: slow and steady, holds a line, hardly slows down in deep snow.
  { id: 'ski-oni', slot: 'skis', shape: 'oni', nameEn: 'Oni Kanabo', nameJp: '鬼に金棒', price: 0, challenge: 'coins-60000', rarity: 'ssr', colors: ['#174a9c', '#f2b52e'], stats: { speed: 0.8, grip: 1.2, float: 1.65, pop: 1.15 } },
  { id: 'fit-classic', slot: 'outfit', nameEn: 'Blue Bird', nameJp: '青い鳥', price: 0, colors: ['#1fa3d6', '#b9e03a', '#f2621b'] },
  { id: 'fit-ringo', slot: 'outfit', nameEn: 'Ringo', nameJp: '林檎', price: 1500, colors: ['#c4302b', '#f3e7d3', '#33402f'] },
  { id: 'fit-lavender', slot: 'outfit', nameEn: 'Lavender', nameJp: 'ラベンダー', price: 2000, colors: ['#8a78c8', '#efe9f7', '#3c4a3a'] },
  { id: 'fit-kibi', slot: 'outfit', nameEn: 'Sweet Corn', nameJp: 'とうきび', price: 2000, colors: ['#e9c12f', '#3f7d3f', '#4b4436'] },
  { id: 'fit-ryuhyo', slot: 'outfit', nameEn: 'Drift Ice', nameJp: '流氷', price: 2000, colors: ['#a9cfe2', '#f4f8fa', '#22395c'] },
  { id: 'fit-karamatsu', slot: 'outfit', nameEn: 'Golden Larch', nameJp: '落葉松', price: 2500, colors: ['#b5702a', '#23483a', '#2c2a28'] },
  { id: 'fit-konbu', slot: 'outfit', nameEn: 'Kelp', nameJp: '昆布', price: 2500, colors: ['#28503f', '#e39a3b', '#1e2526'] },
  { id: 'fit-mustard', slot: 'outfit', nameEn: 'Karashi', nameJp: '辛子', price: 3000, rarity: 'r', pattern: 'stripes', colors: ['#e0a01a', '#4a2c14', '#3a2a20'] },
  { id: 'fit-sakura', slot: 'outfit', nameEn: 'Winter Sakura', nameJp: '冬桜', price: 5000, rarity: 'r', pattern: 'petals', colors: ['#f7c3d3', '#ffffff', '#8c3b5e'] },
  { id: 'fit-matsuri', slot: 'outfit', nameEn: 'Matsuri Happi', nameJp: '祭り法被', price: 8000, rarity: 'r', pattern: 'happi', colors: ['#1d3a8a', '#e8372c', '#f4f1ea'] },
  { id: 'fit-ninja', slot: 'outfit', nameEn: 'Yoru Shinobi', nameJp: '夜忍び', price: 0, challenge: 'midnight-2000', rarity: 'sr', colors: ['#1b1d26', '#c42b3a', '#14151b'] },
  { id: 'fit-ramune', slot: 'outfit', nameEn: 'Ramune', nameJp: 'ラムネ', price: 4000, rarity: 'r', pattern: 'fizz', colors: ['#8fe6e0', '#f7fbff', '#1f6fb5'] },
  { id: 'fit-azuki', slot: 'outfit', nameEn: 'Azuki', nameJp: '小豆', price: 4000, rarity: 'r', pattern: 'beans', colors: ['#7d2036', '#f0dcb8', '#3a1a24'] },
  { id: 'fit-matcha', slot: 'outfit', nameEn: 'Matcha', nameJp: '抹茶', price: 6000, rarity: 'r', pattern: 'furrows', colors: ['#6f9a35', '#f3ecd2', '#4a3a2a'] },
  { id: 'fit-seigaiha', slot: 'outfit', nameEn: 'Blue Waves', nameJp: '青海波', price: 0, rarity: 'sr', pattern: 'waves', colors: ['#1c4e8c', '#e8f2f8', '#13233f'] },
  { id: 'fit-asanoha', slot: 'outfit', nameEn: 'Hemp Leaf', nameJp: '麻の葉', price: 0, rarity: 'sr', pattern: 'leaf', colors: ['#b5304a', '#f8e3d8', '#2a2433'] },
  { id: 'fit-ichimatsu', slot: 'outfit', nameEn: 'Checkered', nameJp: '市松', price: 0, rarity: 'sr', pattern: 'check', colors: ['#f2f0ea', '#2b3a67', '#20263a'] },
  { id: 'fit-yagasuri', slot: 'outfit', nameEn: 'Arrow Feather', nameJp: '矢絣', price: 0, rarity: 'sr', pattern: 'arrow', colors: ['#5b3f8c', '#efe6f7', '#2a2140'] },
  { id: 'fit-nishiki', slot: 'outfit', nameEn: 'Koi Brocade', nameJp: '錦鯉', price: 0, rarity: 'sr', pattern: 'koi', colors: ['#f6f3ec', '#e2502b', '#22252c'] },
  { id: 'fit-manga', slot: 'outfit', nameEn: 'Manga Page', nameJp: '漫画', price: 0, rarity: 'sr', pattern: 'manga', colors: ['#f4f2ec', '#e8372c', '#16171b'] },
  { id: 'fit-chibi', slot: 'outfit', nameEn: 'Snow Friends', nameJp: '雪のなかまたち', price: 0, challenge: 'yeti-1', rarity: 'sr', pattern: 'chibi', colors: ['#3f86b8', '#ffd9a0', '#26384f'] },
  { id: 'fit-aurora', slot: 'outfit', nameEn: 'Aurora Veil', nameJp: '極光', price: 0, rarity: 'ssr', pattern: 'aurora', colors: ['#14304a', '#5cf0b8', '#0f1b33'] },
  { id: 'fit-kintsugi', slot: 'outfit', nameEn: 'Kintsugi', nameJp: '金継ぎ', price: 0, rarity: 'ssr', pattern: 'kintsugi', colors: ['#17181c', '#e8b84a', '#17181c'] },
  { id: 'fit-ryusei', slot: 'outfit', nameEn: 'Meteor Night', nameJp: '流星', price: 0, rarity: 'ssr', pattern: 'meteor', colors: ['#1a1f4d', '#ffe9b0', '#12142e'] },
  { id: 'fit-diamond', slot: 'outfit', nameEn: 'Diamond Dust', nameJp: '細氷', price: 0, rarity: 'ssr', pattern: 'diamond', colors: ['#dcecf7', '#8fd0ff', '#9fb6cc'] },
  { id: 'fit-neon', slot: 'outfit', nameEn: 'Susukino Neon', nameJp: 'すすきのネオン', price: 0, rarity: 'ssr', pattern: 'neon', colors: ['#0d1030', '#ff3b4e', '#14162b'] },
  { id: 'fit-huri', slot: 'outfit', nameEn: 'Red Giant Bird', nameJp: '赤い巨鳥フリ', price: 0, challenge: 'huri-1', rarity: 'ssr', pattern: 'huri', colors: ['#1b1a22', '#e2412b', '#17161d'] },
  { id: 'fit-cyber', slot: 'outfit', shape: 'mecha', ownHat: true, nameEn: 'Night Circuit', nameJp: '電脳夜行', price: 0, challenge: 'sweep-5x3', rarity: 'ssr', pattern: 'circuit', colors: ['#0c0d14', '#19e6ff', '#11121b'] },
  { id: 'fit-santa', slot: 'outfit', nameEn: 'Santa', nameJp: 'サンタ', price: 0, rarity: 'ssr', costume: 'santa', ownHat: true, colors: ['#b3121d', '#f4f1ea', '#9c1019'] },
  { id: 'fit-samurai', slot: 'outfit', nameEn: 'Snow Samurai', nameJp: '雪武者', price: 0, rarity: 'ssr', costume: 'samurai', ownHat: true, colors: ['#1a2233', '#e6edf4', '#8a1722'] },
  { id: 'fit-reindeer', slot: 'outfit', nameEn: 'Reindeer Mascot', nameJp: 'トナカイ', price: 0, rarity: 'ssr', costume: 'reindeer', ownHat: true, colors: ['#6b4423', '#efe2c8', '#c2202b'] },
  { id: 'fit-haori', slot: 'outfit', nameEn: 'Snow Haori', nameJp: '雪羽織', price: 0, rarity: 'ssr', costume: 'haori', colors: ['#1c2a52', '#e4ecf4', '#4a505c'] },
  { id: 'fit-ronin', slot: 'outfit', shape: 'chonmage', nameEn: 'Topknot Ronin', nameJp: '丁髷浪人', price: 0, challenge: 'salto-5x5', rarity: 'ssr', costume: 'haori', ownHat: true, colors: ['#15161b', '#e9e4d8', '#474b55'] },
  { id: 'fit-kogarashi', slot: 'outfit', shape: 'yaregasa', nameEn: 'Kogarashi Ronin', nameJp: '木枯らし浪人', price: 0, rarity: 'ssr', costume: 'drifter', ownHat: true, colors: ['#2c3140', '#c7a868', '#5f6675'] },
  { id: 'fit-gakuran', slot: 'outfit', nameEn: 'Gakuran', nameJp: '学ラン', price: 0, challenge: 'bear-5', rarity: 'ssr', costume: 'gakuran', colors: ['#23252f', '#e0ae3e', '#23252f'] },
  { id: 'fit-yuki', slot: 'outfit', shape: 'yuki', nameEn: 'Snow Guide Yuki', nameJp: '雪の案内人ユキ', price: 0, challenge: 'all-foes', rarity: 'ssr', costume: 'yuki', ownHat: true, colors: ['#eef2fb', '#86a9e6', '#a9bbdf'] },
  { id: 'fit-attus', slot: 'outfit', shape: 'matanpushi', nameEn: 'Attus', nameJp: 'アットゥㇱ', price: 0, rarity: 'ssr', costume: 'attus', ownHat: true, colors: ['#a88355', '#1d2433', '#2b2a30'] },
  { id: 'fit-ruunpe', slot: 'outfit', shape: 'matanpushi', nameEn: 'Ruunpe', nameJp: 'ルウンペ', price: 0, rarity: 'ssr', costume: 'ruunpe', ownHat: true, colors: ['#2a3f63', '#a8292c', '#23252e'] },
  { id: 'fit-kaparamip', slot: 'outfit', shape: 'matanpushi', nameEn: 'Kaparamip', nameJp: 'カパラミㇷ゚', price: 0, rarity: 'ssr', costume: 'kaparamip', ownHat: true, colors: ['#1f2f5c', '#eeeae0', '#22242c'] },
  { id: 'fit-chikarkarpe', slot: 'outfit', shape: 'matanpushi', nameEn: 'Chikarkarpe', nameJp: 'チカㇻカㇻペ', price: 0, challenge: 'grand-tour', rarity: 'ssr', costume: 'chikarkarpe', ownHat: true, colors: ['#6d1f2b', '#15161f', '#1c1d24'] },
  { id: 'gog-amber', slot: 'goggles', shape: 'classic', nameEn: 'Amber', nameJp: '琥珀', price: 0, colors: ['#ff9a2e'] },
  { id: 'gog-ice', slot: 'goggles', shape: 'mirror', nameEn: 'Ice Mirror', nameJp: '氷鏡', price: 1500, colors: ['#5fd4ff'] },
  { id: 'gog-rose', slot: 'goggles', shape: 'retro', nameEn: 'Rose', nameJp: '薔薇', price: 1500, colors: ['#ff5f8f'] },
  { id: 'gog-kuroyuri', slot: 'goggles', shape: 'lily', nameEn: 'Black Lily', nameJp: '黒百合', price: 4000, rarity: 'r', colors: ['#121216'] },
  { id: 'gog-yuyake', slot: 'goggles', shape: 'dusk', nameEn: 'Sunset Ridge', nameJp: '夕焼け', price: 4500, rarity: 'r', colors: ['#ff7a3c'] },
  { id: 'gog-diamond', slot: 'goggles', shape: 'frost', nameEn: 'Diamond Dust', nameJp: 'ダイヤモンドダスト', price: 5000, rarity: 'r', colors: ['#a9dcf5'] },
  { id: 'gog-ballistic', slot: 'goggles', shape: 'ballistic', nameEn: 'Ballistic', nameJp: '防弾ゴーグル', price: 0, challenge: 'avalanche-2', rarity: 'sr', colors: ['#8d9a86'] },
  { id: 'gog-shounen', slot: 'goggles', shape: 'hero', nameEn: 'Shounen', nameJp: '少年ゴーグル', price: 0, challenge: 'combo-8', rarity: 'sr', colors: ['#ffb01f'] },
  { id: 'gog-boss', slot: 'goggles', shape: 'coin', nameEn: 'Boss', nameJp: 'ボスの丸眼鏡', price: 0, challenge: 'oni-1', rarity: 'sr', colors: ['#15151b'] },
  { id: 'gog-night', slot: 'goggles', shape: 'night', nameEn: 'Night Vision', nameJp: '暗視ゴーグル', price: 0, challenge: 'snowmen-1', rarity: 'ssr', colors: ['#4dff6a'] },
  { id: 'gog-cyber', slot: 'goggles', shape: 'cyber', nameEn: 'Neo Susukino', nameJp: 'ネオ・ススキノ', price: 0, challenge: 'sweep-5', rarity: 'ssr', colors: ['#19e6ff'] },
  { id: 'hat-pom', slot: 'hat', shape: 'pom', nameEn: 'Pom Beanie', nameJp: 'ポンポン帽', price: 0, colors: ['#e0405a'] },
  { id: 'hat-indigo', slot: 'hat', shape: 'cuff', nameEn: 'Indigo Beanie', nameJp: '藍染め', price: 1200, colors: ['#27407e'] },
  { id: 'hat-matcha', slot: 'hat', shape: 'pom', nameEn: 'Matcha Pom', nameJp: '抹茶ポンポン', price: 1000, colors: ['#6f8f3a'] },
  { id: 'hat-yuzu', slot: 'hat', shape: 'pom', nameEn: 'Yuzu Pom', nameJp: '柚子ポンポン', price: 1000, colors: ['#e3b51e'] },
  { id: 'hat-sumi', slot: 'hat', shape: 'pom', nameEn: 'Sumi Pom', nameJp: '墨ポンポン', price: 1200, colors: ['#2b2e36'] },
  { id: 'hat-gyunyu', slot: 'hat', shape: 'pom', nameEn: 'Milk Pom', nameJp: '牛乳ポンポン', price: 1000, colors: ['#ece4d2'] },
  { id: 'hat-melon', slot: 'hat', shape: 'pom', nameEn: 'Melon Pom', nameJp: 'メロンポンポン', price: 1200, colors: ['#ee8238'] },
  { id: 'hat-hascap', slot: 'hat', shape: 'cuff', nameEn: 'Haskap Beanie', nameJp: 'ハスカップ', price: 1500, colors: ['#5b3a7e'] },
  { id: 'hat-snowflake', slot: 'hat', shape: 'snowflake', nameEn: 'Snowflake Knit', nameJp: '雪の結晶ニット', price: 4000, rarity: 'r', colors: ['#b3202c'] },
  { id: 'hat-enaga', slot: 'hat', shape: 'enaga', nameEn: 'Shima Enaga', nameJp: 'シマエナガ', price: 5000, rarity: 'r', colors: ['#f1efea'] },
  { id: 'hat-deer', slot: 'hat', shape: 'deer', nameEn: 'Ezo Deer Knit', nameJp: '蝦夷鹿ニット', price: 4000, rarity: 'r', colors: ['#2f5a43'] },
  { id: 'hat-salmon', slot: 'hat', shape: 'salmon', nameEn: 'Salmon Run Knit', nameJp: '鮭ニット', price: 4500, rarity: 'r', colors: ['#1f3560'] },
  { id: 'hat-owl', slot: 'hat', shape: 'owl', nameEn: 'Fish Owl Knit', nameJp: 'シマフクロウ', price: 5000, rarity: 'r', colors: ['#6b4a35'] },
  { id: 'hat-fox', slot: 'hat', shape: 'fox', nameEn: 'Kitsune', nameJp: '狐', price: 0, challenge: 'shortcut-3', rarity: 'sr', colors: ['#f08a2c'] },
  { id: 'hat-bear', slot: 'hat', shape: 'bear', nameEn: 'Higuma', nameJp: '羆', price: 0, challenge: 'bear-1', rarity: 'sr', colors: ['#6e4527'] },
  { id: 'hat-chonmage', slot: 'hat', shape: 'chonmage', nameEn: 'Chonmage', nameJp: '丁髷', price: 0, challenge: 'salto-5', rarity: 'sr', colors: ['#1b1a1f'] },
  { id: 'hat-ronin', slot: 'hat', shape: 'kasa', nameEn: 'Roningasa', nameJp: '浪人笠', price: 0, challenge: 'wolf-1', rarity: 'ssr', colors: ['#c9a15a'] },
  { id: 'hat-pumpkin', slot: 'hat', shape: 'pumpkin', nameEn: 'Pumpkin Head', nameJp: 'かぼちゃ頭', price: 0, challenge: 'teine-500', rarity: 'ssr', colors: ['#f0720e'] },
];
export const DEFAULT_EQUIPPED: Record<GearSlot, string> = { skis: 'ski-rental', outfit: 'fit-classic', goggles: 'gog-amber', hat: 'hat-pom' };
/** In the shop at a price. Everything else is earned. */
export const forSale = (g: GearItem) => !g.challenge && g.rarity !== 'sr' && g.rarity !== 'ssr';
export const gearById = (id: string) => GEAR.find((g) => g.id === id);
