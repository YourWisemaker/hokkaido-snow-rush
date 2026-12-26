import { useEffect, useMemo, useState } from 'react';
import { CHALLENGES } from '../config/challenges';
import type { Pulled } from '../config/gacha';
import { GEAR, type GearItem } from '../config/gear';
import { LOCATIONS, LOCATION_IDS } from '../config/locations';
import { QUESTIONS } from '../config/yukiLines';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { WIN_FROM } from '../sim/race';
import { game } from '../state/game';
import { profile, type Settings } from '../state/profile';
import { Fitting, Gacha, PullShow } from './Gacha';
import { Places } from './Places';
import { clockTime, ordinal } from './Race';
import { Reveal, Shop } from './Shop';
import { Yuki } from './Yuki';
import { Crystal, GearArt, Icon } from './icons';
import { levelOf, markSeen, news, ui } from './meta';
import { Dialog, fmt, Tabs, useCoarse, useKey } from './parts';
import type { Cue } from './yukiTalk';

export type PanelId = 'places' | 'gacha' | 'shop' | 'challenges' | 'records' | 'settings' | 'help' | 'ask';
export const PANELS: { id: PanelId; en: string; jp: string }[] = [
  { id: 'places', en: 'Destination', jp: '行き先' },
  { id: 'gacha', en: 'Gacha', jp: 'ガチャ' },
  { id: 'shop', en: 'Shop', jp: 'ショップ' },
  { id: 'challenges', en: 'Challenges', jp: '挑戦' },
  { id: 'records', en: 'Records', jp: '記録' },
  { id: 'settings', en: 'Settings', jp: '設定' },
  { id: 'help', en: 'How to play', jp: '遊び方' },
  { id: 'ask', en: 'Ask Yuki', jp: 'ユキに聞く' },
];
interface Props { inRun: boolean; picked: LocationId; onPick(id: LocationId): void; covered: boolean; last: Pulled[] | null; onStart(): void; onGo(p: PanelId): void; onBought(g: GearItem): void; onPulled(p: Pulled[]): void; onFit(g: GearItem): void; onTry(id?: string): void }
const BODY: Record<PanelId, (p: Props) => React.ReactNode> = { places: Places, gacha: Gacha, shop: Shop, challenges: Challenges, records: Records, settings: SettingsBody, help: Help, ask: Ask };

export function Panel({ id, onClose, ...rest }: Omit<Props, 'onBought' | 'onPulled' | 'onFit' | 'last' | 'covered'> & { id: PanelId; onClose(): void }) {
  const meta = PANELS.find((p) => p.id === id)!, Body = BODY[id];
  const [bought, setBought] = useState<GearItem | null>(null);
  const [pulled, setPulled] = useState<Pulled[] | null>(null);
  const [last, setLast] = useState<Pulled[] | null>(null);
  const [fit, setFit] = useState<GearItem | null>(null);
  const coins = useStore(profile, (p) => p.coins);
  useKey((e) => {
    if (e.key !== 'Escape' || (pulled && !fit)) return; // the pull has its own Escape
    e.stopImmediatePropagation(); // otherwise the engine resumes the run, or a pull underneath closes too
    if (fit) setFit(null); else if (bought) setBought(null); else onClose();
  }, true);
  return (
    <>
      <Dialog label={meta.en} className={`sheet sheet-${id}`}>
        <header className="sheet-head">
          <button className="back" data-autofocus={id === 'places' ? undefined : true} onClick={onClose} aria-label={`Close ${meta.en}`}><Icon name="prev" /><kbd>Esc</kbd></button>
          <h2>{meta.en}<span lang="ja">{meta.jp}</span></h2>
          {(id === 'shop' || id === 'gacha') && <p className="yen"><Icon name="coin" /><span className="sr">Your yen</span><b>{fmt(coins)}</b></p>}
        </header>
        <Crystal className="mark" />
        <div className="sheet-body"><Body {...rest} last={last} covered={!!(bought || pulled || fit)} onBought={setBought} onPulled={setPulled} onFit={setFit} /></div>
      </Dialog>
      {bought && <Reveal g={bought} onClose={() => setBought(null)} />}
      {pulled && <PullShow pulled={pulled} onFit={setFit} onClose={() => { setLast(pulled); setPulled(null); }} />}
      {fit && <Fitting g={fit} onTry={rest.onTry} onClose={() => setFit(null)} />}
    </>
  );
}

function Challenges() {
  const p = useStore(profile, (x) => x), got = p.challenges;
  const [fresh] = useState(() => news.challenges(p).filter((id) => !ui.get().seen.includes(id)));
  useEffect(() => { markSeen(news.challenges(p)); }, [p]);
  const cleared = CHALLENGES.filter((c) => got[c.id]?.done).length;
  const rows = [...CHALLENGES].sort((a, b) => Number(!!got[a.id]?.done) - Number(!!got[b.id]?.done));
  return (
    <>
      <div className="sum">
        <p><b>{cleared}</b> / {CHALLENGES.length} cleared</p>
        <span className="pips" aria-hidden="true">{CHALLENGES.map((c, i) => <i key={c.id} className={i < cleared ? 'on' : undefined} />)}</span>
        <small>The best single run counts, or every run where it says in total. Rewards arrive the moment you finish one.</small>
      </div>
      <ul className="missions">
        {rows.map((c, i) => {
          const s = got[c.id], best = s?.best ?? 0, gear = GEAR.find((g) => g.challenge === c.id);
          return (
            <li key={c.id} className={s?.done ? 'done' : undefined} style={{ '--i': i } as React.CSSProperties}>
              <span className="m-mark">{s?.done ? <Icon name="check" /> : <Crystal />}</span>
              <span className="m-name"><b>{c.nameEn}{fresh.includes(c.id) && <em className="tag">New</em>}</b><span lang="ja">{c.nameJp}</span></span>
              <span className="m-pay"><span className="chip pay"><Icon name="coin" />{fmt(c.coins)}</span>{gear && <span className="chip prize"><GearArt g={gear} />{gear.nameEn}</span>}</span>
              <progress max={c.goal} value={best} aria-label={c.nameEn} />
              <span className="m-num">{s?.done ? <em lang="ja">達成</em> : `${fmt(best)} / ${fmt(c.goal)}`}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Play time in words short enough for one line. */
export const hours = (s: number) => (s < 3600 ? `${Math.floor(s / 60)} min` : `${(s / 3600).toFixed(1)} hours`);

function Records() {
  const p = useStore(profile, (x) => x), lv = levelOf(p);
  const [loc, setLoc] = useState(game.get().loc);
  const [name, setName] = useState(p.name);
  const [mode, setMode] = useState<'free' | 'line'>(p.setup.finish ? 'line' : 'free');
  const rows = p.leaderboard.filter((r) => r.loc === loc), races = p.races.filter((r) => r.loc === loc), empty = (mode === 'line' ? races : rows).length === 0;
  return (
    <>
      <div className="pass">
        <span className="lv"><small>Lv</small><b>{lv.level}</b></span>
        <label>
          <span className="sr">Your name, used from your next run</span>
          <input value={name} maxLength={16} autoComplete="nickname" spellCheck={false}
            onChange={(e) => { setName(e.target.value); if (e.target.value.trim()) profile.set({ name: e.target.value }); }}
            onBlur={() => setName(profile.get().name)} />
          <small>{lv.en}<span lang="ja">{lv.jp}</span></small>
        </label>
        <p><small>Next level</small><b>{fmt(lv.need - lv.into)}</b> EXP</p>
        <i className="exp"><i style={{ transform: `scaleX(${lv.into / lv.need})` }} /></i>
        <small className="pass-note">{fmt(p.runs)} runs, {hours(p.playTime)} on the snow. Runs, challenges and new gear give EXP.</small>
      </div>
      <Tabs label="Mode" value={mode} onChange={setMode} items={[{ id: 'free', en: 'Unlimited', jp: '無限' }, { id: 'line', en: 'Finish line', jp: 'ゴール' }]} />
      <p className="wins"><Icon name="records" /><b>{fmt(p.wins[mode])}</b> {p.wins[mode] === 1 ? 'win' : 'wins'} against rivals<small>{mode === 'line' ? 'First over the line' : `Farthest down when your run ends, after ${fmt(WIN_FROM)} m`}</small></p>
      <Tabs label="Location" items={LOCATION_IDS.map((id) => ({ id, en: id[0].toUpperCase() + id.slice(1), jp: SHORT_JP[id] }))} value={loc} onChange={setLoc} />
      <p className="board-loc">{LOCATIONS[loc].nameEn}<span lang="ja">{LOCATIONS[loc].nameJp}</span></p>
      {empty ? <p className="empty"><Crystal />No runs here yet. The first one goes straight to the top.</p> : mode === 'line' ? (
        <table className="board">
          <thead><tr><th>#</th><th>Name</th><th>Time</th><th>Place</th></tr></thead>
          <tbody>{races.map((r, i) => <tr key={i}><td><span>{i + 1}</span></td><td>{r.name}</td><td>{clockTime(r.time)}</td><td>{r.of > 1 ? `${ordinal(r.place)} of ${r.of}` : 'Solo'}</td></tr>)}</tbody>
        </table>
      ) : (
        <table className="board">
          <thead><tr><th>#</th><th>Name</th><th>Score</th><th>Distance</th><th>Top</th></tr></thead>
          <tbody>
            {rows.map((r, i) => <tr key={i}><td><span>{i + 1}</span></td><td>{r.name}</td><td>{fmt(r.score)}</td><td>{fmt(r.distance)} m</td><td>{fmt(r.topSpeed)} km/h</td></tr>)}
          </tbody>
        </table>
      )}
    </>
  );
}
const SHORT_JP = { hirafu: 'ヒラフ', furano: '富良野', rusutsu: 'ルスツ', midnight: '真夜中', teine: 'テイネ' };

const QUALITY: { id: Settings['quality']; en: string; jp: string }[] = [
  { id: 'auto', en: 'Auto', jp: '自動' }, { id: 'low', en: 'Low', jp: '低' }, { id: 'medium', en: 'Medium', jp: '中' }, { id: 'high', en: 'High', jp: '高' },
];

function SettingsBody({ inRun }: { inRun: boolean }) {
  const s = useStore(profile, (p) => p.settings), calm = useStore(ui, (x) => x.calm);
  const set = (patch: Partial<Settings>) => profile.set({ settings: { ...profile.get().settings, ...patch } });
  return (
    <>
      {([['music', 'Music', '音楽'], ['sfx', 'Sound', '効果音']] as const).map(([key, en, jp]) => (
        <label key={key} className="slider">
          <span>{en}<span lang="ja">{jp}</span></span>
          <input type="range" min={0} max={1} step={0.05} value={s[key]} onChange={(e) => set({ [key]: +e.target.value })} />
          <output>{Math.round(s[key] * 100)}</output>
        </label>
      ))}
      <label className="slider switch">
        <span>Calm menus<span lang="ja">演出を減らす</span></span>
        <small>Turns off transitions and moving effects in the interface.</small>
        <input type="checkbox" role="switch" checked={calm} onChange={(e) => ui.set({ calm: e.target.checked })} />
      </label>
      <label className="slider switch">
        <span>Yuki's comments<span lang="ja">ユキのコメント</span></span>
        <small>She still answers in Ask Yuki.</small>
        <input type="checkbox" role="switch" checked={s.yuki} onChange={(e) => set({ yuki: e.target.checked })} />
      </label>
      <p className="group">Quality<span lang="ja">画質</span></p>
      <Tabs label="Quality" items={QUALITY} value={s.quality} onChange={(quality) => set({ quality })} />
      <p className="note">{inRun ? 'A new quality setting applies from your next run.' : 'Auto picks High from an RTX 4060 or similar, and Low below that.'}</p>
    </>
  );
}

const KEYS = [
  ['Steer', 'A D or arrows'], ['Tuck for speed', 'W or up'], ['Brake', 'S or down'], ['Jump', 'Space (hold to load)'], ['Boost', 'Shift'], ['Leaderboard', 'Tab'], ['Pause', 'Esc'],
];
const TOUCH = [
  ['Steer', 'Drag on the left side'], ['Tuck for speed', 'Hold Tuck'], ['Brake', 'Hold Brake'], ['Jump', 'Hold and release Jump'], ['Boost', 'Hold Boost'], ['Leaderboard', 'Tap your place'], ['Pause', 'Top corner button'],
];

const TIP: Cue = { topic: 'tips' };
function Help({ inRun, onGo }: Props) {
  const coarse = useCoarse();
  return (
    <>
      {!inRun && <Yuki cue={TIP} place="help"><button className="ask-btn" onClick={() => onGo('ask')}>Ask Yuki<span lang="ja">ユキに聞く</span></button></Yuki>}
      <dl className="keys">{(coarse ? TOUCH : KEYS).map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl>
      <ul className="tips">
        <li>Spin, flip and grab in the air. Land straight to keep the points.</li>
        <li>Brush past trees and skiers for near miss points. Chains build a combo.</li>
        <li>Watch the forest edge for hidden trails.</li>
        <li>Three ice crystals protect you. The third fall ends the run. A heart, a rare find, gives one more.</li>
        <li>A shield, rare too, stops every fall for 15 seconds, as long as you stay on the piste. A rare bolt fills your boost.</li>
        <li>If the mountain starts to rumble, tuck, boost and steer round the boulders.</li>
        <li>When the Yeti storms past, overtake him before the time is up, or he floors you.</li>
        <li>Snowmen hop into your way. A bear charges three times: turn when it rears up. On the way to a finish line, watch the sky.</li>
        <li>Sapporo Teine opens once you have skied the other four mountains. Overtake the Yuki-onna there and you win her sakura skis.</li>
        <li>In an endless run a blue oni comes every 5,000 m and charges three times. Turn when he lifts his club.</li>
        <li>Every 10,000 m of an endless run Santa's sleigh crosses the sky. Pause, open Photo and get him in the picture to win reindeer skis.</li>
        <li>On the main screen, choose an endless run or a finish line, alone or with up to five rivals. Each has a green arrow overhead. Rivals take coins and finds too, and most dangers can get them as well as you. With a finish line your boost fills by itself, and dangers come more often.</li>
      </ul>
      <p className="guide"><a href="./guide.html" target="_blank">Full guide</a> · <a href="./guide-ja.html" target="_blank" lang="ja">遊び方ガイド</a></p>
    </>
  );
}

const HELLO: Cue = { line: { en: 'Ask me anything on this list. Snow spirits know a lot about snow.', jp: 'リストから何でも聞いてください。雪のことなら得意です。', mood: 'hello' } };
function Ask() {
  const coarse = useCoarse(), [at, setAt] = useState<number | null>(null);
  const cue = useMemo<Cue>(() => (at === null ? HELLO : { line: QUESTIONS[at].answers.find((a) => !a.only || a.only === (coarse ? 'touch' : 'keys'))! }), [at, coarse]);
  return (
    <>
      <Yuki cue={cue} place="ask" />
      <ul className="asks">{QUESTIONS.map((q, i) => <li key={q.ask}><button aria-pressed={at === i} onClick={() => setAt(i)}>{q.ask}<span lang="ja" aria-hidden="true">{q.askJp}</span></button></li>)}</ul>
    </>
  );
}
