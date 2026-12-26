import { climbed, RANK, RANKS, standOf, STEP } from '@snow/sim/rank';
import type { Tally } from '@snow/sim/wire';
import { fmt } from './parts';

/** at: which of RANKS. Always beside its name, so a screen reader skips it. */
export const Badge = ({ at }: { at: number }) => <i className="badge" aria-hidden="true" style={{ backgroundPositionX: `${(at / (RANKS.length - 1)) * 100}%` }} />;

const Way = ({ exp }: { exp: number }) => { const { top, into } = standOf(exp); return <span className="meter"><i style={{ transform: `scaleX(${top ? 1 : into / STEP})` }} /></span>; };
const left = (exp: number) => { const { top, into } = standOf(exp); return top ? `${fmt(into)} EXP above the top` : `${STEP - into} EXP to the next step`; };

/** Rank, EXP, wins and losses of one player. */
export function MultiStatus({ tally: { exp, wins, losses } }: { tally: Tally }) {
  const { at, en, jp } = standOf(exp), races = wins + losses;
  return (
    <section className="standing" aria-label="Multiplayer status">
      <Badge at={at} />
      <div><h4>{en}<span lang="ja">{jp}</span></h4><Way exp={exp} /><small><b>{fmt(exp)} EXP</b>{left(exp)}</small></div>
      <dl><div><dt>Wins</dt><dd>{fmt(wins)}</dd></div><div><dt>Losses</dt><dd>{fmt(losses)}</dd></div><div><dt>Win rate</dt><dd>{races ? `${Math.round((wins / races) * 100)}%` : '–'}</dd></div></dl>
    </section>
  );
}

/** Every rank there is. at: where this player stands, the ones ahead are grey. */
export const Badges = ({ at }: { at?: number }) => <ol className="ladder" aria-label="All ranks">{RANKS.map((r, i) => <li key={r.en} className={at !== undefined && i > at ? 'ahead' : undefined} aria-current={i === at || undefined}><Badge at={i} /><b>{r.en}</b><small>{fmt(i * RANK)} EXP</small></li>)}</ol>;

export function Ladder({ exp }: { exp: number }) {
  return (
    <>
      <Badges at={standOf(exp).at} />
      <p className="note">A ranked race brings 10 EXP for every player behind you and takes 10 for every player ahead of you. A casual race changes nothing. The winner gets 10 more. {STEP} EXP are one step, three steps a rank, and a rank you have reached is yours to keep. Leaving a race counts as a loss.<span lang="ja">ランク戦では先着1人につき+10、遅れると−10。1位はさらに+10。到達したランクは下がりません</span></p>
    </>
  );
}

/** What a race did to the rank, on its results. */
export function RankGain({ gain, exp }: { gain: number; exp: number }) {
  const { at, en } = standOf(exp), up = climbed(exp, gain);
  return <li className={up ? 'won rank-gain' : 'rank-gain'} role="status"><Badge at={at} /><p>{up && <em lang="ja">昇格</em>}{up ? `Rank up: ${en}` : en}<Way exp={exp} /></p><b>{gain < 0 ? '−' : '+'}{Math.abs(gain)} EXP</b></li>;
}
