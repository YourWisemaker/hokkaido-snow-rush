import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LocationId } from '../contracts';
import { useStore } from '../core/store';
import type { GameHandle } from '../game/engine';
import { hangUp, listen } from '../net/chat';
import { guessRegion, online, sync } from '../net/online';
import { cameBack, login } from '../net/google';
import { connect, invited, leave, room } from '../net/room';
import { game } from '../state/game';
import { isOpen, profile } from '../state/profile';
import { Hud } from './Hud';
import { Invited } from './Invited';
import { Menu } from './Menu';
import { Panel, type PanelId } from './Panels';
import { Photo } from './Photo';
import { Leave, Pause, Results } from './Screens';
import { Boot, Title, Wipe, type Cover } from './Title';
import { Touch } from './Touch';
import { isCalm, ui } from './meta';
import { padMenu } from './padMenu';
import { useCoarse, useKey } from './parts';

/** How the camera films the skier. In the shop they share the space with Yuki, so they are smaller, and smaller still above an upright phone's sheet. */
const CLOSE = { dist: 5.2, fov: 32 };
/** Beside the records the skier stands in the middle of what the panel leaves free. side, up: metres the camera looks past them. */
const besideRecords = () => (matchMedia('(max-aspect-ratio:4/5)').matches ? { dist: 10, fov: 34, side: 0, up: -2 } : { ...CLOSE, side: 0.8 * innerWidth / innerHeight, up: 0 });
const shopCam = () => (matchMedia('(max-aspect-ratio:4/5)').matches ? { dist: 8, fov: 63 } : matchMedia('(max-height:500px)').matches ? CLOSE : { dist: 6.5, fov: 43 });

const doneIds = () => new Set(Object.entries(profile.get().challenges).filter(([, c]) => c.done).map(([id]) => id));

/** The engine and its models load beside each other while the loading screen is already up. */
const engine = Promise.all([import('../game/engine'), import('../render/baked')]).then(([e]) => e);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [handle, setHandle] = useState<GameHandle | null>(null);
  const [broken, setBroken] = useState(false);
  const [titled, setTitled] = useState(false); // the title screen shows once per visit
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [picked, setPicked] = useState<LocationId>(game.get().loc);
  const [cover, setCover] = useState<Cover | null>(null);
  const before = useRef(doneIds());
  const photoFromHome = useRef(false);
  const opening = useRef<PanelId | null>(null); // a panel to open once the next screen is up
  const screen = useStore(game, (s) => s.screen);
  const ready = useStore(game, (s) => s.ready);
  const failed = useStore(game, (s) => s.failed) || broken;
  const leaving = useStore(game, (s) => s.leaving);
  const call = useStore(room, (s) => s.call), inRoom = useStore(room, (s) => s.stage === 'in'), at = useStore(room, (s) => s.loc), players = useStore(room, (s) => s.players);
  const calm = useStore(ui, (s) => s.calm);
  const coarse = useCoarse();

  useEffect(() => {
    let h: GameHandle | undefined, gone = false;
    // createGame blocks while it builds the world, so let the loading screen paint first.
    const painted = new Promise((done) => requestAnimationFrame(() => setTimeout(done, 30)));
    Promise.all([engine, painted]).then(([{ createGame }]) => { if (!gone) { h = createGame(canvas.current!); setHandle(h); } })
      .catch((e) => { console.warn('Could not start the game', e); setBroken(true); });
    const noZoom = (e: Event) => e.preventDefault(); // iOS ignores the viewport limit for pinch
    document.addEventListener('gesturestart', noZoom);
    return () => { gone = true; h?.dispose(); document.removeEventListener('gesturestart', noZoom); };
  }, []);

  const api = ready ? handle?.api : undefined;
  useLayoutEffect(() => {
    setPanel(opening.current);
    opening.current = null;
    if (screen !== 'menu') setTitled(true);
    // Photo mode only exists inside a run, so home opens one and leaves it again on the way out.
    if (screen === 'paused' && photoFromHome.current) api?.toMenu();
    if (screen !== 'photo') photoFromHome.current = false;
    // A focused button would fire again on Space during the run.
    if (screen === 'playing') (document.activeElement as HTMLElement | null)?.blur();
  }, [screen, api]);
  useEffect(() => { void guessRegion(); void sync(); }, []);
  const token = useStore(online, (o) => o.token);
  useEffect(() => { void listen(); return hangUp; }, [token]);
  useEffect(() => { document.documentElement.classList.toggle('calm', calm); }, [calm]);
  // Screens move the focus themselves, and the browser would ring that button even for a mouse. Only a key brings the ring back.
  useEffect(() => {
    const mark = (e: Event) => document.documentElement.classList.toggle('pointer', e.type === 'pointerdown');
    addEventListener('pointerdown', mark, true); addEventListener('keydown', mark, true);
    return () => { removeEventListener('pointerdown', mark, true); removeEventListener('keydown', mark, true); };
  }, []);
  useEffect(padMenu, []);
  // Holding Enter must not press the button on the next screen.
  useKey((e) => { if (e.key === 'Enter' && (e.repeat || cover)) { e.preventDefault(); e.stopPropagation(); } }, true);

  /** Building a world blocks for a moment: hide it behind a wipe. */
  const under = (go: () => void, loc?: LocationId) => { if (cover) return; if (isCalm()) go(); else setCover({ go, loc }); };
  const begin = (run: () => void, loc: LocationId) => under(() => { before.current = doneIds(); run(); }, loc);
  const photo = () => under(() => { api!.start(picked, { finish: false, rivals: 0 }); api!.pause(); api!.enterPhoto(); photoFromHome.current = true; }, picked);
  // The host started. Whatever wipe is on screen finishes first.
  useEffect(() => { if (call && api && !cover) begin(() => api.race(call), call.loc); }, [call, api, cover]);
  // In a room its people stand on its mountain. A new mountain is built behind the wipe, a new friend just walks in.
  const lobby = inRoom && panel === 'friends' && screen === 'menu' && !call;
  useEffect(() => {
    if (!api || cover || screen !== 'menu' || call) return;
    const { stands, loc } = game.get();
    if (lobby && !(stands.length && loc === at)) under(() => api.lobby(true), at); else api.lobby(lobby);
  }, [api, cover, lobby, at, players]);
  // The picker shows pictures. The mountain itself is built once, on the way out.
  const close = () => {
    if (panel === 'friends') { const inside = room.get().stage === 'in'; leave(); if (inside) return; } // out of the room first, then out of Multiplayer
    if (!isOpen(profile.get(), picked)) { setPicked(game.get().loc); setPanel(null); return; }
    if (screen === 'menu' && picked !== game.get().loc) under(() => { api!.preview(picked); setPanel(null); }, picked);
    else setPanel(null);
  };
  const friendly = () => !!game.get().result?.race?.friends;
  const toPanel = (id: PanelId) => under(() => { opening.current = id; api!.toMenu(); });
  const goHome = () => { if (!friendly()) { api!.toMenu(); return; } leave(); under(() => api!.preview(picked), picked); };
  // The engine shows the gear on the skier without saving it and films them with the photo camera, which turns slowly here.
  const turn = useRef(0);
  const tryOn = useCallback((id?: string) => {
    cancelAnimationFrame(turn.current);
    api?.tryOn(id);
    if (!id || !handle) return;
    const from = performance.now(), calm = isCalm();
    const { side, up, ...cam } = { side: 0, up: 0, ...(panel === 'shop' ? shopCam() : panel === 'records' ? besideRecords() : CLOSE) };
    handle.rig.photo = { yaw: 2.5, pitch: 0.1, aim: { x: 0, y: up, z: 0 }, ...cam };
    const spin = (now: number) => { const { photo } = handle.rig, yaw = photo.yaw = 2.5 + (now - from) / 2600; photo.aim = { x: Math.cos(yaw) * side, y: up, z: -Math.sin(yaw) * side }; turn.current = requestAnimationFrame(spin); };
    if (!calm) turn.current = requestAnimationFrame(spin);
  }, [api, handle, panel]);
  // The menu canvas is wider than an upright phone (see .scene.menu), so the engine has to measure it again.
  useLayoutEffect(() => { dispatchEvent(new Event('resize')); }, [screen === 'menu', lobby]);
  const home = screen === 'menu' && titled, back = useStore(login, (l) => l.token !== undefined);
  useEffect(() => { if (home && back) setPanel('settings'); }, [home, back]); // the account there takes the login
  const pose = lobby ? ' stand' : screen !== 'menu' ? '' : ' menu' + (!home ? '' : panel === 'shop' ? ' aside' : panel ? '' : ' show');
  return (
    <>
      <canvas ref={canvas} className={`scene${pose}`} aria-label="Ski slope" />
      {!api && <Boot failed={failed} />}
      {api && screen === 'menu' && !titled && <Title onDone={() => under(() => { setTitled(true); if (cameBack) setPanel('settings'); else if (invited) setPanel('friends'); })} />}
      {api && home && <Menu picked={picked} onStart={() => begin(() => api.start(picked), picked)} onPhoto={photo} panel={panel} onPanel={setPanel} />}
      {api && screen === 'playing' && <Hud coarse={coarse} onPause={api.pause} />}
      {api && screen === 'playing' && coarse && <Touch input={api.touch} />}
      {api && screen === 'paused' && <Pause api={api} panel={panel} onPanel={setPanel} onRestart={() => begin(api.restart, game.get().loc)} />}
      {api && screen === 'over' && <Results onGacha={() => toPanel('gacha')} before={before.current} onHome={goHome} onNext={() => (friendly() ? toPanel('friends') : begin(api.restart, game.get().loc))} />}
      {api && screen === 'playing' && leaving && <Leave api={api} />}
      {api && handle && screen === 'photo' && <Photo handle={handle} />}
      {panel && (home || screen === 'paused') && (
        <Panel key={panel} id={panel} inRun={screen === 'paused'} picked={picked} onPick={setPicked} onStart={() => begin(() => api!.start(picked), picked)} onGo={setPanel} onTry={tryOn} onClose={close} />
      )}
      {api && titled && !inRoom && <Invited menu={home} onJoin={(code) => { setPanel('friends'); void connect({ code }); }} />}
      {cover && <Wipe cover={cover} onDone={() => setCover(null)} />}
    </>
  );
}
