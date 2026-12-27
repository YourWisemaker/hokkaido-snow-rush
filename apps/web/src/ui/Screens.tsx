import { useMemo } from 'react';
import { CHALLENGES } from '../config/challenges';
import { PULL_COST } from '../config/gacha';
import { LOCATIONS } from '@snow/sim/locations';
import type { GameApi } from '../contracts';
import { useStore } from '../core/store';
import { online } from '../net/online';
import { room } from '../net/room';
import { game } from '../state/game';
import { poolComplete, profile } from '../state/profile';
import { PANELS, type PanelId } from './Panels';
import { RankGain } from './Rank';
import { RoomTalk } from './RoomTalk';
import { Yuki } from './Yuki';
import { Crystal, Icon } from './icons';
import { rankOf } from './meta';
import { CountUp, Cta, Dialog, fmt, useKey } from './parts';
import { clockTime, ordinal, StandingList } from './Race';
import { raceTopic, resultTopic } from './yukiTalk';

const RANK_WORD = { S: ['Superb', '最高の滑り'], A: ['Great run', '見事な滑り'], B: ['Good run', 'いい滑り'], C: ['Keep going', 'もう一本！'] };

/** A race is judged by place: colour as in RANK_WORD, words, Japanese. */
const PLACE_WORD = [['C', 'Out of the race', 'リタイア'], ['S', 'Winner!', '優勝'], ['A', 'Second place', '準優勝'], ['A', 'Third place', '三位入賞'], ['B', 'Across the line', '完走'], ['B', 'Across the line', '完走'], ['C', 'Across the line', '完走']];

const REST = { topic: 'paused' } as const;
export function Pause({ api, panel, onPanel, onRestart }: { api: GameApi; panel: PanelId | null; onPanel(p: PanelId): void; onRestart(): void }) {
  const loc = useStore(game, (s) => s.loc), score = useStore(game, (s) => s.score), distance = useStore(game, (s) => s.distance), coins = useStore(game, (s) => s.coins), race = useStore(game, (s) => s.toGo > 0);
  const rows = [
    { en: 'Resume', jp: '再開', run: api.resume },
    { en: 'Restart', jp: '最初から', run: onRestart },
    { en: 'Photo mode', jp: '写真', run: api.enterPhoto },
    ...PANELS.filter((p) => p.id === 'help' || p.id === 'settings').map((p) => ({ en: p.en, jp: p.jp, run: () => onPanel(p.id) })),
    { en: race ? 'Retire' : 'Finish run', jp: race ? 'リタイア' : '滑走終了', run: api.quitRun },
    { en: 'Main menu', jp: 'ホームへ', run: api.toMenu },
  ];
  return (
    <div className="pause" hidden={!!panel}>
      <Crystal />
      <Dialog label="Paused" className="pause-box">
        <h2>Paused<span lang="ja">一時停止</span></h2>
        <p className="where">{LOCATIONS[loc].nameEn}</p>
        <ul>
          {rows.map((r, i) => <li key={r.en} style={{ '--i': i } as React.CSSProperties}><button data-autofocus={i === 0 || undefined} onClick={r.run}><b>{r.en}</b><span lang="ja" aria-hidden="true">{r.jp}</span></button></li>)}
        </ul>
        <dl className="so-far"><div><dt>Score</dt><dd>{fmt(score)}</dd></div><div><dt>Distance</dt><dd>{fmt(distance)} m</dd></div><div><dt>Yen</dt><dd>{fmt(coins)}</dd></div></dl>
        {!panel && <Yuki cue={REST} place="pause" />}
      </Dialog>
    </div>
  );
}

/** Friends keep skiing, so nothing stops while this is open. */
export function Leave({ api }: { api: GameApi }) {
  return (
    <Dialog label="Leave the race?" className="leave plate">
      <h2>Leave the race?<span lang="ja">リタイアしますか？</span></h2>
      <p>Your friends keep going, and so do you until you decide.</p>
      <div className="acts"><button className="quiet" onClick={api.quitRun}>Leave</button><button className="quiet stay" data-autofocus onClick={api.resume}>Keep skiing</button></div>
    </Dialog>
  );
}

/** next: what the big button does, another run or back to the friends. */
export function Results({ before, onNext, onHome, onGacha }: { before: Set<string>; onNext(): void; onHome(): void; onGacha(): void }) {
  const result = useStore(game, (s) => s.result), loc = useStore(game, (s) => s.loc);
  const p = useStore(profile, (x) => x), { challenges, coins } = p, waiting = useStore(room, (r) => r.stage === 'in' && !r.over), paid = useStore(room, (r) => r.won), gain = useStore(room, (r) => r.gain), casual = useStore(room, (r) => r.stage === 'in' && !r.ranked), exp = useStore(online, (o) => o.tally.exp);
  // Only a fresh press: a key still held from the run must not skip the results.
  useKey((e) => { if (e.key === 'Enter' && !e.repeat && !(e.target as Element).closest('button, a, input')) { e.preventDefault(); onNext(); } });
  const done = CHALLENGES.filter((c) => challenges[c.id]?.done && !before.has(c.id));
  const cue = useMemo(() => ({ topic: result?.race ? raceTopic(result.race.place, result.race.standings.length) : result ? resultTopic(result.stats, result.place === 0, before.size === 0 && done.length > 0) : 'goodRun' as const }), [result?.stats]);
  if (!result) return null;
  const { stats, place, reason, race, opened, won } = result, rivals = game.get().standings;
  const goal = coins < PULL_COST[1] ? 1 : 10; // what the next yen are saving towards
  const record = place === 0 && stats.score > 0;
  const score = rankOf(stats.score), [rank, word, wordJp] = race ? (race.standings.length === 1 && race.place ? ['A', 'Across the line', '完走'] : PLACE_WORD[race.place]) : [score, ...RANK_WORD[score]];
  const rows: [string, number, string][] = [
    ['Distance', stats.distance, ' m'], ['Top speed', stats.topSpeed * 3.6, ' km/h'],
    ['Tricks', stats.tricks, ''], ['Best trick', stats.bestTrick, ''],
    ['Near misses', stats.nearMisses, ''], ['Hidden trails', stats.shortcuts, ''],
    ['Air time', stats.airTime, ' s'], ['Falls', stats.falls, ''],
  ];
  return (
    <Dialog label="Run results" className="results">
      <div className={`rank rank-${race && !race.place ? 'out' : rank}`}>
        <Crystal />
        <small>{!race ? 'Rank' : race.place > 0 && 'Place'}</small><b>{race ? race.place || 'DNF' : rank}</b>
        <p>{word}<span lang="ja">{wordJp}</span></p>
        <Yuki cue={cue} place="results" />
      </div>
      <div className="slip">
        <Crystal className="mark" />
        <div className="slip-body">
        <header>
          <h2>{LOCATIONS[loc].nameEn}<span lang="ja">{reason === 'falls' ? '滑走終了' : reason === 'finish' ? 'ゴール！' : 'おつかれさま！'}</span></h2>
          {record && <p className="record">New record<span lang="ja">新記録</span></p>}
        </header>
        {race?.place ? <p className="final"><small>Time</small><b>{clockTime(race.standings.find((r) => r.you)!.time)}</b></p>
          : race ? <p className="final"><small>Distance</small><b>{fmt(stats.distance)} m</b></p>
          : <p className="final"><small>Score</small><b><CountUp to={stats.score} delay={250} /></b></p>}
        <p className="spot">{race ? (race.place ? `${ordinal(race.place)} of ${race.standings.length}` : 'Reach the line to win the prize')
          : (place >= 0 && place < 10 ? `Number ${place + 1} on this mountain's board` : 'Not on the board this time') + (rivals.length ? `, ${ordinal(rivals.findIndex((r) => r.you) + 1)} of ${rivals.length} on the hill${won ? '. You won!' : ''}` : '')}</p>
        {race?.friends && <p className="spot" role="status">{waiting ? 'Friends are still on the hill' : 'Everybody is down'}{casual && '. Casual race, your rank stays the same'}</p>}
        {race ? <StandingList list={race.standings} skied={stats.distance} /> : <dl>{rows.map(([k, v, unit], i) => <div key={k} style={{ '--i': i } as React.CSSProperties}><dt>{k}</dt><dd>{k === 'Air time' ? v.toFixed(1) : <CountUp to={v} delay={450 + i * 60} />}{unit}</dd></div>)}</dl>}
        <ul className="haul">
          {(!race || race.prize > 0) && <li><Icon name="coin" /><span>{race ? 'Prize' : 'Yen collected'}</span><b>+<CountUp to={race ? race.prize : stats.coins} delay={900} /></b></li>}
          {race?.friends && paid > 0 && <li className="won"><Icon name="bitcoin" /><span>Bitcoin</span><b>+{fmt(paid)}</b></li>}
          {race?.friends && gain !== null && <RankGain gain={gain} exp={exp} />}
          {!poolComplete(p) && (
            <li className="next-pull">
              <Icon name="gacha" />
              <p>{coins >= PULL_COST[10] ? 'Enough for 10 gacha pulls' : <>{goal === 1 ? 'Next gacha pull' : 'Towards 10 pulls'}<b>{fmt(coins)} / {fmt(PULL_COST[goal])}</b></>}
                <span className="meter"><i style={{ transform: `scaleX(${Math.min(1, coins / PULL_COST[goal])})` }} /></span></p>
              {coins >= PULL_COST[1] && !race?.friends && <button className="quiet" onClick={onGacha}>Pull now</button>}
            </li>
          )}
          {opened && <li className="won" style={{ '--i': 0 } as React.CSSProperties}><em lang="ja">解放</em><span>{LOCATIONS[opened].nameEn} is open. Harder than all before.</span></li>}
          {done.map((c, i) => <li key={c.id} className="won" style={{ '--i': i } as React.CSSProperties}><em lang="ja">達成</em><span>{c.nameEn}</span><b>+<CountUp to={c.coins} delay={1000 + i * 120} /></b></li>)}
        </ul>
        {race?.friends && <RoomTalk />}
        </div>
        <div className="acts">
          <button className="quiet" onClick={onHome}>Main menu</button>
          {race?.friends ? <Cta en="Back to room" jp="ルームへ" onClick={onNext} /> : <Cta en="Retry" jp="もう一本" kbd="Enter" onClick={onNext} />}
        </div>
      </div>
    </Dialog>
  );
}
