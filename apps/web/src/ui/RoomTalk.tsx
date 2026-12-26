import { useEffect, useRef, useState } from 'react';
import { useStore } from '../core/store';
import { room, say } from '../net/room';
import { Icon } from './icons';

const PAUSE = 800; // ms between two lines, a little more than the server asks for

/** Chat of the room. full: everything that was said, for the lobby. Otherwise the last two lines, for the results of a race. */
export function RoomTalk({ full }: { full?: boolean }) {
  const { stage, lines, refused, you, hidden } = useStore(room, (r) => r), [text, setText] = useState(''), [rest, setRest] = useState(false), [asked, setAsked] = useState(0), log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [lines, asked]);
  useEffect(() => { if (!rest) return; const t = setTimeout(() => setRest(false), PAUSE); return () => clearTimeout(t); }, [rest]);
  if (stage !== 'in') return null;
  const shown = lines.filter((l) => !hidden.includes(l.id));
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || rest) return;
    room.set({ refused: false }); say({ t: 'say', text: text.trim() });
    setText(''); setRest(true);
  };
  return (
    <form className={`room-talk write${full ? ' full' : ''}`} onSubmit={send}>
      {full && <h3>Room chat<span lang="ja">ルームチャット</span></h3>}
      <div ref={log} role="log" aria-label="Room chat" tabIndex={full ? 0 : undefined}>
        {full && !shown.length && <p className="hush">Say hello to the room.</p>}
        {(full ? shown : shown.slice(-2)).map((l, i) => <p key={i} className={l.id === you ? 'mine' : undefined}>{l.id === you || !full ? <b>{l.name}</b> : <button type="button" aria-expanded={asked === l.id} onClick={() => setAsked(asked === l.id ? 0 : l.id)}>{l.name}</button>} {l.text}</p>)}
        {asked > 0 && <p><button type="button" onClick={() => { room.set({ hidden: [...hidden, asked] }); setAsked(0); }}>Hide everything from {lines.find((l) => l.id === asked)?.name}</button></p>}
        {hidden.length > 0 && full && <p><button type="button" onClick={() => room.set({ hidden: [] })}>Show hidden players</button></p>}
        {refused && <p className="hush" role="status">Links, addresses and phone numbers are not allowed here.</p>}
      </div>
      <input value={text} maxLength={120} autoComplete="off" enterKeyHint="send" aria-label="Message to the room" placeholder="Write to the room" onChange={(e) => setText(e.target.value)} />
      <button className="quiet" disabled={!text.trim() || rest} aria-label="Send">{full ? <Icon name="next" /> : 'Send'}</button>
    </form>
  );
}
