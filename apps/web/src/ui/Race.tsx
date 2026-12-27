import { useState } from 'react';
import { useStore } from '../core/store';
import { MAX_RIVALS, PRIZE, type Standing } from '@snow/sim/race';
import { game } from '../state/game';
import { profile } from '../state/profile';
import { Icon } from './icons';
import { Flag, fmt, Tabs, useKey } from './parts';

const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
export const ordinal = (n: number) => ORDINAL[n];
export const clockTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

/** Names in order, with the time over the line, or how far each is from the player. */
/** skied: the player's metres once the run is over. The list then says how far everybody came, not the gap to the player. */
export function StandingList({ list, skied }: { list: Standing[]; skied?: number }) {
  const name = useStore(profile, (p) => p.name), me = list.find((r) => r.you)!, coins = list.some((r) => r.coins > 0);
  return (
    <ol className="standings">
      {list.map((r, i) => {
        const gap = Math.round(r.s - me.s);
        return <li key={r.mark || 'you'} className={r.you ? 'you' : undefined} style={r.you ? undefined : ({ '--mark': r.mark } as React.CSSProperties)}><i>{i + 1}</i><b><Flag of={r.country} />{r.you ? name : r.name}</b><em role="img" aria-label={r.hearts ? `Hearts: ${r.hearts}` : 'Out'}>{r.hearts ? '♥'.repeat(r.hearts) : 'Out'}</em>{coins && <small>¥{fmt(r.coins)}</small>}<span>{r.time ? clockTime(r.time) : skied !== undefined ? `${fmt(Math.max(0, skied + gap))} m` : r.you ? '' : `${gap > 0 ? '+' : ''}${gap} m`}</span></li>;
      })}
    </ol>
  );
}

/** The player's place during a run. The whole leaderboard shows until Tab, or a tap, folds it away. */
export function Ranks({ coarse }: { coarse: boolean }) {
  const place = useStore(game, (s) => s.place), list = useStore(game, (s) => s.standings);
  const [open, setOpen] = useState(true);
  useKey((e) => { if (e.key !== 'Tab') return; e.preventDefault(); if (!e.repeat) setOpen((o) => !o); });
  if (!place) return null;
  return (
    <div className={open ? 'ranks open' : 'ranks'}>
      <button tabIndex={-1} aria-expanded={open} aria-label={`Place ${place} of ${list.length}. Leaderboard`} onPointerDown={(e) => e.preventDefault()} onClick={() => setOpen(!open)}>
        <b key={place}>{place}</b><span>/ {list.length}</span>{coarse ? <Icon name="records" /> : <kbd>Tab</kbd>}
      </button>
      {open && <StandingList list={list} />}
    </div>
  );
}

/** How the next run is played: endless or to a line, alone or against the computer. */
export function Setup() {
  const { finish, rivals } = useStore(profile, (p) => p.setup);
  const set = (patch: Partial<{ finish: boolean; rivals: number }>) => profile.set({ setup: { ...profile.get().setup, ...patch } });
  return (
    <div className="setup">
      <Tabs label="Mode" value={finish ? 'line' : 'free'} onChange={(v) => set({ finish: v === 'line' })}
        items={[{ id: 'free', en: 'Unlimited', jp: '無限' }, { id: 'line', en: 'Finish line', jp: 'ゴール' }]} />
      <div className="versus" role="group" aria-label="Computer rivals">
        <button aria-label="One rival fewer" disabled={rivals === 0} onClick={() => set({ rivals: rivals - 1 })}>−</button>
        <output><b>{rivals ? `VS ${rivals}` : 'Solo'}</b><span lang="ja" aria-hidden="true">{rivals ? '対戦' : 'ひとり'}</span></output>
        <button aria-label="One rival more" disabled={rivals === MAX_RIVALS} onClick={() => set({ rivals: rivals + 1 })}>+</button>
      </div>
      <p>{!finish ? rivals ? 'Coins on the way, no end. Rivals take them too' : 'Coins on the way, no end' : rivals ? <>No coins on the way. Prize <b>¥{fmt(PRIZE[0])} to ¥{fmt(PRIZE[rivals])}</b></> : <>No coins on the way. Prize <b>¥{fmt(PRIZE[0])}</b>, more with rivals</>}</p>
    </div>
  );
}
