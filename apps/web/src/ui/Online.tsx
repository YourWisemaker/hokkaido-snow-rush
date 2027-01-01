import { useEffect, useRef, useState } from 'react';
import { standOf } from '@snow/sim/rank';
import type { BoardRow, Claimed } from '@snow/sim/wire';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { listen } from '../net/chat';
import { askGoogle, hasGoogle, login as arrived, takeLogin } from '../net/google';
import { board, linkGoogle, look, me, online, quit, Refused, regionName, REGIONS, setRegion, take, transferCode, unlinkGoogle, type Way } from '../net/online';
import { parseProfile, profile } from '../state/profile';
import { Crystal } from './icons';
import { levelOf } from './meta';
import { Cta, fmt } from './parts';
import { clockTime } from './Race';
import { Badge } from './Rank';

const WHY: Record<number, string> = {
  0: 'The server does not answer. Try again in a minute.', 401: 'Your progress has moved to another device.',
  403: 'Google did not confirm this login. Try again.', 409: 'This Google account already has other progress.', 429: 'Many players are joining right now. Try again in a minute.',
};
const why = (e: unknown) => (e instanceof Refused && WHY[e.status]) || 'That did not work. Try again in a minute.';
const SLOW = 2500; // ms after which the wait gets an explanation

/** Runs one request at a time and says how it went. */
function useAsk() {
  const [busy, setBusy] = useState(false), [slow, setSlow] = useState(false), [trouble, setTrouble] = useState('');
  const ask = async (job: () => Promise<void>) => {
    const timer = setTimeout(() => setSlow(true), SLOW);
    setBusy(true); setTrouble('');
    try { await job(); } catch (e) { setTrouble(why(e)); }
    clearTimeout(timer); setBusy(false); setSlow(false);
  };
  return { busy, ask, say: <>{slow && <p className="note" role="status">Waking up the server. This takes up to a minute.</p>}{trouble && <p className="trouble" role="alert">{trouble}</p>}</> };
}

export function RegionPick() {
  const country = useStore(online, (o) => o.country);
  return (
    <label className="region">Your region<span lang="ja">地域</span>
      <select value={country ?? ''} onChange={(e) => void setRegion(e.target.value || null).then(listen)}>
        <option value="">Not shown</option>
        {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <small>Your flag in races, your place on the leaderboard and your region chat change with it.</small>
    </label>
  );
}

const Stand = ({ exp }: { exp: number }) => { const { at, en } = standOf(exp); return <span className="stand"><span>{en}<small>{fmt(exp)} EXP</small></span><Badge at={at} /></span>; };

/** The best runs of everybody, or of one region. */
export function OnlineBoard({ loc, kind, country }: { loc: LocationId; kind: 'score' | 'time' | 'wins'; country: string | null }) {
  const [rows, setRows] = useState<BoardRow[] | null>(null), [trouble, setTrouble] = useState('');
  const { token, moved } = useStore(online, (o) => o);
  useEffect(() => {
    let here = true;
    setRows(null); setTrouble('');
    board(loc, kind, country).then((r) => { if (here) setRows(r); }, (e) => { if (here) setTrouble(why(e)); });
    return () => { here = false; };
  }, [loc, kind, country]);
  return (
    <>
      {!token && (
        <div className="join-board">
          {moved
            ? <><p><b>This device is logged out</b><span lang="ja">ログアウト中</span></p><p className="note">Your account is on another device and stays on the board. Log in to play on with it here.</p></>
            : <><p><b>Link your account to be up here</b><span lang="ja">連携するとランキングに載ります</span></p><p className="note">Your best runs then appear by themselves. Everybody sees your name, region, best results and multiplayer rank, and our server keeps a copy of your progress.</p></>}
          <RegionPick />
          <Cta en={moved ? 'Log in with Google' : 'Link with Google'} jp={moved ? 'Google でログイン' : 'Google で連携'} onClick={askGoogle} />
          <p className="note">Without Google: use a transfer code, under Settings.</p>
        </div>
      )}
      {trouble ? <p className="trouble" role="alert">{trouble}</p> : !rows ? <p className="empty" role="status"><Crystal />Loading the board. The server may have to wake up first.</p>
        : !rows.length ? <p className="empty"><Crystal />Nobody is on this board yet.</p> : (
          <table className="board">
            <thead><tr><th>#</th><th>Name</th><th>{{ time: 'Time', score: 'Score', wins: 'Rank' }[kind]}</th>{kind === 'wins' && <th>Won<br />Lost</th>}{!country && <th>Region</th>}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.place} className={r.you ? 'you' : undefined}><td><span>{r.place}</span></td><td>{r.name}{r.you && ' (you)'}</td><td>{kind === 'time' ? clockTime(r.value / 1000) : kind === 'score' ? fmt(r.value) : <Stand exp={r.exp ?? 0} />}</td>{kind === 'wins' && <td>{fmt(r.value)}<br />{fmt(r.losses ?? 0)}</td>}{!country && <td>{r.country ? regionName(r.country) : ''}</td>}</tr>)}</tbody>
          </table>
        )}
    </>
  );
}

const sum = (p: Parameters<typeof levelOf>[0] & { coins: number }) => `Level ${levelOf(p).level}, ¥${fmt(p.coins)}, ${p.owned.length} items`;
const pretty = (code: string) => code.replace(/(.{4})(?=.)/g, '$1 ');

/** A question nobody sees looks like a login that failed. */
const show = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' });
const NOTHING = 'No progress has this code. A code works once.';

/** In the settings: region, and the account that keeps the progress: Google, or a code for another device. */
export function Account() {
  const { token, moved, google, uid, code: hasCode } = useStore(online, (o) => o), p = useStore(profile, (x) => x);
  const [code, setCode] = useState(''), [typed, setTyped] = useState(''), [found, setFound] = useState<{ way: Way; got: Claimed } | null>(null), [none, setNone] = useState(false), [lost, setLost] = useState(false), [sure, setSure] = useState(false);
  const { busy, ask, say } = useAsk();
  const find = (way: Way) => ask(async () => {
    setNone(false);
    const got = await look(way);
    if (got) setFound({ way, got }); else if ('google' in way) await linkGoogle(way.google); else setNone(true);
  });
  useEffect(() => { if (token) void me(); }, [token]);
  const here = useRef<HTMLElement>(null);
  const back = useStore(arrived, (l) => l.token !== undefined);
  // Just back from Google: progress is there already, or this one goes there. The scroll waits until the panel has taken the focus, which puts it back to the top.
  useEffect(() => { const login = takeLogin(); if (login === undefined) return; setLost(false); requestAnimationFrame(() => here.current?.scrollIntoView()); if (login) void find({ google: login }); else setLost(true); }, [back]);
  return (
    <section ref={here} className="account">
      <p className="group">Link account<span lang="ja">アカウント連携</span></p>
      <p className="note">{token ? 'Linked. Your name, items, costumes, yen, challenges and records are saved on our server while you play.' : 'Your progress is only in this browser. Link it to save your name, items, costumes, yen, challenges and records on our server. Your name, region, best results and multiplayer rank then also appear on the online board. We also store your internet address, to keep out people we had to ban.'} <a href="privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="terms.html" target="_blank" rel="noopener">Terms</a></p>
      {token && uid && <p className="linked"><b>UID {uid}</b><span lang="ja">プレイヤーID</span></p>}
      <RegionPick />
      {token && uid && !hasCode && !code && <p className="trouble">{google ? 'Get a transfer code too. If you ever lose your Google account, it is the way back to your progress.' : 'If you lose this device, your progress is gone. Link Google or get a transfer code.'}</p>}
      {moved && <p className="trouble">Your progress has moved to another device. What is on this one stays, but no longer counts online.</p>}
      {found ? (
        <div className="join-board" ref={show}>
          <p><b>Replace the progress on this device?</b><span lang="ja">この端末のデータを上書きしますか？</span></p>
          <dl><dt>{'google' in found.way ? 'From your Google account' : 'From the code'}</dt><dd>{found.got.name}: {sum(parseProfile(found.got.save))}</dd><dt>On this device, will be lost</dt><dd>{p.name}: {sum(p)}</dd></dl>
          {'google' in found.way && <p className="note">A Google account keeps one progress. To link this one instead, unlink the other on its device first.</p>}
          {say}
          <Cta en="Replace" jp="上書きする" disabled={busy} className={busy ? 'off' : ''} onClick={() => ask(async () => { await take(found.way); location.reload(); })} />
          <button className="quiet" disabled={busy} onClick={() => setFound(null)}>Keep this one</button>
        </div>
      ) : <>
        {hasGoogle && (google ? <div className="linked"><p><b>Google account linked</b><span lang="ja">連携済み</span></p>{code
          ? <><p className="note">Write down the transfer code below first. Without Google it is the only way back to your progress if you lose this device.</p><button className="quiet" disabled={busy} onClick={() => ask(unlinkGoogle)}>I saved the code, unlink Google</button></>
          : <><button className="quiet" disabled={busy} onClick={() => ask(async () => setCode(await transferCode()))}>Unlink Google</button><p className="note">You get a transfer code first, so your progress cannot get lost. After that you can link another Google account.</p></>}</div> : <Cta en={moved ? 'Log in with Google' : 'Link with Google'} jp={moved ? 'Google でログイン' : 'Google で連携'} disabled={busy} className={busy ? 'off' : ''} onClick={askGoogle} />)}
        {lost && <p className="trouble" role="alert" ref={show}>The Google login did not arrive. Open the game in Chrome or Safari, not inside another app, and try again. A transfer code works too.</p>}
        {code ? <div className="ticket"><p><small>Transfer code, works once</small><b>{pretty(code)}</b></p><button className="quiet" onClick={() => void navigator.clipboard?.writeText(code)}>Copy</button></div>
          : !moved && <button className="quiet" disabled={busy} onClick={() => ask(async () => setCode(await transferCode()))}>Get a transfer code</button>}
        <p className="note">{moved ? 'Without Google: get a transfer code on the other device and type it in here.' : code ? 'Type it in on the other device. Whoever has it can take your progress, so keep it to yourself. A new code replaces this one.' : 'A transfer code moves everything to another device, without an account.'}</p>
        <form className="join" onSubmit={(e) => { e.preventDefault(); void find({ code: typed }); }}>
          <label>Code from another device<span lang="ja">引き継ぎコード</span>
            <input value={pretty(typed)} maxLength={14} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD EFGH 2345" onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))} />
          </label>
          <button className="quiet" disabled={busy || typed.length < 12}>Continue</button>
        </form>
        {none && <p className="trouble" role="alert">{NOTHING}</p>}{say}
        {token && (sure
          ? <p className="pair"><button className="quiet" onClick={() => setSure(false)}>Keep it</button><button className="quiet" disabled={busy} onClick={() => ask(async () => { await quit(); setSure(false); setCode(''); })}>Yes, delete it</button></p>
          : <button className="quiet" onClick={() => setSure(true)}>Delete my online copy</button>)}
      </>}
    </section>
  );
}
