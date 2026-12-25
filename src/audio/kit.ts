// The small set of Web Audio moves every part shares.
import { shotFor, SLOT, type Shot } from './oneshots';
import { SR, impulse, noise, thud, type NoiseKind } from './synth';

export class Kit {
  private loops = new Map<NoiseKind, AudioBuffer>();
  private body: AudioBuffer;
  /** The recorded one-shots. Effects that need them are left out until they have loaded. */
  shots: AudioBuffer | null = null;

  constructor(readonly ac: BaseAudioContext) { this.body = this.buffer(thud()); }

  private buffer(data: Float32Array): AudioBuffer {
    const b = this.ac.createBuffer(1, data.length, SR);
    b.getChannelData(0).set(data);
    return b;
  }

  noise(kind: NoiseKind): AudioBuffer {
    let b = this.loops.get(kind);
    if (!b) {
      b = this.buffer(noise(kind));
      this.loops.set(kind, b);
    }
    return b;
  }

  impulse(seconds: number): AudioBuffer {
    const [l, r] = impulse(this.ac.sampleRate, seconds);
    const b = this.ac.createBuffer(2, l.length, this.ac.sampleRate);
    b.getChannelData(0).set(l);
    b.getChannelData(1).set(r);
    return b;
  }

  gain(value: number, out: AudioNode): GainNode {
    const g = this.ac.createGain();
    g.gain.value = value;
    g.connect(out);
    return g;
  }

  filter(type: BiquadFilterType, freq: number, q: number, out: AudioNode): BiquadFilterNode {
    const f = this.ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(out);
    return f;
  }

  pan(value: number, out: AudioNode): StereoPannerNode {
    const p = this.ac.createStereoPanner();
    p.pan.value = value;
    p.connect(out);
    return p;
  }

  /** A recorded note or drum. `len` damps it early, otherwise it rings out. */
  note(out: AudioNode, shot: Shot, midi: number, at: number, vel: number, pan = 0, len = SLOT): void {
    if (!this.shots) return;
    const { offset, rate } = shotFor(shot, midi);
    this.play(out, this.shots, at, offset, Math.min(len, (SLOT - 0.05) / rate), rate, vel, pan);
  }

  /** A body or a slab of snow hitting the ground. */
  thud(out: AudioNode, at: number, vel: number, pan = 0, rate = 1): void { this.play(out, this.body, at, 0, 1, rate, vel, pan); }

  private play(out: AudioNode, buffer: AudioBuffer, at: number, offset: number, len: number, rate: number, vel: number, pan: number): void {
    const src = this.ac.createBufferSource(), p = this.pan(pan, out), g = this.gain(vel, p);
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(g);
    g.gain.setTargetAtTime(0, at + len - 0.08, 0.025);
    src.start(at, offset);
    src.stop(at + len + 0.04);
    src.onended = () => { src.disconnect(); g.disconnect(); p.disconnect(); };
  }

  /** Attack, hold, release on a fresh gain. */
  env(out: AudioNode, at: number, peak: number, attack: number, hold: number, release: number): GainNode {
    const g = this.gain(0, out);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + attack + hold);
    g.gain.setTargetAtTime(0, at + attack + hold, release / 4);
    return g;
  }

  osc(out: AudioNode, type: OscillatorType, freq: number, at: number, stop: number): OscillatorNode {
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(out);
    o.start(at);
    o.stop(stop);
    o.onended = () => { o.disconnect(); out.disconnect(); };
    return o;
  }

  /** A puff of filtered noise: snow, air, thumps. The filter stands still, because a moving one sounds like a turntable. */
  burst(out: AudioNode, kind: NoiseKind, type: BiquadFilterType, freq: number, q: number, at: number, peak: number, attack: number, release: number, pan = 0, panTo = pan): void {
    const p = this.pan(pan, out), g = this.env(p, at, peak, attack, 0, release), f = this.filter(type, freq, q, g);
    if (panTo !== pan) p.pan.linearRampToValueAtTime(panTo, at + attack + release);
    const src = this.ac.createBufferSource();
    src.buffer = this.noise(kind);
    src.loop = true;
    src.connect(f);
    src.start(at, (at * 1.37) % 3);
    src.stop(at + attack + release + 0.1);
    src.onended = () => { src.disconnect(); p.disconnect(); };
  }

  /** An endless noise source into `out`, for the beds that are only ever turned up and down. */
  loop(kind: NoiseKind, out: AudioNode, offset = 0): AudioBufferSourceNode {
    const src = this.ac.createBufferSource();
    src.buffer = this.noise(kind);
    src.loop = true;
    src.connect(out);
    src.start(0, offset);
    return src;
  }
}

const sent = new WeakMap<AudioParam, number>();
/** Glide a parameter, skipping the call when nothing audible changed so automation lists stay short. */
export function tune(param: AudioParam, value: number, now: number, tc = 0.08): void {
  const last = sent.get(param);
  if (last !== undefined && Math.abs(value - last) <= 0.004 * Math.max(Math.abs(value), 0.05)) return;
  sent.set(param, value);
  param.setTargetAtTime(value, now, tc);
}
