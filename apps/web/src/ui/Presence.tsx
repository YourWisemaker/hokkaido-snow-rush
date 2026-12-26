import { useEffect, useState } from 'react';
import type { Friend, Here } from '@snow/sim/wire';
import { here } from '../net/room';
import { lastSeen } from './lastSeen';

export const Presence = ({ of }: { of: Friend }) => <small className={of.online ? 'presence on' : 'presence'}>{lastSeen(of)}</small>;

const AGAIN = 10_000; // ms

/** Runs at once and then every few seconds, as long as it is on screen and somebody looks. */
export function useAgain(run: () => void, on = true): void {
  useEffect(() => {
    if (!on) return;
    run();
    const timer = setInterval(() => { if (!document.hidden) run(); }, AGAIN);
    return () => clearInterval(timer);
  }, [on]);
}

/** How many players are in casual and in ranked right now. Null until the server has said it. */
export function useHere(): Here | null {
  const [n, setN] = useState<Here | null>(null);
  useAgain(() => { here().then(setN, () => {}); });
  return n;
}
export const Count = ({ n }: { n: number | undefined }) => (n === undefined ? null : <em className={n ? 'presence on' : 'presence'}>{n} online</em>);
