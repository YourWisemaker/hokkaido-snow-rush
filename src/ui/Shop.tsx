import { useEffect, useRef, useState } from 'react';
import { CHALLENGES } from '../config/challenges';
import { forSale, GEAR, gearById, type GearItem, type GearSlot } from '../config/gear';
import type { Topic } from '../config/yukiLines';
import { useStore } from '../core/store';
import { buy, equip, profile } from '../state/profile';
import { Yuki } from './Yuki';
import { Crystal, GearArt, Icon } from './icons';
import { hidesHat, markSeen, news, rarity } from './meta';
import { Cta, Dialog, fmt, Tabs, Tier, TIERS } from './parts';
import type { Cue } from './yukiTalk';

const SLOTS: { id: GearSlot; en: string; jp: string }[] = [
  { id: 'skis', en: 'Skis', jp: '板' }, { id: 'outfit', en: 'Outfit', jp: 'ウェア' }, { id: 'goggles', en: 'Goggles', jp: 'ゴーグル' }, { id: 'hat', en: 'Hat', jp: '帽子' },
];
const STATS = [['speed', 'Speed'], ['grip', 'Grip'], ['float', 'Float'], ['pop', 'Pop']] as const;
const MOST = 180; // percent of the rental ski at the end of a stat bar

interface Props { covered: boolean; onBought(g: GearItem): void; onGo(p: 'gacha'): void; onTry(id?: string): void }
export function Shop({ covered, onBought, onGo, onTry }: Props) {
  const p = useStore(profile, (x) => x);
  const [slot, setSlot] = useState<GearSlot>('skis');
  const [id, setId] = useState(p.equipped.skis);
  useEffect(() => { markSeen(news.shop(p)); }, [p]);
  // The skier beside the shop wears whatever is selected. Nothing is equipped or saved by looking.
  useEffect(() => { onTry(id); }, [id]);
  useEffect(() => () => onTry(), []);
  const [cue, setCue] = useState<Cue>({ topic: 'shop' }), before = useRef(p);
  useEffect(() => {
    const was = before.current;
    before.current = p;
    if (p.equipped !== was.equipped) setCue({ topic: 'equipped' }); else if (p.owned.length > was.owned.length) setCue({ topic: 'bought' });
  }, [p]);
  const choose = (g: GearItem) => { setId(g.id); if (g.slot === 'skis') setCue({ topic: g.id as Topic }); };
  const items = GEAR.filter((g) => g.slot === slot).sort((a, b) => rarity(a) - rarity(b) || a.price - b.price), sel = gearById(id)!;
  return (
    <div className="shop">
      {!covered && <Yuki cue={cue} place="shop" chatty />}
      <div className="shop-list">
        <Tabs label="Gear" items={SLOTS} value={slot} onChange={(s) => { setSlot(s); setId(p.equipped[s]); }} />
        <fieldset className="cards" key={slot}>
          <legend className="sr">Items</legend>
          {items.map((g, i) => {
            const owned = p.owned.includes(g.id), on = p.equipped[slot] === g.id, gacha = !forSale(g) && !g.challenge;
            return (
              <label key={g.id} className={`card r${rarity(g)}${!owned && g.challenge ? ' locked' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                <input type="radio" name="item" checked={id === g.id} onChange={() => choose(g)} aria-label={`${g.nameEn}, ${TIERS[g.rarity ?? 'common']}, ${on ? 'equipped' : owned ? 'owned' : g.challenge ? 'locked' : gacha ? 'gacha only' : `${fmt(g.price)} yen`}`} />
                <span className="card-art"><GearArt g={g} /></span>
                <Tier r={g.rarity} />
                <b>{g.nameEn}<span lang="ja">{g.nameJp}</span></b>
                <span className="card-foot">{on ? <em className="on"><Icon name="check" />Equipped</em> : owned ? <em>Owned</em> : g.challenge ? <><Icon name="lock" />Reward</> : gacha ? <><Icon name="gacha" />Gacha only</> : <><Icon name="coin" />{fmt(g.price)}</>}</span>
              </label>
            );
          })}
        </fieldset>
      </div>
      <Detail key={slot} g={sel} onBought={onBought} onGo={onGo} />
    </div>
  );
}

function Detail({ g, onBought, onGo }: Omit<Props, 'onTry' | 'covered'> & { g: GearItem }) {
  const p = useStore(profile, (x) => x);
  const owned = p.owned.includes(g.id), on = p.equipped[g.slot] === g.id, worn = gearById(p.equipped[g.slot])!;
  const lock = !owned && g.challenge ? CHALLENGES.find((c) => c.id === g.challenge) : undefined;
  const gacha = !owned && !lock && !forSale(g);
  const short = owned || lock || gacha ? 0 : Math.max(0, g.price - p.coins);
  // One button whose label changes, so keyboard focus survives buying and equipping.
  const [en, jp] = on ? ['Equipped', '装備中'] : owned ? ['Equip', '装備する'] : lock ? ['Locked', '未解放'] : gacha ? ['Go to gacha', 'ガチャへ'] : ['Buy', '購入する'];
  const off = on || !!lock || short > 0;
  const act = () => { if (off) return; if (owned) equip(g.id); else if (gacha) onGo('gacha'); else if (buy(g.id)) onBought(g); };
  return (
    <section className={`detail r${rarity(g)}`} aria-label={g.nameEn}>
      <div className="detail-art" key={g.id}><Crystal /><GearArt g={g} /></div>
      <h3>{g.nameEn}<span lang="ja">{g.nameJp}</span></h3>
      <Tier r={g.rarity} />
      {g.stats ? (
        <dl className="stats">
          {STATS.map(([k, name]) => {
            const v = Math.round(g.stats![k] * 100), was = Math.round(worn.stats![k] * 100), d = v - was;
            return (
              <div key={k}>
                <dt>{name}</dt>
                <dd>
                  <span className={d < 0 ? 'bar down' : 'bar'}><i className="to" style={{ transform: `scaleX(${Math.max(v, was) / MOST})` }} /><i className="base" style={{ transform: `scaleX(${Math.min(v, was) / MOST})` }} /></span>
                  <b>{v}</b><small className={d > 0 ? 'up' : d < 0 ? 'down' : undefined}>{d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : '='}<span className="sr"> against the equipped skis</span></small>
                </dd>
              </div>
            );
          })}
        </dl>
      ) : <p className="note">Changes your look only.{hidesHat(g) && ' Takes the place of your hat.'}</p>}
      <div className="deal" aria-live="polite">
        {lock ? <><Icon name="lock" /><div>Finish the challenge: {lock.nameEn}<span lang="ja">{lock.nameJp}</span></div></> : owned ? null : gacha ? <><Icon name="gacha" />Gacha only, not for sale</> : <><Icon name="coin" /><b>{fmt(g.price)}</b>{short > 0 && <span>¥{fmt(short)} short</span>}</>}
      </div>
      <Cta en={en} jp={jp} className={off ? 'off' : owned || gacha ? 'alt' : ''} aria-disabled={off} onClick={act} />
    </section>
  );
}

/** Rays, burst and card for one item. Used by the shop after a purchase and by the gacha. */
export function Showcase({ g, en, jp }: { g: GearItem; en: string; jp: string }) {
  return (
    <div className={`showcase r${rarity(g)} t-${g.rarity ?? 'none'}`}>
      <div className="rays" aria-hidden="true"><i /><i /></div>
      <div className="burst" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--a': `${i * 15 + (i % 3) * 5}deg`, '--r': `${34 + ((i * 7) % 5) * 6}vmin`, '--t': `${(i % 4) * 60}ms` } as React.CSSProperties} />)}</div>
      <p className="reveal-tag"><b>{en}</b><span lang="ja">{jp}</span></p>
      <div className="reveal-card"><Crystal /><GearArt g={g} /></div>
      <h3>{g.nameEn}<span lang="ja">{g.nameJp}</span></h3>
      <Tier r={g.rarity} />
    </div>
  );
}

export function Reveal({ g, onClose }: { g: GearItem; onClose(): void }) {
  return (
    <Dialog label={`${g.nameEn} bought`} className="reveal">
      <Showcase g={g} en="New gear" jp="入手" />
      <div className="reveal-acts">
        <button className="quiet" onClick={onClose}>Later</button>
        <Cta en="Equip now" jp="装備する" data-autofocus onClick={() => { equip(g.id); onClose(); }} />
      </div>
    </Dialog>
  );
}
