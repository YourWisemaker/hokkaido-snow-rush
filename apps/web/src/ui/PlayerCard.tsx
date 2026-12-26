import { useEffect, useState } from 'react';
import { useStore } from '../core/store';
import { online } from '../net/online';
import { room, say, type Said } from '../net/room';
import { Card } from './Card';
import { MultiStatus } from './Rank';

/** What you can do about somebody in the room. line: what they wrote, if that was tapped, else their last one. */
export function PlayerCard({ who, onClose }: { who: { id: number; name: string; line?: Said }; onClose(): void }) {
  const { hidden, lines, players, you, host, reported } = useStore(room, (r) => r), linked = useStore(online, (o) => !!o.token), [sure, setSure] = useState(false);
  const line = who.line ?? lines.filter((l) => l.id === who.id).at(-1), off = hidden.includes(who.id), here = players.find((p) => p.id === who.id);
  useEffect(() => { room.set({ reported: null }); }, []);
  const hide = (yes: boolean) => room.set({ hidden: yes ? [...hidden, who.id] : hidden.filter((id) => id !== who.id) });
  return (
    <Card en={who.name} jp="プレイヤー" onClose={onClose}>
      {here?.tally && <MultiStatus tally={here.tally} />}
      {line && <blockquote>{line.text}</blockquote>}
      <div className="deeds">
        <button className="quiet" onClick={() => hide(!off)}>{off ? 'Show their messages' : 'Hide their messages'}</button>
        {linked && line?.line !== undefined && !reported && <button className="quiet" onClick={() => { say({ t: 'report', line: line.line! }); if (!off) hide(true); }}>Report this message</button>}
        {you === host && here && <button className="quiet" onClick={() => { if (!sure) { setSure(true); return; } say({ t: 'kick', id: who.id }); onClose(); }}>{sure ? 'Really remove' : 'Remove from room'}</button>}
      </div>
      {reported && <p className="note" role="status">{reported === 'sent' ? 'Thank you, it is noted. Somebody reported by three players is silenced for a day.' : 'This player has no linked account, so a report cannot silence them. You can hide them, and the host can remove them.'}</p>}
      {sure && <p className="note">They cannot come back to this room.</p>}
    </Card>
  );
}
