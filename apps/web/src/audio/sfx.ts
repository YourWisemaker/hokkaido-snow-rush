// One-shot sounds. The pitched ones are recorded bells and piano, played in the key of the song that is running.
import type { GameEvents } from '../contracts';
import { clamp } from '@snow/sim/math';
import type { DiceSound } from '../render/dice';
import type { Kit } from './kit';

type Handlers = { [K in keyof GameEvents]?: (p: GameEvents[K]) => void };

export class Sfx {
  private streak = 0;
  private lastCoin = -9;
  private missSide = 1;

  constructor(private kit: Kit, private out: AudioNode, private inKey: (deg: number) => number) {}

  reset(): void { this.streak = 0; this.lastCoin = -9; }

  private get now(): number { return this.kit.ac.currentTime + 0.01; }
  /** Note `deg` of the current key's bright chord (1 2 3 5, four to the octave), counted up from the first one above `floor`. */
  private key(deg: number, floor: number): number {
    const root = this.inKey(0);
    return floor + ((((root - floor) % 12) + 12) % 12) + this.inKey(deg) - root;
  }

  private on: Handlers = {
    jump: ({ power }) => {
      const t = this.now;
      this.kit.burst(this.out, 'pink', 'lowpass', 900, 0.5, t, 0.5 + 0.3 * power, 0.02, 0.22);
      this.kit.thud(this.out, t, 0.2);
    },
    takeoff: ({ speed }) => this.kit.burst(this.out, 'pink', 'lowpass', 1200, 0.4, this.now, clamp(speed / 120, 0.05, 0.22), 0.25, 0.5),
    land: ({ impact, airTime, clean }) => {
      if (airTime < 0.2 && impact < 4) return;
      const t = this.now, hard = clamp(impact / 12, 0.2, 1);
      this.kit.thud(this.out, t, 0.45 * hard, 0, 0.75);
      this.kit.burst(this.out, 'pink', 'lowpass', 1300, 0.4, t, 0.5 * hard, 0.01, 0.35 + 0.2 * hard);
      if (!clean) this.kit.burst(this.out, 'pink', 'lowpass', 2600, 0.4, t + 0.02, 0.3, 0.02, 0.5);
    },
    coin: () => {
      const t = this.now;
      this.streak = t - this.lastCoin < 1.6 ? Math.min(this.streak + 1, 6) : 0;
      this.lastCoin = t;
      this.kit.note(this.out, 'bell', this.key(this.streak, 79), t, 0.75, 0.1);
      this.kit.note(this.out, 'bell', this.key(this.streak + 1, 79), t + 0.07, 0.55, -0.1);
    },
    trick: ({ points }) => {
      const t = this.now, n = points > 2000 ? 7 : points > 700 ? 6 : 5;
      for (let i = 0; i < n; i++) this.kit.note(this.out, 'piano', this.key(i, 64), t + i * 0.055, 0.34 + 0.02 * i, -0.4 + (0.8 * i) / n);
      this.chord(t + n * 0.055, 64, 0.3);
      this.kit.note(this.out, 'bell', this.key(n, 79), t + n * 0.055, 0.45);
    },
    nearMiss: () => {
      const side = (this.missSide = -this.missSide);
      this.kit.burst(this.out, 'pink', 'lowpass', 1000, 0.6, this.now, 1, 0.14, 0.35, 0.8 * side, -0.8 * side);
    },
    crash: ({ speed }) => {
      const t = this.now, hard = clamp(speed / 22, 0.45, 1);
      this.kit.burst(this.out, 'pink', 'lowpass', 1800, 0.4, t, 0.8 * hard, 0.015, 1.1);
      // Tumbling: each thud later, softer and further to one side.
      [0, 0.24, 0.55, 0.93, 1.45].forEach((d, i) => {
        this.kit.thud(this.out, t + d, (0.65 - i * 0.1) * hard, (i % 2 ? 0.4 : -0.4) * (i / 4), 0.7 + 0.11 * ((i * 3) % 4));
        this.kit.burst(this.out, 'pink', 'lowpass', 800, 0.4, t + d, (0.45 - i * 0.07) * hard, 0.01, 0.25);
      });
    },
    respawn: () => {
      const t = this.now;
      [0, 2, 3, 4].forEach((d, i) => this.kit.note(this.out, 'piano', this.key(d, 64), t + i * 0.09, 0.45));
    },
    shortcut: () => {
      const t = this.now;
      this.chord(t, 60, 0.3);
      for (let i = 0; i < 6; i++) this.kit.note(this.out, 'bell', this.key(i, 79), t + 0.08 + i * 0.08, 0.45, -0.4 + i * 0.16);
    },
    challenge: () => {
      const t = this.now;
      // Three quick chords and a held one: da-da-da, daaa.
      for (const [d, floor] of [[0, 60], [0.14, 60], [0.28, 62], [0.5, 64]]) this.chord(t + d, floor, 0.2);
      this.kit.note(this.out, 'snare', 0, t + 0.28, 0.2);
      this.kit.note(this.out, 'kick', 0, t + 0.5, 0.4);
      this.kit.note(this.out, 'crash', 0, t + 0.5, 0.25);
      for (let i = 0; i < 7; i++) this.kit.note(this.out, 'bell', this.key(i, 79), t + 0.55 + i * 0.07, 0.3, -0.5 + i * 0.16);
    },
    avalancheStart: ({ storm }) => {
      const t = this.now;
      if (storm) { // the wind gets up: two long howls over a low rush
        this.kit.burst(this.out, 'pink', 'bandpass', 520, 7, t, 1, 0.9, 2.2, -0.5, 0.5);
        this.kit.burst(this.out, 'pink', 'bandpass', 760, 9, t + 0.9, 0.8, 0.8, 2.2, 0.5, -0.4);
        this.kit.burst(this.out, 'brown', 'lowpass', 300, 0.5, t, 0.9, 0.6, 3);
        return;
      }
      this.kit.burst(this.out, 'brown', 'lowpass', 220, 0.5, t, 1, 0.15, 2.4);
      for (const [d, v] of [[0, 0.5], [0.4, 0.35], [0.65, 0.45]]) this.kit.thud(this.out, t + d, v, 0, 0.6);
    },
    pickup: ({ kind }) => {
      const t = this.now;
      this.chord(t, { heart: 64, shield: 60, boost: 72 }[kind], 0.3);
      this.chord(t + 0.16, 67, 0.32);
      for (let i = 0; i < 8; i++) this.kit.note(this.out, 'bell', this.key(i, 79), t + 0.2 + i * 0.06, 0.45, -0.5 + i * 0.14);
    },
    shieldEnd: () => { for (let i = 0; i < 4; i++) this.kit.note(this.out, 'bell', this.key(4 - i, 67), this.now + i * 0.08, 0.4, 0.3 - i * 0.2); },
    blockLand: ({ r }) => this.kit.thud(this.out, this.now, Math.min(0.9, 0.7 * r), 0, 0.6),
    thunder: ({ near }) => {
      // Light first, then the crack, then the long roll round the valley.
      const t = this.now + 0.9 - 0.6 * near;
      this.kit.burst(this.out, 'white', 'bandpass', 1400, 0.6, t, 0.35 * near, 0.005, 0.35);
      this.kit.burst(this.out, 'brown', 'lowpass', 240, 0.6, t + 0.03, 1, 0.03, 1.6, -0.2, 0.3);
      this.kit.burst(this.out, 'brown', 'lowpass', 110, 0.7, t + 0.7, 0.9, 0.5, 3.4, 0.4, -0.5);
    },
    yetiStart: ({ onna }) => {
      const t = this.now;
      if (onna) { // a cold breath that climbs, and a second one answering it
        this.kit.burst(this.out, 'pink', 'bandpass', 900, 9, t, 0.9, 0.5, 1.5, -0.4, 0.4);
        this.kit.burst(this.out, 'pink', 'bandpass', 1350, 12, t + 0.5, 0.7, 0.5, 1.6, 0.4, -0.4);
        return;
      }
      // A roar: two layers of noise that sink and swell, then heavy skis coming.
      this.kit.burst(this.out, 'brown', 'bandpass', 170, 2.5, t, 1, 0.25, 1.3, -0.3, 0.3);
      this.kit.burst(this.out, 'pink', 'bandpass', 420, 3, t + 0.08, 0.7, 0.2, 0.9, -0.3, 0.3);
      for (let i = 0; i < 3; i++) this.kit.thud(this.out, t + 0.9 + i * 0.28, 0.35 + i * 0.12, 0, 0.5);
    },
    yetiEnd: ({ passed, onna }) => { if (passed || onna) this.on.shortcut!({ points: 0 }); else this.kit.burst(this.out, 'brown', 'bandpass', 150, 2.5, this.now, 0.9, 0.1, 0.8); },
    bearRoar: ({ kind }) => {
      if (kind === 'wolf') { // a long howl that climbs, holds and falls, and its echo from across the valley
        for (const [late, loud] of [[0, 0.8], [0.45, 0.25]]) for (const [f, q] of [[430, 16], [860, 20]]) this.kit.burst(this.out, 'pink', 'bandpass', f, q, this.now + late, loud * (f > 500 ? 0.5 : 1), 0.35, 1.5, -0.4, 0.4);
        return;
      }
      if (kind === 'huri') { // a scream that breaks and falls, over the rush of big wings
        for (const [late, f] of [[0, 2600], [0.16, 3100], [0.42, 2300], [0.6, 1800]]) this.kit.burst(this.out, 'pink', 'bandpass', f, 22, this.now + late, 0.9, 0.04, 0.4, -0.2, 0.2);
        for (const late of [0, 0.38, 0.76]) this.kit.burst(this.out, 'brown', 'lowpass', 420, 0.7, this.now + late, 0.8, 0.12, 0.3, -0.3, 0.3);
        return;
      }
      if (kind === 'oni') { // deeper, over two beats of a big drum
        this.kit.burst(this.out, 'brown', 'bandpass', 150, 3, this.now, 1, 0.12, 0.9);
        this.kit.burst(this.out, 'pink', 'bandpass', 380, 4, this.now + 0.05, 0.6, 0.1, 0.6);
        for (const at of [0, 0.32]) this.kit.thud(this.out, this.now + at, 0.8, 0, 0.5);
        return;
      }
      this.kit.burst(this.out, 'brown', 'bandpass', 230, 3, this.now, 1, 0.12, 0.75);
      this.kit.burst(this.out, 'pink', 'bandpass', 620, 4, this.now + 0.04, 0.5, 0.1, 0.5);
    },
    santaStart: () => { for (let i = 0; i < 24; i++) this.kit.note(this.out, 'bell', this.key(i % 2, 84), this.now + i * 0.13, 0.4 * Math.sin((Math.PI * (i + 1)) / 25) + 0.05, -0.8 + i * 0.066); }, // sleigh bells going by
    snowmenEnd: ({ dodged }) => { if (dodged) this.on.shortcut!({ points: 0 }); },
    bearEnd: ({ escaped }) => { if (escaped) this.on.shortcut!({ points: 0 }); },
    finish: ({ place }) => { if (place <= 3) this.on.challenge!({ id: '' }); else this.on.respawn!({}); },
    boost: ({ on }) => { if (on) this.kit.burst(this.out, 'pink', 'lowpass', 1100, 0.5, this.now, 0.8, 0.25, 0.7); },
  };

  play<K extends keyof GameEvents>(name: K, p: GameEvents[K]): void { (this.on[name] as ((x: GameEvents[K]) => void) | undefined)?.(p); }

  /** The gacha: dice knocking in the cup and on the snow, then a bell for each that stops, higher for the rare ones. */
  dice(s: DiceSound): void {
    const t = this.now, side = Math.random() - 0.5;
    if (s === 'shake') for (let i = 0; i < 4; i++) this.kit.burst(this.out, 'pink', 'bandpass', 1500 + Math.random() * 1900, 7, t + i * 0.024 + Math.random() * 0.012, 0.9, 0.002, 0.035, side, side);
    else if (s === 'hit') { this.kit.burst(this.out, 'pink', 'bandpass', 900 + Math.random() * 700, 4, t, 0.7, 0.002, 0.05, side, side); this.kit.thud(this.out, t, 0.12, side, 1.7); }
    else {
      const top = { r: 1, sr: 3, ssr: 6 }[s];
      for (let i = 0; i < top; i++) this.kit.note(this.out, 'bell', this.key(i + (s === 'r' ? 0 : 1), 79), t + i * 0.06, s === 'r' ? 0.3 : 0.6, side);
      if (s === 'ssr') this.chord(t + 0.1, 64, 0.4);
    }
  }

  /** A bright piano chord in the key of the song. */
  private chord(at: number, floor: number, vel: number): void {
    for (const [i, d] of [0, 2, 3, 4].entries()) this.kit.note(this.out, 'piano', this.key(d, floor), at + i * 0.006, vel, i % 2 ? 0.4 : -0.4);
  }

  /** Edge-to-edge: the snow answering each new turn, soft enough to be felt more than heard. */
  carve(side: number, speed: number, powder: number): void {
    const soft = powder > 0.4;
    this.kit.burst(this.out, 'pink', 'lowpass', soft ? 700 : 1500, 0.4, this.now, clamp(speed / 30, 0.2, 1) * (soft ? 0.4 : 0.2), 0.22, 0.5, side * 0.5, side * 0.15);
  }

  pole(side: number): void {
    const t = this.now;
    this.kit.thud(this.out, t, 0.08, side * 0.5, 1.6);
    this.kit.burst(this.out, 'pink', 'lowpass', 2400, 0.5, t + 0.01, 0.1, 0.01, 0.12, side * 0.5);
  }
}
