import type { LocationDef, LocationId } from './types';

export const LOCATIONS: Record<LocationId, LocationDef> = {
  hirafu: {
    id: 'hirafu', nameEn: 'Niseko Grand Hirafu', nameJp: 'ニセコ グラン・ヒラフ',
    taglineEn: 'Morning corduroy, Mount Yōtei ahead', taglineJp: '羊蹄山を望む朝の圧雪',
    altitudeTop: 1308, altitudeBase: 260, hour: 8.6,
    weather: { snow: 0.06, fog: 0.12, wind: 0.25 },
    terrain: { grade: 0.29, rollerAmp: 4.5, rollerLen: 240, halfWidth: 19, widthVar: 5, meander: 46, meanderLen: 520, bump: 0.9, groom: 1 },
    density: { pine: 0.75, birch: 0.35, rock: 0.3, bank: 0.4, npc: 1, coin: 1, kicker: 0.45, courseTree: 0.12 },
    lanterns: false, scoreMul: 1,
  },
  furano: {
    id: 'furano', nameEn: 'Furano Powder Forest', nameJp: '富良野パウダーフォレスト',
    taglineEn: 'Waist-deep between silent birches', taglineJp: '白樺の間の深雪',
    altitudeTop: 1074, altitudeBase: 235, hour: 13.5,
    weather: { snow: 0.55, fog: 0.4, wind: 0.2 },
    terrain: { grade: 0.27, rollerAmp: 3.2, rollerLen: 150, halfWidth: 9, widthVar: 3, meander: 34, meanderLen: 300, bump: 1.7, groom: 0 },
    density: { pine: 1, birch: 1.2, rock: 0.25, bank: 0.7, npc: 0.25, coin: 1, kicker: 0.25, courseTree: 0.45 },
    lanterns: false, scoreMul: 1.2,
  },
  tomamu: {
    id: 'tomamu', nameEn: 'Tomamu', nameJp: 'トマム',
    taglineEn: 'Wide open runs above the towers in the forest', taglineJp: '森のタワーを望む、広い斜面',
    altitudeTop: 1171, altitudeBase: 540, hour: 10.2,
    weather: { snow: 0.06, fog: 0.16, wind: 0.14 },
    terrain: { grade: 0.29, rollerAmp: 5, rollerLen: 220, halfWidth: 20, widthVar: 5, meander: 44, meanderLen: 500, bump: 0.9, groom: 1 },
    density: { pine: 0.55, birch: 1.1, rock: 0.35, bank: 0.5, npc: 1.4, coin: 1.1, kicker: 0.6, courseTree: 0.12 },
    lanterns: false, scoreMul: 1.2,
  },
  rusutsu: {
    id: 'rusutsu', nameEn: 'Rusutsu Adventure', nameJp: 'ルスツ アドベンチャー',
    taglineEn: 'Steep, fast, golden hour', taglineJp: '黄昏の急斜面',
    altitudeTop: 994, altitudeBase: 400, hour: 16.1,
    weather: { snow: 0.04, fog: 0.22, wind: 0.5 },
    terrain: { grade: 0.36, rollerAmp: 8, rollerLen: 210, halfWidth: 16, widthVar: 4, meander: 60, meanderLen: 420, bump: 1.1, groom: 0.8 },
    density: { pine: 0.8, birch: 0.3, rock: 0.9, bank: 0.8, npc: 0.8, coin: 1.1, kicker: 1, courseTree: 0.2 },
    lanterns: false, scoreMul: 1.4,
  },
  midnight: {
    id: 'midnight', nameEn: 'Hokkaido Midnight', nameJp: '北海道ミッドナイト',
    taglineEn: 'Lantern light and falling snow', taglineJp: '灯籠と雪の夜',
    altitudeTop: 1175, altitudeBase: 240, hour: 22.5,
    weather: { snow: 0.45, fog: 0.3, wind: 0.15 },
    terrain: { grade: 0.27, rollerAmp: 4, rollerLen: 230, halfWidth: 15, widthVar: 3, meander: 42, meanderLen: 460, bump: 1, groom: 0.9 },
    density: { pine: 0.8, birch: 0.5, rock: 0.35, bank: 0.4, npc: 0.5, coin: 1.2, kicker: 0.45, courseTree: 0.12 },
    lanterns: true, wolf: true, scoreMul: 1.3,
  },
  // Steepest pitch 36 degrees, as on the real course.
  teine: {
    id: 'teine', nameEn: 'Sapporo Teine', nameJp: '札幌テイネ',
    taglineEn: '36 degrees, trees, moguls and no light', taglineJp: '最大斜度36度、闇夜のコブと樹林',
    altitudeTop: 1023, altitudeBase: 340, hour: 21,
    weather: { snow: 0.35, fog: 0.22, wind: 0.45 },
    terrain: { grade: 0.4, rollerAmp: 8, rollerLen: 170, halfWidth: 19, widthVar: 3, meander: 24, meanderLen: 420, bump: 1.1, moguls: 0.4, groom: 0 },
    density: { pine: 1, birch: 0.2, rock: 0.25, bank: 0.3, npc: 0.2, coin: 1.2, kicker: 0.3, courseTree: 0.1 },
    lanterns: false, wild: true, scoreMul: 1.6,
  },
  // One lift, hardly anybody, and a storm that comes over the top.
  kurodake: {
    id: 'kurodake', nameEn: 'Sounkyo Kurodake', nameJp: '層雲峡 黒岳',
    taglineEn: 'Crags, gullies and nobody to ask for the way', taglineJp: '岩と沢、人影のない高山の急斜面',
    altitudeTop: 1520, altitudeBase: 670, hour: 14.2,
    weather: { snow: 0.1, fog: 0.16, wind: 0.6 },
    terrain: { grade: 0.41, rollerAmp: 8, rollerLen: 160, halfWidth: 13, widthVar: 3, meander: 40, meanderLen: 340, bump: 1.7, groom: 0.15 },
    density: { pine: 0.42, birch: 0.42, rock: 0.9, bank: 0.7, npc: 0.17, coin: 1.3, kicker: 0.6, courseTree: 0.2 },
    lanterns: false, alpine: true, scoreMul: 1.6,
  },
};
/** Easiest first: the menus show them in this order. */
export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];
