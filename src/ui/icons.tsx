import { useId } from 'react';
import type { GearItem } from '../config/gear';
import { type Knit, KNITS } from '../config/knits';
import { PRINT_BACK, PRINTS } from '../config/prints';
import type { GearShape, OutfitPattern } from '../contracts';

/** Two-tone 24px icons: solid shapes in currentColor, `d2` at half strength. */
const ICONS = {
  gacha: { d: 'M12 6.5l1.6 3.9 3.9 1.6-3.9 1.6L12 17.5l-1.6-3.9L6.5 12l3.9-1.6z', d2: 'M12 1l9.5 5.5v11L12 23l-9.5-5.5v-11zM12 3.4L4.6 7.7v8.6l7.4 4.3 7.4-4.3V7.7z' },
  shop: { d: 'M5 8h14l1.5 13h-17zM8.6 11.5l3.4 5 3.4-5h-2L12 13.6l-1.4-2.1z', d2: 'M7.5 8V6.5a4.5 4.5 0 0 1 9 0V8h-2V6.5a2.5 2.5 0 0 0-5 0V8z' },
  challenges: { d: 'M4 2h2.5v20H4z', d2: 'M8 3.5h12.5L17 8.5l3.5 5H8z' },
  records: { d: 'M9 5h6v16H9z', d2: 'M2 12h6v9H2zM16 9h6v12h-6z' },
  photo: { d: 'M2 7h5l2-3h6l2 3h5v13H2zM12 9a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z', d2: 'M12 11a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z' },
  help: { d: 'M12 1l11 11-11 11L1 12zM10.9 14h2.2c0-1.7 2.5-2 2.5-4.4 0-1.9-1.5-3.1-3.6-3.1-1.9 0-3.2 1-3.6 2.8l2.1.5c.2-.8.7-1.3 1.5-1.3s1.3.5 1.3 1.2c0 1.3-2.4 1.6-2.4 4.3zM10.8 15.3v2.3h2.4v-2.3z', d2: '' },
  settings: { d: 'M9 2h6l.6 3 2 1.2L20.5 5l2 4-2.3 2v2l2.3 2-2 4-2.9-1.2-2 1.2L15 22H9l-.6-3-2-1.2L3.5 19l-2-4 2.3-2v-2L1.5 9l2-4 2.9 1.2 2-1.2zM12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z', d2: '' },
  coin: { d: 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zM7.3 6.5h2.5L12 10l2.2-3.5h2.5L13.7 11H16v1.5h-3V14h3v1.5h-3V18h-2v-2.5H8V14h3v-1.5H8V11h2.3z', d2: '' },
  lock: { d: 'M4 10h16v12H4zM11 14v4h2v-4z', d2: 'M7 10V7a5 5 0 0 1 10 0v3h-2.2V7a2.8 2.8 0 0 0-5.6 0v3z' },
  check: { d: 'M2.5 12.5l3-3 4.5 4.5L18.5 5l3 3L10 19.5z', d2: '' },
  prev: { d: 'M17 2v20L5 12z', d2: '' },
  next: { d: 'M7 2v20l12-10z', d2: '' },
  close: { d: 'M5.5 3L12 9.5 18.5 3 21 5.5 14.5 12l6.5 6.5-2.5 2.5-6.5-6.5L5.5 21 3 18.5 9.5 12 3 5.5z', d2: '' },
  sun: { d: 'M12 7l5 5-5 5-5-5z', d2: 'M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.6 2.6-1.4 1.4zM15.8 17.2l1.4-1.4 2.6 2.6-1.4 1.4zM4.2 18.4l2.6-2.6 1.4 1.4-2.6 2.6zM15.8 6.8l2.6-2.6 1.4 1.4-2.6 2.6z' },
  snow: { d: 'M11 2h2v20h-2zM2.8 7.9l1-1.7 17.4 9.9-1 1.7zM2.8 16.1l17.4-9.9 1 1.7-17.4 9.9z', d2: 'M8 3l4 3.5L16 3v2.8L12 9.3 8 5.8zM8 21l4-3.5 4 3.5v-2.8l-4-3.5-4 3.5z' },
  wind: { d: 'M2 11h13.5a2.7 2.7 0 1 0-2.7-2.7h-2A4.7 4.7 0 1 1 15.5 13H2z', d2: 'M2 15h10a3.5 3.5 0 1 1-3.5 3.5h2A1.5 1.5 0 1 0 12 17H2z' },
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path opacity=".55" d={ICONS[name].d2} /><path d={ICONS[name].d} /></svg>
);

const ARM = 'M0-14V-46M0-22l-10-8M0-22l10-8M0-33l-8-7M0-33l8-7';
export const Crystal = ({ className = '' }: { className?: string }) => (
  <svg className={`crystal ${className}`} viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d={ARM} />)}
    <path d="M0-14L12-7V7L0 14-12 7V-7z" /><path fill="currentColor" d="M0-7L6-3.5V3.5L0 7-6 3.5V-3.5z" />
  </svg>
);

const JACKET = 'M44 10l16 6 16-6 20 12 14 46-15 5-9-24v36H34V49l-9 24-15-5 14-46z';
/** A hint of each print, drawn inside the jacket outline: [tile width, tile height, drawing in the accent colour]. */
const PATTERNS: Partial<Record<OutfitPattern, [number, number, (accent: string) => React.ReactNode]>> = {
  stripes: [120, 120, (c) => <><path fill={c} d="M0 62l60 14 60-14v58H0z" /><path fill="none" stroke="#a5400f" strokeWidth="7" d="M0 55l60 14 60-14" /><path fill="none" stroke="#efe0bd" strokeWidth="7" d="M0 46l60 14 60-14" /></>],
  petals: [30, 30, (c) => <g><path fill="#d9527f" opacity=".35" d="M0 0h30v30H0z" />{[[9, 9], [23, 22]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} transform={`rotate(${a})`} cy="-3.6" rx="2.6" ry="3.6" fill={c} />)}<circle r="1.6" fill="#d9527f" /></g>)}</g>],
  happi: [120, 120, (c) => <><path fill="#f4f1ea" d="M48 10h7v90h-7zM65 10h7v90h-7zM30 84l5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7v20H30z" /><path fill={c} d="M30 91h60v10H30z" /><circle cx="60" cy="50" r="14" fill={c} stroke="#f4f1ea" strokeWidth="2.5" /></>],
  fizz: [32, 32, (c) => <g fill={c} fillOpacity=".3" stroke={c} strokeWidth="1.5"><circle cx="9" cy="10" r="6" /><circle cx="24" cy="21" r="4" /><circle cx="22" cy="5" r="2" /><circle cx="8" cy="26" r="2.6" /></g>],
  beans: [22, 22, (c) => <g><ellipse cx="6" cy="6" rx="5" ry="3.4" transform="rotate(30 6 6)" fill="#c24a60" /><ellipse cx="17" cy="16" rx="5" ry="3.4" transform="rotate(-40 17 16)" fill={c} /></g>],
  furrows: [120, 14, (c) => <path fill="none" stroke={c} strokeOpacity=".6" strokeWidth="3" d="M0 7q30-8 60 0t60 0" />],
  waves: [18, 9, (c) => <g fill="none" stroke={c} strokeWidth="1.3"><circle cx="9" cy="9" r="8" /><circle cx="9" cy="9" r="4.5" /><circle cx="0" cy="4.5" r="8" /><circle cx="18" cy="4.5" r="8" /></g>],
  leaf: [20, 23, (c) => <path fill="none" stroke={c} strokeWidth="1.2" d="M10 0v23M0 6l20 11M20 6L0 17M10 0L5 8.7 0 6M10 0l5 8.7 5-2.7M10 23l-5-8.7-5 2.7M10 23l5-8.7 5 2.7M5 8.7v5.6M15 8.7v5.6" />],
  check: [16, 16, (c) => <path fill={c} d="M0 0h8v8H0zM8 8h8v8H8z" />],
  arrow: [14, 20, (c) => <path fill={c} d="M0 5l3.5-5v10L0 15zM7 5L3.5 0v10L7 15zM7 15l3.5-5v10L7 25zM14 15l-3.5-5v10l3.5 5z" />],
  koi: [120, 120, (c) => <><path fill={c} d="M30 26q16-9 24 4t-8 20-22-6zM70 52q15-4 19 9t-9 19-19-10zM12 52q10-5 13 5t-8 12zM92 30q10 0 12 12t-11 8zM42 70q9 0 8 9t-13 4z" /><path fill="#22252c" d="M62 34q7-3 8 4t-8 5zM52 62q5-1 5 5t-7 2z" /></>],
  aurora: [120, 120, (c) => <g fill="none" strokeLinecap="round"><path stroke={c} strokeWidth="9" opacity=".85" d="M6 70q26-34 50-14t58-26" /><path stroke="#a77bff" strokeWidth="7" opacity=".8" d="M8 84q30-28 54-12t52-20" /><path stroke="#e9fff6" strokeWidth="2.5" d="M6 66q26-34 50-14t58-26" /></g>],
  circuit: [120, 120, (c) => <><g fill="none" stroke={c} strokeWidth="2.4" strokeLinejoin="round"><path d="M14 40h12l8 8v22M106 40H94l-8 8v22M44 26v14l6 6M76 26v14l-6 6M24 64l8 10" /><circle cx="60" cy="66" r="16" strokeDasharray="22 6" /></g><path d="M60 55v22M50.5 60.5l19 11M69.5 60.5l-19 11" stroke="#ff2a7a" strokeWidth="3" strokeLinecap="round" /></>],
  kintsugi: [120, 120, (c) => <path fill="none" stroke={c} strokeWidth="2.8" strokeLinejoin="round" d="M24 30l16 12 6 18 14 6 10-14 22-6 12 14M46 60l-6 24M60 66l4 20M70 52l-6-16 8-14M40 42l-22 22" />],
  meteor: [120, 120, (c) => <><g stroke={c} strokeLinecap="round"><path strokeWidth="3" d="M52 60l24-26" /><path strokeWidth="2" d="M20 58l12-14M84 66l14-16M66 82l12-13" /></g><path fill="#fff" d="M52 54l2 4 4 2-4 2-2 4-2-4-4-2 4-2zM36 28h2v2h-2zM46 40h2v2h-2zM78 56h2v2h-2zM90 34h2v2h-2zM42 76h2v2h-2zM30 62h2v2h-2z" /></>],
  diamond: [30, 30, (c) => <path fill="#fff" stroke={c} strokeWidth=".8" d="M8 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM23 15l1.5 4.5L29 21l-4.5 1.5L23 27l-1.5-4.5L17 21l4.5-1.5z" />],
};

type Draw = (colors: string[], id: string) => React.ReactNode;
const INK = '#0a1836';
/** A pair of skis seen from above, drawn around x = 0 with the tip up. `top` is painted inside the outline. */
const skis = (outline: string, gap: number, top: (base: string, accent: string) => React.ReactNode): Draw => ([base, accent], id) => (
  <g transform="rotate(28 60 60)">
    <clipPath id={id}><path d={outline} /></clipPath>
    {[60 - gap, 60 + gap].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <g clipPath={`url(#${id})`}><path d="M-20-5h40v130h-40z" fill={base} />{top(base, accent)}<path d="M3-5h20v130H3z" fill={INK} opacity=".16" /></g>
        <path d={outline} fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M-5 62H5v22H-5z" fill="#18233f" /><path d="M-3.5 65h7v5h-7zM-3.5 76h7v5h-7z" fill="#c9d6e6" />
      </g>
    ))}
  </g>
);
const goggle = (strap: string, front: React.ReactNode) => (
  <g strokeLinejoin="round"><path d={strap} fill="#e3174c" stroke={INK} strokeWidth="2.5" />{front}</g>
);
const hat = (body: React.ReactNode) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">{body}</g>;

/** A beanie with one motif of its chart, stitch by stitch. */
const knitted = (name: Knit): Draw => ([knit]) => {
  const { wool, chart } = KNITS[name], marks = chart.flatMap((row, y) => [...row].flatMap((s, x) => (s === '#' && x < 17 ? `M${32 + x * 3.3} ${19 + y * 2.9}h3.4v3h-3.4z` : []))).join('');
  return hat(<>
    <path d="M16 74Q14 16 60 14q46 2 44 60z" fill={knit} /><path d={marks} fill={wool} stroke="none" /><path d="M60 14q46 2 44 60H88Q88 32 60 14z" fill={INK} opacity=".18" stroke="none" />
    <path d="M10 66q50-8 100 0v34q-50 8-100 0z" fill={knit} /><path d="M10 78q50-8 100 0v9q-50-8-100 0z" fill={wool} stroke="none" />
  </>);
};

const CHONMAGE = <>
    <path d="M36 44q0-24 24-24t24 24v14q0 24-24 26-24-2-24-26z" fill="#e8b795" /><path d="M36 58q-7-38 14-40-8 10-7 26zM84 58q7-38-14-40 8 10 7 26z" fill="#1b1a1f" />
    <path d="M50 21q-4-14 6-17h9q9 4 5 17-10 5-20 0z" fill="#1b1a1f" /><path d="M49 14h22v5H49z" fill="#fff" />
    <path d="M44 48l12 3M76 48l-12 3" strokeWidth="4" strokeLinecap="round" /><path d="M47 57h7M66 57h7M54 72h12" fill="none" strokeLinecap="round" /><path d="M60 18q24 2 24 26v14q0 24-24 26z" fill={INK} opacity=".12" stroke="none" />
</>;

/** The brow, the embroidered band and the open robe of the Ainu outfits. `marks` is what lies on the cloth. */
const AINU = (cloth: string, strip: string, thread: string, marks: React.ReactNode) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
  <path d="M38 8h44l22 10 14 48-20 8-10-22 6 62H26l6-62-10 22-20-8 14-48z" fill={cloth} /><path d="M50 8h20l-4 106H54z" fill="#1d2029" />
  <path d="M38 8h12l4 106H42zM82 8H70l-4 106h12zM2 66l20 8 4-9-21-9zM118 66l-20 8-4-9 21-9zM27 102h27v12H26zM93 102H66v12h28z" fill={strip} />
  <g fill="none" stroke={strip} strokeWidth="5" strokeLinecap="round">{marks}</g>
  <path d="M46 10l3 102M74 10l-3 102M28 108h24M92 108H68" fill="none" stroke={thread} strokeWidth="1.8" strokeDasharray="4 2" /><path d="M33 66h54v9H33z" fill="#8a6a3c" />
</g>;
const CURLS = <><path d="M26 52q-4-22 8-20 7 4 1 10M94 52q4-22-8-20-7 4-1 10" /><path d="M32 97q-2-16 6-13M88 97q2-16-6-13" /></>;

/** One drawing per 3D shape in the item's own colours, with flat cel shading on top. */
const SHAPES: Record<GearShape, Draw> = {
  allround: skis('M-9 112V24Q-9 6 0 0q9 6 9 24v88q-9 6-18 0z', 15, (_, accent) => <path fill={accent} d="M-10 34L10 18v14L-10 48zM-10 54L10 38v5L-10 59zM-10 98L10 82v14l-20 16z" />),
  // Deep sidecut, gusts swept back from the shovel
  carver: skis('M0 6Q10 8 11 24Q4 60 9.5 108H-9.5Q-4 60-11 24Q-10 8 0 6z', 15, (_, accent) => <path fill={accent} d="M0 12l12 14v7L0 19-12 33v-7zM0 26l12 14v5L0 33-12 45v-5zM0 39l12 13v3L0 45-12 55v-3zM-10 90h20v4h-20zM-10 98h20v12h-20z" />),
  // The carver's outline: a gold moon, blossoms and falling petals
  sakura: skis('M0 6Q10 8 11 24Q4 60 9.5 108H-9.5Q-4 60-11 24Q-10 8 0 6z', 15, (_, accent) => <><circle cx="3" cy="19" r="5" fill="#f3c14b" />{[[-4, 31], [4, 40], [-2, 50]].map(([x, y]) => <g key={y}>{[0, 72, 144, 216, 288].map((d) => <ellipse key={d} cx={x} cy={y - 3} rx="2.1" ry="3" fill={accent} transform={`rotate(${d} ${x} ${y})`} />)}<circle cx={x} cy={y} r="1.3" fill="#e3174c" /></g>)}<path fill={accent} d="M-6 90q4-4 7 0-4 3-7 0zM1 98q4-4 7 0-4 3-7 0zM-7 104q4-4 7 0-4 3-7 0z" /></>),
  // The powder ski's outline: antlers, a red nose, a knitted band and pale spots
  reindeer: skis('M0 0Q12 10 13.5 30Q11.5 62 12.5 92Q12 112 0 118Q-12 112-12.5 92Q-11.5 62-13.5 30Q-12 10 0 0z', 17, (_, accent) => <><ellipse cx="0" cy="15" rx="6.5" ry="7" fill={accent} /><circle cx="0" cy="12" r="3.6" fill="#e3174c" /><path fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" d="M-3 26L-7 34-6 46M-6 31l-4-1M-7 39l-4-3M3 26L7 34 6 46M6 31l4-1M7 39l4-3" /><path fill="#c2202b" d="M-15 50h30v10h-30z" /><path fill="#fff" d="M-9 55l3-3 3 3-3 3zM-3 55l3-3 3 3-3 3zM3 55l3-3 3 3-3 3z" /><path fill={accent} d="M-6 90a2 2 0 1 0 .1 0zM4 93a2.4 2.4 0 1 0 .1 0zM-3 100a2.4 2.4 0 1 0 .1 0zM5 104a2 2 0 1 0 .1 0z" /></>),
  // The same outline: an oni's face, tiger skin, and an iron club with gold studs
  oni: skis('M0 0Q12 10 13.5 30Q11.5 62 12.5 92Q12 112 0 118Q-12 112-12.5 92Q-11.5 62-13.5 30Q-12 10 0 0z', 17, (_, accent) => <><path fill={accent} stroke={INK} strokeWidth=".8" d="M-9 7l1 10 6-2zM9 7L8 17l-6-2z" /><path fill="#ffd21f" stroke={INK} strokeWidth=".8" d="M-9 20l7 3-4 3zM9 20l-7 3 4 3z" /><path fill="#7a0d18" d="M-7 30q7 4 14 0v5q-7 4-14 0z" /><path fill="#fff" d="M-6 36l1.6-7 1.6 6zM6 36l-1.6-7-1.6 6z" /><path fill="#f08a1c" d="M-15 42h30v17h-30z" /><path fill={INK} d="M-15 44l11 1.5-11 2zM15 48l-11 1.5 11 2zM-15 52l11 1.5-11 2zM15 56l-11-1.5 11-2z" /><path fill="#2b303c" d="M-15 60h30v60h-30z" /><path fill={accent} d="M-15 58.5h30v2.5h-30z" /><g fill={accent}>{[68, 78, 88, 98, 108].map((y, i) => (i % 2 ? [0] : [-6, 6]).map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.6" />))}</g></>),
  // Fat, with a long rockered nose: a gold sun over a snowy ridge
  powder: skis('M0 0Q12 10 13.5 30Q11.5 62 12.5 92Q12 112 0 118Q-12 112-12.5 92Q-11.5 62-13.5 30Q-12 10 0 0z', 17, (_, accent) => <><circle cx="1" cy="21" r="7" fill={accent} /><path fill="#fff" d="M-15 42l7-10 5 6 6-9 12 13v6l-9-5-6 5-7-5-8 6z" /><path fill="none" stroke={accent} strokeWidth="1.8" d="M-14 93q8-6 14 0t14 0M-14 100q8-6 14 0t14 0M-14 107q8-6 14 0t14 0" /></>),
  // Both ends turn up: two halves in opposite colours
  park: skis('M0 3Q11 4 11 20Q7.5 60 11 100Q11 116 0 117Q-11 116-11 100Q-7.5 60-11 20Q-11 4 0 3z', 15, (base, accent) => <><path fill={accent} d="M-12 58l6-6 6 6 6-6 6 6v62h-24z" /><path fill="none" stroke="#fff" strokeWidth="3" d="M-12 56l6-6 6 6 6-6 6 6" /><path fill={accent} d="M-12 8h6v6h-6zM0 8h6v6H0zM-6 14h6v6h-6zM6 14h6v6H6z" /><path fill={base} d="M-6 90a3 3 0 1 0 .1 0zM5 95a3 3 0 1 0 .1 0zM-4 102a3 3 0 1 0 .1 0z" /></>),
  // Long and narrow with a square tail: a barred wing at the tip and a metal plate
  race: skis('M0-4Q7-2 8 13Q5 60 7 120H-7Q-5 60-8 13Q-7-2 0-4z', 12, (_, accent) => <><path fill={accent} d="M0-6l10 15v5L0 4-10 14V9zM0 9l10 11v4L0 14-10 24v-4zM0 19l10 11v3L0 24-10 33v-3zM0 29l10 10v2L0 33-10 41v-2zM-8 112H8v10H-8zM-1 88h2v24h-2z" /><path fill={accent} d="M-6 56H6v34H-6z" /></>),

  classic: ([lens]) => goggle('M0 48l22-6v32L0 68zM120 48l-22-6v32l22-6z', <>
    <path d="M14 38q46-14 92 0 8 28-7 44-20 10-31-7H52Q41 92 21 82 6 66 14 38z" fill="#fff" stroke={INK} strokeWidth="2.5" />
    <path d="M21 43q39-11 78 0 6 22-6 34-14 6-22-8H49q-8 14-22 8-12-12-6-34z" fill={lens} />
    <path d="M30 40l16-2-22 34q-6-10-3-29zM56 37h9L46 69l-7 9q-4 1-8 0z" fill="#fff" opacity=".6" /><path d="M99 43q6 22-6 34-14 6-22-8l24-27z" fill={INK} opacity=".2" />
  </>),
  // One tall frameless mirror
  mirror: ([lens], id) => goggle('M0 44l18-6v42L0 74zM120 44l-18-6v42l18-6z', <>
    <clipPath id={id}><path d="M18 30q42-14 84 0 12 24 2 50-16 14-32 6-7-12-12-12t-12 12q-16 8-32-6Q6 54 18 30z" /></clipPath>
    <g clipPath={`url(#${id})`}><path d="M0 0h120v120H0z" fill={lens} /><path d="M0 0h120v46Q90 36 60 46T0 48z" fill="#0b3c78" opacity=".55" /><path d="M0 62q30-10 60 0t60-2v60H0z" fill="#fff" opacity=".45" /><path d="M34 14h14L22 96H8zM56 14h6L36 96h-6z" fill="#fff" opacity=".7" /></g>
    <path d="M18 30q42-14 84 0 12 24 2 50-16 14-32 6-7-12-12-12t-12 12q-16 8-32-6Q6 54 18 30z" fill="none" stroke={INK} strokeWidth="4" />
  </>),
  // Two round lenses in an ivory frame
  retro: ([lens]) => goggle('M0 54l16-3v16L0 64zM120 54l-16-3v16l16-3z', <>
    <path d="M46 48h28v14H46z" fill="#efe3c8" stroke={INK} strokeWidth="2.5" />
    {[33, 87].map((x) => <g key={x}><circle cx={x} cy="59" r="26" fill="#efe3c8" stroke={INK} strokeWidth="2.5" /><circle cx={x} cy="59" r="19" fill={lens} stroke={INK} strokeWidth="2" /><path d={`M${x - 13} 61a13 13 0 0 1 11-15`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" /></g>)}
    <path d="M10 50h5v5h-5zM105 50h5v5h-5z" fill="#c98f35" />
  </>),
  // Two eyepieces with green light in them
  night: ([lens]) => goggle('M0 50l18-6v30L0 70zM120 50l-18-6v30l18-4z', <>
    <path d="M12 42h96v26H12z" fill="#24262c" stroke={INK} strokeWidth="2.5" /><path d="M46 24h28v26H46z" fill="#1a1c21" stroke={INK} strokeWidth="2.5" />
    {[34, 86].map((x) => <g key={x}><circle cx={x} cy="61" r="25" fill="#101114" stroke={INK} strokeWidth="2.5" /><circle cx={x} cy="61" r="17" fill="#0d3a18" stroke={INK} strokeWidth="2" /><circle cx={x} cy="61" r="13" fill={lens} /><circle cx={x} cy="61" r="6" fill="#eafff0" /><path d={`M${x} 37v5`} stroke="#fff" strokeWidth="2.5" /></g>)}
  </>),
  // One smoky lens in a deep vented frame
  ballistic: ([lens]) => goggle('M0 42l18-4v42L0 76zM120 42l-18-4v42l18-4z', <>
    <path d="M12 32h96l6 14-6 32-14 8H74l-8-9H54l-8 9H26l-14-8-6-32z" fill="#c4a472" stroke={INK} strokeWidth="2.5" />
    <path d="M23 45h74l4 9-5 20-9 4H77l-9-9H52l-9 9H33l-9-4-5-20z" fill={lens} stroke={INK} strokeWidth="2.5" />
    <path d="M36 47h12L36 74h-6zM54 47h5L50 66l-5 5z" fill="#fff" opacity=".6" /><path d="M28 36h8v4h-8zM42 36h8v4h-8zM56 36h8v4h-8zM70 36h8v4h-8zM84 36h8v4h-8z" fill={INK} />
  </>),
  // Big swept lenses with two drawn streaks of light
  hero: ([lens]) => goggle('M0 46l16-5v28L0 66zM120 46l-16-5v28l16-3z', <>
    {[1, -1].map((k) => <g key={k} transform={k > 0 ? undefined : 'matrix(-1 0 0 1 120 0)'}><path d="M62 50L108 30q8 24-3 42-8 12-24 11-15-1-19-19z" fill="#e3174c" stroke={INK} strokeWidth="2.5" /><path d="M69 54l32-14q3 16-4 27-6 8-16 7-9-1-12-12z" fill={lens} stroke={INK} strokeWidth="2" /></g>)}
    <path d="M88 46l7-3-12 30-6-2zM100 47l2 0-9 23-3 2zM30 46l7 3-9 24-7-5zM42 51l3 1-9 22-3 0z" fill="#fff" opacity=".85" />
  </>),
  // Small round black glasses on gold wire
  // All black, a little violet in the glass
  lily: () => goggle('M0 42l18-4v42L0 76zM120 42l-18-4v42l18-4z', <>
    <path d="M12 32h96l6 14-6 32-14 8H74l-8-9H54l-8 9H26l-14-8-6-32z" fill="#24242b" stroke={INK} strokeWidth="2.5" /><path d="M23 45h74l4 9-5 20-9 4H77l-9-9H52l-9 9H33l-9-4-5-20z" fill="#0b0b10" stroke={INK} strokeWidth="2.5" />
    <path d="M36 47h12L36 74h-6zM54 47h5L50 66l-5 5z" fill="#a78fd6" opacity=".55" /><path d="M20 36h80" stroke="#5a5a68" strokeWidth="2.5" strokeLinecap="round" />
  </>),
  // The sun behind a ridge
  dusk: ([low], id) => goggle('M0 44l18-6v42L0 74zM120 44l-18-6v42l18-6z', <>
    <clipPath id={id}><path d="M18 30q42-14 84 0 12 24 2 50-16 14-32 6-7-12-12-12t-12 12q-16 8-32-6Q6 54 18 30z" /></clipPath>
    <g clipPath={`url(#${id})`}><path d="M0 0h120v120H0z" fill={low} /><path d="M0 0h120v50H0z" fill="#d2386e" /><path d="M0 0h120v36H0z" fill="#4a2a80" /><circle cx="84" cy="54" r="13" fill="#ffd77a" /><path d="M0 74l20-16 14 10 18-22 16 18 14-8 38 20v44H0z" fill="#22102f" /><path d="M34 14h12L30 60H18z" fill="#fff" opacity=".35" /></g>
    <path d="M18 30q42-14 84 0 12 24 2 50-16 14-32 6-7-12-12-12t-12 12q-16 8-32-6Q6 54 18 30z" fill="none" stroke={INK} strokeWidth="4" />
  </>),
  // Frosted rims, ice in the glass
  frost: ([ice]) => goggle('M0 54l16-3v16L0 64zM120 54l-16-3v16l16-3z', <>
    <path d="M46 48h28v14H46z" fill="#eef6fb" stroke={INK} strokeWidth="2.5" />
    {[33, 87].map((x) => <g key={x}><circle cx={x} cy="59" r="26" fill="#eef6fb" stroke={INK} strokeWidth="2.5" /><circle cx={x} cy="59" r="19" fill={ice} stroke={INK} strokeWidth="2" /><path d={`M${x - 6} 47v10M${x - 11} 52h10M${x + 7} 60v12M${x + 1} 66h12M${x + 8} 48v6M${x + 5} 51h6`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></g>)}
  </>),
  // One dark band with light along both edges
  cyber: ([neon]) => <g strokeLinejoin="round">
    <path d="M2 44l16-10h84l16 10-2 24-14 6-10 12H74l-9-13H55l-9 13H28L18 74 4 68z" fill="#1b1c26" stroke={INK} strokeWidth="2.5" /><path d="M14 46h92l-3 20-14 12H78l-9-12H51l-9 12H31L17 66z" fill="#0a0814" />
    <path d="M8 42l12-5h80l12 5" fill="none" stroke={neon} strokeWidth="4" strokeLinecap="round" /><path d="M20 72l10 10h14l9-13h14l9 13h14l10-10" fill="none" stroke="#ff2a7a" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="82" cy="58" r="9" fill="none" stroke={neon} strokeWidth="2.5" strokeDasharray="12 5" /><circle cx="82" cy="58" r="2.5" fill={neon} /><path d="M26 66V56M32 66V50M38 66v-7M44 66V53" stroke="#ff2a7a" strokeWidth="3.5" />
  </g>,
  coin: ([lens]) => <g strokeLinejoin="round" strokeLinecap="round">
    <path d="M50 56q10-9 20 0M10 54L2 46M110 54l8-8" fill="none" stroke={INK} strokeWidth="7" /><path d="M50 56q10-9 20 0M10 54L2 46M110 54l8-8" fill="none" stroke="#f3c14b" strokeWidth="3" />
    {[30, 90].map((x) => <g key={x}><circle cx={x} cy="62" r="24" fill="#f3c14b" stroke={INK} strokeWidth="2.5" /><circle cx={x} cy="62" r="19.5" fill={lens} stroke={INK} strokeWidth="2" /><path d={`M${x - 12} 62a12 12 0 0 1 10-12`} fill="none" stroke="#fff" strokeWidth="4" opacity=".75" /></g>)}
  </g>,

  pom: ([knit]) => hat(<>
    <path d="M18 84Q14 26 60 24q46 2 42 60z" fill={knit} />
    <path d="M60 24q46 2 42 60H78Q84 40 60 24z" fill={INK} opacity=".2" stroke="none" />
    <path d="M60 24q-22 14-22 60M60 24q22 14 22 60M60 24v60" fill="none" opacity=".35" strokeWidth="2" />
    <path d="M12 78h96v24H12z" fill="#fff" /><path d="M24 78v24M36 78v24M48 78v24M60 78v24M72 78v24M84 78v24M96 78v24" opacity=".25" strokeWidth="2" />
    <path d="M60 2l6 5 8-1 1 8 6 6-6 6-1 7-8-1-6 5-6-5-8 1-1-7-6-6 6-6 1-8 8 1z" fill="#fff" />
  </>),
  // A deep fold and no pom, dyed paler towards the crown
  cuff: ([knit]) => hat(<>
    <path d="M16 74Q14 20 46 14q8 5 14-1 6 6 14 1 32 6 30 60z" fill={knit} />
    <path d="M27 42Q34 17 46 14q8 5 14-1 6 6 14 1 12 3 19 28-9 8-17 1t-16 3-16-3-17-1z" fill="#8fb2d8" stroke="none" />
    <path d="M60 13v60M46 14Q34 34 36 74M74 14q12 20 10 60M30 24q-8 20-6 50M90 24q8 20 6 50" fill="none" opacity=".35" strokeWidth="2" />
    <path d="M10 62q50-8 100 0v38q-50 8-100 0z" fill={knit} /><path d="M10 62q50-8 100 0v38q-50 8-100 0z" fill={INK} opacity=".28" />
    <path d="M22 62v38M34 60v42M47 59v44M60 59v44M73 59v44M86 60v42M98 62v38" stroke="#8fb2d8" opacity=".55" strokeWidth="2.5" />
  </>),
  // A white band of crystals round red wool
  snowflake: ([knit]) => hat(<>
    <path d="M16 74Q14 16 60 14q46 2 44 60z" fill={knit} /><path d="M60 14q46 2 44 60H82Q84 32 60 14z" fill={INK} opacity=".18" stroke="none" />
    {[34, 60, 86].map((x) => <path key={x} d={`M${x} 34v24M${x - 10} 40l20 12M${x + 10} 40l-20 12`} stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />)}
    <path d="M24 28l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5" fill="none" stroke="#fff" strokeWidth="2.5" /><path d="M10 64q50-8 100 0v36q-50 8-100 0z" fill="#fff" /><path d="M10 78q50-8 100 0v9q-50-8-100 0z" fill={knit} stroke="none" />
  </>),
  deer: knitted('deer'), salmon: knitted('salmon'), owl: knitted('owl'),
  // The bird is all face: two dots, a beak, dark wings
  enaga: ([down]) => hat(<>
    <path d="M14 76Q12 14 60 12q48 2 46 64z" fill={down} /><path d="M14 74Q14 30 32 20q-4 28 0 52zM106 74q0-44-18-54 4 28 0 52z" fill="#2a2523" />
    <circle cx="46" cy="48" r="5.5" fill={INK} stroke="none" /><circle cx="74" cy="48" r="5.5" fill={INK} stroke="none" /><circle cx="44.5" cy="46" r="1.7" fill="#fff" stroke="none" /><circle cx="72.5" cy="46" r="1.7" fill="#fff" stroke="none" />
    <path d="M56 51h8l-4 7z" fill={INK} strokeWidth="1" /><ellipse cx="38" cy="58" rx="6" ry="3.5" fill="#f0a3a3" stroke="none" /><ellipse cx="82" cy="58" rx="6" ry="3.5" fill="#f0a3a3" stroke="none" />
    <path d="M10 66q50-8 100 0v34q-50 8-100 0z" fill={down} /><path d="M24 66v35M42 63v41M60 62v43M78 63v41M96 66v35" opacity=".2" strokeWidth="2" />
  </>),
  // Woven bamboo with a red cord
  kasa: ([bamboo]) => hat(<>
    <path d="M26 66q6 40 34 46 28-6 34-46" fill="none" stroke={INK} strokeWidth="7" /><path d="M26 66q6 40 34 46 28-6 34-46" fill="none" stroke="#b3202c" strokeWidth="3.5" />
    <path d="M4 68Q30 24 60 14q30 10 56 54-56 22-112 0z" fill={bamboo} /><path d="M60 14q30 10 56 54-20 8-42 10Q80 40 60 14z" fill={INK} opacity=".18" stroke="none" />
    <path d="M60 14Q36 42 28 75M60 14Q52 44 50 79M60 14q8 30 10 65M60 14q24 28 32 61M44 23q16 5 32 0M31 36q29 10 58 0M18 51q42 16 84 0" fill="none" opacity=".4" strokeWidth="1.8" /><path d="M54 17l6-7 6 7-6 3z" fill="#6b4a22" />
  </>),
  matanpushi: ([cloth, strip]) => AINU(cloth, strip, '#fff', CURLS),
  mecha: () => null,
  yaregasa: () => null,
  yuki: () => null, // only worn with her robe, drawn under DRESSED
  // A shaved crown with the topknot folded over it, tied in white cord
  chonmage: () => <g transform="translate(-18 6) scale(1.3)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round">{CHONMAGE}</g>,
  // A carved grin with a candle behind it
  pumpkin: ([rind]) => hat(<>
    <path d="M56 24q-2-14 8-20l9 5q-8 5-5 16z" fill="#6f7a34" />
    <path d="M60 24q14-8 28-2 24 8 24 42 0 36-24 44-14 6-28 0-14 6-28 0Q8 100 8 64q0-34 24-42 14-6 28 2z" fill={rind} />
    <path d="M60 24q-16 40 0 84M60 24q16 40 0 84M34 22q-20 40-2 86M86 22q20 40 2 86" fill="none" opacity=".3" strokeWidth="2" />
    <path d="M26 46l22 14-20 4zM94 46L72 60l20 4zM60 62l6 11H54z" fill="#ffd65a" /><path d="M22 76l10 5 4-5 6 9 6-5 6 8h12l6-8 6 5 6-9 4 5 10-5q-8 24-38 24T22 76z" fill="#ffd65a" />
  </>),
  // Round ears, a pale muzzle and ear flaps
  bear: ([fur]) => hat(<>
    <circle cx="28" cy="28" r="16" fill={fur} /><circle cx="92" cy="28" r="16" fill={fur} /><circle cx="28" cy="29" r="8" fill="#d9a87c" stroke="none" /><circle cx="92" cy="29" r="8" fill="#d9a87c" stroke="none" />
    <path d="M12 84Q8 24 60 22q52 2 48 62l2 24q-12 8-22-2l-4-20H36l-4 20q-10 10-22 2z" fill={fur} />
    <ellipse cx="60" cy="71" rx="21" ry="14" fill="#e6c39c" /><path d="M51 63q9-6 18 0-2 8-9 9-7-1-9-9z" fill="#2a1a16" stroke="none" /><path d="M60 72v5M52 78q4 3 8-1 4 4 8 1" fill="none" strokeLinecap="round" />
    <circle cx="38" cy="54" r="4.5" fill="#2a1a16" stroke="none" /><circle cx="82" cy="54" r="4.5" fill="#2a1a16" stroke="none" />
  </>),
  // Ears, ear flaps and a sleeping face
  fox: ([fur]) => hat(<>
    <path d="M22 50L20 4l30 24M98 50l2-46-30 24" fill={fur} /><path d="M28 34L26 15l14 12zM92 34l2-19-14 12z" fill="#fff0d8" stroke="none" />
    <path d="M12 84Q8 24 60 22q52 2 48 62l2 24q-12 8-22-2l-4-20H36l-4 20q-10 10-22 2z" fill={fur} />
    <path d="M20 5l-1 12 9-5zM100 5l1 12-9-5z" fill="#2a1a16" stroke="none" />
    <path d="M14 78q14-14 30-8l16 10 16-10q16-6 30 8l-1 8H15z" fill="#fff0d8" stroke="none" /><path d="M11 98l22 0-1 8q-10 10-22 2zM109 98l-22 0 1 8q10 10 22 2z" fill="#fff0d8" stroke="none" />
    <path d="M30 60q8-9 16 0M74 60q8-9 16 0M22 72l12 1M98 72l-12 1" fill="none" strokeWidth="3" strokeLinecap="round" /><path d="M54 69h12l-6 7z" fill="#2a1a16" />
  </>),
};
const OUTFIT = ([jacket, accent, pants]: string[], print: React.ReactNode) => (
  <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <path d="M35 74h50l5 42H65l-5-24-5 24H30z" fill={pants} />
    <path d={JACKET} fill={jacket} />{print}
    <path d="M44 10l16 6 16-6 18 11-34 22-34-22z" fill={accent} />
    <g stroke="none"><path d="M60 43l26-17v59H60z" fill={INK} opacity=".17" /><path d="M58.5 18h3v67h-3z" fill={INK} /><path d="M39 60l13-4v6l-13 4zM68 56l13 4v6l-13-4z" fill="#fff" opacity=".55" /><path d="M60 92l5 24h25l-5-29H60z" fill={INK} opacity=".18" /></g>
  </g>
);
/** Outfits that are more than a dyed jacket, by item id. */
const DRESSED: Record<string, Draw> = {
  // A stand collar and five gold buttons on black wool
  'fit-gakuran': ([wool, gold]) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
  <path d="M36 74h48l4 42H65l-5-24-5 24H32z" fill={wool} /><path d={JACKET} fill={wool} /><path d="M47 20l3-14h20l3 14-13 5z" fill={wool} /><path d="M52 8h16l-8 6z" fill="#fff" />
  <g stroke="none"><path d="M60 26l26-4v66H60z" fill="#fff" opacity=".07" /><path d="M41 46h13v3H41zM39 72h14v4H39zM67 72h14v4H67z" fill="#fff" opacity=".28" /></g>
  <path d="M60 25v63" stroke="#fff" opacity=".3" strokeWidth="1.5" />{[32, 44, 56, 68, 80].map((y) => <circle key={y} cx="60" cy={y} r="3.6" fill={gold} strokeWidth="1.5" />)}
</g>,
  'fit-attus': ([cloth, strip]) => AINU(cloth, strip, '#efe6cc', CURLS),
  'fit-ruunpe': ([cloth, strip]) => AINU(cloth, strip, '#efe6cc', <>{CURLS}<path d="M26 40l1 8M93 40l1 8M33 97l1-7M87 97l-1-7" stroke="#e9e3d2" /></>),
  'fit-kaparamip': ([cloth, strip]) => AINU(cloth, strip, '#27407e', <g strokeWidth="8">{CURLS}</g>),
  'fit-chikarkarpe': ([cloth, strip]) => AINU(cloth, strip, '#e0ae3e', <>{CURLS}<g stroke="#e0ae3e" strokeWidth="1.8">{CURLS}</g></>),
  // Long ice-blue hair, two red clips, a red scarf over the white robe
  'fit-yuki': ([robe, trim]) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <path d="M60 6Q24 6 22 46 20 82 10 104q12 8 24 2h52q12 6 24-2Q100 82 98 46 96 6 60 6z" fill="#8fa9ea" /><path d="M16 118q2-34 32-38h24q30 4 32 38z" fill={robe} /><path d="M52 84l8 34 8-34" fill="none" stroke={trim} strokeWidth="4" />
    <path d="M36 44q0 34 24 38 24-4 24-38V30H36z" fill="#fbe3d6" /><path d="M60 6Q30 8 30 58l8 4q0-14 4-20l4 8 6-10 6 11 6-11 7 10 4-8q5 8 5 20l8-4Q90 8 60 6z" fill="#b4c8f8" /><path d="M46 16q14-7 28 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M36 74q24 14 48 0l5 12q-29 16-58 0z" fill="#c4202f" /><path d="M62 88l14-3 4 26H66z" fill="#c4202f" /><path d="M74 30l14 3M73 37l14 3" stroke="#c4202f" strokeWidth="5" strokeLinecap="round" />
    <path d="M88 52q9 6 3 14 8 6 2 14 7 6 1 14 4 6-2 14-8-7-3-14-7-7-1-14-7-7-1-14-6-8 1-14z" fill="#a3baf4" />
    <path d="M47 60q4-5 8 0M66 60q4-5 8 0" fill="none" strokeLinecap="round" /><path d="M57 69q3 3 6 0" fill="none" strokeWidth="2" strokeLinecap="round" />
    <path d="M30 96v10M25.5 98.5l9 5M34.5 98.5l-9 5M92 108v8" stroke={trim} strokeWidth="2.2" strokeLinecap="round" />
  </g>,
  // Powered armour: helmet with a visor of light, pale plates and a glowing core
  'fit-cyber': ([dark, light]) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <path d="M38 62h44l4 54H34z" fill={dark} /><path d="M8 68l26-14 8 10-4 28-26 6zM112 68L86 54l-8 10 4 28 26 6z" fill="#dfe5f0" /><path d="M42 68h14l2 22-12 4zM78 68H64l-2 22 12 4z" fill="#dfe5f0" />
    <path d="M12 104l24-6-2 18H12zM108 104l-24-6 2 18h22z" fill={dark} /><path d="M31 6l12 28-8 10zM89 6L77 34l8 10z" fill="#dfe5f0" />
    <path d="M40 22l12-12h16l12 12 4 26-10 16H46L36 48z" fill="#2b3146" /><path d="M52 10h16l-3 18H55z" fill="#dfe5f0" /><path d="M40 34h40l-4 14H64l-4-4-4 4H44z" fill={light} /><path d="M44 50l8 14M76 50l-8 14" fill="none" />
    <path d="M11 95l26-6M109 95l-26-6M46 104h28" stroke={light} strokeWidth="4" /><path d="M60 80l8 5v9l-8 5-8-5v-9z" fill="#ff2a7f" /><path d="M58 15h4l1 6h-6z" fill="#ff2a7f" stroke="none" />
  </g>,
  // A torn bamboo hat pulled down over the eyes, and straw on the shoulders
  'fit-kogarashi': ([robe, straw, stripe]) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <path d="M14 118q4-30 32-38h28q28 8 32 38z" fill={robe} /><path d="M46 84l14 22 14-22v34H46z" fill={stripe} />
    <path d="M44 72q-26 6-34 34l9-5 1 9 9-8 3 10 8-12 6 8 6-26zM76 72q26 6 34 34l-9-5-1 9-9-8-3 10-8-12-6 8-6-26z" fill={straw} />
    <path d="M42 50v18q4 14 18 16 14-2 18-16V50z" fill="#e9b48e" /><path d="M52 74q8-4 16 0" fill="none" strokeLinecap="round" />
    <path d="M60 12q-10 0-16 10L8 52l6 1-3 6 9-3 2 5 7-5q31 6 62 0l5 6 3-6 9 3-3-6 7-2-36-29Q70 12 60 12z" fill={straw} />
    <path d="M55 13l-3-9 6 4 2-6 3 6 5-4-3 9z" fill={straw} /><path d="M68 44l16-3 9 14-21 3z" fill="#2a2118" />
    <path d="M76 42l4 15M85 41l-3 15M69 51l22-3" stroke={straw} strokeWidth="2" /><path d="M50 18L30 54M57 16l-9 41M64 16l2 26M71 18l12 20M38 30q22 7 44 0" fill="none" strokeWidth="1.4" opacity=".6" />
  </g>,
  // The topknot over a crested black haori
  'fit-ronin': ([coat, crest, silk]) => <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <path d="M10 118q2-34 34-40h32q32 6 34 40z" fill={coat} /><path d="M46 76l14 24 14-24v42H46z" fill={silk} /><path d="M44 78l16 26 16-26-6-4-10 16-10-16z" fill={crest} />
    <circle cx="27" cy="101" r="5" fill={crest} /><circle cx="93" cy="101" r="5" fill={crest} />
    {CHONMAGE}
  </g>,
};
export function GearArt({ g }: { g: GearItem }) {
  const id = useId(), [w, h, draw] = (g.pattern && PATTERNS[g.pattern]) ?? [0, 0, null], picture = g.pattern && PRINTS[g.pattern];
  return (
    <svg className="gear-art" viewBox="0 0 120 120" aria-hidden="true">
      {picture && <clipPath id={id}><path d={JACKET} /></clipPath>}
      {draw && <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">{draw(g.colors[1])}</pattern>}
      {DRESSED[g.id] ? DRESSED[g.id](g.colors, id) : g.shape ? SHAPES[g.shape](g.colors, id) : OUTFIT(g.colors, draw ? <path d={JACKET} fill={`url(#${id})`} /> : picture && (
        <g clipPath={`url(#${id})`}><svg x="33" y="10" width="54" height="78.5" viewBox={`0 0 ${PRINT_BACK} 1`} preserveAspectRatio="none"><image href={picture} width="1" height="1" /></svg></g>
      ))}
    </svg>
  );
}

/** Title lockup: heavy slanted type over a ridge line cut. */
export const Logo = () => (
  <div className="logo">
    <Crystal />
    <h1><small>Hokkaido</small> <span className="logo-main"><b>Snow</b> <b>Rush</b></span></h1>
    <svg className="logo-cut" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34L210 26 236 4l16 13 12-9 26 16L600 10 292 34l-30-15-10 8-14-11-20 20z" /></svg>
    <p lang="ja">北海道スノーラッシュ</p>
  </div>
);
