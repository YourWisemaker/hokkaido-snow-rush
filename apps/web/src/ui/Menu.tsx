import { useEffect, useRef, useState } from 'react';
import { CHALLENGES } from '../config/challenges';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import { chat } from '../net/chat';
import { hasOnline } from '../net/server';
import { profile } from '../state/profile';
import { PANELS, type PanelId } from './Panels';
import { ART, LocFacts } from './Places';
import { Setup } from './Race';
import { Yuki } from './Yuki';
import { Icon, type IconName } from './icons';
import { levelOf, news, ui } from './meta';
import { Cta, fmt, useKey } from './parts';
import { homeTopic, type Cue } from './yukiTalk';

let greeted = false; // once per visit

interface Props { picked: LocationId; onStart(): void; onPhoto(): void; panel: PanelId | null; onPanel(p: PanelId): void }

export function Menu({ picked, onStart, onPhoto, panel, onPanel }: Props) {
  const p = useStore(profile, (x) => x);
  const seen = useStore(ui, (s) => s.seen);
  const mail = useStore(chat, (c) => c.unread.length > 0);
  const root = useRef<HTMLElement>(null);
  const [cue, setCue] = useState<Cue>(() => ({ topic: homeTopic(p.runs, greeted, picked, new Date().getHours()) }));
  useEffect(() => { greeted = true; }, []);
  const shown = useRef(picked);
  useEffect(() => { if (shown.current !== picked) { shown.current = picked; setCue({ topic: picked }); } else if (panel) setCue({ topic: homeTopic(p.runs, true, picked, new Date().getHours()) }); }, [picked, panel]);

  useEffect(() => { root.current!.querySelector<HTMLElement>('.cta')!.focus(); }, []);
  // A panel that opened from another panel has nothing to hand the focus back to.
  useEffect(() => { if (!panel && document.activeElement === document.body) root.current!.querySelector<HTMLElement>('.cta')!.focus(); }, [panel]);
  useKey((e) => {
    if (e.key !== 'Enter' || e.repeat || panel || (e.target as Element).closest('button, a')) return;
    e.preventDefault();
    onStart();
  });

  const here = LOCATIONS[picked], lv = levelOf(p);
  const dot = (id: PanelId) => (id === 'friends' ? mail : id === 'gacha' ? !seen.includes(id) : (id === 'shop' || id === 'challenges') && news[id](p).some((x) => !seen.includes(x)));
  // The unfinished challenge closest to its goal.
  const next = CHALLENGES.filter((c) => !p.challenges[c.id]?.done).map((c) => ({ c, best: p.challenges[c.id]?.best ?? 0 })).sort((a, b) => b.best / b.c.goal - a.best / a.c.goal)[0];
  const tile = (id: PanelId & IconName, big = false) => { const m = PANELS.find((x) => x.id === id)!; return (
    <li key={id}><button onClick={() => onPanel(id)}>{big && <i className="emblem"><Icon name={id} /></i>}<Icon name={id} /><b>{m.en}</b><span lang="ja" aria-hidden="true">{m.jp}</span>{dot(id) && <em className="dot"><span className="sr">New</span></em>}</button></li>
  ); };
  return (
    <main ref={root} className="home" hidden={!!panel}>
      <h1 className="sr">Hokkaido Snow Rush</h1>
      <header className="top">
        <button className="player" onClick={() => onPanel('records')} aria-label={`${p.name}, level ${lv.level}, ${lv.en}. Open records`}>
          <span className="lv"><small>Lv</small><b>{lv.level}</b></span>
          <span className="who"><b>{p.name}</b><small>{lv.en}<span lang="ja">{lv.jp}</span></small><i className="exp"><i style={{ transform: `scaleX(${lv.into / lv.need})` }} /></i></span>
        </button>
        <nav aria-label="More">
          <ul className="more">
            {tile('records')}
            <li><button onClick={onPhoto}><Icon name="photo" /><b>Photo</b><span lang="ja" aria-hidden="true">写真</span></button></li>
            {tile('help')}{tile('settings')}
          </ul>
        </nav>
        <p className="yen"><Icon name="coin" /><span className="sr">Yen</span><b>{fmt(p.coins)}</b></p>
      </header>

      {!panel && <Yuki cue={cue} place="home" chatty><button className="ask-btn" onClick={() => onPanel('ask')}>Ask Yuki<span lang="ja">ユキに聞く</span></button></Yuki>}

      <nav aria-label="Menu" className="goods">
        <button className="aim" onClick={() => onPanel('challenges')}>
          <Icon name="challenges" />
          <span className="aim-what"><b>{next ? next.c.nameEn : 'All challenges done'}</b><small>Challenges<span lang="ja">挑戦</span></small></span>
          {next && <span className="aim-pay"><Icon name="coin" /><span className="sr">Pays </span>{fmt(next.c.coins)}</span>}
          {next && <small className="aim-far">{fmt(next.best)} / {fmt(next.c.goal)}</small>}
          <span className="meter"><i style={{ transform: `scaleX(${next ? next.best / next.c.goal : 1})` }} /></span>
          {dot('challenges') && <em className="dot"><span className="sr">New</span></em>}
        </button>
        <ul className="side">{tile('gacha', true)}{tile('shop', true)}{hasOnline && tile('friends', true)}</ul>
      </nav>

      <section className="depart" aria-label="Next run">
        <button className="dest" onClick={() => onPanel('places')}>
          <span key={picked} className="dest-art" style={{ backgroundImage: `url(${ART[picked]})` }} />
          {/* Every name fills the column, whatever its length */}
          <svg className="dest-word" viewBox={`0 0 368 ${Math.round(462 / picked.length)}`} aria-hidden="true"><text x="-4" y={Math.round(455 / picked.length)} fontSize={630 / picked.length} textLength="360" lengthAdjust="spacingAndGlyphs">{picked.toUpperCase()}</text></svg>
          <span className="dest-name"><b>{here.nameEn}</b><span lang="ja">{here.nameJp}</span></span>
          <LocFacts id={picked} />
          <span className="dest-go">Change<span lang="ja">変更</span><small>{LOCATION_IDS.indexOf(picked) + 1}/{LOCATION_IDS.length}</small><Icon name="next" /></span>
        </button>
        <Setup />
        <Cta en="Start run" jp="滑走開始" kbd="Enter" onClick={onStart} />
      </section>
    </main>
  );
}
