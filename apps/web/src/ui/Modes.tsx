import { RANKS } from '@snow/sim/rank';
import { Icon } from './icons';
import { ui, type Mode } from './meta';
import { Badge } from './Rank';

export const MODES: Record<Mode, { name: string; nameJp: string; en: string; jp: string }> = {
  casual: { name: 'Casual', nameJp: 'カジュアル', en: 'Just for fun. Your rank, wins and losses stay as they are.', jp: '気軽に対戦。ランクも勝敗も変わりません。' },
  ranked: { name: 'Ranked', nameJp: 'ランク戦', en: 'Every race counts. Win EXP and climb, or lose some.', jp: '勝てばEXPでランクアップ。負けると減ることも。' },
};

/** The first thing in Multiplayer, once. After that the tabs above the rooms switch. */
export const Modes = () => (
  <div className="modes">
    <h3 className="part">How do you want to race?<span lang="ja">どちらで遊ぶ？</span></h3>
    {(['casual', 'ranked'] as const).map((m) => (
      <button key={m} onClick={() => ui.set({ mode: m })}>
        {m === 'ranked' ? <Badge at={RANKS.length - 1} /> : <Icon name="friends" />}
        <span><b>{MODES[m].name}<small lang="ja">{MODES[m].nameJp}</small></b>{MODES[m].en}<small lang="ja">{MODES[m].jp}</small></span>
      </button>
    ))}
    <p className="note">Both pay Bitcoin, and you can switch at any time. Casual rooms and ranked rooms have separate lists.</p>
  </div>
);
