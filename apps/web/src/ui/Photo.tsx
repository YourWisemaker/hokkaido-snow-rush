import { useRef, useState } from 'react';
import type { GameHandle } from '../game/engine';
import { clamp } from '@snow/sim/math';
import { Icon } from './icons';
import { Dialog, useKey } from './parts';

export function Photo({ handle }: { handle: GameHandle }) {
  const [hidden, setHidden] = useState(false);
  const [shot, setShot] = useState<{ url: string; santa: boolean } | null>(null);
  const [flash, setFlash] = useState(0);
  const [fov, setFov] = useState(() => handle.rig.photo.fov);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  // enterPhoto replaces rig.photo, so read it on every use.
  const zoom = (factor: number) => { const p = handle.rig.photo; p.dist = clamp(p.dist * factor, 2, 30); };
  const orbit = (dx: number, dy: number) => { const p = handle.rig.photo; p.yaw -= dx * 0.006; p.pitch = clamp(p.pitch + dy * 0.005, -0.35, 1.3); };
  const spread = () => { const [a, b] = [...points.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = 0;
  };
  const move = (e: React.PointerEvent) => {
    const was = points.current.get(e.pointerId);
    if (!was) return;
    const before = points.current.size === 2 ? spread() : 0;
    points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current += Math.abs(e.clientX - was.x) + Math.abs(e.clientY - was.y);
    if (before) zoom(before / Math.max(1, spread()));
    else if (points.current.size === 1) orbit(e.clientX - was.x, e.clientY - was.y);
  };
  const up = (e: React.PointerEvent) => {
    if (points.current.delete(e.pointerId) && hidden && moved.current < 6) setHidden(false);
  };
  const capture = async () => {
    const taken = await handle.api.capture();
    setFlash((n) => n + 1);
    setShot(taken);
  };
  useKey((e) => {
    if (shot) {
      if (e.key === 'Escape') { e.stopPropagation(); setShot(null); }
      return;
    }
    if (hidden) { e.stopPropagation(); e.preventDefault(); setHidden(false); return; }
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, 16], ArrowDown: [0, -16] };
    if ((e.target as Element).closest('input')) return;
    if (arrows[e.key]) orbit(...arrows[e.key]);
    else if (e.key === '+' || e.key === '=') zoom(0.9);
    else if (e.key === '-') zoom(1.1);
  }, true);

  return (
    <div className="photo">
      <div className="orbit" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => zoom(Math.exp(e.deltaY * 0.001))} />
      {!hidden && !shot && (
        <Dialog label="Photo mode" className="photo-bar">
          <p><b>Photo<span lang="ja">写真</span></b>Drag to orbit, scroll or pinch to zoom</p>
          <label>Lens
            <input type="range" min={20} max={90} value={fov} aria-label="Field of view"
              onChange={(e) => { const v = +e.target.value; handle.rig.photo.fov = v; setFov(v); }} />
            <output>{Math.round(fov)}°</output>
          </label>
          <div>
            <button className="quiet" onClick={handle.api.exitPhoto}>Back</button>
            <button className="shutter" data-autofocus aria-label="Take photo" onClick={capture}><i /></button>
            <button className="quiet" onClick={() => setHidden(true)}>Hide UI</button>
          </div>
        </Dialog>
      )}
      {!hidden && !shot && <div className="finder" aria-hidden="true"><i /><i /><i /><i /></div>}
      {flash > 0 && <div key={flash} className="flash" />}
      {shot && (
        <Dialog label="Your photo" className="shot">
          <img src={shot.url} alt="Your captured view of the slope" />
          {shot.santa && <p className="caught"><b>You caught Santa's sleigh!</b> <span lang="ja">サンタのソリを撮影！</span></p>}
          <p>Long-press or right-click the picture to save it if the button does nothing.</p>
          <div>
            <a className="cta" href={shot.url} download="hokkaido-snow-rush.png" data-autofocus><span className="cta-bg"><i /></span><span className="cta-text"><b>Save photo</b><span lang="ja">保存する</span></span><Icon name="next" /></a>
            <button className="quiet" onClick={() => setShot(null)}>Close</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
