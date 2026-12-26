import { useEffect, useRef } from 'react';
import { rattle } from '../audio/dice';
import type { Rarity } from '../config/gear';

export const loadDice = () => import('../render/dice');
const PATIENCE = 6000; // ms for a slow or missing graphics driver, then the pull goes on without the cup

/** The cup and its dice, one for each outfit, three alike for a single pull. Calls onEnd when they have shown their colours. */
export function DiceCup({ rarities, onEnd }: { rarities: Rarity[]; onEnd(): void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false, frame = 0, free = () => {};
    const end = () => { if (!gone) onEnd(); }, late = setTimeout(end, PATIENCE);
    const canvas = box.current!.appendChild(document.createElement('canvas')); // its own each time: a canvas cannot be used again
    loadDice().then(({ createDice }) => createDice(canvas, rarities.length === 1 ? Array(3).fill(rarities[0]) : rarities, (s) => { if (!gone) rattle(s); })).then((show) => {
      free = show.dispose;
      if (gone) return free();
      clearTimeout(late);
      let t = 0, was = 0;
      const tick = (now: number) => {
        t += was ? Math.min((now - was) / 1000, 0.05) : 0; was = now; // a hitch slows it down and skips nothing
        show.draw(t);
        if (t < show.length) frame = requestAnimationFrame(tick); else end();
      };
      frame = requestAnimationFrame(tick);
      canvas.className = 'on';
    }).catch((e) => { console.warn('The dice cup cannot be drawn', e); end(); });
    return () => { gone = true; clearTimeout(late); cancelAnimationFrame(frame); free(); canvas.remove(); };
  }, []);
  return <div ref={box} className="dice" aria-hidden="true" />;
}
