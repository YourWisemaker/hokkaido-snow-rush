import { useEffect, useRef, useState } from 'react';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import type { Friend } from '@snow/sim/wire';
import { useStore } from '../core/store';
import { chat, tell } from '../net/chat';
import { friends, online } from '../net/online';
import { inviteLink, room, say, type RoomState } from '../net/room';
import { game } from '../state/game';
import { isOpen, profile } from '../state/profile';
import { SHORT_JP } from './Panels';
import { Cta, Dialog, Flag, Tabs, useCoarse, useKey } from './parts';
import { RoomTalk } from './RoomTalk';

const BUBBLE = 6000; // ms a line stays over the head of whoever said it
const PAUSE = 1600; // ms between two invitations, a little more than the server asks for

/** Inside a room: who is here, what they say, where the race goes, and nothing else. */
export function Lobby({ r: { code, you, host, loc, players, listed, title } }: { r: RoomState }) {
  const p = useStore(profile, (x) => x), stands = useStore(game, (s) => s.stands), said = useBubbles(), [inviting, setInviting] = useState(false);
  const mine = you === host, few = players.length < 2, all = [...players.filter((q) => q.id === you), ...players.filter((q) => q.id !== you)];
  return (
    <div className="lobby">
      <h3 className="room-name">{title}</h3>
      <ol className="stands" aria-label="In this room">
        {stands.map(({ x, top, mid, foot }, i) => { const q = all[i]; return q
          ? <li key={q.id} className={q.id === you ? 'you' : undefined} style={{ left: `${x}%`, top: `${top}%` }}>
              {said[q.id] && <p key={said[q.id]} className="speech" aria-hidden="true">{said[q.id]}</p>}
              <span className="tag-name"><b><Flag of={q.country} />{q.name}</b>{(q.id === you || q.id === host) && <small>{[q.id === you && 'You', q.id === host && 'Host'].filter(Boolean).join(', ')}</small>}</span></li>
          : <li key={`free${i}`} className="free" style={{ left: `${x}%`, top: `${mid}%` }}><i className="spot" style={{ top: `${foot - mid}dvh` }} /><button onClick={() => setInviting(true)} aria-label="Invite a friend"><i aria-hidden="true">+</i></button></li>; })}
      </ol>
      <div className="code"><p><small>{listed ? 'Public' : 'Private'}</small><b>{code}</b></p><button onClick={() => setInviting(true)}>Invite friends<span lang="ja">招待</span><em>{players.length}/{stands.length || 6}</em></button></div>
      <RoomTalk full />
      <section className="go" aria-label="Race">
        {mine
          ? <Tabs label="Mountain" value={loc} onChange={(id) => say({ t: 'loc', loc: id })} items={LOCATION_IDS.filter((id) => isOpen(p, id)).map((id) => ({ id, en: id[0].toUpperCase() + id.slice(1), jp: SHORT_JP[id] }))} />
          : <p className="hill">{LOCATIONS[loc].nameEn}<span lang="ja">{LOCATIONS[loc].nameJp}</span></p>}
        {mine && !few
          ? <Cta en="Start race" jp="レース開始" onClick={() => say({ t: 'start' })} />
          : <p className="wait" role="status"><b>{few ? 'Waiting for friends' : 'Waiting for the host'}</b><span lang="ja">{few ? '友達を待っています' : 'ホストがスタートします'}</span></p>}
      </section>
      {inviting && <Invite code={code} onClose={() => setInviting(false)} />}
    </div>
  );
}

/** The last thing everybody said, by player, for a few seconds. */
function useBubbles(): Record<number, string> {
  const lines = useStore(room, (r) => r.lines), old = useRef(lines), [said, setSaid] = useState<Record<number, string>>({});
  useEffect(() => {
    const last = lines.at(-1);
    if (lines === old.current || !last || room.get().hidden.includes(last.id)) return;
    old.current = lines;
    setSaid((s) => ({ ...s, [last.id]: last.text }));
    // A newer line of the same player keeps its own time.
    setTimeout(() => setSaid((s) => { if (s[last.id] !== last.text) return s; const { [last.id]: _, ...rest } = s; return rest; }), BUBBLE);
  }, [lines]);
  return said;
}

/** Friends to call with one tap, and the link for everybody else. */
function Invite({ code, onClose }: { code: string; onClose(): void }) {
  const token = useStore(online, (o) => o.token), note = useStore(chat, (c) => c.note), coarse = useCoarse();
  const [list, setList] = useState<Friend[] | null>(null), [failed, setFailed] = useState(false), [asked, setAsked] = useState<number | null>(null), [rest, setRest] = useState(false), [sent, setSent] = useState(false);
  useEffect(() => { chat.set({ note: null }); if (token) friends().then((f) => setList(f.filter((x) => x.state === 'friend')), () => setFailed(true)); }, [token]);
  useEffect(() => { if (!rest) return; const t = setTimeout(() => setRest(false), PAUSE); return () => clearTimeout(t); }, [rest]);
  useKey((e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } }, true);
  const share = async () => {
    const url = inviteLink(code);
    try {
      if (coarse && navigator.share) await navigator.share({ title: 'Hokkaido Snow Rush', text: `Race me! Room ${code}`, url });
      else { await navigator.clipboard.writeText(url); setSent(true); }
    } catch { /* closed the share sheet, or no clipboard: the code is on screen */ }
  };
  const answer = (uid: number) => (asked !== uid ? 'Invite' : note === 'invited' ? 'Invited' : note === 'away' ? 'Not online' : note ? 'Try again' : 'Calling');
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <Dialog label="Invite friends" className="invite-card">
        <header><h3>Invite friends<span lang="ja">友達を招待</span></h3><button className="quiet" data-autofocus onClick={onClose}>Close</button></header>
        <div className="ticket"><p><small>Room code</small><b>{code}</b></p><button className="quiet" onClick={share} aria-live="polite">{sent ? 'Copied!' : coarse ? 'Send link' : 'Copy link'}</button></div>
        {!token ? <p className="note">Send the link to anybody. With a linked account you can also call your friends from here.</p>
          : failed ? <p className="note" role="alert">Your friends could not be loaded. The link still works.</p>
          : !list ? <p className="note" role="status">Loading your friends.</p>
          : !list.length ? <p className="note">No friends yet. Send the link, or add friends by their UID under Multiplayer, Friends.</p>
          : <ul className="mates" aria-live="polite">{list.map((f) => <li key={f.uid}><p><b>{f.name}</b><small>{f.uid}</small></p><button className="quiet" disabled={rest} onClick={() => { setAsked(f.uid); setRest(true); tell({ t: 'invite', uid: f.uid }); }}>{answer(f.uid)}</button></li>)}</ul>}
        {token && !!list?.length && <p className="note">Friends get it wherever they are in the game. If they are not online, send the link.</p>}
      </Dialog>
    </div>
  );
}
