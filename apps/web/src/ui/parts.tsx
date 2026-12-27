import { useEffect, useRef, useState, type ReactNode, useId } from 'react';

import { regionName } from '../net/online';
import { Icon, type IconName } from './icons';
import { isCalm } from './meta';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Fixed-width digit cells: neither webfont promises tabular figures. */
export function Num({ v }: { v: number }) {
  const s = fmt(v);
  return (
    <span className="num">
      <span className="sr">{s}</span>
      {[...s].map((c, i) => <i key={s.length - i} aria-hidden="true" className={c === ',' ? 'sep' : undefined}>{c}</i>)}
    </span>
  );
}

/** Counts up by writing the text node, so nothing re-renders. The final number is what React rendered. */
export function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (isCalm()) return;
    const el = ref.current!, t0 = performance.now() + delay;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 900));
      el.textContent = fmt(to * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); el.textContent = fmt(to); };
  }, [to, delay]);
  return <><span className="sr">{fmt(to)}</span><span ref={ref} aria-hidden="true">{fmt(to)}</span></>;
}

export const Stars = ({ n, label }: { n: number; label: string }) => (
  <span className="stars" role="img" aria-label={`${label}: ${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : undefined} style={{ '--i': i } as React.CSSProperties} />)}</span>
);

/** Drawn by the emoji font of the device. One without flags shows the two letters. */
export const Flag = ({ of }: { of?: string | null }) => (of ? <abbr className="flag" role="img" aria-label={regionName(of)} title={regionName(of)}>{String.fromCodePoint(...[...of].map((c) => c.charCodeAt(0) + 0x1f1a5))}</abbr> : null);

export const TIERS = { common: 'Common', r: 'Rare', sr: 'SR', ssr: 'SSR' };
export const Tier = ({ r = 'common' }: { r?: keyof typeof TIERS }) => <em className={`grade g-${r}`}>{TIERS[r]}</em>;

/** The one hot button on a screen. */
export function Cta({ en, jp, kbd, price, className = '', ...rest }: { en: string; jp: string; kbd?: string; price?: number } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={`cta ${className}`}>
      <span className="cta-bg"><i /></span><span className="cta-text"><b>{en}</b><span lang="ja">{jp}</span></span>{kbd && <kbd>{kbd}</kbd>}
      {price === undefined ? <Icon name="next" /> : <span className="cta-price"><Icon name="coin" /><span className="sr">yen </span>{fmt(price)}</span>}
    </button>
  );
}

export function useCoarse(): boolean {
  const [coarse, setCoarse] = useState(() => matchMedia('(pointer: coarse)').matches);
  useEffect(() => {
    const q = matchMedia('(pointer: coarse)'), on = () => setCoarse(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return coarse;
}

/** Window keydown. Capture runs before the engine's own Escape handler. */
export function useKey(fn: (e: KeyboardEvent) => void, capture = false): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const on = (e: KeyboardEvent) => ref.current(e);
    addEventListener('keydown', on, capture);
    return () => removeEventListener('keydown', on, capture);
  }, [capture]);
}

/** Modal surface: takes focus, keeps Tab inside, hands focus back on close. */
export function Dialog({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Read during render: by effect time the opener may be hidden and already blurred.
  const [from] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    (ref.current!.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current!).focus();
    // The opener can be gone by now: the surface underneath takes over.
    return () => { (from?.isConnected ? from : [...document.querySelectorAll<HTMLElement>('[role=dialog]')].pop())?.focus(); };
  }, [from]);
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([type=radio]), input:checked, a[href]')];
    if (!all.length) return;
    const first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };
  return <div ref={ref} className={className} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={trap}>{children}</div>;
}

export function Tabs<T extends string>({ label, items, value, onChange }: { label: string; items: { id: T; en: string; jp: string; news?: boolean; icon?: IconName }[]; value: T; onChange(v: NoInfer<T>): void }) {
  const name = useId(); // two rows with the same label may be on the page at once
  return (
    <fieldset className="tabs">
      <legend className="sr">{label}</legend>
      {items.map((t) => (
        <label key={t.id}>
          <input type="radio" name={name} checked={value === t.id} onChange={() => onChange(t.id)} />
          {t.icon && <Icon name={t.icon} />}<b>{t.en}</b><span lang="ja" aria-hidden="true">{t.jp}</span>{t.news && <i className="dot"><span className="sr">New</span></i>}
        </label>
      ))}
    </fieldset>
  );
}
