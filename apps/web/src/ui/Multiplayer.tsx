import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatLine, Friend, Hall, Note } from '@snow/sim/wire';
import type { Topic } from '../config/yukiLines';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { block, chat, earlier, look, seen, tell, unblockAll } from '../net/chat';
import { addFriend, dropFriend, friends, me, online, Refused, regionName } from '../net/online';
import { askNotify, mayAsk } from '../net/notify';
import { room, waiting } from '../net/room';
import { Crystal } from './icons';
import { Modes, type Mode } from './Modes';
import { LinkFirst } from './LinkFirst';
import { OnlineBoard } from './Online';
import { Tabs } from './parts';
import { Ladder } from './Rank';
import { byPresence } from './lastSeen';
import { Presence, useAgain } from './Presence';
import { Rooms } from './Rooms';
import { Yuki } from './Yuki';
import type { Cue } from './yukiTalk';

type Mate = Pick<Friend, 'uid' | 'name'>;
type Page = 'race' | 'chat' | 'friends' | 'ranking';
const TALK: Record<Page, Topic> = { race: 'multiRace', chat: 'multiChat', friends: 'multiFriends', ranking: 'multiRanking' };

export function Multiplayer({ picked, onGo }: { picked: LocationId; onGo(p: 'settings'): void }) {
  const settings = () => onGo('settings');
  const [page, setPage] = useState<Page>('race'), token = useStore(online, (o) => o.token), unread = useStore(chat, (c) => c.unread.length), [mate, setMate] = useState<Mate | null>(null);
  const inside = useStore(room, (r) => r.stage !== 'out'), trouble = useStore(room, (r) => r.trouble), kind = useStore(room, (r) => (r.stage !== 'in' ? null : r.ranked ? 'ranked' : 'casual')), [mode, setMode] = useState<Mode | null>(); // null: they tapped Change
  useEffect(() => { if (kind) setMode(kind); }, [kind]); // out of a room, back to rooms like it
  useEffect(() => { if (token) void me(); }, [token]);
  useEffect(() => { if (inside) setPage('race'); }, [inside]);
  const joined = useStore(chat, (c) => c.stage === 'in');
  useEffect(() => { if (joined && mode && !inside) look(mode === 'ranked'); return () => look(null); }, [joined, mode, inside]); // counts as online in this kind
  const choosing = mode === null || (!mode && !trouble && !waiting()); // an invitation goes first, and so does what went wrong with it
  const cue = useMemo<Cue>(() => ({ topic: choosing ? 'multiMode' : TALK[page] }), [page, choosing]);
  const rooms = <Rooms picked={picked} mode={mode ?? 'casual'} onChange={() => setMode(null)} onSettings={settings} />;
  if (inside) return rooms; // in a room there is only the room
  if (choosing) return <><Yuki cue={cue} place="friends" /><Modes onPick={setMode} /></>;
  return (
    <>
      <Yuki cue={cue} place="friends" />
      <Tabs label="Multiplayer" value={page} onChange={setPage} items={[{ id: 'race', en: 'Race', jp: 'レース' }, { id: 'chat', en: 'Chat', jp: 'チャット' }, { id: 'friends', en: 'Friends', jp: 'フレンド', news: unread > 0 && page !== 'friends' }, { id: 'ranking', en: 'Ranking', jp: 'ランキング' }]} />
      {page === 'race' ? rooms : page === 'chat' ? <Chat mate={mate} onSettings={settings} /> : page === 'friends' ? <Friends onSettings={settings} onChat={(f) => { setMate(f); setPage('chat'); }} /> : <Ranking />}
    </>
  );
}

const FIRST = 20; // lines of a friend that come at the start, fewer are all there are
const REST = 1600; // ms between two lines, a little more than the server asks for
let spoke = -REST; // when the last line went out, from whichever chat
/** The time of a line, with the day unless it is today. */
const when = (at: number) => { const d = new Date(at * 1000); return d.toLocaleString([], { ...(d.toDateString() === new Date().toDateString() ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }); };
const NOTES: Record<Note, string> = {
  banned: 'Multiplayer is closed for this account or internet connection.',
  muted: 'You cannot write for now, because several players reported you.', fast: 'One moment, then send again.', link: 'Links, addresses and phone numbers are not allowed here.',
  reported: 'Thank you. We look at every report.', away: 'This friend is not in the game right now.', stranger: 'You are not friends any more, so nothing was sent.', invited: 'Invited.', moved: '', busy: 'The chat is full right now. Try again later.', broken: 'That did not work. Try again in a minute.',
};

/** World and region, and a friend. For linked players. The room has its own chat, see RoomTalk. */
function Chat({ mate, onSettings }: { mate: Mate | null; onSettings(): void }) {
  const { token, country, uid } = useStore(online, (o) => o), { stage, note, blocked, world, region, mates, unread, ends } = useStore(chat, (c) => c);
  const [here, setHall] = useState<Hall | 'mate'>(mate ? 'mate' : 'world'), [text, setText] = useState(''), [rest, setRest] = useState(() => performance.now() - spoke < REST), [on, setOn] = useState<ChatLine | null>(null), end = useRef<HTMLOListElement>(null);
  const lines: (ChatLine & { own: boolean })[] = (here === 'mate' ? mates[mate!.uid] ?? [] : here === 'world' ? world : region).filter((l) => !blocked.includes(l.uid)).map((l) => ({ ...l, own: l.uid === uid }));
  useEffect(() => { end.current?.scrollTo(0, end.current.scrollHeight); }, [lines.at(-1)?.id, here]); // not for earlier lines
  useEffect(() => { if (here === 'mate' && unread.includes(mate!.uid)) seen(mate!.uid); }, [here, mate, unread]);
  useEffect(() => { if (!rest) return; const t = setTimeout(() => setRest(false), REST); return () => clearTimeout(t); }, [rest]);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const line = text.trim();
    if (!line || rest) return;
    spoke = performance.now(); setRest(true);
    if (here === 'mate') tell({ t: 'mate', uid: mate!.uid, text: line }); else tell({ t: 'say', to: here, text: line });
    setText('');
  };
  const of = here === 'mate' ? mate!.uid : here, first = (here === 'mate' ? mates[mate!.uid] ?? [] : here === 'world' ? world : region)[0]?.id;
  const trouble = note && NOTES[note];
  return (
    <div className="chat">
      <Tabs label="Who reads it" value={here} onChange={(h) => { setHall(h); setOn(null); }} items={[...(mate ? [{ id: 'mate' as const, en: mate.name, jp: 'フレンド' }] : []), ...(country ? [{ id: 'region' as const, en: regionName(country), jp: '地域' }] : []), { id: 'world', en: 'World', jp: '世界' }]} />
      {!token ? <LinkFirst what="chat with everybody" onSettings={onSettings} /> : <>
        {stage !== 'in' ? <p className="empty" role="status"><Crystal />Connecting. The server may have to wake up first.</p> : (
          <ol className="lines" ref={end} role="log" aria-label="Chat">
            {first !== undefined && !ends.includes(of) && lines.length >= FIRST && <li><button onClick={() => earlier(of, first)}>Show earlier messages</button></li>}
            {!lines.length && <li className="hush">Nobody has written here yet.<span lang="ja">まだメッセージはありません</span></li>}
            {lines.map((l) => <li key={l.id} className={l.own ? 'own' : undefined}>{!l.own ? <button onClick={() => setOn(on?.id === l.id ? null : l)} aria-expanded={on?.id === l.id}>{l.name}</button> : <b>{l.name}</b>}{l.at && <time>{when(l.at)}</time>}<p>{l.text}</p>
              {on?.id === l.id && <p className="acts-on"><button className="quiet" onClick={() => { void addFriend(l.uid).catch(() => {}); setOn(null); }}>Add friend</button><button className="quiet" onClick={() => { block(l.uid); setOn(null); }}>Block</button><button className="quiet" onClick={() => { tell({ t: 'report', id: l.id }); setOn(null); }}>Report</button></p>}</li>)}
          </ol>
        )}
        {trouble && <p className="note" role="status">{trouble}</p>}
        <form className="write" onSubmit={send}>
          <input value={text} maxLength={120} autoComplete="off" enterKeyHint="send" aria-label="Message" placeholder="Say something nice" onChange={(e) => setText(e.target.value)} />
          <button className="quiet" disabled={!text.trim() || rest || stage !== 'in'}>Send</button>
        </form>
        {here === 'mate' ? <p className="note">Only you and {mate!.name} see this. It is saved, and {mate!.name} also gets it when they come back. Tap a name to block or report.</p> : <p className="note">Everybody can read this, also later: it is saved. Keep your real name, school and address to yourself. Tap a name to block or report.</p>}
      </>}
    </div>
  );
}

const ADD: Record<number, string> = { 404: 'No player has this UID.', 409: 'One of you has too many open requests.', 0: 'The server does not answer. Try again in a minute.' };
function Friends({ onSettings, onChat }: { onSettings(): void; onChat(f: Mate): void }) {
  const { token, uid } = useStore(online, (o) => o), { note, blocked, unread } = useStore(chat, (c) => c);
  const [list, setList] = useState<Friend[] | null>(null), [typed, setTyped] = useState(''), [said, setSaid] = useState(''), [sure, setSure] = useState(0), [ask, setAsk] = useState(mayAsk);
  const load = () => friends().then(setList, () => setSaid(ADD[0]));
  useAgain(() => void load(), !!token);
  if (!token) return <LinkFirst what="add friends" onSettings={onSettings} />;
  const run = (job: Promise<unknown>, ok = '') => { setSaid(''); job.then(() => { setSaid(ok); void load(); }, (e: unknown) => setSaid((e instanceof Refused && ADD[e.status]) || 'That did not work. Try again in a minute.')); };
  return (
    <div className="friends">
      <div className="ticket"><p><small>Your UID</small><b>{uid ?? '...'}</b></p><button className="quiet" disabled={!uid} onClick={() => void navigator.clipboard?.writeText(String(uid)).then(() => setSaid('UID copied.'), () => {})}>Copy</button></div>
      <form className="join" onSubmit={(e) => { e.preventDefault(); run(addFriend(Number(typed)).then(() => setTyped('')), 'Request sent. You are friends once they accept.'); }}>
        <label>Add a friend by UID<span lang="ja">UIDで追加</span><input value={typed} maxLength={9} inputMode="numeric" autoComplete="off" placeholder="123456789" onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} /></label>
        <button className="quiet" disabled={typed.length < 9 || Number(typed) === uid}>Add</button>
      </form>
      {(said || (note && NOTES[note])) && <p className="note" role="status">{said || NOTES[note!]}</p>}
      {!list ? <p className="empty" role="status"><Crystal />Loading your friends.</p> : !list.length ? <p className="empty">No friends yet. Give somebody your UID.</p> : (
        <ul className="mates">
          {[...list].sort((a, b) => Number(b.state === 'asks') - Number(a.state === 'asks') || Number(b.state === 'friend') - Number(a.state === 'friend') || byPresence(a, b)).map((f) => (
            <li key={f.uid}><p><b>{f.name}</b>{f.state === 'friend' ? <Presence of={f} /> : <small>{f.state === 'asks' ? 'wants to be your friend' : 'has not answered yet'}</small>}</p>
              {f.state === 'asks' && <button className="quiet" onClick={() => run(addFriend(f.uid))}>Accept</button>}
              {f.state === 'friend' && <button className="quiet" onClick={() => onChat(f)}>Chat{unread.includes(f.uid) && <i className="dot"><span className="sr">, new</span></i>}</button>}
              {f.state !== 'friend' || sure === f.uid ? <button className="quiet" onClick={() => { setSure(0); run(dropFriend(f.uid)); }}>{f.state === 'asks' ? 'No' : f.state === 'asked' ? 'Cancel' : 'Really remove'}</button> : <button className="quiet" onClick={() => setSure(f.uid)}>Remove</button>}</li>
          ))}
        </ul>
      )}
      <p className="note">To race a friend, open a room and tap Invite friends. They see it wherever they are in the game. Friends also see when you are online, and when you last were.</p>
      {ask && <button className="quiet" onClick={() => void askNotify().then(() => setAsk(mayAsk()))}>Also tell me while the game is in another tab</button>}
      {blocked.length > 0 && <button className="quiet" onClick={unblockAll}>Unblock {blocked.length === 1 ? 'one player' : `${blocked.length} players`}</button>}
    </div>
  );
}

function Ranking() {
  const country = useStore(online, (o) => o.country), exp = useStore(online, (o) => o.tally.exp), [where, setWhere] = useState<'world' | 'region'>('world');
  return (
    <>
      <Tabs label="Board" value={where} onChange={setWhere} items={[{ id: 'world', en: 'World', jp: '世界' }, ...(country ? [{ id: 'region' as const, en: regionName(country), jp: '地域' }] : [])]} />
      <OnlineBoard loc="hirafu" kind="wins" country={where === 'region' ? country : null} />
      <Ladder exp={exp} />
      <p className="note">Everybody who finishes also gets Bitcoin: 30 for the last, up to 500 for beating five.<span lang="ja">完走で30〜500ビットコイン</span></p>
    </>
  );
}
