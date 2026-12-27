import type { InputState } from '../contracts';
import { clamp } from '@snow/sim/math';
import { findPad, readPad } from './pad';

const KEYS: Record<string, string> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'accel', ArrowUp: 'accel',
  KeyS: 'brake', ArrowDown: 'brake', Space: 'jump', ShiftLeft: 'boost', ShiftRight: 'boost',
};
export class Input {
  readonly touch = { steer: 0, accel: false, brake: false, jump: false, boost: false };
  private down = new Set<string>();
  private stale = false; // the A that chose Start is still down, and would jump
  private off: () => void;

  constructor(onEscape: () => void, active: () => boolean) {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && e.type === 'keydown' && !e.repeat) { onEscape(); return; }
      const act = KEYS[e.code];
      if (!act) return;
      if (e.type === 'keyup') this.down.delete(act);
      else if (active()) { this.down.add(act); e.preventDefault(); }
    };
    const clear = () => this.clear();
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', clear);
    this.off = () => { removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', clear); };
  }
  clear(): void { this.stale = true; this.down.clear(); Object.assign(this.touch, { steer: 0, accel: false, brake: false, jump: false, boost: false }); }
  read(out: InputState): void {
    const d = this.down, t = this.touch, pad = findPad(), p = pad && readPad(pad);
    if (!p?.jump) this.stale = false;
    out.steer = clamp((d.has('right') ? 1 : 0) - (d.has('left') ? 1 : 0) + t.steer + (p?.steer ?? 0), -1, 1);
    out.accel = d.has('accel') || t.accel || !!p?.accel; out.brake = d.has('brake') || t.brake || !!p?.brake;
    out.jump = d.has('jump') || t.jump || (!!p?.jump && !this.stale); out.boost = d.has('boost') || t.boost || !!p?.boost;
  }
  dispose(): void { this.off(); }
}
