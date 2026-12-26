import { useEffect, useRef, useState } from 'react';
import { call } from '../audio/voice';
import type { Line } from '../config/yukiLines';
import { useStore } from '../core/store';
import { createYuki, type Puppet } from '../yuki';
import { profile } from '../state/profile';
import { Crystal } from './icons';
import { isCalm, ui } from './meta';
import { useCoarse } from './parts';
import { follow, glance, pose, reactionFor, tapTopic, type Reaction, type YukiParams, type YukiState } from './yukiMotion';
import { pick, type Cue } from './yukiTalk';

const SPEED = 38; // letters a second
const IDLE = 30_000, DOZE = 60_000;

/** Yuki and her speech bubble. `cue` says what to talk about. `chatty` lets her fill a long silence, and fall asleep in it. */
export function Yuki({ cue, place, chatty = false, children }: { cue: Cue; place: string; chatty?: boolean; children?: React.ReactNode }) {
  const on = useStore(profile, (p) => p.settings.yuki);
  // In Ask Yuki the player came for an answer, so she speaks there either way.
  if (on || 'line' in cue) return <Figure cue={cue} place={place} chatty={chatty}>{children}</Figure>;
  return children ? <div className={`yuki yuki-${place} alone`}>{children}</div> : null;
}

function Figure({ cue, place, chatty, children }: { cue: Cue; place: string; chatty: boolean; children?: React.ReactNode }) {
  const calm = useStore(ui, (s) => s.calm), coarse = useCoarse();
  const [line, setLine] = useState<Line | null>(null), [here, setHere] = useState(false); // her words wait for her picture
  const stage = useRef<HTMLSpanElement>(null), typed = useRef<HTMLSpanElement>(null), rest = useRef<HTMLSpanElement>(null);
  // Read by the frame loop, so none of it is React state.
  const live = useRef({ text: '', from: 0, done: true, react: null as Reaction | null, reactAt: 0, asleep: false, input: 0, spoke: 0, x: 0, y: 0, moved: -1e9 }).current;

  const react = (r: Reaction) => { live.react = r; live.reactAt = performance.now(); };
  const say = (next: Cue) => {
    react('topic' in next ? reactionFor(next.topic) : 'nod');
    live.asleep = 'topic' in next && next.topic === 'doze';
    live.spoke = performance.now();
    if ('topic' in next) call(next.topic);
    setLine('topic' in next ? pick(next.topic, coarse) : next.line);
  };
  const finish = () => { live.done = true; typed.current!.textContent = live.text; rest.current!.textContent = ''; };

  useEffect(() => { live.input = performance.now(); say(cue); }, [cue]);
  // The bubble keeps its final size from the start: letters move from the hidden part to the visible one.
  useEffect(() => {
    if (!line || !here) return;
    live.text = line.en; live.from = performance.now(); live.done = false;
    typed.current!.textContent = ''; rest.current!.textContent = line.en;
    if (isCalm()) finish();
  }, [line, here]);

  useEffect(() => {
    const out = {} as YukiParams;
    let puppet: Puppet | null = null, gone = false;
    const state: YukiState = { mood: line?.mood ?? 'hello', letter: '', react: null, reactAge: 0, eyes: { x: 0, y: 0 }, head: { x: 0, y: 0 }, body: { x: 0, y: 0 }, asleep: false };
    let raf = 0, last = performance.now();
    const arrive = (then: () => void) => void createYuki(stage.current!).then((p) => { if (gone) p.dispose(); else { puppet = p; p.resize(); then(); setHere(true); } }).catch((e) => { console.warn('Yuki could not be drawn', e); setHere(true); }); // her answers still count
    if (isCalm()) { // one still picture per line
      state.asleep = live.asleep;
      const still = () => { puppet?.resize(); puppet?.set(pose(1, state, out)); puppet?.update(5); };
      arrive(still); addEventListener('resize', still);
      return () => { gone = true; removeEventListener('resize', still); puppet?.dispose(); };
    }
    const to = { x: 0, y: 0 };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); // the browser pauses this in a hidden tab
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      state.mood = moodRef.current; state.asleep = live.asleep; state.react = live.react; state.reactAge = (now - live.reactAt) / 1000;
      if (!live.done) {
        const n = Math.floor(((now - live.from) / 1000) * SPEED);
        if (n >= live.text.length) finish();
        else if (typed.current!.textContent!.length !== n) { typed.current!.textContent = live.text.slice(0, n); rest.current!.textContent = live.text.slice(n); }
        state.letter = live.done ? '' : live.text[n] ?? '';
      } else state.letter = '';
      if (now - live.moved > 4000) glance(now / 1000, to); else { to.x = live.x; to.y = live.y; }
      follow(state.eyes, to, 14, dt); follow(state.head, to, 5, dt); follow(state.body, to, 2, dt);
      puppet?.set(pose(now / 1000, state, out)); puppet?.update(dt);
    };
    raf = requestAnimationFrame(frame);
    arrive(() => {});
    const size = () => puppet?.resize();
    const look = (e: PointerEvent) => {
      // From her corner, the near edge of the screen counts as far away too.
      const r = stage.current!.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.width * 0.4, far = innerWidth * 0.4;
      const from = (d: number, edge: number) => Math.max(-1, Math.min(1, d / Math.max(1, Math.min(far, edge))));
      live.x = from(e.clientX - x, e.clientX < x ? x : innerWidth - x); live.y = from(e.clientY - y, e.clientY < y ? y : innerHeight - y);
      live.moved = performance.now();
    };
    addEventListener('resize', size); addEventListener('pointermove', look); addEventListener('pointerdown', look);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', look); removeEventListener('pointerdown', look); gone = true; puppet?.dispose(); };
  }, [calm, calm || isCalm() ? line : null]);
  const moodRef = useRef(line?.mood ?? 'hello');
  moodRef.current = line?.mood ?? 'hello';

  useEffect(() => {
    if (!chatty) return;
    const awake = () => { live.input = performance.now(); if (live.asleep) say({ topic: 'wake' }); };
    const t = setInterval(() => {
      const now = performance.now();
      if (document.hidden || live.asleep) return;
      if (now - live.input > DOZE) say({ topic: 'doze' }); else if (now - live.spoke > IDLE) say({ topic: 'idle' });
    }, 1000);
    addEventListener('pointerdown', awake); addEventListener('pointermove', awake); addEventListener('keydown', awake);
    return () => { clearInterval(t); removeEventListener('pointerdown', awake); removeEventListener('pointermove', awake); removeEventListener('keydown', awake); };
  }, [chatty]);

  const tap = (e: React.MouseEvent) => {
    const r = stage.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / (r.width * 1.25); // her head is as far down in every frame, tall or not
    const onHer = e.detail > 0 && x >= 0 && x <= 1 && y >= 0 && e.clientY <= r.bottom; // from the keyboard, or on the bubble: just the next line
    if (!live.done) { finish(); if (onHer) call(tapTopic(x, y)); return; }
    say({ topic: onHer ? tapTopic(x, y) : place === 'gacha' ? 'beforePull' : place === 'shop' ? 'shop' : Math.random() < 0.6 ? 'tips' : 'tap' });
  };
  const still = 'line' in cue;
  return (
    <div className={`yuki yuki-${place}${here ? '' : ' waiting'}`}>
      <p className="sr" role="status">{line && `Yuki: ${line.en}`}</p>
      <button className="yuki-tap" onClick={tap} aria-label={still ? 'Yuki' : 'Yuki, next line'}>
        <span className="yuki-art" aria-hidden="true">
          <i className="yuki-snow"><Crystal /><Crystal /><Crystal /><Crystal /></i>
          <span ref={stage} className="yuki-stage" />
        </span>
        <span className="bubble" aria-hidden="true">
          <em>Yuki<i lang="ja">ユキ</i></em>
          <span className="bubble-en"><span ref={typed} /><span ref={rest} className="untyped" /></span>
          <span className="bubble-jp" lang="ja">{line?.jp}</span>
        </span>
      </button>
      {children}
    </div>
  );
}
