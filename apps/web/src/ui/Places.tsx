import { useRef } from 'react';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { isOpen, LOCKED, profile, toUnlock } from '../state/profile';
import furano from './art/furano.jpg';
import hirafu from './art/hirafu.jpg';
import kurodake from './art/kurodake.jpg';
import midnight from './art/midnight.jpg';
import rusutsu from './art/rusutsu.jpg';
import teine from './art/teine.jpg';
import tomamu from './art/tomamu.jpg';
import { Icon } from './icons';
import { SHORT_JP } from './meta';
import { clock, difficulty, weather } from './meta';
import { Cta, fmt, Stars, useKey } from './parts';

/** Pictures of the game itself, made by art/capture.mjs. */
export const ART: Record<LocationId, string> = { hirafu, furano, rusutsu, midnight, tomamu, teine, kurodake };

export function LocFacts({ id }: { id: LocationId }) {
  const w = weather(id);
  return (
    <span className="facts">
      <Stars n={difficulty(id)} label="Difficulty" />
      <span className="chip"><Icon name={w.icon} />{w.en}</span>
      <span className="chip">{clock(LOCATIONS[id].hour)}</span>
    </span>
  );
}

export function Places({ picked, onPick, onStart }: { picked: LocationId; onPick(id: LocationId): void; onStart(): void }) {
  const board = useStore(profile, (p) => p.leaderboard);
  const p = useStore(profile, (x) => x), open = isOpen(p, picked);
  const at = LOCATION_IDS.indexOf(picked), here = LOCATIONS[picked];
  const from = useRef<number | null>(null), swiped = useRef(false);
  const step = (d: number) => { const id = LOCATION_IDS[at + d]; if (id) onPick(id); };
  useKey((e) => {
    // Arrows work from anywhere on the screen, and radios would otherwise wrap round.
    const d = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[e.key];
    if (d) { e.preventDefault(); step(d); }
    if (e.key === 'Enter' && !(e.target as Element).closest('button')) { e.preventDefault(); if (open) onStart(); }
  });
  return (
    <div className="places">
      <div className="places-back" aria-hidden="true">{LOCATION_IDS.map((id) => <img key={id} src={ART[id]} alt="" className={id === picked ? 'on' : ''} />)}</div>
      <fieldset className="deck" style={{ '--at': at } as React.CSSProperties}
        onPointerDown={(e) => { from.current = e.clientX; swiped.current = false; }}
        onPointerMove={(e) => {
          if (from.current === null || Math.abs(e.clientX - from.current) < 40) return;
          step(e.clientX < from.current ? 1 : -1); from.current = null; swiped.current = true;
        }}
        onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
        onClickCapture={(e) => { if (swiped.current) { e.preventDefault(); swiped.current = false; } }}>
        <legend className="sr">Location</legend>
        {LOCATION_IDS.map((id, i) => {
          const l = LOCATIONS[id], best = board.find((r) => r.loc === id)?.score;
          return (
            <label key={id} className={isOpen(p, id) ? 'place' : 'place shut'} style={{ '--d': Math.abs(i - at), '--i': i } as React.CSSProperties}>
              <input type="radio" name="loc" checked={picked === id} onChange={() => onPick(id)} />
              <span className="place-card">
                <img src={ART[id]} alt="" draggable={false} />
                <span className="place-no" aria-hidden="true">0{i + 1}</span>
                {!isOpen(p, id) ? <span className="place-lock"><Icon name="lock" /><b>{LOCKED[id]!.length - toUnlock(p, id).length} / {LOCKED[id]!.length}</b><small>Ski {LOCKED[id]!.map((x) => x[0].toUpperCase() + x.slice(1)).join(', ')}<span lang="ja">{LOCKED[id]!.map((x) => SHORT_JP[x]).join('・')}を滑ると解放</span></small></span> : best === undefined && <em className="tag">New<span lang="ja">未滑走</span></em>}
                <span className="place-text">
                  <span className="place-jp" lang="ja">{l.nameJp}</span><b>{l.nameEn}</b>
                  <LocFacts id={id} />
                  <span className="place-best"><small>Best score</small>{best === undefined ? 'No run yet' : fmt(best)}</span>
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <button className="turn prev" onClick={() => step(-1)} aria-disabled={at === 0} aria-label="Previous location"><Icon name="prev" /></button>
      <button className="turn next" onClick={() => step(1)} aria-disabled={at === LOCATION_IDS.length - 1} aria-label="Next location"><Icon name="next" /></button>
      <footer className="places-foot">
        <p key={picked} aria-live="polite"><span lang="ja">{here.taglineJp}</span><span>{here.taglineEn}</span></p>
        {open ? <Cta en="Start here" jp="ここで滑る" kbd="Enter" onClick={onStart} />
          : <Cta en="Locked" jp="未解放" className="off" aria-disabled />}
      </footer>
    </div>
  );
}
