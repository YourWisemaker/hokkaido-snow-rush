// The continuous sounds of moving: skis on snow, air past the ears, the avalanche behind.
import type { FrameCtx } from '../contracts';
import { clamp } from '@snow/sim/math';
import { tune, type Kit } from './kit';

export interface SkiMix {
  hiss: number; hissTone: number; scrape: number; powder: number; wind: number; windTone: number; pan: number;
  rumble: number; roar: number; boost: number;
}

/** What should be heard for this moment of the run. Pure, so the tests can ask it. */
export function skiMix(f: Pick<FrameCtx, 'skier' | 'loc' | 'screen' | 'sim'>): SkiMix {
  const k = f.skier, a = f.sim.avalanche;
  const live = f.screen === 'playing' || f.screen === 'menu';
  const level = f.screen === 'playing' ? 1 : f.screen === 'menu' ? 0.25 : 0;
  const v = live ? clamp(k.speed / 34, 0, 1.2) : 0;
  const grounded = k.mode === 'ground' ? 1 : 0;
  const groom = f.loc.terrain.groom * (1 - k.powder), edge = clamp(Math.abs(k.lean) / 0.6, 0, 1);
  const slide = Math.max(k.skid, k.brake * 0.8);
  const run = Math.min(1, v * 1.6) * grounded * level;
  const air = k.mode === 'air' ? Math.min(1, k.airTime / 0.8) : 0;
  const gap = f.sim.s - a.s, near = a.active && live && f.screen !== 'menu' ? a.intensity * clamp(1 - (gap - 10) / 100, 0.15, 1) : 0;
  const gale = a.storm ? near : 0;
  return {
    hiss: run * (0.035 + 0.06 * v) * (0.6 + 0.4 * groom + 0.3 * edge),
    hissTone: 1800 + 2600 * groom + 1400 * edge * groom,
    scrape: run * groom * (0.11 * edge * edge + 0.32 * slide * slide) + run * (1 - groom) * 0.06 * slide,
    powder: run * (1 - groom) * (0.16 + 0.22 * edge + 0.2 * slide),
    wind: level * (0.3 * v * v * (1 + 0.6 * air) + 0.07 * air) + 0.5 * gale,
    windTone: 260 + 900 * v + 350 * air + 45 * (a.gust || 0),
    pan: clamp(k.lean * 0.6, -0.5, 0.5),
    rumble: (near - gale * 0.7) * 0.34,
    roar: (near - gale) * near * 0.3,
    boost: f.screen === 'playing' && k.boosting ? 0.16 : 0,
  };
}

export class Ski {
  private hiss: GainNode; private hissLp: BiquadFilterNode; private scrape: GainNode; private powder: GainNode;
  private wind: GainNode; private windBp: BiquadFilterNode; private windPan: StereoPannerNode; private skiPan: StereoPannerNode;
  private rumble: GainNode; private rumbleLp: BiquadFilterNode; private roar: GainNode; private boost: GainNode;

  constructor(private kit: Kit, out: AudioNode) {
    const bus = kit.gain(1.8, out);
    this.skiPan = kit.pan(0, bus);
    this.hiss = kit.gain(0, this.skiPan);
    this.hissLp = kit.filter('lowpass', 4000, 0.5, this.hiss);
    kit.loop('white', kit.filter('highpass', 1300, 0.5, this.hissLp));
    this.scrape = kit.gain(0, this.skiPan);
    kit.loop('pink', kit.filter('highpass', 700, 0.4, kit.filter('lowpass', 3000, 0.4, this.scrape)), 1.3);
    this.powder = kit.gain(0, this.skiPan);
    kit.loop('pink', kit.filter('lowpass', 850, 0.6, this.powder), 0.7);

    this.windPan = kit.pan(0, bus);
    this.wind = kit.gain(0, this.windPan);
    this.windBp = kit.filter('bandpass', 400, 0.7, this.wind);
    kit.loop('pink', this.windBp, 2.1);

    this.rumble = kit.gain(0, out);
    this.rumbleLp = kit.filter('lowpass', 160, 0.9, this.rumble);
    kit.loop('brown', this.rumbleLp);
    kit.loop('brown', this.rumbleLp, 1.9);
    this.roar = kit.gain(0, out);
    kit.loop('pink', kit.filter('lowpass', 1100, 0.5, this.roar), 2.2);

    this.boost = kit.gain(0, out);
    kit.loop('pink', kit.filter('bandpass', 1100, 1.6, this.boost), 3.1);
  }

  update(f: FrameCtx): void {
    const m = skiMix(f), t = this.kit.ac.currentTime;
    // Slow sway so the wind is never a flat noise floor.
    const gust = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9 + 2) * 0.4;
    tune(this.hiss.gain, m.hiss, t);
    // Slow on purpose: edges that bite and let go in an instant sound like a record being scratched.
    tune(this.hissLp.frequency, m.hissTone, t, 0.4);
    tune(this.scrape.gain, m.scrape, t, 0.18);
    tune(this.powder.gain, m.powder, t, 0.18);
    tune(this.skiPan.pan, m.pan, t, 0.15);
    tune(this.wind.gain, m.wind * (1 + 0.2 * gust), t, 0.25);
    tune(this.windBp.frequency, m.windTone * (1 + 0.12 * gust), t, 0.5);
    tune(this.windPan.pan, 0.25 * gust - m.pan * 0.4, t, 0.3);
    tune(this.rumble.gain, m.rumble, t, 0.3);
    tune(this.rumbleLp.frequency, 110 + 260 * m.rumble, t, 0.3);
    tune(this.roar.gain, m.roar, t, 0.3);
    tune(this.boost.gain, m.boost, t, 0.15);
  }
}
