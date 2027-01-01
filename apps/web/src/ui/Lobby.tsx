import { Fragment, useEffect, useRef, useState } from 'react';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import { standOf } from '@snow/sim/rank';
import type { Friend, Guest } from '@snow/sim/wire';
import { useStore } from '../core/store';
import { chat, tell } from '../net/chat';
import { friends, online } from '../net/online';
import { inviteLink, links, room, say, type RoomState, type Said } from '../net/room';
import { PLACES } from '../game/lobby';
import { game } from '../state/game';
import { isOpen, profile } from '../state/profile';
import { Card } from './Card';
import { SHORT_JP } from './meta';
import { Cta, Flag, Tabs, useCoarse } from './parts';
import { PlayerCard } from './PlayerCard';
import { byPresence } from './lastSeen';
import { Presence } from './Presence';
import { Badge } from './Rank';
import { RoomTalk } from './RoomTalk';

const BUBBLE = 6000; // ms a line stays over the head of whoever said it
const PAUSE = 1600; // ms between two invitations, a little more than the server asks for

/** Inside a room: who is here, what they say, where the race goes, and nothing else. */
export function Lobby({ r: { code, you, host, loc, players, listed, title, ranked, match, startAt, over } }: { r: RoomState }) {
  const p = useStore(profile, (x) => x), stands = useStore(game, (s) => s.stands), said = useBubbles(), latest = useStore(room, (s) => s.lines.at(-1)?.id), [inviting, setInviting] = useState(false), [who, setWho] = useState<{ id: number; name: string; line?: Said } | null>(null);
  const mine = you === host, few = players.length < 2, all = [...players.filter((q) => q.id === you), ...players.filter((q) => q.id !== you)];
  return (
    <div className="lobby">
      <h3 className="room-name">{title}</h3>
      <ol className={`stands${all.length > 2 ? ' many' : ''}${all.some((q) => isLong(q.name)) ? ' long' : ''}`} aria-label="In this room">
        {stands.map(({ x, top, mid, foot }, i) => { const q = all[i]; return q
          ? <li key={q.id} className={q.id === you ? 'you' : undefined} style={{ left: `${x}%`, top: `${top}%` }}>
              {said[q.id] && <p key={said[q.id]} className={q.id === latest ? 'speech' : 'speech old'} aria-hidden="true">{said[q.id]}</p>}
              {q.id === you ? <span className="tag-name"><Plate q={q} you={you} host={host} /></span> : <button className="tag-name" aria-haspopup="dialog" onClick={() => setWho(q)}><Plate q={q} you={you} host={host} /></button>}</li>
          : <li key={`free${i}`} className="free" style={{ left: `${x}%`, top: `${mid}%` }}><i className="spot" style={{ top: `${foot - mid}dvh` }} />{!match && <button onClick={() => setInviting(true)} aria-label="Invite a friend"><i aria-hidden="true">+</i></button>}</li>; })}
      </ol>
      {match ? <div className="code"><p><small>{ranked ? 'Ranked' : 'Casual'}, players</small><b>{players.length}/{PLACES}</b></p></div> : <div className="code"><p><small>{ranked ? 'Ranked' : 'Casual'}, {listed ? 'public' : 'private'}</small><b>{code}</b></p><button onClick={() => setInviting(true)}>Invite friends<span lang="ja">招待</span><em>{players.length}/{PLACES}</em></button></div>}
      <RoomTalk full onPick={(l) => setWho({ id: l.id, name: l.name, line: l })} />
      <section className="go" aria-label="Race">
        {mine
          ? <Tabs label="Mountain" value={loc} onChange={(id) => say({ t: 'loc', loc: id })} items={LOCATION_IDS.filter((id) => isOpen(p, id)).map((id) => ({ id, en: id[0].toUpperCase() + id.slice(1), jp: SHORT_JP[id] }))} />
          : <p className="hill">{LOCATIONS[loc].nameEn}<span lang="ja">{LOCATIONS[loc].nameJp}</span></p>}
        {match ? <Search startAt={startAt} racing={!over} />
          : mine ? <div className={few ? 'pair one' : 'pair'}>{!few && <Cta en="Start race" jp="レース開始" onClick={() => say({ t: 'start' })} />}<Cta en="Find a match" jp="対戦相手を探す" className={few ? '' : 'alt'} onClick={() => say({ t: 'find' })} /></div>
          : <p className="wait" role="status"><b>Waiting for the host</b><span lang="ja">ホストがスタートします</span></p>}
      </section>
      {inviting && <Invite code={code} onClose={() => setInviting(false)} />}
      {who && <PlayerCard who={who} onClose={() => setWho(null)} />}
    </div>
  );
}

/** In a match: how long until it starts, and the way back. */
function Search({ startAt, racing }: { startAt: number; racing: boolean }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => { const tick = setInterval(() => setNow(performance.now()), 250); return () => clearInterval(tick); }, []);
  if (racing) return <p className="wait" role="status"><b>Others are still on the hill</b><span lang="ja">まだ滑っている人がいます</span></p>;
  return (
    <>
      <p className="wait"><b role="status">{startAt ? 'Players found' : 'Looking for players'}</b><span lang="ja">{startAt ? '対戦相手が見つかりました' : '対戦相手を探しています'}</span>{startAt > 0 && <strong aria-label="Seconds to the start">{Math.max(0, Math.ceil((startAt - now) / 1000))}</strong>}</p>
      <button className="quiet" onClick={() => say({ t: 'home' })}>Back to my room<span lang="ja">自分のルームへ</span></button>
    </>
  );
}

/** The name has a line of its own, so that it is never cut. Everything small goes below it. */
const Plate = ({ q, you, host }: { q: Guest; you: number; host: number }) => {
  const role = [q.id === you && 'You', q.id === host && 'Host'].filter(Boolean).join(', '), stand = q.tally && standOf(q.tally.exp);
  return (
    <>
      <b>{q.name.split(/(?<=[_.-])/).map((x, i) => <Fragment key={i}>{i > 0 && <wbr />}{x}</Fragment>)}</b>
      {(role || stand || q.country) && <small className={role && 'role'}>{stand && <Badge at={stand.at} />}<Flag of={q.country} /><span>{role}{stand && <i>{role && ', '}{stand.en}</i>}</span></small>}
    </>
  );
};
/** Two lines on a narrow plate: Japanese and Chinese letters are twice as wide. */
const isLong = (name: string) => name.length > (/[\u3000-\uffff]/.test(name) ? 7 : 12);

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
  useEffect(() => { chat.set({ note: null }); if (token) friends().then((f) => setList(f.filter((x) => x.state === 'friend').sort(byPresence)), () => setFailed(true)); }, [token]);
  useEffect(() => { if (!rest) return; const t = setTimeout(() => setRest(false), PAUSE); return () => clearTimeout(t); }, [rest]);
  const [url, setUrl] = useState(() => inviteLink(code));
  useEffect(() => { links.make(code).then(setUrl, () => {}); }, [code]); // before the tap: browsers only copy right after one
  const share = async () => {
    try {
      if (coarse && navigator.share) await navigator.share({ title: 'Hokkaido Snow Rush', text: `Race me! Room ${code}`, url });
      else { await navigator.clipboard.writeText(url); setSent(true); }
    } catch { /* closed the share sheet, or no clipboard: the code is on screen */ }
  };
  const answer = (uid: number) => (asked !== uid ? 'Invite' : note === 'invited' ? 'Invited' : note === 'away' ? 'Not online' : note ? 'Try again' : 'Calling');
  return (
    <Card en="Invite friends" jp="友達を招待" onClose={onClose}>
        <div className="ticket"><p><small>Room code</small><b>{code}</b></p><button className="quiet" onClick={share} aria-live="polite">{sent ? 'Copied!' : coarse ? 'Send link' : 'Copy link'}</button></div>
        {!token ? <p className="note">Send the link to anybody. With a linked account you can also call your friends from here.</p>
          : failed ? <p className="note" role="alert">Your friends could not be loaded. The link still works.</p>
          : !list ? <p className="note" role="status">Loading your friends.</p>
          : !list.length ? <p className="note">No friends yet. Send the link, or add friends by their UID under Multiplayer, Friends.</p>
          : <ul className="mates" aria-live="polite">{list.map((f) => <li key={f.uid}><p><b>{f.name}</b><Presence of={f} /></p><button className="quiet" disabled={rest} onClick={() => { setAsked(f.uid); setRest(true); tell({ t: 'invite', uid: f.uid }); }}>{answer(f.uid)}</button></li>)}</ul>}
        {token && !!list?.length && <p className="note">Friends get it wherever they are in the game. If they are not online, send the link.</p>}
    </Card>
  );
}
