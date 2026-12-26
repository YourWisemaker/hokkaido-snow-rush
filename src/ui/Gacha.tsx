import { useEffect, useMemo, useRef, useState } from 'react';
import { PITY, POOL, PULL_COST, RATES, REFUND, type PullCount, type Pulled } from '../config/gacha';
import type { GearItem, Rarity } from '../config/gear';
import { useStore } from '../core/store';
import { equip, poolComplete, profile, pull } from '../state/profile';
import { Showcase } from './Shop';
import { Yuki } from './Yuki';
import { Crystal, GearArt, Icon } from './icons';
import { hidesHat, isCalm, markSeen, rarity } from './meta';
import { Cta, Dialog, fmt, Grade, useKey } from './parts';
import { gachaTopic, pullTopic, streakAfter } from './yukiTalk';

const RARE: Rarity[] = ['ssr', 'sr', 'r'];
const NAME: Record<Rarity, string> = { ssr: 'Super super rare', sr: 'Super rare', r: 'Rare' };

let streak = 0; // pulls since something new, this visit

export function Gacha({ covered, last, onPulled, onStart, onFit }: { covered: boolean; last: Pulled[] | null; onPulled(p: Pulled[]): void; onStart(): void; onFit(g: GearItem): void }) {
  const p = useStore(profile, (x) => x), closed = poolComplete(p);
  useEffect(() => { markSeen(['gacha']); }, []);
  // A ten-pull ends on a busy list, so she comments on it back here. After one pull she already has.
  const cue = useMemo(() => ({ topic: last && last.length > 1 && streak < last.length ? pullTopic(last) : gachaTopic(profile.get(), streak) }), [last]);
  // pull() pays, draws and saves before anything moves on screen.
  const go = (n: PullCount) => { const got = pull(n); if (got) { streak = streakAfter(streak, got); onPulled(got); } };
  const strip = useRef<HTMLDivElement>(null), ssr = POOL.filter((g) => g.rarity === 'ssr');
  const browse = (dir: 1 | -1) => strip.current!.scrollBy({ left: dir * strip.current!.clientWidth, behavior: isCalm() ? 'auto' : 'smooth' });
  const short = (n: PullCount) => Math.max(0, PULL_COST[n] - p.coins);
  return (
    <div className="gacha">
      <section className="feature" aria-label="Featured SSR outfits">
        <div className="stars-on" ref={strip}>
          {ssr.map((g, i) => (
            <button key={g.id} onClick={() => onFit(g)} aria-label={`Try on ${g.nameEn}, SSR, ${p.owned.includes(g.id) ? 'owned' : 'not owned'}`} className={`feat ${p.owned.includes(g.id) ? 'have' : ''}`} style={{ '--i': i } as React.CSSProperties}>
              <Crystal /><GearArt g={g} />
              <span className="feat-name"><Grade g={g} /><b>{g.nameEn}</b><span lang="ja">{g.nameJp}</span>{p.owned.includes(g.id) && <em className="have-tag"><Icon name="check" />Owned</em>}</span>
            </button>
          ))}
        </div>
        {ssr.length > 3 && <p className="browse"><button onClick={() => browse(-1)} aria-label="Previous SSR outfits"><Icon name="prev" /></button><span>{ssr.length} SSR outfits</span><button onClick={() => browse(1)} aria-label="More SSR outfits"><Icon name="next" /></button></p>}
      </section>

      {!covered && <Yuki cue={cue} place="gacha" chatty />}
      <section className="lineup" aria-label="Every outfit in the gacha">
        <p className="lead">{POOL.length} outfits. Looks only, they do not change how you ski. Pick any outfit to try it on.</p>
        {RARE.map((r) => {
          const all = POOL.filter((g) => g.rarity === r);
          return (
            <div key={r}>
              <h3><em className={`grade g-${r}`}>{r}</em>{all.filter((g) => p.owned.includes(g.id)).length} / {all.length} owned</h3>
              <ul>{all.map((g) => {
                const have = p.owned.includes(g.id);
                return <li key={g.id}><button className={`mini r${rarity(g)}`} onClick={() => onFit(g)}><span className="sr">Try on </span><GearArt g={g} /><span>{g.nameEn}</span>{have ? <Icon name="check" /> : null}<span className="sr">{have ? ', owned' : ', not owned'}</span></button></li>;
              })}</ul>
            </div>
          );
        })}
      </section>

      <section className="draw" aria-label="Pull">
        <h3>Outfit gacha<span lang="ja">衣装ガチャ</span></h3>
        <table className="odds">
          <caption className="sr">Chances for each pull</caption>
          <thead><tr><th>Rarity</th><th>Chance per pull</th><th>Duplicate pays back</th></tr></thead>
          <tbody>{RARE.map((r) => <tr key={r}><td><em className={`grade g-${r}`}>{r}</em><span className="sr">{NAME[r]}</span></td><td>{RATES[r]} %</td><td>¥{fmt(REFUND[r])}</td></tr>)}</tbody>
        </table>
        {closed ? <p className="closed"><b>Collection complete</b>You own every outfit, so the gacha is closed. Nicely done.</p> : (
          <>
            <p className="pity"><span>SSR guaranteed within <b>{PITY - p.pity}</b> {PITY - p.pity === 1 ? 'pull' : 'pulls'}</span><span className="meter"><i style={{ transform: `scaleX(${p.pity / PITY})` }} /></span></p>
            <p className="pledge">10 pulls always hold at least one SR or better.</p>
            <div className="pulls">
              {([1, 10] as const).map((n) => (
                <div key={n}>
                  <Cta en={n === 1 ? '1 pull' : '10 pulls'} jp={n === 1 ? '1回引く' : '10回引く'} className={short(n) ? 'off' : n === 1 ? 'alt' : ''} aria-disabled={short(n) > 0} onClick={() => go(n)} price={PULL_COST[n]} />
                  <p>{short(n) > 0 && <strong>¥{fmt(short(n))} short</strong>}</p>
                </div>
              ))}
            </div>
            {short(10) > 0 && <p className="earn"><span>Yen comes from skiing.</span><button className="quiet" onClick={onStart}>Start a run</button></p>}
          </>
        )}
      </section>
    </div>
  );
}

const FALL = 2600;
/** Plays back a pull that is already paid and saved. Step 0 is the snowfall, 1..n the outfits, n + 1 the list. */
export function PullShow({ pulled, onFit, onClose }: { pulled: Pulled[]; onFit(g: GearItem): void; onClose(): void }) {
  const n = pulled.length, last = n === 1 ? 1 : n + 1;
  const [step, setStep] = useState(() => (isCalm() ? last : 0));
  const root = useRef<HTMLDivElement>(null);
  const [reaction] = useState(() => ({ topic: pullTopic(pulled) }));
  const next = () => setStep((s) => Math.min(last, s + 1));
  useEffect(() => {
    // Each step swaps the buttons, so hand the focus on.
    root.current!.querySelector<HTMLElement>('[data-next]')?.focus();
    if (step) return;
    const t = setTimeout(next, FALL);
    return () => clearTimeout(t);
  }, [step]);
  useKey((e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (step < last) setStep(last); else onClose();
  }, true);
  const best = RARE.find((r) => pulled.some((p) => p.item.rarity === r))!;
  const one = pulled[Math.min(step, n) - 1];
  const wear = (g: GearItem) => { equip(g.id); onClose(); onFit(g); };
  return (
    <Dialog label="Gacha result" className={`playback ${step === 0 ? `falling b-${best}` : step <= n ? 'single' : 'list'}`}>
      <div ref={root} className="playback-in" onClick={step < last ? next : undefined}>
        {step === 0 && (
          <>
            <div className="hills" aria-hidden="true"><i /><i /></div>
            <div className="beam" aria-hidden="true" />
            {pulled.map((p, i) => <span key={i} className={`drop g-${p.item.rarity}`} aria-hidden="true" style={{ '--x': n === 1 ? 0 : i * 8 - 36, '--t': `${n === 1 ? 150 : i * 90}ms` } as React.CSSProperties}><i /></span>)}
            <div className="puff" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--a': `${i * 10 - 85}deg`, '--r': `${18 + ((i * 7) % 5) * 5}vmin` } as React.CSSProperties} />)}</div>
            <button className="tap-on" data-next>Tap to open<span lang="ja">タップで開ける</span></button>
          </>
        )}
        {one && step <= n && (
          <div key={step} className="one" aria-live="polite">
            <Showcase g={one.item} en={one.isNew ? 'New outfit' : 'Already owned'} jp={one.isNew ? '新しい衣装' : '獲得済み'} />
            <p className="back-pay">{one.isNew ? '' : <><Icon name="coin" />+{fmt(one.refund)} back</>}</p>
            <div className="reveal-acts">
              {step < last ? <Cta en="Next" jp={`${step} / ${n}`} data-next className="alt" />
                : one.isNew ? <><button className="quiet" onClick={onClose}>Later</button><Cta en="Wear it now" jp="着る" data-next onClick={() => wear(one.item)} /></>
                : <Cta en="Done" jp="閉じる" data-next className="alt" onClick={onClose} />}
            </div>
          </div>
        )}
        {step > n && <Haul pulled={pulled} onFit={onFit} onClose={onClose} />}
      </div>
      {n === 1 && step === 1 && <Yuki cue={reaction} place="pull" />}
      {step < last && <button className="quiet skip" onClick={() => setStep(last)}>Skip<span lang="ja">スキップ</span></button>}
    </Dialog>
  );
}

function Haul({ pulled, onFit, onClose }: { pulled: Pulled[]; onFit(g: GearItem): void; onClose(): void }) {
  const worn = useStore(profile, (p) => p.equipped.outfit);
  const back = pulled.reduce((sum, p) => sum + p.refund, 0);
  return (
    <>
      <h3>{pulled.length} pulls<span lang="ja">結果</span></h3>
      <ul className="tiles">
        {pulled.map(({ item, isNew, refund }, i) => (
          <li key={i} className={`tile r${rarity(item)} t-${item.rarity}`} style={{ '--i': i } as React.CSSProperties}>
            <GearArt g={item} /><Grade g={item} /><b>{item.nameEn}</b>
            {isNew ? <em className="tag">New</em> : <span className="tile-back"><Icon name="coin" />+{fmt(refund)}</span>}
            {isNew && <button className="wear" aria-disabled={worn === item.id} onClick={() => { if (worn !== item.id) { equip(item.id); onFit(item); } }} aria-label={worn === item.id ? `Wearing ${item.nameEn}` : `Wear ${item.nameEn}`}>{worn === item.id ? 'Wearing' : 'Wear'}</button>}
          </li>
        ))}
      </ul>
      <p className="back-pay">{back > 0 && <><Icon name="coin" />+{fmt(back)} back for duplicates</>}</p>
      <Cta en="Done" jp="閉じる" data-next onClick={onClose} />
    </>
  );
}

/** Clears the screen down to the skier, wearing the outfit. Looking does not equip or save it. */
export function Fitting({ g, onTry, onClose }: { g: GearItem; onTry(id?: string): void; onClose(): void }) {
  const p = useStore(profile, (x) => x), owned = p.owned.includes(g.id), on = p.equipped.outfit === g.id;
  useEffect(() => { onTry(g.id); return () => onTry(); }, [g]);
  return (
    <Dialog label={`${g.nameEn} on your skier`} className="fitting">
      <div className="fit-card">
        <p className="fit-state">{on ? 'Wearing' : 'Trying on'}<span lang="ja">{on ? '着用中' : '試着中'}</span></p>
        <h3>{g.nameEn}<span lang="ja">{g.nameJp}</span></h3>
        <Grade g={g} />
        <p>{on ? 'Saved. This is your outfit now.' : owned ? 'You own this one.' : 'Not in your collection yet.'}{hidesHat(g) && ' Takes the place of your hat.'}</p>
        <div className="fit-acts">
          {owned && !on && <Cta en="Wear it now" jp="着る" onClick={() => equip(g.id)} />}
          <Cta en={on ? 'Done' : 'Back'} jp={on ? '閉じる' : '戻る'} data-autofocus className="alt" onClick={onClose} />
        </div>
      </div>
    </Dialog>
  );
}
