import { useEffect, useRef, useState } from 'react';
import type { ChatLine, Friend, Hall, Note } from '@snow/sim/wire';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { block, chat, hangUp, listen, tell, unblockAll } from '../net/chat';
import { askGoogle } from '../net/google';
import { addFriend, dropFriend, friends, me, online, Refused, regionName } from '../net/online';
import { connect, room, say } from '../net/room';
import { Crystal } from './icons';
import { OnlineBoard } from './Online';
import { Cta, Tabs } from './parts';
import { Rooms } from './Rooms';

type Mate = Pick<Friend, 'uid' | 'name'>;
type Page = 'race' | 'chat' | 'friends' | 'ranking';

export function Multiplayer({ picked }: { picked: LocationId }) {
  const [page, setPage] = useState<Page>('race'), token = useStore(online, (o) => o.token), invite = useStore(chat, (c) => c.invite), unread = useStore(chat, (c) => c.unread.length), [mate, setMate] = useState<Mate | null>(null);
  const lines = useStore(room, (r) => r.lines), [read, setRead] = useState(lines.length);
  useEffect(() => { void listen(); if (token) void me(); return hangUp; }, [token]);
  useEffect(() => { if (page === 'chat') setRead(lines.length); }, [page, lines]);
  return (
    <>
      <Tabs label="Multiplayer" value={page} onChange={setPage} items={[{ id: 'race', en: 'Race', jp: 'レース' }, { id: 'chat', en: 'Chat', jp: 'チャット', news: lines.length > read && page !== 'chat' }, { id: 'friends', en: 'Friends', jp: 'フレンド', news: unread > 0 && page !== 'friends' }, { id: 'ranking', en: 'Ranking', jp: 'ランキング' }]} />
      {invite && (
        <div className="invite" role="alert"><p><b>{invite.name}</b> invites you to a race<span lang="ja">レースに招待されました</span></p>
          <p className="pair"><button className="quiet" onClick={() => { chat.set({ invite: null }); setPage('race'); void connect({ code: invite.code }); }}>Join</button><button className="quiet" onClick={() => chat.set({ invite: null })}>Not now</button></p></div>
      )}
      {page === 'race' ? <Rooms picked={picked} onInvite={token ? () => setPage('friends') : undefined} /> : page === 'chat' ? <Chat mate={mate} /> : page === 'friends' ? <Friends onChat={(f) => { setMate(f); setPage('chat'); }} /> : <Ranking />}
    </>
  );
}

const REST = 1600; // ms between two lines, a little more than the server asks for
let spoke = -REST; // when the last line went out, from whichever chat
const NOTES: Record<Note, string> = {
  muted: 'You cannot write for now, because several players reported you.', fast: 'One moment, then send again.', link: 'Links, addresses and phone numbers are not allowed here.',
  reported: 'Thank you. We look at every report.', away: 'This friend does not have Multiplayer open right now, so nothing was sent.', invited: 'Invited.', moved: '', busy: 'The chat is full right now. Try again later.', broken: 'That did not work. Try again in a minute.',
};
const NoAccount = ({ what }: { what: string }) => (
  <div className="join-board"><p><b>Link your account to {what}</b><span lang="ja">アカウント連携が必要です</span></p><Cta en="Link with Google" jp="Google で連携" onClick={askGoogle} /><p className="note">Without Google: use a transfer code, under Settings.</p></div>
);

/** World and region for linked players, a friend, and the room for whoever is in it. */
function Chat({ mate }: { mate: Mate | null }) {
  const inside = useStore(room, (r) => r.stage === 'in'), roomLines = useStore(room, (r) => r.lines), you = useStore(room, (r) => r.you), refused = useStore(room, (r) => r.refused);
  const { token, country, uid } = useStore(online, (o) => o), { stage, note, blocked, world, region, mates, unread } = useStore(chat, (c) => c);
  const [hall, setHall] = useState<Hall | 'room' | 'mate'>(mate ? 'mate' : inside ? 'room' : 'world'), [text, setText] = useState(''), [rest, setRest] = useState(() => performance.now() - spoke < REST), [on, setOn] = useState<ChatLine | null>(null), end = useRef<HTMLOListElement>(null);
  const here = hall === 'room' && !inside ? 'world' : hall;
  const lines: (ChatLine & { own: boolean })[] = here === 'room' ? roomLines.map((l, i) => ({ id: i, uid: 0, name: l.name, text: l.text, own: l.id === you })) : (here === 'mate' ? mates[mate!.uid] ?? [] : here === 'world' ? world : region).filter((l) => !blocked.includes(l.uid)).map((l) => ({ ...l, own: l.uid === uid }));
  useEffect(() => { end.current?.scrollTo(0, end.current.scrollHeight); }, [lines.length, here]);
  useEffect(() => { if (here === 'mate' && unread.includes(mate!.uid)) chat.set({ unread: unread.filter((u) => u !== mate!.uid) }); }, [here, mate, unread]);
  useEffect(() => { if (!rest) return; const t = setTimeout(() => setRest(false), REST); return () => clearTimeout(t); }, [rest]);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const line = text.trim();
    if (!line || rest) return;
    spoke = performance.now(); setRest(true);
    if (here === 'room') { room.set({ refused: false }); say({ t: 'say', text: line }); } else if (here === 'mate') tell({ t: 'mate', uid: mate!.uid, text: line }); else tell({ t: 'say', to: here, text: line });
    setText('');
  };
  const trouble = here === 'room' ? refused && NOTES.link : note && NOTES[note];
  return (
    <div className="chat">
      <Tabs label="Who reads it" value={here} onChange={(h) => { setHall(h); setOn(null); }} items={[...(mate ? [{ id: 'mate' as const, en: mate.name, jp: 'フレンド' }] : []), ...(inside ? [{ id: 'room' as const, en: 'Room', jp: 'ルーム' }] : []), ...(country ? [{ id: 'region' as const, en: regionName(country), jp: '地域' }] : []), { id: 'world', en: 'World', jp: '世界' }]} />
      {here !== 'room' && !token ? <NoAccount what="chat with everybody" /> : <>
        {here !== 'room' && stage !== 'in' ? <p className="empty" role="status"><Crystal />Connecting. The server may have to wake up first.</p> : (
          <ol className="lines" ref={end} role="log" aria-label="Chat">
            {!lines.length && <li className="hush">Nobody has written here yet.<span lang="ja">まだメッセージはありません</span></li>}
            {lines.map((l) => <li key={l.id} className={l.own ? 'own' : undefined}>{l.uid && !l.own ? <button onClick={() => setOn(on?.id === l.id ? null : l)} aria-expanded={on?.id === l.id}>{l.name}</button> : <b>{l.name}</b>}<p>{l.text}</p>
              {on?.id === l.id && <p className="acts-on"><button className="quiet" onClick={() => { void addFriend(l.uid).catch(() => {}); setOn(null); }}>Add friend</button><button className="quiet" onClick={() => { block(l.uid); setOn(null); }}>Block</button><button className="quiet" onClick={() => { tell({ t: 'report', id: l.id }); setOn(null); }}>Report</button></p>}</li>)}
          </ol>
        )}
        {trouble && <p className="note" role="status">{trouble}</p>}
        <form className="write" onSubmit={send}>
          <input value={text} maxLength={120} autoComplete="off" enterKeyHint="send" aria-label="Message" placeholder="Say something nice" onChange={(e) => setText(e.target.value)} />
          <button className="quiet" disabled={!text.trim() || rest || (here !== 'room' && stage !== 'in')}>Send</button>
        </form>
        {here === 'mate' ? <p className="note">Only {mate!.name} can read this. Tap a name to block or report.</p> : here !== 'room' && <p className="note">Everybody can read this. Keep your real name, school and address to yourself. Tap a name to block or report.</p>}
      </>}
    </div>
  );
}

const ADD: Record<number, string> = { 404: 'No player has this UID.', 409: 'One of you has too many open requests.', 0: 'The server does not answer. Try again in a minute.' };
function Friends({ onChat }: { onChat(f: Mate): void }) {
  const { token, uid } = useStore(online, (o) => o), inside = useStore(room, (r) => r.stage === 'in'), { note, blocked, unread } = useStore(chat, (c) => c);
  const [list, setList] = useState<Friend[] | null>(null), [typed, setTyped] = useState(''), [said, setSaid] = useState(''), [sure, setSure] = useState(0);
  const load = () => friends().then(setList, () => setSaid(ADD[0]));
  useEffect(() => { if (token) void load(); }, [token]);
  if (!token) return <NoAccount what="add friends" />;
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
          {[...list].sort((a, b) => Number(b.state === 'asks') - Number(a.state === 'asks') || Number(b.state === 'friend') - Number(a.state === 'friend')).map((f) => (
            <li key={f.uid}><p><b>{f.name}</b><small>{f.state === 'asks' ? 'wants to be your friend' : f.state === 'asked' ? 'has not answered yet' : f.uid}</small></p>
              {f.state === 'asks' && <button className="quiet" onClick={() => run(addFriend(f.uid))}>Accept</button>}
              {f.state === 'friend' && <button className="quiet" onClick={() => onChat(f)}>Chat{unread.includes(f.uid) && <i className="dot"><span className="sr">, new</span></i>}</button>}
              {f.state === 'friend' && inside && <button className="quiet" onClick={() => tell({ t: 'invite', uid: f.uid })}>Invite</button>}
              {f.state !== 'friend' || sure === f.uid ? <button className="quiet" onClick={() => { setSure(0); run(dropFriend(f.uid)); }}>{f.state === 'asks' ? 'No' : f.state === 'asked' ? 'Cancel' : 'Really remove'}</button> : <button className="quiet" onClick={() => setSure(f.uid)}>Remove</button>}</li>
          ))}
        </ul>
      )}
      <p className="note">To invite a friend, open a room first. They get it when they have Multiplayer open.</p>
      {blocked.length > 0 && <button className="quiet" onClick={unblockAll}>Unblock {blocked.length === 1 ? 'one player' : `${blocked.length} players`}</button>}
    </div>
  );
}

function Ranking() {
  const country = useStore(online, (o) => o.country), [where, setWhere] = useState<'world' | 'region'>('world');
  return (
    <>
      <Tabs label="Board" value={where} onChange={setWhere} items={[{ id: 'world', en: 'World', jp: '世界' }, ...(country ? [{ id: 'region' as const, en: regionName(country), jp: '地域' }] : [])]} />
      <p className="note">Win a race against another linked player: that is one win here and one Bitcoin.<span lang="ja">連携プレイヤーに勝つと1勝と1ビットコイン</span></p>
      <OnlineBoard loc="hirafu" kind="wins" country={where === 'region' ? country : null} />
    </>
  );
}

/** On the results of a race with friends: the last words in the room, and an answer. */
export function RoomTalk() {
  const inside = useStore(room, (r) => r.stage === 'in'), lines = useStore(room, (r) => r.lines), [text, setText] = useState('');
  if (!inside) return null;
  return (
    <form className="room-talk write" onSubmit={(e) => { e.preventDefault(); if (text.trim()) say({ t: 'say', text: text.trim() }); setText(''); }}>
      <div role="log" aria-label="Room chat">{lines.slice(-2).map((l, i) => <p key={lines.length + i}><b>{l.name}</b> {l.text}</p>)}</div>
      <input value={text} maxLength={120} autoComplete="off" enterKeyHint="send" aria-label="Message to the room" placeholder="Write to the room" onChange={(e) => setText(e.target.value)} />
      <button className="quiet" disabled={!text.trim()}>Send</button>
    </form>
  );
}
