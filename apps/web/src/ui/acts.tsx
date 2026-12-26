/** Symbols of the touch buttons, 48 px. Lines in currentColor, `s` marks solid shapes, `t` thin ones. */
const ACTS = {
  jump: <><circle className="s" cx="27" cy="9" r="4.500" /><path d="M25 16l-3 9 9 4-3 8M24 18l-8 5M25 18l9 1" /><path d="M13 42l26-7" /><path className="t" d="M7 19l4-5 4 5M7 27l4-5 4 5" /></>,
  tuck: <><circle className="s" cx="35" cy="17" r="4.500" /><path d="M30 21q-9-5-15 3l11 5-4 8M28 24l8 4" /><path d="M10 41h29q4 0 5-4" /><path className="t" d="M3 17h10M2 24h7M4 31h9" /></>,
  brake: <><path d="M21 8L11 38M27 8l10 30" strokeWidth="5" /><path className="t" d="M4 28l4 3M3 37h5M6 45l4-3M44 28l-4 3M45 37h-5M42 45l-4-3M24 26v8M24 40v3" /></>,
  boost: <><path className="s" d="M26 3c1 9 12 12 12 25a14 14 0 0 1-28 0c0-6 3-10 6-13 0 4 2 6 4 7 2-6 0-12 6-19z" /><path className="hole" d="M25 25c1 4 5 5 5 10a6 6 0 0 1-12 0c0-5 5-5 7-10z" /></>,
  grab: <><path className="s" d="M17 31V15a8 8 0 0 1 16 0v16z" /><path className="s" d="M19 27l-8-6a3.500 3.500 0 0 1 4-6l5 4z" /><path d="M16 35h18" /><path d="M8 44h32" /></>,
  front: <><path d="M38 24a14 14 0 1 1-5-11" /><path className="s" d="M39 5v12H27z" /><circle className="s" cx="24" cy="24" r="4" /></>,
  back: <><path d="M10 24a14 14 0 1 0 5-11" /><path className="s" d="M9 5v12h12z" /><circle className="s" cx="24" cy="24" r="4" /></>,
  steer: <><path d="M10 24h28" /><path className="s" d="M3 24l11-9v18zM45 24l-11-9v18z" /></>,
  crystal: <path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M18 8l6 6 6-6M18 40l6-6 6 6M8 22l8-2-2-8M40 26l-8 2 2 8M8 26l8 2-2 8M40 22l-8-2 2-8" />,
};
export type Act = keyof typeof ACTS;
export const ActIcon = ({ act }: { act: Act }) => <svg className="act" viewBox="0 0 48 48" aria-hidden="true">{ACTS[act]}</svg>;
