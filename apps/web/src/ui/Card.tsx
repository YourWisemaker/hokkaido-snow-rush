import { Dialog, useKey } from './parts';

/** A small window over the lobby. Escape and a tap beside it close it, not the room. */
export function Card({ en, jp, onClose, children }: { en: string; jp: string; onClose(): void; children: React.ReactNode }) {
  useKey((e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } }, true);
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <Dialog label={en} className="room-card">
        <header><h3>{en}<span lang="ja">{jp}</span></h3><button className="quiet" data-autofocus onClick={onClose}>Close</button></header>
        {children}
      </Dialog>
    </div>
  );
}
