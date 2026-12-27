import { useEffect, useRef, useState } from 'react';
import { useStore } from '../core/store';
import { LUNGES } from '@snow/sim/wild';
import { game, type Toast } from '../state/game';
import { profile } from '../state/profile';
import { ActIcon } from './acts';
import { Buddy } from './Buddy';
import { Icon } from './icons';
import { fmt, Num } from './parts';
import { Ranks } from './Race';

const TOP_KMH = 140;

export function Hud({ coarse, onPause }: { coarse: boolean; onPause(): void }) {
  const kmh = useStore(game, (s) => s.kmh), boost = useStore(game, (s) => s.boost);
  const distance = useStore(game, (s) => s.distance), altitude = useStore(game, (s) => s.altitude);
  const score = useStore(game, (s) => s.score);
  const falls = useStore(game, (s) => s.fallsLeft);
  const shield = useStore(game, (s) => s.shield);
  const toGo = useStore(game, (s) => s.toGo);
  const [race] = useState(() => game.get().toGo > 0);
  const buddy = useStore(profile, (p) => p.settings.yuki);
  const full = boost > 0.99, dash = `${Math.min(TOP_KMH, kmh)} ${TOP_KMH * 2}`;
  return (
    <div className={coarse ? 'hud coarse' : 'hud'}>
      <div className={kmh >= 100 ? 'speed fast' : 'speed'}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <radialGradient id="dial-glass"><stop offset=".2" stopColor="#1b2650" stopOpacity=".9" /><stop offset=".8" stopColor="#0c1230" stopOpacity=".84" /><stop offset="1" stopColor="#0c1230" stopOpacity=".68" /></radialGradient>
            <linearGradient id="dial-arc" gradientUnits="userSpaceOnUse" x1="8" y1="0" x2="112" y2="0"><stop stopColor="#7fdcff" /><stop offset=".5" stopColor="#b7a8ff" /><stop offset=".8" stopColor="#ffd08a" /><stop offset="1" stopColor="#ff8a7a" /></linearGradient>
          </defs>
          <circle className="glass" cx="60" cy="60" r="59" />
          <circle className="hair" cx="60" cy="60" r="59" /><circle className="hair thin" cx="60" cy="60" r="44" /><circle className="dust" cx="60" cy="60" r="55.700" pathLength={120} />
          <g className="flake">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a} 60 60)`} d="M60 60V25M60 34l-6-5M60 34l6-5M60 43l-6-5M60 43l6-5" />)}</g>
          <path className="arc-bg" d={ARC} />
          <path className="arc-glow" d={ARC} pathLength={TOP_KMH} strokeDasharray={dash} /><path className="arc" d={ARC} pathLength={TOP_KMH} strokeDasharray={dash} />
          <path className="marks" d={ARC} pathLength={TOP_KMH} />
          <path className="tip" style={{ transform: `rotate(${(Math.min(kmh, TOP_KMH) / TOP_KMH) * 270 - 135}deg)` }} d={star(60, 8.5, 7.5)} />
          <path className="gem" d={star(60, 111, 5)} />
        </svg>
        <p><b><Num v={kmh} /></b><small>km/h</small></p>
        <div className={full ? 'boost full' : 'boost'} role="meter" aria-label="Boost" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(boost * 100)}>
          <span>Boost</span><i><i style={{ transform: `scaleX(${boost})` }} /></i>
        </div>
      </div>

      <div className="tally plate">
        <p className="score"><small>Score</small><b><Num v={score} /></b></p>
        {!race && <Yen />}
      </div>

      <div className="course plate">
        <p><Icon name={race ? 'challenges' : 'route'} /><small>{race ? 'To finish' : 'Distance'}</small><b><Num v={race ? toGo : distance} /> m</b></p>
        <p><Icon name="peak" /><small>Altitude</small><b><Num v={altitude} /> m</b></p>
        <div className="guards" role="img" aria-label={`${falls} hearts left${shield ? `, shield on for ${shield} seconds` : ''}`}>
          {shield > 0 && <><b className="ward-time">{shield}</b><svg className="warded" viewBox="0 0 24 28" aria-hidden="true"><path d="M12 1c3 2.4 6 3.4 10 3.4 0 11-2 17.600-10 22.600C4 22 2 15.400 2 4.400 6 4.400 9 3.400 12 1z" /><path d="M7 13.500l4 4 6.500-8" /></svg></>}
          {Array.from({ length: Math.max(3, falls) }, (_, i) => i).map((i) => <Guard key={i} on={i < falls} />)}
        </div>
      </div>

      <button className="pause-btn" tabIndex={-1} aria-label="Pause" onPointerDown={(e) => e.preventDefault()} onClick={onPause}><i /><i /></button>
      <Combo />
      <Avalanche />
      <Yeti />
      <Bear />
      <Count />
      <Ranks coarse={coarse} />
      <Toasts />
      <Hint coarse={coarse} />
      {buddy && <Buddy coarse={coarse} />}
    </div>
  );
}
const ARC = 'M 23.6 96.4 A 51.5 51.5 0 1 1 96.4 96.4'; // from half past seven to half past four
const star = (x: number, y: number, r: number) => `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z`;

/** Coins come one at a time: pickups in quick succession add up in one tag beside the total. */
function Yen() {
  const coins = useStore(game, (s) => s.coins);
  const [gain, setGain] = useState(0);
  const was = useRef(coins);
  useEffect(() => {
    const got = coins - was.current;
    was.current = coins;
    setGain((g) => (got > 0 ? g + got : 0));
    const t = setTimeout(() => setGain(0), 1100);
    return () => clearTimeout(t);
  }, [coins]);
  return <p className="coins"><Icon name="coin" /><b><Num v={coins} /></b><span className="sr">yen</span>{gain > 0 && <em key={coins}>+{fmt(gain)}</em>}</p>;
}

const Guard = ({ on }: { on: boolean }) => (
  <svg className={on ? 'guard' : 'guard spent'} viewBox="0 0 24 28" aria-hidden="true">
    <path d="M12 25C5 19 1.5 14.8 1.5 9.8 1.5 6.3 4.1 4 7 4c2.1 0 4 1.2 5 3.2C13 5.2 14.9 4 17 4c2.9 0 5.5 2.3 5.5 5.8C22.5 14.8 19 19 12 25z" />
  </svg>
);

/** Before a race against friends: who is missing, then three, two, one. */
function Count() {
  const n = useStore(game, (s) => s.count);
  if (!n) return null;
  return <div className="count" role="status">{n < 0 ? <p>Waiting for friends<span lang="ja">友達を待っています</span></p> : <b key={n}>{n}</b>}</div>;
}

function Combo() {
  const combo = useStore(game, (s) => s.combo), time = useStore(game, (s) => s.comboTime);
  if (combo <= 1) return null;
  return (
    <div className="combo">
      <b key={combo}>×{combo}</b><span>Combo</span>
      <i><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, time))})` }} /></i>
    </div>
  );
}

function Avalanche() {
  const a = useStore(game, (s) => s.avalanche), storm = useStore(game, (s) => s.storm);
  if (a <= 0) return null;
  return (
    <div className={a > 0.6 ? 'aval close' : 'aval'} style={{ '--a': a } as React.CSSProperties}>
      <div className="aval-edge" />
      <div className="aval-meter" role="meter" aria-label={storm ? 'Snow storm proximity' : 'Avalanche proximity'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(a * 100)}>
        <span>{storm ? 'Snow storm' : 'Avalanche'}<span lang="ja">{storm ? '猛吹雪' : '雪崩'}</span></span><i><i style={{ transform: `scaleX(${a})` }} /></i>
      </div>
    </div>
  );
}

/** The time left to get past the Yeti or the Yuki-onna. */
function Yeti() {
  const left = useStore(game, (s) => s.yeti), who = useStore(game, (s) => s.onna) ? 'Yuki-onna' : 'Yeti';
  if (left <= 0) return null;
  return (
    <div className="aval">
      <div className={left < 0.35 ? 'aval-meter yeti late' : 'aval-meter yeti'} role="meter" aria-label={`Time left to overtake the ${who}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(left * 100)}>
        <span>Overtake the {who}<span lang="ja">追い抜け</span></span><i><i style={{ transform: `scaleX(${left})` }} /></i>
      </div>
    </div>
  );
}

/** One mark for each charge still to come. */
function Bear() {
  const left = useStore(game, (s) => s.bear), who = useStore(game, (s) => s.charger);
  if (!left) return null;
  return (
    <div className="aval">
      <div className="aval-meter bear" role="img" aria-label={`${left} charges to dodge`}><span>Dodge {who === 'huri' ? 'Huri' : `the ${who}`}<span lang="ja">かわせ</span></span>{Array.from({ length: LUNGES }, (_, i) => <em key={i} className={i < left ? 'on' : undefined} />)}</div>
    </div>
  );
}

/** Tricks fly in at the side in big type. News (challenges, avalanches) gets a banner along the top edge, on a phone in the free corner under the speedometer. */
function Toasts() {
  const toasts = useStore(game, (s) => s.toasts);
  const big = (t: Toast) => t.kind === 'challenge' || t.kind === 'avalanche' || t.kind === 'info';
  return (
    <div className="news" aria-live="polite">
      <ul className="calls">
        {toasts.filter((t) => !big(t)).slice(-3).map((t) => (
          <li key={t.id} className={t.kind}><span lang="ja">{t.jp}</span><b>{t.en}</b>{t.points ? <em>+{fmt(t.points)}</em> : null}</li>
        ))}
      </ul>
      <ul className="banners">
        {toasts.filter(big).slice(-2).map((t) => (
          <li key={t.id} className={t.kind}><b>{t.en}</b><span lang="ja">{t.kind === 'challenge' ? '挑戦達成' : t.jp}</span>{t.points ? <em><Icon name="coin" />+{fmt(t.points)}</em> : null}</li>
        ))}
      </ul>
    </div>
  );
}

/** Controls reminder for someone who has never finished a run. */
function Hint({ coarse }: { coarse: boolean }) {
  const [show, setShow] = useState(() => profile.get().runs === 0 && game.get().distance < 40);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 6000);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <p className="hint">
      {coarse
        ? <><span><ActIcon act="steer" />Drag on the left</span><span><ActIcon act="tuck" />Hold to go fast</span><span><ActIcon act="jump" />Hold, let go to fly</span></>
        : <><span><kbd>A</kbd><kbd>D</kbd> steer</span><span><kbd>W</kbd> tuck</span><span><kbd>S</kbd> brake</span><span><kbd>Space</kbd> jump</span><span><kbd>Shift</kbd> boost</span></>}
    </p>
  );
}
