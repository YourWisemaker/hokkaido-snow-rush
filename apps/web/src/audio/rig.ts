// The mixing desk. Runs on any BaseAudioContext, so it can be rendered offline and measured.
import type { FrameCtx, GameEvents } from '../contracts';
import { clamp, lerp } from '@snow/sim/math';
import { Ambience } from './ambience';
import { Kit, tune } from './kit';
import { Music } from './music';
import { Sfx } from './sfx';
import type { DiceSound } from '../render/dice';
import { Ski } from './ski';
import { loadFile, loadSong } from './songs';
import { VOICE_SLOT, WORDS, type Word } from './voice';

const CEILING = 0.85; // -1.4 dBFS

/** Straight up to 0.6, then bends so it can never pass the ceiling. */
export function softClip(x: number): number {
  const a = Math.abs(x), knee = 0.6, room = CEILING - knee;
  return a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
}

export class Rig {
  private music: Music;
  private ski: Ski;
  private sfx: Sfx;
  private ambience: Ambience;
  private musicVol: GainNode; private sfxVol: GainNode; private duck: GainNode;
  private pauseGain: GainNode; private pauseLp: BiquadFilterNode;
  private sim: unknown = null;
  private intensity = 0;
  private chase = false;
  private last = 0;
  private carveSide = 0;
  private poleAt = 0; private poleSide = 1;
  private words: AudioBuffer | null = null; private voiceVol: GainNode;
  private speaking: AudioBufferSourceNode | null = null; private waiting: Word | null = null;

  constructor(readonly ac: BaseAudioContext, music = 0.6, sfx = 0.8) {
    const kit = new Kit(ac);
    const shaper = ac.createWaveShaper();
    shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => softClip(i / 1024 - 1));
    shaper.connect(ac.destination);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 8; comp.attack.value = 0.004; comp.release.value = 0.25;
    comp.connect(kit.gain(1.05, shaper));
    this.pauseGain = kit.gain(1, comp);
    this.pauseLp = kit.filter('lowpass', 20000, 0.3, this.pauseGain);
    const master = kit.gain(1, this.pauseLp);

    const reverb = ac.createConvolver();
    reverb.buffer = kit.impulse(2.6);
    reverb.connect(kit.gain(0.9, master));
    const send = kit.filter('highpass', 220, 0.5, reverb);

    this.duck = kit.gain(1, master);
    this.musicVol = kit.gain(music, this.duck);
    this.sfxVol = kit.gain(sfx, master);
    this.sfxVol.connect(kit.gain(0.14, send));

    // The songs come mastered close to full scale. This sets them against the effects.
    this.music = new Music(kit, kit.gain(0.7, this.musicVol), (id) => loadSong(ac, id));
    loadFile(ac, 'oneshots').then((b) => { kit.shots = b; }, () => {}); // without them the effects are only noise and thumps
    this.voiceVol = kit.gain(sfx, comp); // past the pause filter: she also speaks on the pause screen
    loadFile(ac, 'yuki').then((b) => { this.words = b; if (this.waiting) this.say(this.waiting); }, () => {});
    this.ski = new Ski(kit, this.sfxVol);
    this.sfx = new Sfx(kit, this.sfxVol, (d) => this.music.inKey(d));
    this.ambience = new Ambience(kit, this.sfxVol);
  }

  setVolumes(music: number, sfx: number): void {
    const t = this.ac.currentTime;
    tune(this.musicVol.gain, clamp(music, 0, 1), t, 0.1);
    tune(this.sfxVol.gain, clamp(sfx, 0, 1), t, 0.1);
    tune(this.voiceVol.gain, clamp(sfx, 0, 1), t, 0.1);
  }

  event<K extends keyof GameEvents>(name: K, p: GameEvents[K]): void { this.sfx.play(name, p); }

  dice(s: DiceSound): void { this.sfx.dice(s); }
  /** One word at a time: a new one cuts the old one off. */
  say(word: Word): void {
    if (!this.words) { this.waiting = word; return; }
    this.speaking?.stop();
    const s = this.speaking = this.ac.createBufferSource();
    s.buffer = this.words; s.connect(this.voiceVol);
    s.start(0, WORDS.indexOf(word) * VOICE_SLOT, VOICE_SLOT);
  }

  update(f: FrameCtx): void {
    const t = this.ac.currentTime, dt = clamp(t - this.last, 0, 0.1), k = f.skier;
    this.last = t;
    const fresh = f.sim !== this.sim;
    if (fresh) { this.sim = f.sim; this.sfx.reset(); this.music.restart(); this.carveSide = 0; }
    const playing = f.screen === 'playing', paused = f.screen === 'paused' || f.screen === 'photo';

    const a = f.sim.avalanche, chase = playing && f.sim.chased && k.mode !== 'crash';
    const escaped = this.chase && !fresh && playing && !f.sim.chased && k.mode !== 'crash';
    this.chase = chase;
    const want = playing ? clamp(((k.speed - 6) / 24) * 0.8 + (f.sim.stats.combo - 1) * 0.07 + (k.boosting ? 0.15 : 0), 0, 1) : 0;
    if (!paused) this.intensity = lerp(this.intensity, want, Math.min(1, dt * (want > this.intensity ? 1.2 : 0.4)));
    this.music.update({
      song: f.screen === 'menu' ? 'menu' : f.loc.id, chase, escaped,
      intensity: this.intensity, near: a.active ? clamp(1 - (f.sim.s - a.s) / 110, 0, 1) : 0.7, calm: f.screen === 'over',
    });

    tune(this.duck.gain, playing && k.mode === 'crash' ? 0.55 : 1, t, k.mode === 'crash' ? 0.06 : 0.6);
    tune(this.pauseGain.gain, paused ? 0.4 : 1, t, 0.2);
    tune(this.pauseLp.frequency, paused ? 900 : 20000, t, 0.03);
    this.ski.update(f);
    this.ambience.update(f);

    if (!playing || k.mode !== 'ground') return;
    const side = k.lean > 0.2 ? 1 : k.lean < -0.2 ? -1 : 0;
    if (side && side !== this.carveSide && k.speed > 8) this.sfx.carve(side, k.speed, k.powder);
    if (side) this.carveSide = side;
    // Poling only makes sense while working up to speed.
    if (k.speed < 7.5 && k.speed > 1 && k.brake < 0.1 && t >= this.poleAt) {
      this.poleAt = t + 0.6;
      this.sfx.pole((this.poleSide = -this.poleSide));
    }
  }
}
