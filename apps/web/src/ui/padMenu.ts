import { findPad, held, PAD, type PadLike } from '../game/pad';
import { game } from '../state/game';

type Dir = 'up' | 'down' | 'left' | 'right';
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
const FIRST = 400, NEXT = 140; // ms until a held direction repeats, and between repeats
const ALL = 'button:not(:disabled):not([tabindex="-1"]), a[href], input:not(:disabled), select';

/** The nearest box in that direction. One that lies straight ahead beats a closer one off to the side. */
export function nearest(from: Box, boxes: Box[], dir: Dir): number {
  const flat = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const mid = (b: Box, x: boolean) => (x ? b.left + b.right : b.top + b.bottom) / 2;
  let best = -1, least = Infinity;
  boxes.forEach((b, i) => {
    const ahead = (mid(b, flat) - mid(from, flat)) * sign;
    if (ahead < 4) return;
    const gap = flat ? Math.max(b.top - from.bottom, from.top - b.bottom, 0) : Math.max(b.left - from.right, from.left - b.right, 0);
    const cost = ahead + gap * 3 + Math.abs(mid(b, !flat) - mid(from, !flat)) * 0.2;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

const key = (k: string, at: Element = document.body) => at.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true }));
const root = (): Element => [...document.querySelectorAll('[role=dialog]')].pop() ?? document.getElementById('root')!;
const box = (e: Element) => (e.closest('label') ?? e).getBoundingClientRect(); // a radio is hidden inside its label
const seen = (e: Element) => { const l = e.closest('label') ?? e, r = l.getBoundingClientRect(); return r.width > 1 && r.height > 1 && l.checkVisibility({ visibilityProperty: true }); };

function move(dir: Dir): void {
  const top = root(), at = document.activeElement, flat = dir === 'left' || dir === 'right';
  document.documentElement.classList.remove('pointer'); // show the focus ring
  if (flat && at instanceof HTMLInputElement && at.type === 'range') {
    if (dir === 'right') at.stepUp(); else at.stepDown();
    at.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (flat && top.querySelector('.deck')) { key(dir === 'right' ? 'ArrowRight' : 'ArrowLeft'); return; } // the mountains turn like pages
  const list = [...top.querySelectorAll<HTMLElement>(ALL)].filter(seen), inside = !!at && at !== top && at !== document.body && top.contains(at);
  const next = inside ? list[nearest(box(at), list.map(box), dir)] : top.querySelector<HTMLElement>('[data-autofocus]') ?? list[0];
  if (!next) { top.querySelector('.sheet-body')?.scrollBy({ top: dir === 'down' ? 120 : dir === 'up' ? -120 : 0 }); return; }
  next.focus();
  (next.closest('label') ?? next).scrollIntoView({ block: 'nearest' });
}

function press(): void {
  key('Shift'); // counts as the first gesture, which starts the sound
  const at = document.activeElement;
  if (at instanceof HTMLElement && at.matches(ALL) && root().contains(at) && seen(at)) at.click(); else move('down');
}

const dirOf = (p: PadLike): Dir | null => {
  const [x = 0, y = 0] = p.axes;
  if (held(p, 'up') || y < -0.6) return 'up';
  if (held(p, 'down') || y > 0.6) return 'down';
  if (held(p, 'left') || x < -0.6) return 'left';
  return held(p, 'right') || x > 0.6 ? 'right' : null;
};

/** A gamepad in the menus: the stick moves the focus, A chooses, B goes back. During a run only Start and Back are read here. */
export function padMenu(): () => void {
  let raf = 0, dir: Dir | null = null, again = 0;
  const was = new Set<number>();
  const hit = (p: PadLike, b: 'a' | 'b' | 'start' | 'back') => { const on = held(p, b), fresh = on && !was.has(PAD[b]); if (on) was.add(PAD[b]); else was.delete(PAD[b]); return fresh; };
  const look = (now: number) => {
    const p = findPad();
    if (!p) { raf = 0; return; }
    raf = requestAnimationFrame(look);
    const a = hit(p, 'a'), b = hit(p, 'b'), start = hit(p, 'start'), back = hit(p, 'back'), to = dirOf(p), { screen } = game.get();
    if (to !== dir) again = now + FIRST;
    const turn = to && (to !== dir || now >= again);
    if (turn && to === dir) again = now + NEXT;
    dir = to;
    if (document.querySelector('.wipe')) return;
    if (screen === 'playing') { if (start) key('Escape'); if (back) key('Tab'); return; }
    if (turn) move(to);
    if (b || (start && screen === 'paused')) key('Escape', document.activeElement ?? undefined);
    else if (a || start) press();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(look); };
  wake(); addEventListener('gamepadconnected', wake);
  return () => { cancelAnimationFrame(raf); removeEventListener('gamepadconnected', wake); };
}
