import { describe, expect, it } from 'vitest';
import { createAudio } from '../src/audio';
import { Kit } from '../src/audio/kit';
import { Music, stemLevels, type Scene } from '../src/audio/music';
import { shotFor } from '../src/audio/oneshots';
import { softClip } from '../src/audio/rig';
import { skiMix } from '../src/audio/ski';
import { SONGS, type SongId } from '../src/audio/songs';
import { noise, thud } from '../src/audio/synth';
import { LOCATIONS } from '../src/config/locations';
import type { FrameCtx, GameEvents } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { createSkier } from '../src/sim/skier';
import { arrange, chordsOf } from '../tools/music/arrange';
import { GROOVES, SONGS as SCORE } from '../tools/music/score';

describe('audio engine without Web Audio', () => {
  it('can be created and driven', () => {
    const events = new Emitter<GameEvents>();
    const audio = createAudio(events);
    audio.unlock(); audio.unlock();
    audio.setVolumes(1, 1);
    events.emit('coin', { value: 1, x: 0, y: 0, z: 0 });
    audio.update({} as FrameCtx);
    audio.dispose();
  });
});

/** A Web Audio context that only remembers which recording was started and stopped when. */
function fakeContext() {
  interface Source { name: string; from: number; offset: number; until: number }
  const sources: Source[] = [], ac = { currentTime: 0, sampleRate: 48000 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ gain: param(), connect: (to: unknown) => to, disconnect() {} });
  Object.assign(ac, {
    createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createGain: node,
    createBufferSource: () => {
      const s: Source = { name: '', from: 0, offset: 0, until: Infinity };
      sources.push(s);
      return { ...node(), set buffer(b: { name: string }) { s.name = b.name; }, start: (t: number, o = 0) => { s.from = t; s.offset = o; }, stop: (t: number) => { s.until = Math.min(s.until, t); } };
    },
  });
  return { ac: ac as unknown as AudioContext & { currentTime: number }, sources };
}

describe('songs', () => {
  it('describes the recordings as they were rendered', () => {
    expect(Object.keys(SONGS).sort()).toEqual(Object.keys(SCORE).sort());
    for (const [id, song] of Object.entries(SONGS)) {
      const score = SCORE[id], lifted = score.form.findIndex((s) => s.lift);
      expect(song, id).toMatchObject({ bpm: score.bpm, beats: arrange(score, GROOVES).beats });
      const before = score.form.slice(0, lifted < 0 ? 0 : lifted).reduce((n, s) => n + chordsOf(s).length * 4, 0);
      expect(song.lift ?? 0, id).toBe(before);
    }
  });
  it('opens up with speed, rests on the results screen and always plays in full in the menu', () => {
    expect(stemLevels('hirafu', 0, false)).toEqual([1, 0]);
    expect(stemLevels('hirafu', 1, false)).toEqual([1, 1]);
    expect(stemLevels('hirafu', 1, true)[1]).toBe(0);
    expect(stemLevels('menu', 0, false)).toEqual([1, 1]);
    expect(stemLevels('avalanche', 1, false)[1]).toBeGreaterThan(stemLevels('avalanche', 0.2, false)[1]);
  });
});

describe('avalanche song', () => {
  const RUN: Scene = { song: 'hirafu', chase: false, escaped: false, intensity: 1, near: 0.5, calm: false };
  async function player(missing: SongId[] = []) {
    const { ac, sources } = fakeContext();
    const music = new Music(new Kit(ac), ac.createGain(), async (id) => { if (missing.includes(id)) throw new Error('404'); return ['band', 'hype'].map(() => ({ name: id }) as unknown as AudioBuffer); });
    const run = (seconds: number, scene: Scene) => { for (const end = ac.currentTime + seconds; ac.currentTime < end; ac.currentTime += 1 / 60) music.update(scene); };
    /** Songs that sound at a moment, counted once per stem and per pass. */
    const heard = (t = ac.currentTime) => sources.filter((s) => s.from <= t && s.until > t && t < s.from + length(s.name as SongId) - s.offset).map((s) => s.name);
    for (let i = 0; i < 8; i++) { run(0.1, RUN); await Promise.resolve(); await new Promise((r) => setTimeout(r)); }
    run(5, RUN);
    return { ac, sources, music, run, heard };
  }
  const length = (id: SongId) => (SONGS[id].beats * 60) / SONGS[id].bpm;

  it('comes in on the next beat of the map song, once', async () => {
    const p = await player(), began = p.ac.currentTime, zero = p.sources.find((s) => s.name === 'hirafu')!.from;
    p.run(3, { ...RUN, chase: true });
    const metal = p.sources.filter((s) => s.name === 'avalanche');
    expect(metal).toHaveLength(2);
    expect(metal[0].from - began).toBeLessThan(0.5);
    const beats = ((metal[0].from - zero) * SONGS.hirafu.bpm) / 60;
    expect(Math.abs(beats - Math.round(beats))).toBeLessThan(0.001);
    expect(p.heard()).toEqual(['avalanche', 'avalanche']);
  });
  it('ends on the last chord and gives the map song back on a bar line', async () => {
    const p = await player();
    p.run(27, { ...RUN, chase: true });
    p.run(1 / 60, { ...RUN, escaped: true });
    p.run(1, RUN);
    expect(p.heard()).toEqual(['escape', 'escape']);
    p.run(4, RUN);
    expect(p.heard()).toEqual(['hirafu', 'hirafu']);
    const back = p.sources.at(-1)!, beats = (back.offset * SONGS.hirafu.bpm) / 60;
    expect(beats).toBeGreaterThan(0);
    expect(beats % 4).toBeCloseTo(0, 6);
  });
  it('stops at once, without the last chord, on a wipeout, a pause, a restart and in the menu', async () => {
    for (const next of ['wipeout', 'restart', 'menu']) {
      const p = await player();
      p.run(6, { ...RUN, chase: true });
      if (next === 'restart') p.music.restart();
      const scene: Scene = next === 'menu' ? { ...RUN, song: 'menu' } : RUN;
      for (let i = 0; i < 4; i++) { p.run(0.3, scene); await new Promise((r) => setTimeout(r)); }
      p.run(1, scene);
      expect(p.heard(), next).toEqual([scene.song, scene.song]);
      expect(p.sources.some((s) => s.name === 'escape'), next).toBe(false);
      if (next === 'restart') expect(p.sources.at(-1)!.offset).toBe(0);
    }
  });
  it('comes back after a pause and never plays twice, however often the scene flips', async () => {
    const p = await player();
    for (let i = 0; i < 12; i++) p.run(0.11, { ...RUN, chase: i % 2 === 0 });
    p.run(2, { ...RUN, chase: true });
    expect(p.heard()).toEqual(['avalanche', 'avalanche']);
    // Caught by a restart while the last chord still rings.
    p.run(1 / 60, { ...RUN, escaped: true });
    p.run(0.7, RUN);
    p.run(2, { ...RUN, chase: true });
    expect(p.heard()).toEqual(['avalanche', 'avalanche']);
  });
  it('leaves the map song on when the avalanche song is missing, and is silent when both are', async () => {
    const p = await player(['avalanche']);
    p.run(5, { ...RUN, chase: true });
    expect(p.heard()).toEqual(['hirafu', 'hirafu']);
    const q = await player(['avalanche', 'hirafu']);
    expect(q.heard()).toEqual([]);
  });
  it('loops without a gap', async () => {
    const p = await player();
    p.run(length('hirafu') * 2, RUN);
    const passes = p.sources.filter((s) => s.name === 'hirafu').filter((_, i) => i % 2 === 0);
    expect(passes.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < passes.length; i++) expect(passes[i].from - passes[i - 1].from).toBeCloseTo(length('hirafu'), 6);
  });
});

describe('ski mix', () => {
  const at = (skier: object, screen: FrameCtx['screen'] = 'playing') =>
    skiMix({ skier: { ...createSkier(), speed: 25, ...skier }, loc: LOCATIONS.hirafu, screen, sim: { s: 100, avalanche: { active: false, s: 0, intensity: 0 } } } as unknown as FrameCtx);
  it('goes silent off the snow and lets the wind rise', () => {
    const air = at({ mode: 'air', airTime: 1 });
    expect(air.hiss + air.scrape + air.powder).toBe(0);
    expect(air.wind).toBeGreaterThan(at({}).wind);
  });
  it('scrapes on a groomed edge and whooshes in powder', () => {
    expect(at({ lean: 0.6, powder: 0 }).scrape).toBeGreaterThan(at({ lean: 0, powder: 0 }).scrape);
    expect(at({ powder: 1 }).powder).toBeGreaterThan(at({ powder: 0 }).powder);
  });
  it('does not drone on when the run is stopped', () => {
    for (const screen of ['paused', 'over', 'photo'] as const) {
      const m = at({ lean: 0.5, brake: 1 }, screen);
      expect(m.hiss + m.scrape + m.powder + m.wind + m.rumble + m.boost).toBe(0);
    }
  });
});

describe('synthesis', () => {
  it('limits below -1 dBFS', () => {
    for (const x of [0.2, 0.9, 1, 5, -5]) expect(Math.abs(softClip(x))).toBeLessThan(10 ** (-1 / 20));
    expect(softClip(0.3)).toBe(0.3);
  });
  it('thumps cleanly', () => {
    const x = thud(), peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeCloseTo(0.9, 2);
    expect(Math.abs(x[x.length - 1])).toBe(0);
  });
  it('finds a recording close to every note the effects ask for', () => {
    for (let m = 60; m <= 112; m++) for (const shot of m < 79 ? ['piano'] as const : m > 92 ? ['bell'] as const : ['piano', 'bell'] as const) expect(Math.abs(12 * Math.log2(shotFor(shot, m).rate)), `${shot} ${m}`).toBeLessThanOrEqual(5.001);
  });
  it('loops noise without a step at the seam', () => {
    const x = noise('brown', 1);
    expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThan(0.2);
  });
});
