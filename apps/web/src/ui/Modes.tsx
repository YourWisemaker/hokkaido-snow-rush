import { RANKS } from '@snow/sim/rank';
import { Icon } from './icons';
import { Count, useHere } from './Presence';
import { Badge } from './Rank';

export type Mode = 'casual' | 'ranked';
export const MODES: Record<Mode, { name: string; nameJp: string; en: string; jp: string }> = {
  casual: { name: 'Casual', nameJp: 'カジュアル', en: 'Just for fun. Your rank, wins and losses stay as they are.', jp: '気軽に対戦。ランクも勝敗も変わりません。' },
  ranked: { name: 'Ranked', nameJp: 'ランク戦', en: 'Every race counts. Win EXP and climb, or lose some.', jp: '勝てばEXPでランクアップ。負けると減ることも。' },
};

/** The first thing in Multiplayer, every time. After that only rooms and matches of that kind, until the tabs above them switch. */
export const Modes = ({ onPick }: { onPick(m: Mode): void }) => {
  const n = useHere();
  return <div className="modes">
    <h3 className="part">How do you want to race?<span lang="ja">どちらで遊ぶ？</span></h3>
    {(['casual', 'ranked'] as const).map((m) => (
      <button key={m} onClick={() => onPick(m)}>
        {m === 'ranked' ? <Badge at={RANKS.length - 1} /> : <Icon name="friends" />}
        <span><b>{MODES[m].name}<small lang="ja">{MODES[m].nameJp}</small><Count n={n?.[m]} /></b>{MODES[m].en}<small lang="ja">{MODES[m].jp}</small></span>
      </button>
    ))}
    <p className="note">Both pay Bitcoin, and you can switch at any time. Casual players only meet casual players, ranked only ranked.</p>
  </div>;
};
