import { useEffect, useState } from 'react';
import { LOCATIONS } from '@snow/sim/locations';
import { roomTitle, TITLE, type OpenRoom } from '@snow/sim/wire';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { barred, connect, guestsWelcome, invited, leave, openRooms, room, type Trouble } from '../net/room';
import { online } from '../net/online';
import { profile } from '../state/profile';
import { Count, useHere } from './Presence';
import { Crystal } from './icons';
import { MODES, type Mode } from './Modes';
import { LinkFirst } from './LinkFirst';
import { Lobby } from './Lobby';
import { Cta, Tabs } from './parts';

const SAY: Record<Trouble, string> = {
  asleep: 'The race server does not answer. Try again in a minute.',
  gone: 'No room has this code. Check it, or open a new room.',
  shut: 'This room is full, or its race is on. Try again in a few minutes.',
  busy: 'Every room is taken right now. Try again later.',
  lost: 'The connection broke.',
  twice: 'Your account is already in a race on another device or tab. Leave that room first.',
  kicked: 'The host removed you from this room. Join another one, or create your own.',
  moved: 'Your account is now on another device, so this one is logged out. To race here, link again under Settings.',
  banned: 'Multiplayer is closed for this account or internet connection. If you think this is a mistake, write to us through the Privacy page.',
  account: 'Rooms are for linked players. Link your account first.',
};
const AGAIN = 5000; // ms
let used = false; // the code from the link is offered once

interface Choice { picked: LocationId; mode: Mode; onChange(): void; onSettings(): void }

export function Rooms(choice: Choice) {
  const r = useStore(room, (s) => s);
  // The code of the last room is still there after a broken race.
  useEffect(() => { const s = room.get(); if (s.stage === 'out' && s.trouble === 'lost') void connect({ code: s.code }); }, []);
  return r.stage === 'out' ? <Door {...choice} trouble={r.trouble} /> : r.stage === 'waking' ? <Waking slow={r.slow} /> : <Lobby r={r} />;
}

/** Outside: the public rooms, a room of your own, or a friend's code. */
function Door({ picked, mode, onChange, trouble, onSettings }: Choice & { trouble: Trouble | null }) {
  const name = useStore(profile, (p) => p.name), [code, setCode] = useState(used ? '' : invited), [kind, setKind] = useState<'public' | 'private'>('public'), [title, setTitle] = useState(''), ranked = mode === 'ranked', n = useHere();
  const guest = !used && !!invited, linked = useStore(online, (o) => !!o.token), [open, setOpen] = useState(false), off = !linked && !open;
  useEffect(() => { if (!linked) guestsWelcome().then(setOpen, () => {}); }, [linked]);
  const go = (to: Parameters<typeof connect>[0]) => {
    if (guest) { used = true; history.replaceState(null, '', location.pathname); }
    void connect(to);
  };
  const join = (
    <form className="join" onSubmit={(e) => { e.preventDefault(); if (code.length === 6 && !off) go({ code }); }}>
      <label>Room code<span lang="ja">ルームコード</span>
        <input value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABC234" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      </label>
      {guest ? <Cta en="Join friends" jp="参加する" disabled={off} className={off ? 'off' : ''} /> : <button className="quiet" disabled={off || code.length < 6}>Join</button>}
    </form>
  );
  return (
    <div className="friends">
      {trouble && <p className="trouble" role="alert">{SAY[trouble]}</p>}
      {off && <LinkFirst what={guest ? 'join your friends' : 'race in multiplayer'} onSettings={onSettings} />}
      {guest && join}
      <div className="kind"><h3 className="part">{MODES[mode].name}<span lang="ja">{MODES[mode].nameJp}</span></h3><button className="quiet" onClick={onChange}>Change<span lang="ja">変更</span></button></div>
      <p className="note"><Count n={n?.[mode]} /> {MODES[mode].en}<span lang="ja">{MODES[mode].jp}</span></p>
      <section className="own" aria-label="Quick match">
        <Cta en="Find a match" jp="対戦相手を探す" disabled={off} className={off ? 'off' : guest ? 'alt' : ''} onClick={() => go({ loc: picked, open: false, title: '', ranked, find: true })} />
        <small>With friends? Create a room first, then look for a match together.</small>
      </section>
      <OpenRooms key={mode} ranked={ranked} off={off} onJoin={(c) => go({ code: c })} />
      <section className="own" aria-label="Your own room">
        <h3 className="part">Your own room<span lang="ja">自分のルーム</span></h3>
        <label className="alias">Room name<span lang="ja">ルーム名</span><input value={title} maxLength={TITLE} autoComplete="off" placeholder={roomTitle(name)} onChange={(e) => setTitle(e.target.value)} /></label>
        <Tabs label="Who can join" value={kind} onChange={setKind} items={[{ id: 'public', en: 'Public', jp: '公開' }, { id: 'private', en: 'Private', jp: '非公開' }]} />
        <p className="note">{kind === 'public' ? 'Anybody can see it in the list and join.' : 'Not in the list. Friends join with the code or an invitation.'}</p>
        <Cta en={ranked ? 'Create ranked room' : 'Create casual room'} jp="ルームを作る" disabled={off} className={off ? 'off' : 'alt'} onClick={() => go({ loc: picked, open: kind === 'public', title: title.trim(), ranked })} /><small>on {LOCATIONS[picked].nameEn}, up to six players</small>
      </section>
      {!guest && join}
      <p className="note">You race as {name}, change it under Records. Others see your name and the flag of your region, and finished races are saved on our server.</p>
    </div>
  );
}

/** Asks again every few seconds while it is on screen. */
function OpenRooms({ ranked, off, onJoin }: { ranked: boolean; off: boolean; onJoin(code: string): void }) {
  const [list, setList] = useState<OpenRoom[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true, timer = 0;
    const ask = async () => {
      if (!document.hidden) try { const l = await openRooms(ranked); if (on) { setList(l.filter((r) => !!r.ranked === ranked && !barred.has(r.code))); setFailed(false); } } catch { if (on) setFailed(true); }
      if (on) timer = window.setTimeout(ask, AGAIN);
    };
    void ask();
    return () => { on = false; clearTimeout(timer); };
  }, [ranked]);
  return (
    <section aria-label="Public rooms">
      <h3 className="part">Public {ranked ? 'ranked' : 'casual'} rooms<span lang="ja">公開ルーム</span></h3>
      {!list ? <p className="note" role="status">{failed ? 'The race server is waking up. This takes up to a minute.' : 'Looking for rooms.'}</p>
        : !list.length ? <p className="note">No public {ranked ? 'ranked' : 'casual'} room right now. Create one and others can join you.</p>
        : <ul className="mates">{list.map((r) => <li key={r.code}><p><b>{r.title}</b><small>{LOCATIONS[r.loc].nameEn}, {r.players} of 6 players</small></p><button className="quiet" disabled={off} aria-label={`Join ${r.title}`} onClick={() => onJoin(r.code)}>Join</button></li>)}</ul>}
    </section>
  );
}

function Waking({ slow }: { slow: boolean }) {
  return (
    <div className="friends waking" role="status">
      <Crystal />
      <p><b>{slow ? 'Waking up the race server' : 'Connecting'}</b><span lang="ja">{slow ? 'サーバーを起動しています' : '接続中'}</span>{slow && <small>It sleeps when nobody plays. This takes up to a minute.</small>}</p>
      <button className="quiet" onClick={leave}>Cancel</button>
    </div>
  );
}
