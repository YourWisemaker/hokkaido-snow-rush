import { useEffect, useRef, useState } from 'react';
import { ActIcon, type Act } from './acts';
import { Tabs } from './parts';
import { BUTTONS, Face, Stick } from './Touch';

type Where = 'snow' | 'air';
type Step = [act: Act, en: string, jp: string, how: string, howJp: string];
const STEPS: Record<Where, Step[]> = {
  snow: [
    ['steer', 'Steer', '曲がる', 'Put your left thumb anywhere on the left and drag sideways.', '左側のどこでも触れて、左右にドラッグ。'],
    ['tuck', 'Tuck', '滑降', 'Hold to crouch. Less wind, more speed.', '長押しでかがむ。風が減って速くなる。'],
    ['jump', 'Jump', '跳', 'Hold until the gold ring is full, then let go. Longer is higher.', '長押しで金の輪をためて、離すとジャンプ。'],
    ['boost', 'Boost', '加速', 'Hold to use it. The ring shows how much is left, it glows when full.', '長押しで使う。輪が残りの量、満タンで光る。'],
    ['brake', 'Brake', '制動', 'Hold to slow down before trees and tight turns.', '長押しで減速。木や急カーブの前に。'],
  ],
  air: [
    ['steer', 'Spin', 'スピン', 'Drag sideways to spin.', '左右にドラッグで回転。'],
    ['front', 'Front flip', '前宙', 'Hold the button that was Tuck.', '「滑降」だったボタンを長押し。'],
    ['back', 'Backflip', '後宙', 'Hold the button that was Brake.', '「制動」だったボタンを長押し。'],
    ['grab', 'Grab', 'グラブ', 'Hold the button that was Boost.', '「加速」だったボタンを長押し。'],
    ['crystal', 'Land', '着地', 'Let go early. Come down with your skis pointing the way you are going.', '早めに離し、板を進む向きに戻して着地。'],
  ],
};

/** The buttons of the run, drawn by the same parts. Tapping one shows what it does. */
export function TouchHelp() {
  const [where, setWhere] = useState<Where>('snow'), [act, setAct] = useState<Act>('steer');
  const list = useRef<HTMLUListElement>(null), shown = useRef(where + act);
  useEffect(() => {
    if (shown.current !== where + act) list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    shown.current = where + act;
  }, [act, where]);
  const pick = (a: Act) => setAct(STEPS[where].some(([x]) => x === a) ? a : 'crystal'); // Jump does nothing in the air but land
  return (
    <div className="touch-help">
      <Tabs label="Where" items={[{ id: 'snow', en: 'On the snow', jp: '雪の上' }, { id: 'air', en: 'In the air', jp: '空中' }]} value={where} onChange={(w) => { setWhere(w); setAct('steer'); }} />
      <div className="demo">
        <button className={act === 'steer' ? 'demo-stick picked' : 'demo-stick'} aria-label="Steering stick" onClick={() => setAct('steer')}><Stick /></button>
        <div className="btns">
          {BUTTONS.map((b) => { const icon = b[where]; return <button key={b.key} className={`tb tb-${b.key}${act === icon ? ' on' : ''}`} aria-label={where === 'air' ? b.airEn : b.en} onClick={() => pick(icon)}><Face icon={icon} label={where === 'air' ? b.airEn : b.en} fill={b.key === 'boost' ? 0.6 : undefined} /></button>; })}
        </div>
      </div>
      <ul className="steps" ref={list}>{STEPS[where].map(([a, en, jp, how, howJp]) => (
        <li key={a}><button aria-pressed={act === a} onClick={() => setAct(a)}><ActIcon act={a} /><span><b>{en}<i lang="ja">{jp}</i></b>{how}<small lang="ja">{howJp}</small></span></button></li>
      ))}</ul>
      <p className="note">Pause is in the top corner. Tap your place to see everybody in the race.<span lang="ja"> 一時停止は右上。順位をタップすると全員の順位が見えます。</span></p>
    </div>
  );
}
