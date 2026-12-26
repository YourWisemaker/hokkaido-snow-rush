import { useEffect } from 'react';
import { useStore } from '../core/store';
import { chat } from '../net/chat';
import { notify } from '../net/notify';
import { toast } from '../state/game';

/** A friend calls: a plate over every menu, a line during a run, a message from the system while the tab is hidden. */
export function Invited({ menu, onJoin }: { menu: boolean; onJoin(code: string): void }) {
  const invite = useStore(chat, (c) => c.invite);
  useEffect(() => {
    if (!invite) return;
    void notify(`${invite.name} invites you to a race`, 'Hokkaido Snow Rush');
    if (!menu) toast({ kind: 'info', en: `${invite.name} invites you to a race`, jp: 'レースに招待されました' });
  }, [invite]);
  if (!invite || !menu) return null;
  return (
    <aside className="invited" role="alert">
      <p><b>{invite.name}</b> invites you to a race<span lang="ja">レースに招待されました</span></p>
      <button className="quiet yes" onClick={() => { chat.set({ invite: null }); onJoin(invite.code); }}>Join</button>
      <button className="quiet" onClick={() => chat.set({ invite: null })}>Not now</button>
    </aside>
  );
}
