import type { LocationId } from '../contracts';
import type { RunStats } from '@snow/sim/sim';

export interface Challenge { id: string; nameEn: string; nameJp: string; goal: number; coins: number; loc?: LocationId; total?: boolean; tour?: boolean; every?: string[]; value: (s: RunStats) => number }
/** Progress is the best single run, with `total` the sum of every run, with `tour` how many of the courses are done, each one both ways, with `every` how many of those challenges are done. Each pays coins once; some also unlock gear (see gear.ts). */
/** The enemies of the day this was made. One that comes later is not added: nobody's reward moves away. */
const FOES = ['avalanche-1', 'yeti-1', 'bear-1', 'snowmen-1', 'oni-1', 'onna-1', 'wolf-1', 'huri-1'];
/** The same goes for the tour: these five open Sapporo Teine and make up the grand tour, whatever is built later. */
export const TOUR: LocationId[] = ['hirafu', 'furano', 'rusutsu', 'midnight', 'teine'];
export const CHALLENGES: Challenge[] = [
  { id: 'first-1000', nameEn: 'Ski 1,000 m in one run', nameJp: '1,000m滑走', goal: 1000, coins: 1000, value: (s) => s.distance },
  { id: 'speed-120', nameEn: 'Reach 120 km/h', nameJp: '時速120km到達', goal: 120, coins: 1500, value: (s) => s.topSpeed * 3.6 },
  { id: 'trick-5', nameEn: 'Land 5 tricks in one run', nameJp: 'トリック5回成功', goal: 5, coins: 1500, value: (s) => s.tricks },
  { id: 'salto-5', nameEn: 'Land 5 flips in one run', nameJp: '宙返り5回成功', goal: 5, coins: 3000, value: (s) => s.flips },
  // The id is in players' saves: it keeps its first name though the goal is now 3.
  { id: 'combo-8', nameEn: 'Reach a ×3 combo', nameJp: '3倍コンボ達成', goal: 3, coins: 3000, value: (s) => s.combo },
  { id: 'shortcut-3', nameEn: 'Find 3 hidden trails in one run', nameJp: '隠しコース3回発見', goal: 3, coins: 2000, value: (s) => s.shortcuts },
  { id: 'avalanche-1', nameEn: 'Outrun an avalanche', nameJp: '雪崩から生還', goal: 1, coins: 2000, value: (s) => s.avalanchesSurvived },
  { id: 'avalanche-2', nameEn: 'Outrun 2 avalanches in one run', nameJp: '一滑走で雪崩から2回生還', goal: 2, coins: 3000, value: (s) => s.avalanchesSurvived },
  { id: 'yeti-1', nameEn: 'Overtake the Yeti', nameJp: 'イエティを追い抜く', goal: 1, coins: 2000, value: (s) => s.yetisBeaten },
  { id: 'coins-3000', nameEn: 'Collect ¥3,000 in one run', nameJp: '一滑走で3,000円', goal: 3000, coins: 1000, value: (s) => s.coins },
  { id: 'coins-60000', nameEn: 'Collect ¥60,000 in one run', nameJp: '一滑走で60,000円', goal: 60000, coins: 20000, value: (s) => s.coins },
  { id: 'near-10', nameEn: 'Brush past 10 hazards', nameJp: 'ニアミス10回', goal: 10, coins: 1500, value: (s) => s.nearMisses },
  { id: 'clean-1500', nameEn: 'Ski 1,500 m without a fall', nameJp: '転倒なしで1,500m', goal: 1500, coins: 2000, value: (s) => s.cleanDistance },
  { id: 'teine-500', nameEn: 'Ski 500 m at Sapporo Teine', nameJp: 'テイネで500m滑走', goal: 500, coins: 2000, loc: 'teine', value: (s) => s.distance },
  { id: 'onna-1', nameEn: 'Overtake the Yuki-onna at Sapporo Teine', nameJp: 'テイネの雪女を追い抜く', goal: 1, coins: 5000, loc: 'teine', value: (s) => s.onnasBeaten },
  { id: 'santa-1', nameEn: "Photograph Santa's sleigh", nameJp: 'サンタのソリを撮影', goal: 1, coins: 5000, value: (s) => s.santaPhotos },
  { id: 'bear-1', nameEn: 'Shake off the bear', nameJp: '熊をかわす', goal: 1, coins: 4000, value: (s) => s.bearsDodged },
  { id: 'salto-5x5', nameEn: 'Land 5 flips in one run, in 5 runs', nameJp: '一滑走で宙返り5回を5度達成', goal: 5, coins: 10000, total: true, value: (s) => Math.min(1, s.flips / 5) },
  { id: 'bear-5', nameEn: 'Shake off 5 bears in total', nameJp: '熊を通算5回かわす', goal: 5, coins: 5000, total: true, value: (s) => s.bearsDodged },
  { id: 'snowmen-1', nameEn: 'Dodge the jumping snowmen', nameJp: '飛びかかる雪だるまをかわす', goal: 1, coins: 5000, value: (s) => s.snowmenDodged },
  { id: 'oni-1', nameEn: 'Shake off the blue oni', nameJp: '青鬼をかわす', goal: 1, coins: 5000, value: (s) => s.onisDodged },
  { id: 'wolf-1', nameEn: 'Face what haunts Hokkaido Midnight', nameJp: '真夜中に棲むものと向き合う', goal: 1, coins: 8000, loc: 'midnight', value: (s) => s.wolvesDodged },
  { id: 'huri-1', nameEn: 'Face what hunts from the sky on the way to the finish line', nameJp: 'ゴールへの空から狙うものと向き合う', goal: 1, coins: 8000, value: (s) => s.hurisDodged },
  { id: 'sweep-5', nameEn: 'Beat five rivals to the finish line', nameJp: 'ライバル5人に勝ってゴール', goal: 1, coins: 8000, value: (s) => s.sweeps },
  { id: 'sweep-5x3', nameEn: 'Beat five rivals to the finish line, 3 times', nameJp: 'ライバル5人に勝ってゴールを3回達成', goal: 3, coins: 12000, total: true, value: (s) => s.sweeps },
  { id: 'grand-tour', nameEn: 'Hirafu, Furano, Rusutsu, Midnight and Teine: reach the finish line, and ski 1,000 m unlimited, on each', nameJp: 'ヒラフ・富良野・ルスツ・真夜中・テイネの各コースでゴール＆無制限1,000m滑走', goal: 2 * TOUR.length, coins: 10000, tour: true, value: () => 0 },
  { id: 'midnight-2000', nameEn: 'Ski 2,000 m at Hokkaido Midnight', nameJp: '真夜中に2,000m', goal: 2000, coins: 2500, loc: 'midnight', value: (s) => s.distance },
  { id: 'tomamu-2000', nameEn: 'Ski 2,000 m at Tomamu', nameJp: 'トマムで2,000m滑走', goal: 2000, coins: 2500, loc: 'tomamu', value: (s) => s.distance },
  { id: 'kurodake-1000', nameEn: 'Ski 1,000 m at Sounkyo Kurodake', nameJp: '黒岳で1,000m滑走', goal: 1000, coins: 3000, loc: 'kurodake', value: (s) => s.distance },
  { id: 'storm-1', nameEn: 'Come through the snow storm at Sounkyo Kurodake', nameJp: '黒岳の猛吹雪を抜ける', goal: 1, coins: 8000, loc: 'kurodake', value: (s) => s.stormsSurvived },
  // Last, so a win in this very run counts.
  { id: 'all-foes', nameEn: 'Beat all eight: Avalanche, Yeti, Bear, Jumping snowmen, Blue oni, Yuki-onna, Spirit Wolf and Huri', nameJp: '雪崩・イエティ・熊・雪だるま・青鬼・雪女・狼の霊・フリの全8種に勝つ', goal: FOES.length, coins: 15000, every: FOES, value: () => 0 },
];
