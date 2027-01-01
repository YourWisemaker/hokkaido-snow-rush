import { useEffect, useMemo, useState } from 'react';
import { CHALLENGES } from '../config/challenges';
import type { Pulled } from '../config/gacha';
import { GEAR, type GearItem } from '../config/gear';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import { QUESTIONS as ALL } from '../config/yukiLines';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { WIN_FROM } from '@snow/sim/race';
import { me, online, regionName } from '../net/online';
import { room, waiting } from '../net/room';
import { hasOnline } from '../net/server';
import { game } from '../state/game';
import { profile, type Settings } from '../state/profile';
import { Fitting, Gacha, PullShow } from './Gacha';
import { Places } from './Places';
import { clockTime, ordinal } from './Race';
import { Reveal, Shop } from './Shop';
import { Multiplayer } from './Multiplayer';
import { LinkFirst } from './LinkFirst';
import { Account, OnlineBoard } from './Online';
import { Badges, Ladder, MultiStatus } from './Rank';
import { PadHelp } from './PadHelp';
import { TouchHelp } from './TouchHelp';
import { findPad } from '../game/pad';
import { Yuki } from './Yuki';
import { Crystal, GearArt, Icon } from './icons';
import { levelOf, markSeen, news, SHORT_JP, ui } from './meta';
import { Cta, Dialog, fmt, Tabs, useCoarse, useKey } from './parts';
import type { Cue } from './yukiTalk';

export type PanelId = 'places' | 'friends' | 'gacha' | 'shop' | 'challenges' | 'records' | 'settings' | 'help' | 'ask';
export const PANELS: { id: PanelId; en: string; jp: string }[] = [
  { id: 'places', en: 'Destination', jp: '行き先' },
  { id: 'gacha', en: 'Gacha', jp: 'ガチャ' },
  { id: 'shop', en: 'Shop', jp: 'ショップ' },
  { id: 'friends', en: 'Multiplayer', jp: 'マルチプレイ' },
  { id: 'challenges', en: 'Challenges', jp: '挑戦' },
  { id: 'records', en: 'Records', jp: '記録' },
  { id: 'settings', en: 'Settings', jp: '設定' },
  { id: 'help', en: 'How to play', jp: '遊び方' },
  { id: 'ask', en: 'Ask Yuki', jp: 'ユキに聞く' },
];
interface Props { inRun: boolean; picked: LocationId; onPick(id: LocationId): void; covered: boolean; last: Pulled[] | null; onStart(): void; onGo(p: PanelId): void; onBought(g: GearItem): void; onPulled(p: Pulled[]): void; onFit(g: GearItem): void; onTry(id?: string): void }
const BODY: Record<PanelId, (p: Props) => React.ReactNode> = { places: Places, friends: Multiplayer, gacha: Gacha, shop: Shop, challenges: Challenges, records: Records, settings: SettingsBody, help: Help, ask: Ask };

export function Panel({ id, onClose, ...rest }: Omit<Props, 'onBought' | 'onPulled' | 'onFit' | 'last' | 'covered'> & { id: PanelId; onClose(): void }) {
  const meta = PANELS.find((p) => p.id === id)!, Body = BODY[id];
  const [bought, setBought] = useState<GearItem | null>(null);
  const [pulled, setPulled] = useState<Pulled[] | null>(null);
  const [last, setLast] = useState<Pulled[] | null>(null);
  const [fit, setFit] = useState<GearItem | null>(null);
  const coins = useStore(profile, (p) => p.coins), { btc, token } = useStore(online, (o) => o);
  useEffect(() => { if (id === 'shop' && token) void me(); }, [id, token]);
  const inRoom = useStore(room, (r) => r.stage === 'in') && id === 'friends';
  useKey((e) => {
    if (e.key !== 'Escape' || document.querySelector('.room-card') || (pulled && !fit)) return; // the pull has its own Escape
    if (inRoom && e.target instanceof HTMLInputElement && e.target.type === 'text') { e.stopImmediatePropagation(); e.target.blur(); return; } // out of the chat first, then out of the room
    e.stopImmediatePropagation(); // otherwise the engine resumes the run, or a pull underneath closes too
    if (fit) setFit(null); else if (bought) setBought(null); else onClose();
  }, true);
  return (
    <>
      <Dialog label={meta.en} className={`sheet sheet-${id}`}>
        <header className="sheet-head">
          <button className="back" data-autofocus={id === 'places' ? undefined : true} onClick={onClose} aria-label={inRoom ? undefined : `Close ${meta.en}`}><Icon name="prev" />{inRoom ? 'Leave room' : <kbd>Esc</kbd>}</button>
          <h2 className={inRoom ? 'sr' : undefined}>{meta.en}<span lang="ja">{meta.jp}</span></h2>
          {(id === 'shop' || id === 'gacha') && <p className="yen"><Icon name="coin" /><span className="sr">Your yen</span><b>{fmt(coins)}</b></p>}
          {id === 'shop' && hasOnline && <p className="yen btc" title="Won in multiplayer races"><Icon name="bitcoin" /><span className="sr">Your Bitcoin, won in multiplayer races</span><b>{fmt(token ? btc : 0)}</b></p>}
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

function Records({ onGo, onTry }: Props) {
  const p = useStore(profile, (x) => x), lv = levelOf(p);
  const [loc, setLoc] = useState(game.get().loc);
  const [name, setName] = useState(p.name);
  const [mode, setMode] = useState<'free' | 'line'>(p.setup.finish ? 'line' : 'free');
  const country = useStore(online, (o) => o.country), [where, setWhere] = useState<'here' | 'world' | 'region'>('here'), { token, tally } = useStore(online, (o) => o), [side, setSide] = useState<'solo' | 'multi'>('solo');
  useEffect(() => { if (side === 'multi' && token) void me(); }, [side, token]);
  useEffect(() => () => onTry(), [onTry]);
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
      <div className="body-pick">
        <p><b>Skier</b><span lang="ja">スキーヤー</span></p>
        <Tabs label="Skier" value={p.body} onChange={(body) => { profile.set({ body }); onTry(p.equipped.outfit); /* they step into view */ }} items={[{ id: 'man', en: 'Male', jp: '男性', icon: 'man' }, { id: 'woman', en: 'Female', jp: '女性', icon: 'woman' }]} />
        <small>Changes how you and your outfits look, never your speed. You keep all your gear.</small>
      </div>
      {hasOnline && <Tabs label="Profile" value={side} onChange={setSide} items={[{ id: 'solo', en: 'Runs', jp: '滑走記録' }, { id: 'multi', en: 'Multiplayer Status', jp: '対戦成績' }]} />}
      {side === 'multi' ? (token ? <><MultiStatus tally={tally} /><Ladder exp={tally.exp} /></> : <LinkFirst what="earn a rank" onSettings={() => onGo('settings')} />) : <>
      {hasOnline && <Tabs label="Board" value={where} onChange={setWhere} items={[{ id: 'here', en: 'My runs', jp: '自分' }, { id: 'world', en: 'World', jp: '世界' }, ...(country ? [{ id: 'region' as const, en: regionName(country), jp: '地域' }] : [])]} />}
      <Tabs label="Mode" value={mode} onChange={setMode} items={[{ id: 'free', en: 'Unlimited', jp: '無限' }, { id: 'line', en: 'Finish line', jp: 'ゴール' }]} />
      {where === 'here' && <p className="wins"><Icon name="records" /><b>{fmt(p.wins[mode])}</b> {p.wins[mode] === 1 ? 'win' : 'wins'} against rivals<small>{mode === 'line' ? 'First over the line' : `Farthest down when your run ends, after ${fmt(WIN_FROM)} m`}</small></p>}
      <Tabs label="Location" items={LOCATION_IDS.map((id) => ({ id, en: id[0].toUpperCase() + id.slice(1), jp: SHORT_JP[id] }))} value={loc} onChange={setLoc} />
      <p className="board-loc">{LOCATIONS[loc].nameEn}<span lang="ja">{LOCATIONS[loc].nameJp}</span></p>
      {where !== 'here' ? <OnlineBoard loc={loc} kind={mode === 'line' ? 'time' : 'score'} country={where === 'region' ? country : null} /> : empty ? <p className="empty"><Crystal />No runs here yet. The first one goes straight to the top.</p> : mode === 'line' ? (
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
      </>}
    </>
  );
}

const QUALITY: { id: Settings['quality']; en: string; jp: string }[] = [
  { id: 'auto', en: 'Auto', jp: '自動' }, { id: 'lowest', en: 'Very low', jp: '最低' }, { id: 'low', en: 'Low', jp: '低' }, { id: 'medium', en: 'Medium', jp: '中' }, { id: 'high', en: 'High', jp: '高' },
];

const TIP: Cue = { topic: 'tips' };
function SettingsBody({ inRun, onGo }: { inRun: boolean; onGo(p: 'friends'): void }) {
  const back = useStore(online, (o) => !!o.token) && waiting(); // linked for a friend's room
  const s = useStore(profile, (p) => p.settings), calm = useStore(ui, (x) => x.calm), light = useStore(game, (g) => g.light);
  const set = (patch: Partial<Settings>) => profile.set({ settings: { ...profile.get().settings, ...patch } });
  return (
    <>
      <Yuki cue={TIP} place="help" />
      {([['music', 'Music', '音楽', 0, 1], ['sfx', 'Sound', '効果音', 0, 1], ['bright', 'Brightness', '明るさ', 0.5, 1.5]] as const).map(([key, en, jp, min, max]) => (
        <label key={key} className="slider">
          <span>{en}<span lang="ja">{jp}</span></span>
          <input type="range" min={min} max={max} step={0.05} value={s[key]} onChange={(e) => set({ [key]: +e.target.value })} />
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
      <p className="note">{light ? 'No graphics card found: Very low is on, whatever you pick here.' : inRun ? 'A new quality setting applies from your next run.' : 'Auto picks Medium from an RTX 4060 or similar, Low below that, and Very low without a graphics card.'}</p>
      {!inRun && back && <Cta en="Join your friends" jp="参加する" onClick={() => onGo('friends')} />}
      {!inRun && hasOnline && <Account />}
    </>
  );
}

/** What it does in both languages, then the key. A touch screen has TouchHelp, a gamepad PadHelp. */
const CONTROLS = [
  ['Steer', '曲がる', 'A D or arrows'], ['Tuck for speed', '加速姿勢', 'W or up'], ['Brake', 'ブレーキ', 'S or down'],
  ['Jump', 'ジャンプ', 'Space (hold to load)'], ['Boost', 'ブースト', 'Shift'], ['Leaderboard', '順位表', 'Tab'], ['Pause', '一時停止', 'Esc'],
];

function Help({ inRun, onGo }: Props) {
  const coarse = useCoarse(), [by, setBy] = useState<'main' | 'pad'>(() => (findPad() ? 'pad' : 'main'));
  const main = coarse ? { en: 'Touch', jp: 'タッチ' } : { en: 'Keyboard', jp: 'キーボード' };
  return (
    <>
      <Yuki cue={TIP} place="help">{!inRun && <button className="ask-btn" onClick={() => onGo('ask')}>Ask Yuki<span lang="ja">ユキに聞く</span></button>}</Yuki>
      <Tabs label="Play with" items={[{ id: 'main', ...main }, { id: 'pad', en: 'Gamepad', jp: 'ゲームパッド' }]} value={by} onChange={setBy} />
      {by === 'pad' ? <PadHelp /> : coarse ? <TouchHelp /> : <dl className="keys">{CONTROLS.map(([what, jp, keys]) => <div key={what}><dt>{what}<span lang="ja">{jp}</span></dt><dd>{keys}</dd></div>)}</dl>}
      {hasOnline && <p className="guide"><a href="./guide.html" target="_blank">Full guide</a> · <a href="./guide-ja.html" target="_blank" lang="ja">遊び方ガイド</a></p>}
    </>
  );
}

const QUESTIONS = ALL.filter((q) => hasOnline || !q.online);
const HELLO: Cue = { line: { en: 'Ask me anything on this list. Snow spirits know a lot about snow.', jp: 'リストから何でも聞いてください。雪のことなら得意です。', mood: 'hello' } };
function Ask() {
  const coarse = useCoarse(), [at, setAt] = useState<number | null>(null);
  const cue = useMemo<Cue>(() => (at === null ? HELLO : { line: QUESTIONS[at].answers.find((a) => !a.only || a.only === (coarse ? 'touch' : 'keys'))! }), [at, coarse]);
  return (
    <>
      <Yuki cue={cue} place="ask" />
      <ul className="asks">{QUESTIONS.map((q, i) => <li key={q.ask} className={at === i && q.badges ? 'shown' : undefined}><button aria-pressed={at === i} onClick={() => setAt(i)}>{q.ask}<span lang="ja" aria-hidden="true">{q.askJp}</span></button>{at === i && q.badges && <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Badges /></div>}</li>)}</ul>
    </>
  );
}
