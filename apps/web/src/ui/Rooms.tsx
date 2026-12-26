import { useEffect, useState } from 'react';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { connect, invited, inviteLink, leave, room, say, type RoomState, type Trouble } from '../net/room';
import { game } from '../state/game';
import { isOpen, profile } from '../state/profile';
import { Crystal } from './icons';
import { SHORT_JP } from './Panels';
import { Cta, Tabs, useCoarse } from './parts';

const SAY: Record<Trouble, string> = {
  asleep: 'The race server does not answer. Try again in a minute.',
  gone: 'No room has this code. Check it, or open a new room.',
  shut: 'This room is full, or its race is on. Try again in a few minutes.',
  busy: 'Every room is taken right now. Try again later.',
  lost: 'The connection broke.',
  twice: 'Your account is already in a race on another device or tab. Leave that room first.',
  moved: 'Your account is now on another device, so this one is logged out. Race here as a guest, or link again under Settings.',
};
let used = false; // the code from the link is offered once

/** onInvite: to the list of friends. Without one an empty place sends the link. */
export function Rooms({ picked, onInvite }: { picked: LocationId; onInvite?(): void }) {
  const r = useStore(room, (s) => s);
  // The code of the last room is still there after a broken race.
  useEffect(() => { const s = room.get(); if (s.stage === 'out' && s.trouble === 'lost') void connect({ code: s.code }); }, []);
  return r.stage === 'out' ? <Door picked={picked} trouble={r.trouble} /> : r.stage === 'waking' ? <Waking slow={r.slow} /> : <Lobby r={r} onInvite={onInvite} />;
}

/** Outside: a name, then a room of your own or a friend's code. */
function Door({ picked, trouble }: { picked: LocationId; trouble: Trouble | null }) {
  const [name, setName] = useState(profile.get().name), [code, setCode] = useState(used ? '' : invited);
  const guest = !used && !!invited;
  const go = (to: Parameters<typeof connect>[0]) => {
    if (name.trim()) profile.set({ name });
    if (guest) { used = true; history.replaceState(null, '', location.pathname); }
    void connect(to);
  };
  const join = (
    <form className="join" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) go({ code }); }}>
      <label>Room code<span lang="ja">ルームコード</span>
        <input value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABC234" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      </label>
      {guest ? <Cta en="Join friends" jp="参加する" /> : <button className="quiet" disabled={code.length < 6}>Join</button>}
    </form>
  );
  const own = <div className="own"><Cta en="Open a room" jp="ルームを作る" className={guest ? 'alt' : ''} onClick={() => go({ loc: picked })} /><small>on {LOCATIONS[picked].nameEn}</small></div>;
  return (
    <div className="friends">
      <p className="lead">Two to six friends race to the finish line, each on their own screen.<span lang="ja">2〜6人でゴールまで競走。それぞれの端末で遊べます。</span></p>
      {trouble && <p className="trouble" role="alert">{SAY[trouble]}</p>}
      <label className="alias">Your name<span lang="ja">名前</span><input value={name} maxLength={16} autoComplete="nickname" spellCheck={false} onChange={(e) => setName(e.target.value)} /></label>
      {guest ? <>{join}{own}</> : <>{own}{join}</>}
      <p className="note">Names and times of finished races are saved on our server. The prize is the same as in a race alone.</p>
    </div>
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

/** Inside: the code to pass on, who is here, and the start for whoever opened the room. */
function Lobby({ r: { code, you, host, loc, players }, onInvite }: { r: RoomState; onInvite?(): void }) {
  const stands = useStore(game, (s) => s.stands), all = [...players.filter((q) => q.id === you), ...players.filter((q) => q.id !== you)];
  const p = useStore(profile, (x) => x), coarse = useCoarse(), [sent, setSent] = useState(false);
  const mine = you === host, link = inviteLink(code);
  const share = async () => {
    try {
      if (coarse && navigator.share) await navigator.share({ title: 'Hokkaido Snow Rush', text: `Race me! Room ${code}`, url: link });
      else { await navigator.clipboard.writeText(link); setSent(true); setTimeout(() => setSent(false), 2000); }
    } catch { /* closed the share sheet, or no clipboard: the code is on screen */ }
  };
  return (
    <div className="friends lobby">
      <ol className="stands" aria-label="In this room">
        {stands.map(({ x, top, mid }, i) => { const q = all[i]; return q
          ? <li key={q.id} className={q.id === you ? 'you' : undefined} style={{ left: `${x}%`, top: `${top}%` }}><b>{q.name}</b>{(q.id === you || q.id === host) && <small>{[q.id === you && 'You', q.id === host && 'Host'].filter(Boolean).join(', ')}</small>}</li>
          : <li key={`free${i}`} className="free" style={{ left: `${x}%`, top: `${mid}%` }}><button onClick={onInvite ?? share} aria-label="Invite a friend"><i aria-hidden="true">+</i></button></li>; })}
      </ol>
      <div className="dock">
        <div className="ticket"><p><small>Room code</small><b>{code}</b></p><button className="quiet" onClick={share} aria-live="polite">{sent ? 'Copied!' : coarse ? 'Send link' : 'Copy link'}</button></div>
        {mine
          ? <Tabs label="Mountain" value={loc} onChange={(id) => say({ t: 'loc', loc: id })} items={LOCATION_IDS.filter((id) => isOpen(p, id)).map((id) => ({ id, en: id[0].toUpperCase() + id.slice(1), jp: SHORT_JP[id] }))} />
          : <p className="hill">{LOCATIONS[loc].nameEn}<span lang="ja">{LOCATIONS[loc].nameJp}</span></p>}
        {mine
          ? <Cta en="Start race" jp="レース開始" className={players.length < 2 ? 'off' : ''} disabled={players.length < 2} onClick={() => say({ t: 'start' })} />
          : <p className="lead" role="status">The host starts the race.<span lang="ja">ホストがスタートします。</span></p>}
        <button className="quiet out" onClick={leave}>Leave room<span lang="ja">ルームを出る</span></button>
      </div>
    </div>
  );
}
