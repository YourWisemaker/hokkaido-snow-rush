/** The ranks of multiplayer, lowest first. The badges in apps/web/src/assets/ranks.webp are in this order. */
export const RANKS = [
  { en: 'Snowflake', jp: '雪の結晶' }, { en: 'Hare', jp: 'ユキウサギ' }, { en: 'Fox', jp: 'キタキツネ' }, { en: 'Crane', jp: 'タンチョウ' },
  { en: 'Eagle', jp: 'オオワシ' }, { en: 'Bear', jp: 'ヒグマ' }, { en: 'Aurora', jp: 'オーロラ' },
] as const;
export const STEP = 100; // EXP from one step to the next
export const RANK = 3 * STEP; // three steps make a rank. The SQL function race_ranked knows this number too
const TOP = RANKS.length - 1;

/** What a race is worth: 10 for everybody beaten, minus 10 for everybody ahead, 10 more for the winner. */
export const expFor = (beaten: number, ahead: number): number => 10 * (beaten - ahead) + (ahead ? 0 : 10);

/** at: which of RANKS. into: EXP since the last step. Aurora is the last one and has no steps: into is all EXP above it. */
export function standOf(exp: number) {
  const at = Math.min(TOP, Math.floor(exp / RANK)), top = at === TOP, { en, jp } = RANKS[at]!, step = ['III', 'II', 'I'][Math.floor((exp % RANK) / STEP)]!;
  return { at, top, en: top ? en : `${en} ${step}`, jp: top ? jp : `${jp} ${step}`, into: top ? exp - TOP * RANK : exp % STEP };
}
/** True when these EXP brought a better rank or step. */
export const climbed = (exp: number, gain: number): boolean => gain > 0 && standOf(exp).en !== standOf(exp - gain).en;
