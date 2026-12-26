// Plays the recorded songs: loops them without a seam, opens them up with speed, and hands over to the chase song and back, whatever is chasing.
import { clamp } from '@snow/sim/math';
import { tune, type Kit } from './kit';
import { SONGS, type SongId } from './songs';

const LEAD = 0.05; // the first beat sits this far into every file
const SOON = 0.08; // the shortest notice a source can be started on
const BRIGHT = [0, 2, 4, 7]; // the add9 chord the effects are played on

/** Volume of the band and hype stems. x is speed on a map and nearness in an avalanche, 0 to 1. Calm is the results screen. */
export function stemLevels(id: SongId, x: number, calm: boolean): [band: number, hype: number] {
  if (id === 'menu' || id === 'escape') return [1, 1];
  if (id === 'avalanche') return [1, 0.4 + 0.6 * clamp(x, 0, 1)];
  return calm ? [0.8, 0] : [1, clamp((x - 0.3) / 0.35, 0, 1)];
}

interface Deck { id: SongId; out: GainNode; stems: GainNode[]; sources: AudioBufferSourceNode[]; zero: number; next: number } // zero: when beat 0 was or would have been
export interface Scene {
  song: SongId; // what this screen plays
  chase: boolean; // an avalanche, the Yeti, the bear or snowmen are after the skier
  escaped: boolean; // true in the update the skier got away
  intensity: number; near: number; calm: boolean;
}

export class Music {
  private deck: Deck | null = null;
  private ending: Deck | null = null; // the last chord, while the map song comes back
  private songs = new Map<SongId, AudioBuffer[] | 'loading' | 'failed'>();
  private resume = 0; // beat the map song goes on from after an avalanche

  constructor(private kit: Kit, private out: AudioNode, private load: (id: SongId) => Promise<AudioBuffer[]>) {}

  /** Song that is playing or about to. */
  get playing(): SongId | null { return this.deck?.id ?? null; }

  /** A new run starts its song from the top once an avalanche is over. */
  restart(): void { this.resume = 0; }

  private ready(id: SongId): boolean {
    if (!this.songs.has(id)) {
      this.songs.set(id, 'loading');
      this.load(id).then((b) => this.songs.set(id, b), () => this.songs.set(id, 'failed'));
    }
    return Array.isArray(this.songs.get(id));
  }

  update(s: Scene): void {
    const now = this.kit.ac.currentTime;
    // One song at a time, so the one needed next is never waiting behind another.
    if (this.ready(s.song) && s.song !== 'menu' && this.ready('avalanche')) this.ready('escape');
    const want = s.chase && this.ready('avalanche') ? 'avalanche' : s.song;
    if (want !== this.deck?.id) this.change(want, s, now);
    const d = this.deck;
    if (!d) return;
    stemLevels(d.id, d.id === 'avalanche' ? s.near : s.intensity, s.calm).forEach((v, i) => tune(d.stems[i].gain, v, now, 0.4));
    // The next pass starts over the ringing tail of this one.
    if (now > d.next - 1) {
      const at = Math.max(d.next, now + SOON);
      this.source(d, at, 0);
      d.zero = at;
      d.next = at + this.length(d.id);
    }
  }

  private length(id: SongId): number { return (SONGS[id].beats * 60) / SONGS[id].bpm; }

  private change(id: SongId, { song, escaped }: Scene, now: number): void {
    const old = this.deck;
    if (this.songs.get(id) === 'loading') return; // the old song goes on until the new one is here
    if (!this.ready(id)) { this.drop(old, now, 0.3); this.deck = null; return; }
    // A jump out of a last chord must not leave it ringing.
    this.drop(this.ending, now, 0.08);
    this.ending = null;
    let at = now + SOON, from = 0;
    if (id === 'avalanche' && old) {
      at = this.beatAfter(old, at);
      this.resume = Math.ceil(this.position(old, at) / 4) * 4;
      this.drop(old, at, 0.03);
    } else if (old?.id === 'avalanche') {
      if (id !== 'menu') from = this.resume % SONGS[id].beats;
      if (escaped && this.ready('escape')) {
        at = this.beatAfter(old, at);
        this.drop(old, at, 0.03);
        this.ending = this.start('escape', at, 0);
        at += this.length('escape');
      } else this.drop(old, now, 0.08);
    } else this.drop(old, now, 0.3);
    this.deck = this.start(id, at, from);
    // Decoded songs are large: keep the one for this screen and the two an avalanche needs.
    for (const key of this.songs.keys()) if (key !== song && key !== 'avalanche' && key !== 'escape') this.songs.delete(key);
  }

  /** Beats since the top of the loop at a given time. */
  private position(d: Deck, at: number): number {
    const beats = SONGS[d.id].beats;
    return ((((at - d.zero) * SONGS[d.id].bpm) / 60) % beats + beats) % beats;
  }
  private beatAfter(d: Deck, at: number): number {
    const beat = 60 / SONGS[d.id].bpm;
    return d.zero + Math.ceil((at - d.zero) / beat) * beat;
  }

  private start(id: SongId, at: number, from: number): Deck {
    const out = this.kit.gain(0, this.out), stems = [this.kit.gain(0, out), this.kit.gain(0, out)], zero = at - (from * 60) / SONGS[id].bpm;
    // Coming in halfway through a song would click without this.
    out.gain.setValueAtTime(0, at - LEAD);
    out.gain.linearRampToValueAtTime(1, at - LEAD / 2);
    if (id === 'escape') for (const s of stems) s.gain.value = 1;
    const deck = { id, out, stems, sources: [], zero, next: zero + this.length(id) };
    this.source(deck, at, at - zero);
    return deck;
  }

  private source(d: Deck, at: number, offset: number): void {
    (this.songs.get(d.id) as AudioBuffer[]).forEach((buffer, i) => {
      const src = this.kit.ac.createBufferSource();
      src.buffer = buffer;
      src.connect(d.stems[i]);
      src.start(at - LEAD, offset);
      src.onended = () => { src.disconnect(); d.sources.splice(d.sources.indexOf(src), 1); };
      d.sources.push(src);
    });
  }

  /** Fades a song out from a given moment and stops it for good. */
  private drop(d: Deck | null, at: number, tc: number): void {
    if (!d) return;
    d.out.gain.cancelScheduledValues(at);
    d.out.gain.setTargetAtTime(0, at, tc);
    for (const src of d.sources) src.stop(at + tc * 8);
  }

  /** Pitch `deg` of the bright chord in the current key, for the effects that should sound like part of the music. */
  inKey(deg: number): number {
    const d = this.deck, song = SONGS[d?.id ?? 'hirafu'];
    const lift = d && song.lift !== undefined && this.position(d, this.kit.ac.currentTime) >= song.lift ? 2 : 0;
    return song.root + lift + 12 * Math.floor(deg / 4) + BRIGHT[((deg % 4) + 4) % 4];
  }
}
