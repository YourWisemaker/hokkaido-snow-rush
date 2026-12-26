import { useEffect, useRef, useState } from 'react';
import type { GameApi } from '../contracts';
import { clamp } from '@snow/sim/math';

type Input = GameApi['touch'];
const REACH = 56; // px of thumb travel for full lock

export function Touch({ input }: { input: Input }) {
  useEffect(() => () => { Object.assign(input, { steer: 0, accel: false, brake: false, jump: false, boost: false }); }, [input]);
  return (
    <div className="touch" onContextMenu={(e) => e.preventDefault()}>
      <Pad input={input} />
      <div className="btns">
        <Hold input={input} act="boost" en="Boost" jp="加速" />
        <Hold input={input} act="brake" en="Brake" jp="制動" />
        <Hold input={input} act="accel" en="Tuck" jp="滑降" />
        <Hold input={input} act="jump" en="Jump" jp="跳" />
      </div>
    </div>
  );
}

function Pad({ input }: { input: Input }) {
  const id = useRef<number | null>(null);
  const [at, setAt] = useState<{ x: number; y: number; dx: number } | null>(null);
  const end = (e: React.PointerEvent) => {
    if (e.pointerId !== id.current) return;
    id.current = null; input.steer = 0; setAt(null);
  };
  return (
    <div className="pad" aria-label="Steering pad" role="application"
      onPointerDown={(e) => {
        if (id.current !== null) return;
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setAt({ x: e.clientX, y: e.clientY, dx: 0 });
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== id.current || !at) return;
        const dx = clamp(e.clientX - at.x, -REACH, REACH);
        input.steer = dx / REACH;
        setAt({ ...at, dx });
      }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      {at
        ? <span className="stick live" style={{ left: at.x, top: at.y }}><i style={{ transform: `translateX(${at.dx}px)` }} /></span>
        : <span className="stick rest"><i /></span>}
    </div>
  );
}

function Hold({ input, act, en, jp }: { input: Input; act: Exclude<keyof Input, 'steer'>; en: string; jp: string }) {
  const [on, setOn] = useState(false);
  const set = (v: boolean) => { input[act] = v; setOn(v); };
  return (
    <button className={on ? `tb tb-${act} on` : `tb tb-${act}`} tabIndex={-1} aria-label={en} aria-pressed={on}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); set(true); }}
      onPointerUp={() => set(false)} onPointerCancel={() => set(false)} onLostPointerCapture={() => set(false)}>
      <b>{en}</b><small lang="ja" aria-hidden="true">{jp}</small>
    </button>
  );
}
