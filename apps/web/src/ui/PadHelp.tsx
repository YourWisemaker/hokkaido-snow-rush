import { useEffect, useRef, useState } from 'react';

type Part = 'steer' | 'rt' | 'lt' | 'a' | 'x' | 'menu' | 'b';
const STEPS: [part: Part, key: string, en: string, jp: string, how: string, howJp: string][] = [
  ['steer', 'L', 'Steer', '曲がる', 'Left stick or D-pad, sideways. In the air: spin.', '左スティックか十字キーの左右。空中ではスピン。'],
  ['rt', 'RT', 'Tuck', '滑降', 'Hold RT (R2) or D-pad up to go faster. In the air: front flip.', 'RT（R2）か十字キー上を長押しで加速。空中では前宙。'],
  ['lt', 'LT', 'Brake', '制動', 'Hold LT (L2) or D-pad down to slow down. In the air: backflip.', 'LT（L2）か十字キー下を長押しで減速。空中では後宙。'],
  ['a', 'A', 'Jump', '跳', 'Hold A (✕) to load, then let go. In the menus: choose.', 'A（✕）を長押しして離す。メニューでは決定。'],
  ['x', 'X', 'Boost', '加速', 'Hold X (□) or RB (R1). In the air: grab.', 'X（□）かRB（R1）を長押し。空中ではグラブ。'],
  ['menu', '≡', 'Pause', '一時停止', 'Start (Options). Back (Create) folds the leaderboard away.', 'スタート（オプション）。バック（クリエイト）で順位表を開閉。'],
  ['b', 'B', 'Back', '戻る', 'B (○) goes back in the menus.', 'B（○）でメニューを戻る。'],
];

/** A gamepad drawn as it lies in the hands. The part that is picked lights up. */
export function PadHelp() {
  const [on, setOn] = useState<Part>('steer'), list = useRef<HTMLUListElement>(null), shown = useRef(on);
  useEffect(() => {
    if (shown.current !== on) list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    shown.current = on;
  }, [on]);
  const part = (id: Part) => ({ className: on === id ? 'part on' : 'part', onClick: () => setOn(id) });
  const face = (id: Part | null, x: number, y: number, name: string) => <g {...(id ? part(id) : { className: 'part idle' })}><circle cx={x} cy={y} r="12" /><text x={x} y={y + 5}>{name}</text></g>;
  return (
    <div className="touch-help">
      <div className="demo pad-demo">
        <svg viewBox="0 0 360 228" aria-hidden="true">
          <g {...part('lt')}><path d="M78 44q2-34 34-36 22 0 24 22v14z" /><text x="110" y="33">LT</text></g>
          <g {...part('rt')}><path d="M282 44q-2-34-34-36-22 0-24 22v14z" /><text x="250" y="33">RT</text></g>
          <path className="part idle" d="M66 88q2-38 44-42h30q10 0 12 10v32z" />
          <g {...part('x')}><path d="M294 88q-2-38-44-42h-30q-10 0-12 10v32z" /><text x="246" y="62" className="small">RB</text></g>
          <g transform="translate(0 20)">
          <path className="shell" d="M92 50h176c24 0 38 10 46 32 12 34 22 70 22 92 0 18-9 28-22 28-18 0-28-16-42-34-8-10-16-14-28-14H116c-12 0-20 4-28 14-14 18-24 34-42 34-13 0-22-10-22-28 0-22 10-58 22-92 8-22 22-32 46-32z" />
          <g {...part('steer')}><circle cx="96" cy="88" r="23" /><circle className="cap" cx="96" cy="88" r="15" /><path className="way" d="M90 82l-6 6 6 6M102 82l6 6-6 6" /></g>
          <g {...part('steer')}><path d="M129 112h14v12h12v14h-12v12h-14v-12h-12v-14h12z" /></g>
          <g className="part idle"><circle cx="222" cy="130" r="20" /><circle className="cap" cx="222" cy="130" r="13" /></g>
          <g {...part('menu')}><rect x="150" y="80" width="16" height="10" rx="5" /><rect x="194" y="80" width="16" height="10" rx="5" /></g>
          {face(null, 264, 64, 'Y')}{face('x', 240, 88, 'X')}{face('b', 288, 88, 'B')}{face('a', 264, 112, 'A')}
          </g>
        </svg>
      </div>
      <ul className="steps" ref={list}>{STEPS.map(([id, key, en, jp, how, howJp]) => (
        <li key={id}><button aria-pressed={on === id} onClick={() => setOn(id)}><kbd className="act">{key}</kbd><span><b>{en}<i lang="ja">{jp}</i></b>{how}<small lang="ja">{howJp}</small></span></button></li>
      ))}</ul>
      <p className="note">Connect it by cable or Bluetooth, then press any button. In the menus the stick moves and A chooses.<span lang="ja"> ケーブルかBluetoothでつないで、どれかボタンを押してください。メニューはスティックで選んでAで決定。</span></p>
    </div>
  );
}
