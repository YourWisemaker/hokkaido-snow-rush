import { useEffect, useRef, useState } from 'react';
import type { GameApi } from '../contracts';
import { useStore } from '../core/store';
import { clamp } from '@snow/sim/math';
import { game } from '../state/game';
import { ActIcon, type Act } from './acts';

type Input = GameApi['touch'];
type Key = Exclude<keyof Input, 'steer'>;
const REACH = 56; // px of thumb travel for full lock

/** What each button does on the snow and in the air. */
export const BUTTONS: { key: Key; snow: Act; en: string; jp: string; air: Act; airEn: string; airJp: string }[] = [
  { key: 'brake', snow: 'brake', en: 'Brake', jp: '制動', air: 'back', airEn: 'Flip', airJp: '宙返り' },
  { key: 'boost', snow: 'boost', en: 'Boost', jp: '加速', air: 'grab', airEn: 'Grab', airJp: 'グラブ' },
  { key: 'accel', snow: 'tuck', en: 'Tuck', jp: '滑降', air: 'front', airEn: 'Flip', airJp: '宙返り' },
  { key: 'jump', snow: 'jump', en: 'Jump', jp: '跳', air: 'jump', airEn: 'Jump', airJp: '跳' },
];

export function Touch({ input }: { input: Input }) {
  const air = useStore(game, (s) => s.airborne), boost = useStore(game, (s) => s.boost);
  useEffect(() => () => { Object.assign(input, { steer: 0, accel: false, brake: false, jump: false, boost: false }); }, [input]);
  return (
    <div className={air ? 'touch air' : 'touch'} onContextMenu={(e) => e.preventDefault()}>
      <Pad input={input} />
      <div className="btns">
        {BUTTONS.map((b) => <Hold key={b.key} input={input} act={b.key} icon={air ? b.air : b.snow} label={air ? b.airEn : b.en} fill={b.key === 'boost' ? boost : undefined} />)}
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
      <Stick at={at} />
    </div>
  );
}

/** The side it is pushed to lights up. */
export function Stick({ at }: { at?: { x: number; y: number; dx: number } | null }) {
  const push = (at?.dx ?? 0) / REACH;
  return (
    <span className={at ? 'stick live' : 'stick rest'} style={at ? { left: at.x, top: at.y } : undefined}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="stick-base" cx="60" cy="60" r="57" /><circle className="stick-ticks" cx="60" cy="60" r="49" pathLength={96} />
        <path className="stick-way" style={{ opacity: 0.35 + Math.max(0, -push) * 0.65 }} d="M24 48L13 60l11 12" />
        <path className="stick-way" style={{ opacity: 0.35 + Math.max(0, push) * 0.65 }} d="M96 48l11 12-11 12" />
      </svg>
      <i style={{ transform: `translateX(${push * 40}px) rotate(${push * 60}deg)` }}><ActIcon act="crystal" /></i>
    </span>
  );
}

function Hold({ input, act, icon, label, fill }: { input: Input; act: Key; icon: Act; label: string; fill?: number }) {
  const [on, setOn] = useState(false), [taps, setTaps] = useState(0);
  const set = (v: boolean) => { input[act] = v; setOn(v); };
  const state = `${on ? ' on' : ''}${fill === undefined ? '' : fill > 0.99 ? ' full' : fill < 0.03 ? ' empty' : ''}`;
  return (
    <button className={`tb tb-${act}${state}`} tabIndex={-1} aria-label={label} aria-pressed={on}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); set(true); setTaps(taps + 1); navigator.vibrate?.(8); }}
      onPointerUp={() => set(false)} onPointerCancel={() => set(false)} onLostPointerCapture={() => set(false)}>
      <Face icon={icon} label={label} fill={fill} />
      {taps > 0 && <i key={taps} className="tb-pop" />}
    </button>
  );
}

/** Ring, symbol and name. fill: how much of the ring is lit, without it the stylesheet says. */
export const Face = ({ icon, label, fill }: { icon: Act; label: string; fill?: number }) => (
  <>
    <svg className="tb-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle className="tb-fill" cx="50" cy="50" r="46" pathLength={100} style={fill === undefined ? undefined : { strokeDashoffset: 100 - fill * 100 }} /></svg>
    <span key={icon} className="tb-face"><ActIcon act={icon} /><b>{label}</b></span>
  </>
);
