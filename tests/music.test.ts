import { describe, expect, it } from 'vitest';
import { arrange, chordsOf, grooves, parseTune, tuneSteps } from '../tools/music/arrange';
import { GROOVES, SONGS } from '../tools/music/score';

describe.each(Object.entries(SONGS))('song %s', (name, song) => {
  it('has tunes and drums as long as their chords', () => {
    for (const s of song.form) {
      const bars = chordsOf(s).length;
      expect(grooves(s.drums), s.name).toHaveLength(bars);
      for (const g of grooves(s.drums)) expect(GROOVES, g).toHaveProperty(g);
      for (const [voice, tune] of s.lines) expect(tuneSteps(tune) / 16, `${s.name} ${voice}`).toBe(bars);
    }
  });

  it('never leans on a note a semitone above a chord tone', () => {
    const clashes: string[] = [];
    for (const s of song.form) {
      const chords = chordsOf(s);
      for (const [voice, tune] of s.lines) for (const n of parseTune(tune, song.root)) {
        const { tones } = chords[n.step >> 4][(n.step >> 3) & 1];
        if (n.step % 8 === 0 && n.len >= 2 && !tones.includes(n.midi % 12) && tones.includes((n.midi + 11) % 12)) clashes.push(`${s.name} ${voice} bar ${(n.step >> 4) + 1} step ${n.step % 16}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('fills every bar and runs long enough before it repeats', () => {
    const { notes, beats } = arrange(song, GROOVES);
    // An avalanche hunts for 27 seconds. The final chord never repeats.
    if (name !== 'escape') expect((beats * 60) / song.bpm).toBeGreaterThan(name === 'avalanche' ? 50 : 75);
    const bars = new Set(notes.map((n) => Math.floor(n.at / 4)));
    expect(bars.size).toBe(beats / 4);
  });
});
