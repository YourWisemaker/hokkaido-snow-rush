import { useEffect, useRef, useState } from 'react';
import { LOCATIONS } from '@snow/sim/locations';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { game } from '../state/game';
import { Crystal, Logo } from './icons';
import { useKey } from './parts';

export function Boot({ failed }: { failed: boolean }) {
  const light = useStore(game, (s) => s.light);
  return (
    <div className="boot" role={failed ? 'alert' : 'status'}>
      <Logo />
      {failed
        ? <p className="boot-msg"><b lang="ja">起動できませんでした</b>This game needs WebGL2, which this browser could not start. Turn on hardware acceleration, or open the page in a current version of Chrome, Safari, Firefox or Edge.</p>
        : <p className="boot-load"><Crystal /><span>Grooming the slope<small lang="ja">ゲレンデ整備中</small></span></p>}
      {light && !failed && <p className="boot-msg boot-light">No graphics card found. Loading in very low quality, up to two minutes.<small lang="ja">グラフィックカードなし：最低画質で読み込み中（最大2分）</small></p>}
    </div>
  );
}

/** Any key or tap goes on. The event is left to bubble: the engine starts the sound on the first gesture. */
export function Title({ onDone }: { onDone(): void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current!.focus(), []);
  useKey((e) => { if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !['Tab', 'Shift', 'Enter', ' '].includes(e.key)) onDone(); });
  return (
    <main className="title">
      <Logo />
      <button ref={ref} onClick={onDone}><span className="tap"><b>Tap to start</b><small lang="ja">タップしてスタート</small></span></button>
    </main>
  );
}

export interface Cover { go(): void; loc?: LocationId }
const IN = 360, OUT = 460;
const SMOOTH = 10, LIMIT = 2500; // quick frames in a row that count as settled, and the longest wait for them
/** Diagonal bands close, the slow work happens behind them, then they open. A new world also stalls in its first frames, so they wait for those too. */
export function Wipe({ cover, onDone }: { cover: Cover; onDone(): void }) {
  const [open, setOpen] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let raf = 0;
    let timer = window.setTimeout(() => {
      game.set({ covered: true, settled: false }); // the engine says when
      cover.go();
      const from = performance.now();
      let last = from, quick = 0;
      const wait = () => {
        const now = performance.now();
        quick = game.get().settled && now - last < 80 ? quick + 1 : 0; last = now;
        if (quick < SMOOTH && now - from < LIMIT) { raf = requestAnimationFrame(wait); return; }
        game.set({ covered: false });
        setOpen(true); timer = window.setTimeout(() => done.current(), OUT);
      };
      raf = requestAnimationFrame(wait);
    }, IN);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); game.set({ covered: false }); };
  }, [cover]);
  const loc = cover.loc && LOCATIONS[cover.loc];
  return (
    <div className={open ? 'wipe open' : 'wipe'} aria-hidden="true">
      <i /><i /><i />
      <div className="wipe-card"><Crystal />{loc && <p><b>{loc.nameEn}</b><span lang="ja">{loc.nameJp}</span></p>}</div>
    </div>
  );
}
