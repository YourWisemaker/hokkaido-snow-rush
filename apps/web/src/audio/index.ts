import type { AudioEngine, FrameCtx, GameEvents } from '../contracts';
import type { Emitter } from '@snow/sim/events';
import { Rig } from './rig';
import { setDice } from './dice';
import { setVoice } from './voice';

const EVENTS = ['jump', 'takeoff', 'land', 'trick', 'coin', 'nearMiss', 'crash', 'respawn', 'shortcut', 'avalancheStart', 'avalancheEnd', 'boost', 'challenge', 'pickup', 'shieldEnd', 'blockLand', 'thunder', 'yetiStart', 'yetiEnd', 'bearRoar', 'bearEnd', 'snowmenEnd', 'santaStart', 'finish'] as const satisfies (keyof GameEvents)[];
const GESTURES = ['pointerdown', 'keydown'] as const;

export function createAudio(events: Emitter<GameEvents>): AudioEngine {
  const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext;
  let ac: AudioContext | null = null, rig: Rig | null = null;
  let music = 0.6, sfx = 0.8;
  setVoice((word) => rig?.say(word));
  setDice((s) => rig?.dice(s));
  // Events fire inside the sim step. They are held until update() knows which screen they belong to,
  // so the menu's demo skier stays silent.
  const queue: [keyof GameEvents, GameEvents[keyof GameEvents]][] = [];
  const offs = EVENTS.map((name) => events.on(name, (p) => { if (rig && queue.length < 32) queue.push([name, p]); }));

  const resume = () => { if (ac && ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); };
  const unlock = () => {
    if (!Ctor) return;
    if (!ac) {
      try {
        ac = new Ctor({ latencyHint: 'interactive' });
        rig = new Rig(ac, music, sfx);
      } catch { ac?.close().catch(() => {}); ac = null; rig = null; return; } // no sound device: play on silently
    }
    resume();
  };
  const visibility = () => { if (document.hidden) ac?.suspend().catch(() => {}); else resume(); };
  if (Ctor) {
    // The menu should have music too, and browsers only allow it after a gesture.
    for (const g of GESTURES) window.addEventListener(g, unlock);
    document.addEventListener('visibilitychange', visibility);
  }

  return {
    unlock,
    setVolumes(m, s) { music = m; sfx = s; rig?.setVolumes(m, s); },
    update(ctx: FrameCtx) {
      if (!rig || ac?.state !== 'running') { queue.length = 0; return; }
      rig.update(ctx);
      // Challenges finished by the last fall arrive once the results screen is already up.
      for (const [name, p] of queue) if (ctx.screen === 'playing' || (ctx.screen === 'over' && name === 'challenge')) rig.event(name, p);
      queue.length = 0;
    },
    dispose() {
      for (const off of offs) off();
      setVoice(null);
      setDice(null);
      if (Ctor) {
        for (const g of GESTURES) window.removeEventListener(g, unlock);
        document.removeEventListener('visibilitychange', visibility);
      }
      ac?.close().catch(() => {});
      ac = null; rig = null;
    },
  };
}
