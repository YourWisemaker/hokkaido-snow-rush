// The place itself: falling snow, wind in the trees, and whatever stands near the piste.
import type { FrameCtx, LandmarkKind } from '../contracts';
import { clamp } from '@snow/sim/math';
import { tune, type Kit } from './kit';

type Spot = 'village' | 'onsen' | 'lift';
const SPOT: Partial<Record<LandmarkKind, Spot>> = { house: 'village', cabin: 'village', lantern: 'village', onsen: 'onsen', liftTower: 'lift' };
const REACH: Record<Spot, number> = { village: 90, onsen: 70, lift: 45 };
const SPOTS = Object.keys(REACH) as Spot[];

export class Ambience {
  private hush: GainNode; private trees: GainNode; private treeBp: BiquadFilterNode;
  private beds: Record<Spot, { gain: GainNode; pan: StereoPannerNode }>;
  private near: Record<Spot, number> = { village: 0, onsen: 0, lift: 0 };
  private side: Record<Spot, number> = { village: 0, onsen: 0, lift: 0 };
  private scanAt = 0;
  private nextVoice = 0; private nextDrop = 0;

  constructor(private kit: Kit, private out: AudioNode) {
    const bed = () => { const pan = kit.pan(0, out); return { pan, gain: kit.gain(0, pan) }; };
    this.hush = kit.gain(0, out);
    kit.loop('white', kit.filter('highpass', 5200, 0.4, this.hush), 1.1);
    this.trees = kit.gain(0, out);
    this.treeBp = kit.filter('bandpass', 620, 1.4, this.trees);
    kit.loop('pink', this.treeBp, 1.5);
    this.beds = { village: bed(), onsen: bed(), lift: bed() };
    kit.loop('pink', kit.filter('bandpass', 420, 2.5, this.beds.village.gain), 0.4);
    kit.loop('white', kit.filter('bandpass', 1500, 0.8, this.beds.onsen.gain), 2.7);
    const hum = kit.filter('lowpass', 320, 0.5, this.beds.lift.gain);
    for (const [f, a] of [[98, 0.6], [147, 0.25], [196.7, 0.2]]) {
      const o = kit.ac.createOscillator();
      o.frequency.value = f;
      o.connect(kit.gain(a, hum));
      o.start();
    }
  }

  private scan(f: FrameCtx): void {
    for (const s of SPOTS) this.near[s] = 0;
    const { x, z } = f.skier;
    for (const chunk of f.sim.chunks.values()) {
      for (const lm of chunk.landmarks) {
        const spot = SPOT[lm.kind];
        if (!spot) continue;
        const dx = lm.x - x, d = Math.hypot(dx, lm.z - z), v = 1 - d / REACH[spot];
        if (v > this.near[spot]) { this.near[spot] = v; this.side[spot] = clamp(dx / (d + 6), -1, 1); }
      }
    }
  }

  update(f: FrameCtx): void {
    const t = this.kit.ac.currentTime;
    if (t >= this.scanAt) { this.scanAt = t + 0.25; this.scan(f); }
    const { near, side } = this, w = f.loc.weather, night = f.loc.hour > 20 || f.loc.hour < 5;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.091 + 1);
    // At speed the rushing air covers the quiet things.
    const calm = f.screen === 'playing' ? 1 - 0.6 * clamp(f.skier.speed / 30, 0, 1) : 1;
    tune(this.hush.gain, 0.022 * w.snow * calm, t, 0.5);
    tune(this.trees.gain, (0.035 + 0.14 * w.wind) * gust * calm, t, 0.6);
    tune(this.treeBp.frequency, 450 + 350 * gust, t, 0.6);
    const level = { village: 0.16 * (night ? 0.5 : 1), onsen: 0.1, lift: 0.09 };
    for (const k of SPOTS) {
      tune(this.beds[k].gain.gain, level[k] * near[k] * near[k] * calm, t, 0.4);
      tune(this.beds[k].pan.pan, side[k], t, 0.3);
    }
    if (f.screen === 'paused' || f.screen === 'photo') return;
    const at = t + 0.1;

    // Low voices: short vowels, only close to houses.
    if (t >= this.nextVoice) {
      this.nextVoice = t + 0.18 + Math.random() * 0.5;
      if (near.village > 0.2 && !night) {
        const vowel = 320 + Math.random() * 600;
        this.kit.burst(this.out, 'pink', 'bandpass', vowel, 7, at, 0.13 * near.village * calm, 0.07, 0.2, side.village);
      }
    }
    if (t >= this.nextDrop) {
      this.nextDrop = t + 0.08 + Math.random() * 0.22;
      if (near.onsen > 0.1) {
        const freq = 500 + Math.random() * 900, p = this.kit.pan(side.onsen, this.out), g = this.kit.env(p, at, 0.05 * near.onsen, 0.004, 0, 0.08);
        this.kit.osc(g, 'sine', freq, at, at + 0.2).frequency.exponentialRampToValueAtTime(freq * 1.7, at + 0.07);
      }
    }
  }
}
